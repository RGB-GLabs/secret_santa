# SECRET SANTA BACKEND — DEVELOPMENT PROGRESS

- **Project name:** Secret Santa Web Application — Backend API
- **Backend location:** `server/`
- **Database:** Supabase PostgreSQL
- **ORM:** Prisma (`7.10.1` with `@prisma/adapter-pg` and `prisma.config.ts`)
- **Backend stack:** Node.js, Express 5, TypeScript, Prisma, Zod, Helmet, CORS, Morgan, Vitest, Supertest, ESLint, Prettier, tsx
- **Current phase:** Phases 1, 2, 3, 4 & 5 Complete — Phase 6 In Progress
- **Overall project completion status:** 226 / 233 tasks completed (97.0%) — Phase 1: 44 / 44; Phase 2: 28 / 28; Phase 3: 51 / 51; Phase 4: 28 / 28; Phase 5: 30 / 30; Phase 6: 45 / 52
- **Remaining work:** 7 tasks (**Mahi** 0, **Meazi** 0, **Keri** 7 live infrastructure/deployment tasks)

---

## TEAM WORKLOAD & MERGE-FRIENDLY OWNERSHIP PLAN

To minimize Git merge conflicts when merging everyone's branches back to `main`, each developer owns **complete vertical slices** (dedicated route, controller, service, validator, and test files) rather than sharing files inside a feature:

| Developer | Completed                            | Remaining | Owned Domains & Phases                                                                                  | Exclusive Module Files (`server/src/` & `server/tests/`)                                                                                                                                                                                                           |
| --------- | ------------------------------------ | --------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Mahi**  | 105 (Phases 1, 2, 4 & Phase 6 slice) | **0**     | Phase 6 Auth/Draw/Assignment Integration & Security (Complete)                                          | `auth.*`, `user.*`, `draw.*`, `matching.*`, `assignment.*`, `email.service.ts`, `middleware/auth.middleware.ts`, `tests/auth.test.ts`, `tests/user.test.ts`, `tests/matching.test.ts`, `tests/draw.test.ts`                                                        |
| **Meazi** | 64 (Phase 3 & Phase 6 slice)          | **0**     | Phase 6 Group/Participant/Invitation Integration & QA/Security Sweep (Complete)                         | `group.*`, `participant.*`, `import.*`, `invitation.*`, `middleware/upload.middleware.ts`, `middleware/rate-limit.middleware.ts`, `tests/group.test.ts`, `tests/participant.test.ts`, `tests/import.test.ts`, `tests/invitation.test.ts`, `tests/security.test.ts`, `tests/phase3-unit-integration.test.ts`, `tests/load.test.ts` |
| **Keri**  | 57 (Phase 5 + Phase 6 slices)        | **7**     | Phase 6 Live Production Deployment (7 external Supabase/Host/Verification steps)                         | `src/sockets/*`, `chat.*`, `preference.*`, `notification.*`, `payment.*`, `registration-payment.*`, `utils/cors.ts`, `docs/swagger.ts`, `docs/deployment.md`, `tests/chat.test.ts`, `tests/preference.test.ts`, `tests/notification.test.ts`, `tests/payment.test.ts`, `tests/registration-payment.test.ts` |

### Merge Conflict Prevention Rules

1. **Branching & PRs:** Work on separate feature branches per developer (e.g., `feat/mahi-auth`, `feat/meazi-groups`, `feat/keri-chat-payments`) and merge completed phases early rather than one huge end-of-project merge.
2. **Prisma Schema & Migrations (`prisma/schema.prisma`, `prisma/migrations/`):**
   - Never generate migrations in parallel against stale `main`.
   - **Merge order for schema changes:**
     1. **Mahi** finishes Phase 1 migration + Phase 2 (`User`) and merges to `main` first so `User` is available to everyone.
     2. **Meazi** rebases on `main`, adds `Group`, `GroupMembership`, `Participant`, `Invitation` under a `// --- Phase 3 (Meazi) ---` section, generates migration, and merges to `main`.
     3. **Mahi** (Phase 4: `Draw`, `Assignment`) and **Keri** (Phase 5 & 6: `GiftPreference`, `Conversation`, `Message`, `Notification`, `Payment`) append their models under dedicated `// --- Phase 4 (Mahi) ---` and `// --- Phase 5-6 (Keri) ---` sections and run `prisma migrate dev` sequentially after rebasing on `main`.
