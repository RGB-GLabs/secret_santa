# SECRET SANTA BACKEND — DEVELOPMENT PROGRESS

- **Project name:** Secret Santa Web Application — Backend API
- **Backend location:** `server/`
- **Database:** Supabase PostgreSQL
- **ORM:** Prisma (`7.10.1` with `@prisma/adapter-pg` and `prisma.config.ts`)
- **Backend stack:** Node.js, Express 5, TypeScript, Prisma, Zod, Helmet, CORS, Morgan, Vitest, Supertest, ESLint, Prettier, tsx
- **Current phase:** Phase 1 — Backend Foundation (42 / 44 tasks completed by Mahi; 2 tasks remaining)
- **Overall project completion status:** 42 / 233 tasks completed (18.0%) — Phase 1: 42 / 44 completed (by Mahi); Phases 2–6: 0 / 189 completed
- **Remaining work:** 191 tasks divided equally across **Mahi** (63), **Meazi** (64), and **Keri** (64)

---

## TEAM WORKLOAD & MERGE-FRIENDLY OWNERSHIP PLAN

To minimize Git merge conflicts when merging everyone's branches back to `main`, each developer owns **complete vertical slices** (dedicated route, controller, service, validator, and test files) rather than sharing files inside a feature:

| Developer | Completed    | Remaining | Owned Domains & Phases                                                                                                                                              | Exclusive Module Files (`server/src/` & `server/tests/`)                                                                                                                                                                                                           |
| --------- | ------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Mahi**  | 42 (Phase 1) | **63**    | Phase 1 wrap-up (2), Phase 2 Auth & Users (28), Phase 4 Draw & Matching (28), Phase 6 Auth/Draw/Assignment Integration & Security (5)                               | `auth.*`, `user.*`, `draw.*`, `matching.*`, `assignment.*`, `email.service.ts`, `middleware/auth.middleware.ts`, `tests/auth.test.ts`, `tests/matching.test.ts`, `tests/draw.test.ts`                                                                              |
| **Meazi** | 0            | **64**    | Phase 3 Groups, Participants, Bulk Imports & Invitations (51), Phase 6 Group/Participant/Invitation Integration & QA/Security Sweep (13)                            | `group.*`, `participant.*`, `import.*`, `invitation.*`, `middleware/upload.middleware.ts`, `middleware/rate-limit.middleware.ts`, `tests/group.test.ts`, `tests/participant.test.ts`, `tests/import.test.ts`, `tests/invitation.test.ts`, `tests/security.test.ts` |
| **Keri**  | 0            | **64**    | Phase 5 Anonymous Chat, Gift Preferences & Notifications (30), Phase 6 Payments, API Docs/Swagger, Chat/Notif/Payment Integration, Privacy Review & Deployment (34) | `src/sockets/*`, `chat.*`, `preference.*`, `notification.*`, `payment.*`, `docs/swagger.ts`, `tests/chat.test.ts`, `tests/preference.test.ts`, `tests/notification.test.ts`, `tests/payment.test.ts`                                                               |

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

## TEAM WORKLOAD & MERGE-FRIENDLY OWNERSHIP PLAN

To minimize Git merge conflicts when merging everyone's branches back to `main`, each developer owns **complete vertical slices** (dedicated route, controller, service, validator, and test files) rather than sharing files inside a feature:

| Developer | Completed | Remaining | Owned Domains & Phases | Exclusive Module Files (`server/src/` & `server/tests/`) |
|---|---|---|---|---|
| **Mahi** | 42 (Phase 1) | **63** | Phase 1 wrap-up (2), Phase 2 Auth & Users (28), Phase 4 Draw & Matching (28), Phase 6 Auth/Draw/Assignment Integration & Security (5) | `auth.*`, `user.*`, `draw.*`, `matching.*`, `assignment.*`, `email.service.ts`, `middleware/auth.middleware.ts`, `tests/auth.test.ts`, `tests/matching.test.ts`, `tests/draw.test.ts` |
| **Meazi** | 0 | **64** | Phase 3 Groups, Participants, Bulk Imports & Invitations (51), Phase 6 Group/Participant/Invitation Integration & QA/Security Sweep (13) | `group.*`, `participant.*`, `import.*`, `invitation.*`, `middleware/upload.middleware.ts`, `middleware/rate-limit.middleware.ts`, `tests/group.test.ts`, `tests/participant.test.ts`, `tests/import.test.ts`, `tests/invitation.test.ts`, `tests/security.test.ts` |
| **Keri** | 0 | **64** | Phase 5 Anonymous Chat, Gift Preferences & Notifications (30), Phase 6 Payments, API Docs/Swagger, Chat/Notif/Payment Integration, Privacy Review & Deployment (34) | `src/sockets/*`, `chat.*`, `preference.*`, `notification.*`, `payment.*`, `docs/swagger.ts`, `tests/chat.test.ts`, `tests/preference.test.ts`, `tests/notification.test.ts`, `tests/payment.test.ts` |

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
- [ ] **[Mahi]** Create initial database migration.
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
- [ ] **[Mahi]** Complete Phase 1 review.

