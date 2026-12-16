# SANTA Backend — Manual Telebirr Payment Verification

## 1. Overview & `.env` Control Flag

SANTA uses **manual Telebirr transaction verification only**. There is **no payment gateway**, **no payment webhook**, and **no automated transaction verification**.

- **`REQUIRE_REGISTRATION_PAYMENT=true`** (default): New users must pay **30 ETB** manually to the administrator's Telebirr account, submit their Telebirr transaction ID, and wait for explicit administrator approval before their account is activated.
- **`REQUIRE_REGISTRATION_PAYMENT=false`**: Registration bypasses the 30 ETB fee and uses the standard active-on-register + email-verification flow.

Key backend modules:
- **Registration Payment Lifecycle & Admin Verification:** `src/services/registration-payment.service.ts`
- **Group Participation Payments:** `src/services/payment.service.ts`
- **Validation Schemas:** `src/validators/payment.validator.ts`
- **Controllers & Routes:** `src/controllers/payment.controller.ts`, `src/routes/payment.routes.ts`
- **Auth Gates:** `src/services/auth.service.ts`, `src/middleware/auth.middleware.ts`, `src/sockets/index.ts`

---

## 2. Manual Telebirr Registration Lifecycle

1. User calls `POST /api/v1/auth/register` (`firstName`, `lastName`, `email`, `password`).
2. Backend validates input and hashes password with `bcrypt`.
3. Inside `prisma.$transaction`, the backend creates:
   - `User` with `isActive: false`, `isEmailVerified: false`, `registrationPaymentStatus: "PENDING"`.
   - `RegistrationPayment` with `amount: 30`, `currency: "ETB"`, `paymentMethod: "telebirr"`, `status: "PENDING"`, and a SHA-256 `statusTokenHash`.
   - No JWT tokens, refresh cookies, or verification emails are issued.
4. Backend returns `201` with `registrationStatus: "PENDING_PAYMENT"`, `payment` (including opaque `statusToken`), and `paymentInstructions` (`TELEBIRR_ACCOUNT_NUMBER`, `TELEBIRR_ACCOUNT_NAME`, `30 ETB`).
5. User manually transfers **30 ETB** in the Telebirr app to the administrator's Telebirr account.
6. User submits their Telebirr transaction ID to `POST /api/v1/payments/registration/submit`.
   - Backend validates format (`5–64` chars, `[A-Za-z0-9_-]`), rejects duplicates (`409` across all records + DB `@unique`), blocks edits on `PAID` records (`409`), stores `transactionId`, `submittedAt`, and sets status to `PENDING_VERIFICATION`.
   - Submitting a transaction ID **never** activates the user account.
7. Administrator signs in (`role: "ADMIN"`), views pending submissions (`GET /api/v1/payments/admin/registration/pending`), and manually checks the transaction ID inside their Telebirr account.
8. **If valid**, admin calls `POST /api/v1/payments/admin/registration/:paymentId/approve`:
   - Service blocks self-approval (`payment.userId === adminUserId`), checks `status === "PENDING_VERIFICATION"`, `transactionId` present, `amount === 30`, and atomically updates inside `prisma.$transaction`:
     - `RegistrationPayment.status = "PAID"`, `verifiedAt`, `reviewedByAdminId`, optional `verificationNotes`.
     - `User.isActive = true`, `User.registrationPaymentStatus = "VERIFIED"`.
     - Generates a hashed `EmailVerificationToken` if email is unverified.
   - Outside the DB transaction, sends the verification email (`emailService.sendVerificationEmail`). If email sending fails, payment stays `PAID` and the user remains active so they can call `POST /api/v1/auth/resend-verification`.
9. **If invalid**, admin calls `POST /api/v1/payments/admin/registration/:paymentId/reject` with a required `reason`:
   - Status becomes `REJECTED` (`rejectedAt`, `reviewedByAdminId`, `rejectionReason`).
   - Account stays `isActive: false`. The user can submit a corrected Telebirr transaction ID via `POST /api/v1/payments/registration/submit`, moving it back to `PENDING_VERIFICATION`.
10. Once approved and email-verified (`POST /api/v1/auth/verify-email`), the user logs in via `POST /api/v1/auth/login`.

---

## 3. Database Schema & Migrations

Defined in `prisma/schema.prisma` (latest migration: `prisma/migrations/20261216193000_switch_to_manual_telebirr_payments/migration.sql`):

- **`User.registrationPaymentStatus`:** `NOT_REQUIRED | PENDING | VERIFIED` (defaults to `NOT_REQUIRED` so existing active accounts continue to work).
- **`RegistrationPayment` (`registration_payments` table):**
  - `id` (`UUID`), `userId` (`UUID` FK → `users.id`), `statusTokenHash` (`@unique`), `amount` (`30`), `currency` (`"ETB"`), `paymentMethod` (`"telebirr"`), `transactionId` (`@unique`), `status` (`PENDING | PENDING_VERIFICATION | PAID | REJECTED`), `submittedAt`, `verifiedAt`, `rejectedAt`, `reviewedByAdminId` (`UUID` FK → `users.id`), `rejectionReason`, `verificationNotes`, `createdAt`, `updatedAt`.
- **`Payment` (`payments` table — group participation fees):**
  - Uses `provider = "telebirr"`, `@unique` `transactionReference`, `verificationNotes`, and syncs verified/pending/rejected status to `Participant.paymentStatus`.

---

## 4. API Endpoints

### Public / Pending User Endpoints (Rate-Limited)
- `POST /api/v1/auth/register` — Initiates inactive registration + `PENDING` 30 ETB Telebirr payment record (when `REQUIRE_REGISTRATION_PAYMENT=true`).
- `GET /api/v1/payments/registration/status` — Pass `?token=<statusToken>` or header `x-registration-token` to inspect status without exposing user PII.
- `POST /api/v1/payments/registration/submit` — Submit or resubmit Telebirr `transactionId` (authenticated via `statusToken` or `{ email, password }`).
- `POST /api/v1/payments/registration/resume` — Resume unpaid registration with `{ statusToken }` or `{ email, password }`.

### Admin Verification Endpoints (`Authorization: Bearer <adminToken>`, requires `role === "ADMIN"`)
- `GET /api/v1/payments/admin/registration` — List with `?status=PENDING|PENDING_VERIFICATION|PAID|REJECTED&from=...&to=...&limit=...`.
- `GET /api/v1/payments/admin/registration/pending` — List `PENDING_VERIFICATION` payments (oldest submitted first).
- `GET /api/v1/payments/admin/registration/approved` — List `PAID` payments.
- `GET /api/v1/payments/admin/registration/rejected` — List `REJECTED` payments.
- `GET /api/v1/payments/admin/registration/:paymentId` — Detailed payment + user + reviewer view.
- `POST /api/v1/payments/admin/registration/:paymentId/approve` — Optional `{ verificationNotes }`. Approves payment, activates user, sends verification email.
- `POST /api/v1/payments/admin/registration/:paymentId/reject` — Requires `{ reason }` and optional `verificationNotes`.

---

## 5. Environment Variables

```env
REQUIRE_REGISTRATION_PAYMENT=true
REGISTRATION_FEE_ETB=30
REGISTRATION_PENDING_USER_TTL_HOURS=24
TELEBIRR_ACCOUNT_NUMBER="0900000000"
TELEBIRR_ACCOUNT_NAME="Secret Santa Admin"
```