3. **Router Registration (`src/routes/index.ts`):** Mount routers inside clearly separated developer blocks (`// Mahi routes`, `// Meazi routes`, `// Keri routes`) so concurrent additions sit on separate lines.
4. **Shared Entrypoints (`src/app.ts`, `src/server.ts`, `src/config/env.ts`, `.env.example`):**
   - Keep Phase 1 foundation code unchanged unless wiring global hooks (`Meazi`: rate limiting in `app.ts`; `Keri`: Socket.IO attachment in `server.ts` and Swagger route in `app.ts`).
   - Add new environment variables in separate labeled sections in `env.ts` and `.env.example`.
5. **Progress Updates (`PROGRESS.md`):** Only check off (`[x]`) tasks tagged with your own name (`**[Mahi]**`, `**[Meazi]**`, `**[Keri]**`) after tests and checks pass.

---

## PHASE 1 — BACKEND FOUNDATION

### Project initialization

- [x] Inspect existing repository and backend files. _(Done by Mahi)_
- [x] Initialize Node.js backend. _(Done by Mahi)_
- [x] Configure TypeScript. _(Done by Mahi)_
- [x] Configure Express. _(Done by Mahi)_
- [x] Configure development scripts. _(Done by Mahi)_
- [x] Configure production build scripts. _(Done by Mahi)_
- [x] Configure ESLint. _(Done by Mahi)_
- [x] Configure Prettier. _(Done by Mahi)_
- [x] Configure Vitest. _(Done by Mahi)_
- [x] Configure Supertest. _(Done by Mahi)_
- [x] Create backend folder architecture. _(Done by Mahi)_

### Supabase and Prisma

- [x] Create or verify Supabase PostgreSQL project. _(Done by Mahi)_
- [x] Configure environment variables. _(Done by Mahi)_
- [x] Configure `.env.example`. _(Done by Mahi)_
- [x] Configure `.gitignore`. _(Done by Mahi)_
- [x] Configure Prisma. _(Done by Mahi)_
- [x] Configure Supabase database connection. _(Done by Mahi)_
- [x] Configure pooled database connection. _(Done by Mahi)_
- [x] Configure direct database connection for migrations. _(Done by Mahi)_
- [x] Create initial Prisma schema. _(Done by Mahi)_
- [x] **[Mahi]** Create initial database migration.
- [x] Verify Prisma can connect to Supabase. _(Done by Mahi)_

### Express foundation

- [x] Create Express application. _(Done by Mahi)_
- [x] Create server startup configuration. _(Done by Mahi)_
- [x] Configure CORS. _(Done by Mahi)_
- [x] Configure Helmet. _(Done by Mahi)_
- [x] Configure request logging. _(Done by Mahi)_
- [x] Configure JSON parsing. _(Done by Mahi)_
- [x] Implement API versioning. _(Done by Mahi)_
- [x] Implement health-check endpoint. _(Done by Mahi)_
- [x] Implement database health check. _(Done by Mahi)_
- [x] Implement centralized error handling. _(Done by Mahi)_
- [x] Implement 404 handling. _(Done by Mahi)_
- [x] Implement consistent API responses. _(Done by Mahi)_
- [x] Implement graceful shutdown. _(Done by Mahi)_

### Testing and documentation

- [x] Configure automated tests. _(Done by Mahi)_
- [x] Test health-check endpoint. _(Done by Mahi)_
- [x] Test database health-check behavior. _(Done by Mahi)_
- [x] Test unknown routes. _(Done by Mahi)_
- [x] Verify TypeScript compilation. _(Done by Mahi)_
- [x] Verify linting. _(Done by Mahi)_
- [x] Verify production build. _(Done by Mahi)_
- [x] Document setup instructions. _(Done by Mahi)_
- [x] **[Mahi]** Complete Phase 1 review.

---

## PHASE 2 — AUTHENTICATION AND USER MANAGEMENT

### User registration and authentication

- [x] **[Mahi]** Design User database model.
- [x] **[Mahi]** Implement user registration.
- [x] **[Mahi]** Validate registration data.
- [x] **[Mahi]** Implement email uniqueness validation.
- [x] **[Mahi]** Implement password hashing using bcrypt.
- [x] **[Mahi]** Implement user login.
- [x] **[Mahi]** Implement credential verification.
- [x] **[Mahi]** Implement JWT access tokens.
- [x] **[Mahi]** Implement refresh token management.
- [x] **[Mahi]** Implement token rotation and revocation.
- [x] **[Mahi]** Implement logout.
- [x] **[Mahi]** Implement authentication middleware.