---

## PHASE 2 — AUTHENTICATION AND USER MANAGEMENT

### User registration and authentication

- [ ] **[Mahi]** Design User database model.
- [ ] **[Mahi]** Implement user registration.
- [ ] **[Mahi]** Validate registration data.
- [ ] **[Mahi]** Implement email uniqueness validation.
- [ ] **[Mahi]** Implement password hashing using bcrypt.
- [ ] **[Mahi]** Implement user login.
- [ ] **[Mahi]** Implement credential verification.
- [ ] **[Mahi]** Implement JWT access tokens.
- [ ] **[Mahi]** Implement refresh token management.
- [ ] **[Mahi]** Implement token rotation and revocation.
- [ ] **[Mahi]** Implement logout.
- [ ] **[Mahi]** Implement authentication middleware.

### Email verification and password recovery

- [ ] **[Mahi]** Configure email service provider.
- [ ] **[Mahi]** Implement verification token generation.
- [ ] **[Mahi]** Implement verification email.
- [ ] **[Mahi]** Implement email verification endpoint.
- [ ] **[Mahi]** Implement token expiration.
- [ ] **[Mahi]** Implement forgot password.
- [ ] **[Mahi]** Implement password reset.
- [ ] **[Mahi]** Implement secure reset token handling.

### User profiles and permissions

- [ ] **[Mahi]** Implement current user endpoint.
- [ ] **[Mahi]** Implement profile updates.
- [ ] **[Mahi]** Implement password changes.
- [ ] **[Mahi]** Implement profile picture support if required.
- [ ] **[Mahi]** Implement user roles.
- [ ] **[Mahi]** Implement authorization middleware.
- [ ] **[Mahi]** Test authentication and authorization.
- [ ] **[Mahi]** Complete Phase 2 review.

---

## PHASE 3 — GROUPS, PARTICIPANTS AND INVITATIONS

### Database and group management

- [ ] **[Meazi]** Design Group database model.
- [ ] **[Meazi]** Design GroupMembership database model.
- [ ] **[Meazi]** Implement group creation.
- [ ] **[Meazi]** Implement group retrieval.
- [ ] **[Meazi]** Implement user's group listing.
- [ ] **[Meazi]** Implement group updates.
- [ ] **[Meazi]** Implement group deletion or archiving.
- [ ] **[Meazi]** Implement group settings.
- [ ] **[Meazi]** Implement group administrator permissions.
- [ ] **[Meazi]** Implement group statuses.
- [ ] **[Meazi]** Implement group dates and deadlines.
- [ ] **[Meazi]** Implement gift budget configuration.
- [ ] **[Meazi]** Implement participation fee configuration.
- [ ] **[Meazi]** Implement group visibility.

### Participant management

- [ ] **[Meazi]** Design Participant database model.
- [ ] **[Meazi]** Implement participant registration.
- [ ] **[Meazi]** Implement individual participant creation.
- [ ] **[Meazi]** Implement participant updates.
- [ ] **[Meazi]** Implement participant removal.
- [ ] **[Meazi]** Implement participant listing.
- [ ] **[Meazi]** Implement participant search.
- [ ] **[Meazi]** Implement participant filtering.
- [ ] **[Meazi]** Implement participant sorting.
- [ ] **[Meazi]** Validate unique participant IDs per group.
- [ ] **[Meazi]** Implement registration status.
- [ ] **[Meazi]** Implement payment status.

### Bulk imports

- [ ] **[Meazi]** Implement CSV upload.
- [ ] **[Meazi]** Implement Excel upload.
- [ ] **[Meazi]** Validate uploaded file type.
- [ ] **[Meazi]** Validate uploaded file size.
- [ ] **[Meazi]** Parse uploaded files.
- [ ] **[Meazi]** Validate required columns.
- [ ] **[Meazi]** Validate participant records.
- [ ] **[Meazi]** Detect duplicates within uploaded files.
- [ ] **[Meazi]** Detect duplicates in existing groups.
- [ ] **[Meazi]** Return import preview.
- [ ] **[Meazi]** Implement confirmed bulk import.
- [ ] **[Meazi]** Return import summary.

