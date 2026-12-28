# Secret Santa Backend (`server/`)

Backend API server for the Secret Santa web application, built with Node.js, Express, TypeScript, Prisma ORM, and Supabase PostgreSQL.

## Tech Stack

- **Runtime:** Node.js (ESM)
- **Framework:** Express 5
- **Language:** TypeScript 5.9
- **Database:** Supabase PostgreSQL
- **ORM:** Prisma 7 (`@prisma/client` + `@prisma/adapter-pg`)
- **Validation:** Zod
- **Security & Middleware:** Helmet, CORS, Morgan
- **Testing:** Vitest + Supertest
- **Tooling:** ESLint, Prettier, `tsx`

## Environment Setup

1. Copy `.env.example` to `.env` (already initialized with placeholders in `server/.env` and excluded from Git):

   ```bash
   cp .env.example .env
   ```

2. Open `server/.env` and replace the database placeholders with your **Supabase PostgreSQL** connection strings (found in Supabase Dashboard -> Project Settings -> Database -> Connect):
   - **`DATABASE_URL`** (Runtime / Prisma Client): Use the **Transaction pooler** (or Session pooler) connection string on port `6543` (append `?pgbouncer=true` for Transaction mode).
   - **`DIRECT_URL`** (Migrations / Prisma CLI): Use the **Direct connection** string on port `5432` (or Session pooler on port `5432` if IPv4 is required).

   Example shape (do not copy literally):

   ```env
   NODE_ENV=development
   PORT=5000
   FRONTEND_URL="http://localhost:5173"
   DATABASE_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&uselibpqcompat=true&sslmode=require"
   DIRECT_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require"
   ```

## Database Setup (Prisma + Supabase)

Once `DATABASE_URL` and `DIRECT_URL` are configured in `server/.env`:

```bash
# Generate Prisma Client (outputs to src/generated/prisma)
npm run prisma:generate

# Run initial database migration against DIRECT_URL
npm run prisma:migrate -- --name init
```

## Available Scripts

Run inside `server/`:

- `npm run dev` — Start development server with `tsx watch`
- `npm run build` — Compile TypeScript to `dist/`
- `npm start` — Run compiled production server (`node dist/server.js`)
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run lint` — Run ESLint
- `npm run format` — Format code with Prettier
- `npm run format:check` — Verify Prettier formatting
- `npm test` — Run Vitest + Supertest suite
- `npm run test:watch` — Run Vitest in watch mode

## API Endpoints

### Health & Root (Phase 1)

- `GET /` — Root API metadata
- `GET /api/v1/health` — Service & real PostgreSQL database health check (`200` when connected, `503` when disconnected)

### Authentication (Phase 2)

> Refresh tokens are delivered via HTTP-only `refresh_token` cookies (`path=/api/v1/auth`, `SameSite=Lax` in dev, `SameSite=None; Secure` in production). Cookie-authenticated endpoints (`refresh`, `logout`) enforce `Origin` validation and double-submit CSRF protection (`csrf_token` cookie matched against `X-CSRF-Token` header).

- `POST /api/v1/auth/register` — Register a new user (`firstName`, `lastName`, `email`, `password`). Sends a verification email. Returns `201` with `{ user }`.
- `POST /api/v1/auth/login` — Authenticate with `{ email, password }`. Enforces verified email (`REQUIRE_EMAIL_VERIFICATION=true`) and active account status. Sets `refresh_token` + `csrf_token` cookies and returns `200` with `{ user, accessToken }`.
- `POST /api/v1/auth/refresh` — Rotate `refresh_token` cookie (requires matching `X-CSRF-Token` header). Issues new `accessToken` + rotated cookies (`200`). Reusing a revoked token invalidates all active sessions for that user (`401`).
- `POST /api/v1/auth/logout` — Revoke current `refresh_token` and clear session cookies (`200`).
- `POST /api/v1/auth/logout-all` — _(Bearer auth required)_ Revoke all active refresh tokens for the authenticated user (`200`).
- `POST /api/v1/auth/verify-email` — Verify email with `{ token }` (`200`).
- `POST /api/v1/auth/resend-verification` — Request a fresh verification email with `{ email }`. Returns generic `200` to prevent account enumeration.
- `POST /api/v1/auth/forgot-password` — Request a password reset email with `{ email }`. Returns generic `200` to prevent account enumeration.
- `POST /api/v1/auth/reset-password` — Reset password with `{ token, password }`, mark token used, and revoke all active refresh tokens (`200`).

### User Profile (Phase 2)

> All `/api/v1/users/*` routes require `Authorization: Bearer <accessToken>`.

- `GET /api/v1/users/me` — Retrieve authenticated user profile (`id`, `email`, `firstName`, `lastName`, `profilePicture`, `role`, `isEmailVerified`, `createdAt`).
- `PATCH /api/v1/users/me` — Update `firstName`, `lastName`, and/or `profilePicture` (rejects protected/unexpected fields with `400`).
- `POST /api/v1/users/me/avatar` — Upload a profile picture (`multipart/form-data` field `avatar`; PNG, JPG, or WebP up to 2 MB) to Cloudinary and save the CDN URL. Requires `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `server/.env`.
- `PATCH /api/v1/users/me/password` — Change password with `{ currentPassword, newPassword }` and revoke active refresh tokens (`200`).

### Draws & Assignments (Phase 4)

> All `/api/v1/draws/*` routes require `Authorization: Bearer <accessToken>`. Note: Group/Participant execution and history endpoints integrate with Phase 3 (`groups`, `group_memberships`, `participants`) via `DrawContextProvider`.

- `GET /api/v1/draws/groups/:groupId/readiness` — _(Group admin)_ Evaluate draw eligibility, blockers, warnings, and gender distribution (`200`).
- `POST /api/v1/draws/groups/:groupId` — _(Group admin)_ Execute randomized Secret Santa matching, persist `Draw` + `Assignment` rows transactionally, and mark the group `draw_completed` (`201`). Enforces one draw per group (`409` on duplicate).
- `GET /api/v1/draws/groups/:groupId` — _(Group member/admin)_ Retrieve draw completion status and aggregate stats without exposing individual pairings (`200`).
- `GET /api/v1/draws/groups/:groupId/my-assignment` — Retrieve only the signed-in user's own assignment (recipient fields remain `null` until revealed and past `revealAt`) (`200`).
- `POST /api/v1/draws/groups/:groupId/my-assignment/reveal` — Reveal the signed-in user's own assignment once `revealAt` timing allows (`200`, or `403` if before `revealAt`).
- `GET /api/v1/draws/my-assignments` — List all personal assignments belonging to the signed-in user (`200`).
- `GET /api/v1/draws/history` — List aggregate draw history across the signed-in user's groups without exposing pairings (`200`).

### Manual Telebirr Payments (Phase 6)

> Controlled via `REQUIRE_REGISTRATION_PAYMENT=true` (`false` bypasses the registration fee). All payment verification is manual by an administrator after checking the submitted Telebirr transaction ID directly in Telebirr — there are no third-party payment gateways, webhooks, or automated verifications.

- `GET /api/v1/payments/registration/status` — Check pending registration payment status via opaque `statusToken` (`?token=...` or `x-registration-token`).
- `POST /api/v1/payments/registration/submit` — Submit a Telebirr transaction ID (`PENDING` / `REJECTED` → `PENDING_VERIFICATION`).
- `POST /api/v1/payments/registration/resume` — Resume an unpaid registration and retrieve manual Telebirr instructions.
- `GET /api/v1/payments/admin/registration`, `/pending`, `/approved`, `/rejected`, `/:paymentId` — _(Admin only)_ Review and filter manual Telebirr registration payments.
- `POST /api/v1/payments/admin/registration/:paymentId/approve` & `/reject` — _(Admin only)_ Explicitly approve (activates user and sends verification email) or reject (allows resubmission) a registration payment.
- `GET /POST /api/v1/payments/groups/:groupId...` & `GET /api/v1/payments/me` — Group participation payment submission and admin verification.

### Standard Response & Error Format

- **Success:** `{ "success": true, "message": "...", "data": ... }`
- **Error:** `{ "success": false, "message": "...", "errors": [{ "field"?: "...", "message": "..." }] }` (`400` validation, `401` unauthorized, `403` forbidden/unverified/CSRF, `409` duplicate email, `429` rate limit, `500`/`502`/`503` server/email/DB errors).