### Email verification and password recovery

- [x] **[Mahi]** Configure email service provider.
- [x] **[Mahi]** Implement verification token generation.
- [x] **[Mahi]** Implement verification email.
- [x] **[Mahi]** Implement email verification endpoint.
- [x] **[Mahi]** Implement token expiration.
- [x] **[Mahi]** Implement forgot password.
- [x] **[Mahi]** Implement password reset.
- [x] **[Mahi]** Implement secure reset token handling.

### User profiles and permissions

- [x] **[Mahi]** Implement current user endpoint.
- [x] **[Mahi]** Implement profile updates.
- [x] **[Mahi]** Implement password changes.
- [x] **[Mahi]** Implement profile picture support if required.
- [x] **[Mahi]** Implement user roles.
- [x] **[Mahi]** Implement authorization middleware.
- [x] **[Mahi]** Test authentication and authorization.
- [x] **[Mahi]** Complete Phase 2 review.

---

## PHASE 3 — GROUPS, PARTICIPANTS AND INVITATIONS

### Database and group management

- [x] **[Meazi]** Design Group database model.
- [x] **[Meazi]** Design GroupMembership database model.
- [x] **[Meazi]** Implement group creation.
- [x] **[Meazi]** Implement group retrieval.
- [x] **[Meazi]** Implement user's group listing.
- [x] **[Meazi]** Implement group updates.
- [x] **[Meazi]** Implement group deletion or archiving.
- [x] **[Meazi]** Implement group settings.
- [x] **[Meazi]** Implement group administrator permissions.
- [x] **[Meazi]** Implement group statuses.
- [x] **[Meazi]** Implement group dates and deadlines.
- [x] **[Meazi]** Implement gift budget configuration.
- [x] **[Meazi]** Implement participation fee configuration.
- [x] **[Meazi]** Implement group visibility.

### Participant management

- [x] **[Meazi]** Design Participant database model.
- [x] **[Meazi]** Implement participant registration.
- [x] **[Meazi]** Implement individual participant creation.
- [x] **[Meazi]** Implement participant updates.
- [x] **[Meazi]** Implement participant removal.
- [x] **[Meazi]** Implement participant listing.
- [x] **[Meazi]** Implement participant search.
- [x] **[Meazi]** Implement participant filtering.
- [x] **[Meazi]** Implement participant sorting.
- [x] **[Meazi]** Validate unique participant IDs per group.
- [x] **[Meazi]** Implement registration status.
- [x] **[Meazi]** Implement payment status.

### Bulk imports

- [x] **[Meazi]** Implement CSV upload.
- [x] **[Meazi]** Implement Excel upload.
- [x] **[Meazi]** Validate uploaded file type.
- [x] **[Meazi]** Validate uploaded file size.
- [x] **[Meazi]** Parse uploaded files.
- [x] **[Meazi]** Validate required columns.
- [x] **[Meazi]** Validate participant records.
- [x] **[Meazi]** Detect duplicates within uploaded files.
- [x] **[Meazi]** Detect duplicates in existing groups.
- [x] **[Meazi]** Return import preview.
- [x] **[Meazi]** Implement confirmed bulk import.
- [x] **[Meazi]** Return import summary.

### Invitations

- [x] **[Meazi]** Design Invitation database model.
- [x] **[Meazi]** Generate unique invitation codes.
- [x] **[Meazi]** Generate invitation links.
- [x] **[Meazi]** Implement invitation creation.
- [x] **[Meazi]** Implement invitation listing.
- [x] **[Meazi]** Implement invitation validation.
- [x] **[Meazi]** Implement invitation acceptance.
- [x] **[Meazi]** Implement invitation decline.
- [x] **[Meazi]** Implement invitation revocation.
- [x] **[Meazi]** Implement invitation expiration.
- [x] **[Meazi]** Prevent duplicate memberships.
- [x] **[Meazi]** Test invitation permissions.
- [x] **[Meazi]** Complete Phase 3 review.

---

## PHASE 4 — SECRET SANTA DRAW AND ASSIGNMENTS

### Draw management

- [x] **[Mahi]** Design Draw database model.
- [x] **[Mahi]** Design Assignment database model.
- [x] **[Mahi]** Implement draw eligibility validation.
- [x] **[Mahi]** Validate administrator permissions.
- [x] **[Mahi]** Validate registration status.
- [x] **[Mahi]** Validate minimum participant count.
- [x] **[Mahi]** Prevent duplicate draw execution.