### Invitations

- [ ] **[Meazi]** Design Invitation database model.
- [ ] **[Meazi]** Generate unique invitation codes.
- [ ] **[Meazi]** Generate invitation links.
- [ ] **[Meazi]** Implement invitation creation.
- [ ] **[Meazi]** Implement invitation listing.
- [ ] **[Meazi]** Implement invitation validation.
- [ ] **[Meazi]** Implement invitation acceptance.
- [ ] **[Meazi]** Implement invitation decline.
- [ ] **[Meazi]** Implement invitation revocation.
- [ ] **[Meazi]** Implement invitation expiration.
- [ ] **[Meazi]** Prevent duplicate memberships.
- [ ] **[Meazi]** Test invitation permissions.
- [ ] **[Meazi]** Complete Phase 3 review.

---

## PHASE 4 — SECRET SANTA DRAW AND ASSIGNMENTS

### Draw management

- [ ] **[Mahi]** Design Draw database model.
- [ ] **[Mahi]** Design Assignment database model.
- [ ] **[Mahi]** Implement draw eligibility validation.
- [ ] **[Mahi]** Validate administrator permissions.
- [ ] **[Mahi]** Validate registration status.
- [ ] **[Mahi]** Validate minimum participant count.
- [ ] **[Mahi]** Prevent duplicate draw execution.

### Matching algorithm

- [ ] **[Mahi]** Implement randomized matching algorithm.
- [ ] **[Mahi]** Prevent self-assignment.
- [ ] **[Mahi]** Ensure every participant gives exactly once.
- [ ] **[Mahi]** Ensure every participant receives exactly once.
- [ ] **[Mahi]** Maximize male/female cross-gender matches where mathematically possible.
- [ ] **[Mahi]** Support same-gender matches when necessary.
- [ ] **[Mahi]** Handle non-binary and undisclosed gender categories without assumptions.
- [ ] **[Mahi]** Implement randomized tie-breaking.
- [ ] **[Mahi]** Write algorithm unit tests.
- [ ] **[Mahi]** Test edge cases and impossible configurations.

### Assignment storage and privacy

- [ ] **[Mahi]** Persist assignments transactionally.
- [ ] **[Mahi]** Enforce unique giver per draw.
- [ ] **[Mahi]** Enforce unique recipient per draw.
- [ ] **[Mahi]** Implement draw completion status.
- [ ] **[Mahi]** Implement personal assignment retrieval.
- [ ] **[Mahi]** Prevent participants from retrieving other assignments.
- [ ] **[Mahi]** Prevent general endpoints from exposing assignments.
- [ ] **[Mahi]** Restrict administrative assignment access.
- [ ] **[Mahi]** Implement assignment reveal timing.
- [ ] **[Mahi]** Implement draw history.
- [ ] **[Mahi]** Complete Phase 4 review.

---

## PHASE 5 — ANONYMOUS CHAT AND NOTIFICATIONS

### Anonymous chat

- [ ] **[Keri]** Design Conversation database model.
- [ ] **[Keri]** Design Message database model.
- [ ] **[Keri]** Configure Socket.IO.
- [ ] **[Keri]** Implement authenticated socket connections.
- [ ] **[Keri]** Implement conversation authorization.
- [ ] **[Keri]** Implement message sending.
- [ ] **[Keri]** Implement real-time message delivery.
- [ ] **[Keri]** Persist messages.
- [ ] **[Keri]** Implement message history retrieval.
- [ ] **[Keri]** Implement read status.
- [ ] **[Keri]** Implement unread counts.
- [ ] **[Keri]** Hide giver identity from recipient.
- [ ] **[Keri]** Prevent identity leakage in API and socket responses.
- [ ] **[Keri]** Test unauthorized conversation access.

### Gift preferences

- [ ] **[Keri]** Design GiftPreference database model.
- [ ] **[Keri]** Implement gift preference creation.
- [ ] **[Keri]** Implement gift preference updates.
- [ ] **[Keri]** Implement preference retrieval.
- [ ] **[Keri]** Restrict preference access to assigned Secret Santa.

### Notifications

