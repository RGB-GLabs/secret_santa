# SANTA Backend — Verify.ET Payment Verification (Telebirr & CBE)

## 1. Overview & `.env` Control Flag

SANTA verifies all registration and group participation payments through the **Verify.ET API** (`POST {VERIFY_ET_BASE_URL}/api/verify`). **Verify.ET is the sole source of truth** for payment outcomes — administrators never manually approve or reject payments. Admin endpoints and UIs are read-only monitoring.

Supported payment methods: **Telebirr** (`telebirr`) and **CBE** (`cbe`).

- **`REQUIRE_REGISTRATION_PAYMENT=true`** (default): New users must pay **30 ETB** to the configured Telebirr or CBE receiving account and submit their payment reference. The backend asks Verify.ET to verify the transaction and activates the account automatically when verification succeeds.
- **`REQUIRE_REGISTRATION_PAYMENT=false`**: Registration bypasses the 30 ETB fee and uses the standard active-on-register + email-verification flow.

Key backend modules:

- **Registration Payment Lifecycle:** `src/services/registration-payment.service.ts`
- **Group Participation Payments:** `src/services/payment.service.ts`
- **Validation Schemas:** `src/validators/payment.validator.ts`
- **Controllers & Routes:** `src/controllers/payment.controller.ts`, `src/routes/payment.routes.ts`
- **Verify.ET Client:** `src/services/verify-et.service.ts`
- **Auth Gates:** `src/services/auth.service.ts`, `src/middleware/auth.middleware.ts`, `src/sockets/index.ts`

---

## 2. Verify.ET Registration Payment Lifecycle

1. User calls `POST /api/v1/auth/register` (`firstName`, `lastName`, `email`, `password`).
2. Backend validates input and hashes password with `bcrypt`.
3. Inside `prisma.$transaction`, the backend creates:
   - `User` with `isActive: false`, `isEmailVerified: false`, `registrationPaymentStatus: "PENDING"`.
   - `RegistrationPayment` with `amount: 30`, `currency: "ETB"`, `paymentMethod: "telebirr"` (default), `status: "PENDING"`, and a SHA-256 `statusTokenHash`.
   - No JWT tokens, refresh cookies, or verification emails are issued.