### Matching algorithm

- [x] **[Mahi]** Implement randomized matching algorithm.
- [x] **[Mahi]** Prevent self-assignment.
- [x] **[Mahi]** Ensure every participant gives exactly once.
- [x] **[Mahi]** Ensure every participant receives exactly once.
- [x] **[Mahi]** Maximize male/female cross-gender matches where mathematically possible.
- [x] **[Mahi]** Support same-gender matches when necessary.
- [x] **[Mahi]** Handle non-binary and undisclosed gender categories without assumptions.
- [x] **[Mahi]** Implement randomized tie-breaking.
- [x] **[Mahi]** Write algorithm unit tests.
- [x] **[Mahi]** Test edge cases and impossible configurations.

### Assignment storage and privacy

- [x] **[Mahi]** Persist assignments transactionally.
- [x] **[Mahi]** Enforce unique giver per draw.
- [x] **[Mahi]** Enforce unique recipient per draw.
- [x] **[Mahi]** Implement draw completion status.
- [x] **[Mahi]** Implement personal assignment retrieval.
- [x] **[Mahi]** Prevent participants from retrieving other assignments.
- [x] **[Mahi]** Prevent general endpoints from exposing assignments.
- [x] **[Mahi]** Restrict administrative assignment access.
- [x] **[Mahi]** Implement assignment reveal timing.
- [x] **[Mahi]** Implement draw history.
- [x] **[Mahi]** Complete Phase 4 review.

---

## PHASE 5 — ANONYMOUS CHAT AND NOTIFICATIONS

### Anonymous chat

- [x] **[Keri]** Design Conversation database model. _(Added to `prisma/schema.prisma`, validated & generated Prisma client; backed by `PrismaChatRepository`)_
- [x] **[Keri]** Design Message database model. _(Added to `prisma/schema.prisma`, validated & generated Prisma client; backed by `PrismaChatRepository`)_
- [x] **[Keri]** Configure Socket.IO.
- [x] **[Keri]** Implement authenticated socket connections.
- [x] **[Keri]** Implement conversation authorization.
- [x] **[Keri]** Implement message sending.
- [x] **[Keri]** Implement real-time message delivery.
- [x] **[Keri]** Persist messages. _(Via `PrismaChatRepository` in `src/services/chat.service.ts`)_
- [x] **[Keri]** Implement message history retrieval.
- [x] **[Keri]** Implement read status.
- [x] **[Keri]** Implement unread counts.
- [x] **[Keri]** Hide giver identity from recipient.
- [x] **[Keri]** Prevent identity leakage in API and socket responses.
- [x] **[Keri]** Test unauthorized conversation access.

### Gift preferences

- [x] **[Keri]** Design GiftPreference database model. _(Added to `prisma/schema.prisma`, validated & generated Prisma client; backed by `PrismaPreferenceRepository`)_
- [x] **[Keri]** Implement gift preference creation.
- [x] **[Keri]** Implement gift preference updates.
- [x] **[Keri]** Implement preference retrieval.
- [x] **[Keri]** Restrict preference access to assigned Secret Santa.

### Notifications

- [x] **[Keri]** Design Notification database model. _(Added to `prisma/schema.prisma`, validated & generated Prisma client; backed by `PrismaNotificationRepository`)_
- [x] **[Keri]** Implement notification creation.
- [x] **[Keri]** Implement notification listing.
- [x] **[Keri]** Implement marking notifications as read.
- [x] **[Keri]** Implement unread notification count.
- [x] **[Keri]** Implement group invitation notifications.
- [x] **[Keri]** Implement draw notifications.
- [x] **[Keri]** Implement chat notifications.
- [x] **[Keri]** Implement payment notifications.
- [x] **[Keri]** Implement email notifications.
- [x] **[Keri]** Complete Phase 5 review. _(All Phase 5 models, Prisma repositories, JWT/Socket.IO auth, cross-phase hooks & tests verified green)_

---

## PHASE 6 — PAYMENTS, INTEGRATION, TESTING AND DEPLOYMENT

### Payments