- [ ] **[Keri]** Design Notification database model.
- [ ] **[Keri]** Implement notification creation.
- [ ] **[Keri]** Implement notification listing.
- [ ] **[Keri]** Implement marking notifications as read.
- [ ] **[Keri]** Implement unread notification count.
- [ ] **[Keri]** Implement group invitation notifications.
- [ ] **[Keri]** Implement draw notifications.
- [ ] **[Keri]** Implement chat notifications.
- [ ] **[Keri]** Implement payment notifications.
- [ ] **[Keri]** Implement email notifications.
- [ ] **[Keri]** Complete Phase 5 review.

---

## PHASE 6 — PAYMENTS, INTEGRATION, TESTING AND DEPLOYMENT

### Payments

- [ ] **[Keri]** Design Payment database model.
- [ ] **[Keri]** Implement payment record creation.
- [ ] **[Keri]** Implement payment submission.
- [ ] **[Keri]** Implement receipt upload.
- [ ] **[Keri]** Implement manual payment verification.
- [ ] **[Keri]** Implement payment approval.
- [ ] **[Keri]** Implement payment rejection.
- [ ] **[Keri]** Implement payment history.
- [ ] **[Keri]** Implement group payment summaries.
- [ ] **[Keri]** Enforce payment authorization.
- [ ] **[Keri]** Prevent unverified payment approval.
- [ ] **[Keri]** Prepare architecture for future payment provider integration.

### Frontend integration

- [ ] **[Keri]** Define API contracts.
- [ ] **[Keri]** Document all endpoints.
- [ ] **[Keri]** Configure Swagger/OpenAPI.
- [ ] **[Mahi]** Integrate authentication endpoints with frontend.
- [ ] **[Meazi]** Integrate group endpoints with frontend.
- [ ] **[Meazi]** Integrate participant endpoints with frontend.
- [ ] **[Meazi]** Integrate invitation endpoints with frontend.
- [ ] **[Mahi]** Integrate draw endpoints with frontend.
- [ ] **[Mahi]** Integrate assignment endpoints with frontend.
- [ ] **[Keri]** Integrate chat with frontend.
- [ ] **[Keri]** Integrate notifications with frontend.
- [ ] **[Keri]** Integrate payment endpoints with frontend.
- [ ] **[Keri]** Verify Socket.IO integration.

### Final testing and security

- [ ] **[Meazi]** Complete unit testing.
- [ ] **[Meazi]** Complete integration testing.
- [ ] **[Meazi]** Complete API testing.
- [ ] **[Meazi]** Test database constraints.
- [ ] **[Mahi]** Test authentication security.
- [ ] **[Meazi]** Test authorization.
- [ ] **[Meazi]** Test IDOR protection.
- [ ] **[Mahi]** Test assignment privacy.
- [ ] **[Keri]** Test anonymous chat privacy.
- [ ] **[Meazi]** Test file upload security.
- [ ] **[Meazi]** Test rate limiting.
- [ ] **[Meazi]** Test input validation.
- [ ] **[Meazi]** Perform load testing.
- [ ] **[Keri]** Fix identified bugs.
- [ ] **[Keri]** Complete final backend review.

### Deployment

- [ ] **[Keri]** Configure production environment.
- [ ] **[Keri]** Configure production Supabase connection.
- [ ] **[Keri]** Configure production environment variables.
- [ ] **[Keri]** Configure database migrations.
- [ ] **[Keri]** Deploy backend.
- [ ] **[Keri]** Configure HTTPS.
- [ ] **[Keri]** Configure production CORS.
- [ ] **[Keri]** Configure logging.
- [ ] **[Keri]** Configure error monitoring.
- [ ] **[Keri]** Configure database backups.
- [ ] **[Keri]** Verify production endpoints.
- [ ] **[Keri]** Complete deployment documentation.

---

## CURRENT STATUS

- **Current phase:** Phase 1 (finishing initial migration & review) -> ready to divide Phases 2–6 across Mahi, Meazi, and Keri
- **Completed phases:** 0/6
- **Overall status:** In progress (42 / 233 tasks completed by Mahi; 191 remaining tasks assigned: Mahi 63, Meazi 64, Keri 64)
- **Last updated:** 2026-12-13

## BLOCKERS

1. **Initial Prisma migration & Phase 1 review pending:** Supabase connection is now configured and verified by Mahi; run `npm run prisma:migrate -- --name init` (or apply alongside Phase 2 `User` model) and complete Phase 1 review before merging Phase 2.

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
6. **Merge-Friendly Vertical Slice Division (Mahi / Meazi / Keri):** Remaining 191 tasks are divided equally (63 / 64 / 64) by self-contained domain modules so each developer works in dedicated route/controller/service/validator/test files with minimal shared-file overlap.