4. Backend returns `201` with `registrationStatus: "PENDING_PAYMENT"`, `payment` (including opaque `statusToken`), `paymentInstructions` (for the record's current method), and `paymentOptions` (both Telebirr and CBE accounts, names, and instructions).
5. User sends **30 ETB** via Telebirr or CBE to the corresponding receiving account.
6. User submits their payment reference and chosen `paymentMethod` (`"telebirr"` | `"cbe"`) to `POST /api/v1/payments/registration/submit`.
   - Telebirr submits a transaction ID (`transactionNumber`); CBE submits a transaction reference (`reference`). Both are validated and normalized, checked for duplicates (`409` across all records + DB `@unique`), and edits on `PAID` records are blocked (`409`).
   - Backend stores `transactionId`, `paymentMethod`, `submittedAt`, and sets status to `PENDING_VERIFICATION`.
   - Backend immediately asks Verify.ET to verify the payment against the expected amount, currency, and settlement account for that method (`TELEBIRR_ACCOUNT_NUMBER` or `CBE_ACCOUNT_NUMBER`).
7. **If Verify.ET confirms the transaction** with the expected amount, currency, and settlement account:
   - `RegistrationPayment.status = "PAID"`, `verifiedAt`, `verificationNotes` with the Verify.ET request ID.
   - `User.isActive = true`, `User.registrationPaymentStatus = "VERIFIED"`.
   - A hashed `EmailVerificationToken` is generated if email is unverified and the verification email is sent. If email sending fails, payment stays `PAID` and the user remains active so they can call `POST /api/v1/auth/resend-verification`.
8. **If Verify.ET definitively rejects the transaction** (not found, failed, amount/currency mismatch, or settlement-account mismatch):
   - Status becomes `REJECTED` (`rejectedAt`, `rejectionReason`), and the user stays inactive.
   - The user can submit a corrected Telebirr transaction ID or CBE reference via `POST /api/v1/payments/registration/submit`.
9. **If Verify.ET is temporarily unavailable** (network/timeout/rate limit/missing API key):
   - The submission stays `PENDING_VERIFICATION` so the user can resubmit the same or corrected reference to retry verification. No administrator manually approves or rejects it.
10. Once Verify.ET confirms the payment and the user verifies their email (`POST /api/v1/auth/verify-email`), the user logs in via `POST /api/v1/auth/login`.

### Group Participation Payments

- A group has an optional `participationFee`, `paymentProvider` (`telebirr` | `cbe` | `null`), and currency (`ETB`).
- When fees are enabled, payment records are created for participants using the group's `paymentProvider` (defaults to Telebirr if unset).
- On `POST /api/v1/payments/groups/:groupId/:paymentId/submit`, the participant supplies a `transactionReference` and optional `paymentMethod` (`telebirr` | `cbe`, defaulting to the record's provider) plus optional receipt metadata.
- Verify.ET immediately verifies the reference. Definitive success marks the payment `VERIFIED` and syncs the participant's `paymentStatus` to `PAID`; definitive failure marks it `REJECTED`; temporary unavailability leaves it `PENDING_VERIFICATION` for resubmission.
- Participants cannot manually set their own payment status, and administrators cannot override `paymentStatus` via participant updates — verification is exclusively Verify.ET-driven.

---

## 3. Database Schema & Migrations

Defined in `prisma/schema.prisma` (latest migration: `prisma/migrations/20261224090000_add_group_payment_provider/migration.sql`):

- **`User.registrationPaymentStatus`:** `NOT_REQUIRED | PENDING | VERIFIED` (defaults to `NOT_REQUIRED` so existing active accounts continue to work).
- **`RegistrationPayment` (`registration_payments` table):**
  - `id` (`UUID`), `userId` (`UUID` FK → `users.id`), `statusTokenHash` (`@unique`), `amount` (`30`), `currency` (`"ETB"`), `paymentMethod` (`"telebirr"` | `"cbe"`), `transactionId` (`@unique`), `status` (`PENDING | PENDING_VERIFICATION | PAID | REJECTED`), `submittedAt`, `verifiedAt`, `rejectedAt`, `reviewedByAdminId` (legacy nullable FK), `rejectionReason`, `verificationNotes`, `createdAt`, `updatedAt`.
- **`Group` (`groups` table):**
  - `participationFee`, `paymentProvider` (`telebirr` | `cbe`), `currency` (`"ETB"`).
- **`Payment` (`payments` table — group participation fees):**
  - Uses `provider` (`telebirr` | `cbe`), `@unique` `transactionReference`, `verificationNotes`, and syncs Verify.ET-verified status to `Participant.paymentStatus`.

---

## 4. API Endpoints

### Public / Pending User Endpoints (Rate-Limited)

- `POST /api/v1/auth/register` — Initiates inactive registration + `PENDING` 30 ETB payment record (when `REQUIRE_REGISTRATION_PAYMENT=true`).
- `GET /api/v1/payments/registration/status` — Pass `?token=<statusToken>` or header `x-registration-token` to inspect status without exposing user PII.
- `POST /api/v1/payments/registration/submit` — Submit or resubmit a Telebirr transaction ID or CBE reference with `paymentMethod` (authenticated via `statusToken` or `{ email, password }`).
- `POST /api/v1/payments/registration/resume` — Resume unpaid registration with `{ statusToken }` or `{ email, password }`.

### Group Participation Payment Endpoints (Authenticated)

- `GET /api/v1/payments/me` — Authenticated user's payment history.
- `GET /api/v1/payments/groups/:groupId/me` — The signed-in user's payment record for a group.
- `GET /api/v1/payments/groups/:groupId` — List group payment records (group admin).
- `POST /api/v1/payments/groups/:groupId` — Create a payment record for a participant (group admin).
- `GET /api/v1/payments/groups/:groupId/summary` — Aggregated group payment summary (group admin).
- `POST /api/v1/payments/groups/:groupId/:paymentId/submit` — Submit payment reference + `paymentMethod`; Verify.ET determines the outcome.

### Admin Read-Only Monitoring Endpoints (`Authorization: Bearer <adminToken>`, requires `role === "ADMIN"`)

- `GET /api/v1/payments/admin/overview` — Platform overview, including Telebirr and CBE receiving account configuration.
- `GET /api/v1/payments/admin/registration` — List with `?status=PENDING|PENDING_VERIFICATION|PAID|REJECTED&from=...&to=...&limit=...`.
- `GET /api/v1/payments/admin/registration/pending` — List `PENDING_VERIFICATION` payments (oldest submitted first).
- `GET /api/v1/payments/admin/registration/approved` — List `PAID` payments.
- `GET /api/v1/payments/admin/registration/rejected` — List `REJECTED` payments.
- `GET /api/v1/payments/admin/registration/:paymentId` — Detailed payment + user view.

There are **no** administrative approve/reject endpoints for registration or group payments. Verification outcomes come exclusively from Verify.ET.

---

## 5. Environment Variables

```env
REQUIRE_REGISTRATION_PAYMENT=true
REGISTRATION_FEE_ETB=30
REGISTRATION_PENDING_USER_TTL_HOURS=24
TELEBIRR_ACCOUNT_NUMBER="0900000000"
TELEBIRR_ACCOUNT_NAME="Secret Santa Admin"
CBE_ACCOUNT_NUMBER="1000123456789"
CBE_ACCOUNT_NAME="Secret Santa Admin"

# Verify.ET payment verification
VERIFY_ET_API_KEY="YOUR_VERIFY_ET_API_KEY"
VERIFY_ET_BASE_URL="https://verify.et"
VERIFY_ET_WAIT_MS=8000
VERIFY_ET_TIMEOUT_MS=30000
```

`VERIFY_ET_API_KEY` must be an API key with `verification:read` and `verification:write` permissions. The API key stays server-side only. Telebirr verification bodies send `{ bank: "telebirr", transactionNumber, settlementAccount }`; CBE verification bodies send `{ bank: "cbe", reference, settlementAccount }`. Queued `202` responses are polled via `GET /api/verify/:requestId`.