- [x] **[Keri]** Design Payment database model. _(Promoted `Payment` model to `prisma/schema.prisma`, generated `20261216180000_add_phase6_group_payment_model` and `20261216193000_switch_to_manual_telebirr_payments` migrations, upgraded `PrismaPaymentRepository` syncing `Participant.paymentStatus`; registration fee uses `RegistrationPayment` in `prisma/schema.prisma`)_
- [x] **[Keri]** Implement payment record creation.
- [x] **[Keri]** Implement payment submission.
- [x] **[Keri]** Implement receipt upload.
- [x] **[Keri]** Implement manual payment verification.
- [x] **[Keri]** Implement payment approval.
- [x] **[Keri]** Implement payment rejection.
- [x] **[Keri]** Implement payment history.
- [x] **[Keri]** Implement group payment summaries.
- [x] **[Keri]** Enforce payment authorization.
- [x] **[Keri]** Prevent unverified payment approval.
- [x] **[Keri]** Prepare architecture for future payment provider integration. _(Payo removed; backend standardized on manual Telebirr transaction ID verification)_

### Manual Telebirr Verification (30 ETB Registration & Admin Review — Backend)

- **Status summary:**
  - **Payo Removal:** Completed — removed `payo.service.ts`, webhook routes, `rawBody` parser, and all Payo env variables/tests.
  - **Database Schema & Migrations (`prisma/schema.prisma`, `20261216193000_switch_to_manual_telebirr_payments`):** Completed locally (validated & Prisma client regenerated); live Supabase push pending `prisma migrate deploy`. `RegistrationPayment` stores `paymentMethod = "telebirr"`, `@unique` `transactionId`, `PENDING | PENDING_VERIFICATION | PAID | REJECTED`, `submittedAt`, `verifiedAt`, `rejectedAt`, `reviewedByAdminId`, `rejectionReason`, and `verificationNotes`.
  - **Environment Control (`REQUIRE_REGISTRATION_PAYMENT=true|false`, `TELEBIRR_ACCOUNT_NUMBER`, `TELEBIRR_ACCOUNT_NAME`):** Completed in `src/config/env.ts`, `.env.example`, `.env`, and `tests/setup.ts`.
  - **Manual Telebirr Submission & Retry (`POST /api/v1/payments/registration/submit`, `GET /registration/status`, `POST /registration/resume`):** Completed & tested (format validation, duplicate TXN ID protection, `PAID` lock, resubmission after `REJECTED`, abandoned-registration TTL cleanup).
  - **Admin Verification Endpoints (`GET /api/v1/payments/admin/registration`, `/pending`, `/approved`, `/rejected`, `/:paymentId`, `POST /:paymentId/approve`, `POST /:paymentId/reject`):** Completed & tested (`ADMIN` role enforcement, self-approval block, atomic transaction activation, concurrent approval guard, post-commit verification email, audit logs).
  - **Documentation & Postman (`docs/registration-payment.md`, `docs/deployment.md`, `README.md`, `src/docs/swagger.ts`, `postman/secret-santa-phase6.postman_collection.json`):** Completed.
  - **Remaining Tasks / Limitations:** Apply pending Phase 5–6 migrations to live Supabase DB (`npx prisma migrate deploy`), configure actual administrator Telebirr account details (`TELEBIRR_ACCOUNT_NUMBER`, `TELEBIRR_ACCOUNT_NAME`) in `.env`, and integrate frontend pages in Phase 6 UI work.

### Frontend integration

- [x] **[Keri]** Define API contracts.
- [x] **[Keri]** Document all endpoints.
- [x] **[Keri]** Configure Swagger/OpenAPI.
- [x] **[Mahi]** Integrate authentication endpoints with frontend. _(Wired `client/src/services/api/apiClient.ts`, `client/src/services/api/authService.ts`, `useAuthStore`, and Auth/Profile pages to `/api/v1/auth/*` and `/api/v1/users/me*` with in-memory JWT + cookie refresh/CSRF)_
- [x] **[Meazi]** Integrate group endpoints with frontend. _(Wired `client/src/stores/groupStore.ts`, `useGroup.ts`, `CreateGroup.tsx`, `GroupDetail.tsx`, `GroupSettings.tsx`, `Dashboard.tsx`, `GroupCard.tsx`, and `Payments.tsx` to `/api/v1/groups/*` via `client/src/services/api/groupService.ts` with mock fallback)_
- [x] **[Meazi]** Integrate participant endpoints with frontend. _(Wired `client/src/stores/groupStore.ts`, `Participants.tsx`, and `BulkUpload.tsx` to `/api/v1/groups/:groupId/participants*` and `/import/{preview,confirm}` via `client/src/services/api/participantService.ts`)_
- [x] **[Meazi]** Integrate invitation endpoints with frontend. _(Wired `client/src/stores/groupStore.ts`, `Invitations.tsx`, `InvitationsInbox.tsx`, and `Join.tsx` to `/api/v1/groups/:groupId/invitations*` and `/api/v1/invitations/:code*` via `client/src/services/api/invitationService.ts`)_
- [x] **[Mahi]** Integrate draw endpoints with frontend. _(Wired `client/src/services/api/drawService.ts`, `useGroupStore.executeDraw`, and `Draw.tsx` to `/api/v1/draws/*`)_
- [x] **[Mahi]** Integrate assignment endpoints with frontend. _(Wired `client/src/services/api/assignmentService.ts`, `Assignment.tsx`, and `Dashboard.tsx` to `/api/v1/draws/groups/:groupId/my-assignment*` and `/api/v1/draws/my-assignments`)_
- [x] **[Keri]** Integrate chat with frontend. _(Installed `socket.io-client`, created `client/src/services/api/chatService.ts`, `client/src/services/api/preferencesService.ts`, updated `useChatStore`, `Chat.tsx`, `GiftPreferencesForm.tsx`, and `Assignment.tsx` to connect `/api/v1/chat/*` and `/api/v1/preferences/*` with anonymous privacy enforcement & mock fallback)_
- [x] **[Keri]** Integrate notifications with frontend. _(Created `client/src/services/api/notificationService.ts` and updated `useNotificationStore` & `AppLayout.tsx` to sync `/api/v1/notifications/*`)_
- [x] **[Keri]** Integrate payment endpoints with frontend. _(Created `client/src/services/api/paymentService.ts`, updated group `Payments.tsx`, `CreateGroup.tsx`, `GroupSettings.tsx`, and `groupService.ts` to Telebirr, added `/register/payment` 30 ETB Telebirr submission/resume page, and built the standalone Admin Portal in `secret_santa/admin/` + `/api/v1/payments/admin/overview`)_
- [x] **[Keri]** Verify Socket.IO integration. _(Added `client/src/services/api/socketClient.ts`, configured Vite `/socket.io` WebSocket proxy in `client/vite.config.ts`, wired JWT handshake auth, `chat:join`/`chat:send`/`chat:read`/`chat:typing`, and automatic socket teardown on logout)_

### Final testing and security

- [x] **[Meazi]** Complete unit testing. _(Added Zod validator & Phase 3 service unit tests in `tests/phase3-unit-integration.test.ts`)_
- [x] **[Meazi]** Complete integration testing. _(Added end-to-end Phase 3 lifecycle integration tests in `tests/phase3-unit-integration.test.ts`)_
- [x] **[Meazi]** Complete API testing. _(Verified across `tests/group.test.ts`, `tests/participant.test.ts`, `tests/import.test.ts`, `tests/invitation.test.ts`, and `tests/phase3-unit-integration.test.ts`)_
- [x] **[Meazi]** Test database constraints. _(Verified `P2002` uniqueness on `GroupMembership`, `Participant`, and `Invitation.code` in `tests/phase3-unit-integration.test.ts`)_
- [x] **[Mahi]** Test authentication security. _(Added `Phase 6 — Authentication Security Hardening` in `tests/auth.test.ts`: `alg:none`/tampered JWT rejection, CSRF Origin/Referer/double-submit enforcement, HttpOnly/`path=/` cookie flags, zero hash leakage, mass-assignment rejection, cross-user `logout-all` isolation)_
- [x] **[Meazi]** Test authorization. _(Verified 401/403 role & membership enforcement across group, participant, import, and invitation endpoints in `tests/security.test.ts`)_
- [x] **[Meazi]** Test IDOR protection. _(Verified cross-group isolation on private groups, participants, and invitations in `tests/security.test.ts`)_
- [x] **[Mahi]** Test assignment privacy. _(Added privacy fortress test in `tests/draw.test.ts`: non-leakage on group draw status & history, unrevealed & future-locked getter masking, omitted giver identity, admin restriction, outsider IDOR rejection)_
- [x] **[Keri]** Test anonymous chat privacy.
- [x] **[Meazi]** Test file upload security. _(Verified wrong MIME type, oversized >5 MB, wrong field name, missing file, and empty CSV rejection in `tests/security.test.ts`)_
- [x] **[Meazi]** Test rate limiting. _(Verified `createAuthRateLimiter` 429 standard JSON envelope & threshold enforcement in `tests/security.test.ts`)_
- [x] **[Meazi]** Test input validation. _(Verified boundary, date ordering, negative fee, invalid currency, oversized description, and SQLi string handling in `tests/security.test.ts`)_
- [x] **[Meazi]** Perform load testing. _(Added concurrency bursts, 200-row bulk import benchmark, and race-condition acceptance tests in `tests/load.test.ts`)_
- [x] **[Keri]** Fix identified bugs. _(Auto-ensured `UNPAID` group payment records for active participants in paid groups via `PrismaPaymentRepository.ensureRecordsForGroup`, normalized comma-separated & trailing-slash CORS origins with 403 `AppError` handling in `src/utils/cors.ts`, and allowed `X-Registration-Token` CORS header)_
- [x] **[Keri]** Complete final backend review. _(Audited Express 5 app, Socket.IO CORS & auth parity, cross-site `SameSite=None` cookie setup, error redaction, Swagger/Postman specs, and verified all 18 test files / 200 tests, typecheck, lint, server build, and client Vite PWA build)_

### Deployment

- [x] **[Keri]** Configure production environment.
- [ ] **[Keri]** Configure production Supabase connection.
- [x] **[Keri]** Configure production environment variables.
- [ ] **[Keri]** Configure database migrations.
- [ ] **[Keri]** Deploy backend.
- [ ] **[Keri]** Configure HTTPS.
- [x] **[Keri]** Configure production CORS.
- [x] **[Keri]** Configure logging.
- [ ] **[Keri]** Configure error monitoring.
- [ ] **[Keri]** Configure database backups.
- [ ] **[Keri]** Verify production endpoints.
- [x] **[Keri]** Complete deployment documentation.

---

## CURRENT STATUS

- **Current phase:** Phases 1, 2, 3, 4 & 5 Complete; Phase 6 Codebase & Full-Stack Frontend-Backend Integration Complete (only live Supabase/hosting deployment steps remain)
- **Completed phases:** 5/6 (Phase 1: 44/44, Phase 2: 28/28, Phase 3: 51/51, Phase 4: 28/28, Phase 5: 30/30, Phase 6: 45/52 checklist items — all codebase/integration/QA tasks complete)
- **Overall status:** Codebase Complete & Verified (226 / 233 checklist tasks completed: Mahi 105, Meazi 64, Keri 57; 7 remaining: Keri 7 live deployment/ops items; `18 / 18` server test files / `201 / 201` tests passing locally with `mock-prisma.ts`; `prisma validate`, `server` typecheck/lint/build, `client` typecheck/Vite build, and standalone `admin` typecheck/Vite build passing)
- **Last updated:** 2026-12-20

## BLOCKERS

- **Live Supabase Migration Apply:** Run `npx prisma migrate deploy` (or `npx prisma migrate dev`) in `secret_santa/server` against your active Supabase connection so Phase 5 and Phase 6 (`20261216193000_switch_to_manual_telebirr_payments`) tables and columns are applied to PostgreSQL.
- **Administrator Telebirr Config:** Set your live `TELEBIRR_ACCOUNT_NUMBER` and `TELEBIRR_ACCOUNT_NAME` in `server/.env` before collecting real 30 ETB transfers.

## ARCHITECTURAL DECISIONS

1. **ESM + TypeScript `NodeNext` (`type: "module"`):** Configured `server/package.json` as ESM and `tsconfig.json` with `module: "NodeNext"` and `moduleResolution: "NodeNext"`, aligning with Node.js v26, `tsx`, Vitest, and Prisma 7's generated ESM client.
2. **TypeScript `^5.9.3` instead of TypeScript 7.x:** Pinned TypeScript 5.9.x because `typescript-eslint` (`8.75.0`) currently declares peer compatibility for `typescript >=4.8.4 <6.1.0`.
3. **Prisma 7 (`7.10.1`) with `prisma.config.ts` and `@prisma/adapter-pg`:**
   - Removed `url`/`directUrl` from `prisma/schema.prisma` per Prisma 7 conventions.
   - Configured `prisma.config.ts` to read `DIRECT_URL` (port `5432`) for CLI operations and migrations so advisory locks bypass Supabase's pooler.
   - Configured `src/config/database.ts` to initialize a singleton `PrismaClient` using `@prisma/adapter-pg` and `DATABASE_URL` (port `6543` pooled connection) at runtime, with `connectDatabase()`, `disconnectDatabase()`, and `checkDatabaseConnection()`.
   - Generated Prisma Client to `src/generated/prisma` (excluded from Git via `.gitignore`) so TypeScript compiles it cleanly into `dist/generated/prisma`.
4. **Express 5 Application/Server Separation:** Separated `src/app.ts` (`createApp` + `app`) from `src/server.ts` (env validation, database connection, HTTP server startup, and `SIGINT`/`SIGTERM` graceful shutdown) so Supertest can exercise the Express app without binding a port or requiring a live database.
5. **Security & Error Handling:** Configured Helmet, CORS restricted to `FRONTEND_URL`, `1mb` JSON/URL-encoded body size limits, Zod env validation that rejects placeholder database URLs, and centralized error handling that maps `AppError`, `ZodError`, malformed JSON, and Prisma errors while redacting connection strings and suppressing stack traces in production.
6. **Merge-Friendly Vertical Slice Division (Mahi / Meazi / Keri):** Remaining tasks are divided by self-contained domain modules so each developer works in dedicated route/controller/service/validator/test files with minimal shared-file overlap.
7. **Phase 2 Authentication & Token Security:**
   - **Email-verification policy (`REQUIRE_EMAIL_VERIFICATION=true`):** Unverified accounts are rejected at login (`403`) only after password verification succeeds, preventing account enumeration.
   - **HTTP-only Refresh Cookies + Double-Submit CSRF:** Refresh tokens are delivered via `HttpOnly` `refresh_token` cookies scoped to `/api/v1/auth` alongside a readable `csrf_token` cookie; `/refresh` and `/logout` verify `Origin`/`Referer` against `FRONTEND_URL` and validate `X-CSRF-Token` via `crypto.timingSafeEqual`.
   - **Hashed Token Storage & Reuse Detection:** Refresh, email-verification, and password-reset tokens are generated with `crypto.randomBytes` and stored strictly as SHA-256 hashes; refresh rotation uses atomic `updateMany(..., where: { revokedAt: null })` and revokes all active user sessions if a revoked token is replayed.
   - **Reusable Email Provider Interface:** `EmailService` uses Nodemailer SMTP in production (`EMAIL_PROVIDER=smtp`), Brevo HTTPS API (`EMAIL_PROVIDER=brevo`), and a non-token-logging `DevConsoleEmailProvider` in development (`delivered: false`, never claiming fake delivery).
8. **Phase 4 Weighted Bipartite Matching, Privacy & Phase 3 Decoupling:**
   - **Matching Engine (`src/services/matching.service.ts`):** Uses Fisher-Yates pre-shuffling + $O(N^3)$ Hungarian minimum-cost matching with sub-tier random tie-breaking so self-assignments are forbidden, `male<->female` pairs are maximized mathematically, same-gender pairs act as configurable fallback, and `non_binary`/`other`/`undisclosed` are weighted neutrally without binary assumptions.
   - **Database Uniqueness & Transactional Persistence:** `Draw.groupId` is unique to prevent duplicate/concurrent draws, and `Assignment` enforces `@@unique([drawId, giverParticipantId])` and `@@unique([drawId, recipientParticipantId])` inside `prisma.$transaction`.
   - **Strict Assignment Privacy & Reveal Timing:** No endpoint lists all assignments (even for group admins). Personal retrieval (`GET /my-assignment`) filters strictly by `giverUserId = req.user.id` and withholds recipient details until `revealAt` has passed and `POST /my-assignment/reveal` is executed.
   - **Phase 3 Merge Boundary (`DrawContextProvider`):** Phase 4 decouples `Group`/`Participant` lookups via `DrawContextProvider` (`src/services/draw-context.service.ts`) so Phase 4 models and migrations live cleanly in Supabase before Meazi merges Phase 3.
9. **Phase 6 Frontend Integration (`client/` Auth, Draw & Assignment):**
   - **Cookie & CSRF Compatibility (`server/src/utils/cookies.ts` & `client/vite.config.ts`):** Kept `refresh_token` `HttpOnly` on `path: "/api/v1/auth"` and moved the readable `csrf_token` cookie to `path: "/"` so browser SPA routes can read it via `document.cookie` and send `X-CSRF-Token`, alongside a `/api` Vite dev proxy to `http://localhost:5000`.
   - **In-Memory JWT + Single-Flight 401 Refresh (`client/src/services/api/apiClient.ts`):** Access tokens stay in memory (never `localStorage`), with automatic single-flight `/auth/refresh` recovery and mock-service fallback for non-UUID legacy mock groups until Meazi integrates `groups` endpoints.
