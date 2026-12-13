# Progress Tracker — Secret Santa PWA (Frontend)
Update this file after completing each task. Format: `[X] Task N — owner — date.`
Use `[X]` for done tasks and `[ ]` for not done tasks. Every task has one owner (`Keri` or `Meazi`).

## Part 0: Project Initialization and Structure
- [X] T1 Vite + React 18 + TypeScript + Tailwind CSS 4 + core dependencies setup (`secret_santa/client`) — Keri — 9 Dec
- [X] T2 Design system tokens (`#922F3E` wine, `#315C49` forest, `#F6F2EA` cream, `#E7D8C6` beige, `#252923` charcoal) & typography (`Fraunces`, `Inter`) in `src/index.css` — Meazi — 9 Dec
- [X] T3 Core layouts (`AppLayout`, `AuthLayout`, `Navbar`, `Footer`, `Logo`) & base UI library (`Button`, `Input`, `PasswordInput`, `Select`, `Checkbox`, `Toggle`, `Card`, `Badge`, `Modal`, `ConfirmDialog`, `Toast`, `Spinner`, `StatCard`, `PageHeader`, `EmptyState`, `Countdown`, `Accordion`, `FormError`) — Keri — 9 Dec
- [ ] T4 Install remaining dependencies (`react-hook-form`, `zod`, `@hookform/resolvers`, `date-fns`, `vite-plugin-pwa`) + add `.env.example` & `public/logo.svg` — Keri — 13 Dec
- [ ] T5 Build remaining UI primitives (`Dropdown`, `Tabs`, `Skeleton`) — Keri — 13 Dec
- [ ] T6 Build remaining UI primitives (`Avatar`, `Table`) — Meazi — 13 Dec

## Phase 1: Landing Page, Authentication and Application Foundation
- [X] T7 Landing page (`Hero`, `HowItWorks`, `Features`, `AnonymousMessaging`, `Faq`, `FinalCta`) + legal & 404 pages — Meazi — 9 Dec
- [X] T8 Authentication pages (`Login`, `Register`, `ForgotPassword`, `ResetPassword`, `VerifyEmail`) with frontend validation — Keri — 9 Dec
- [X] T9 Mock auth service (`authService.ts`), Zustand `authStore.ts` session persistence & route guards (`RequireAuth`, `RedirectIfAuthenticated`) — Keri — 9 Dec

## Phase 2: Dashboard, Group Creation and Participant Management
- [X] T10 Group, participant, invitation & activity types + mock services (`groupService.ts`, `participantService.ts`, `invitationService.ts`, `seed.ts`) & `groupStore.ts` — Meazi — 9 Dec
- [X] T11 Initial Phase 2 pages & components (`Dashboard.tsx`, `CreateGroup.tsx`, `GroupDetail.tsx`, `GroupSettings.tsx`, `Participants.tsx`, `BulkUpload.tsx`, `Invitations.tsx`, `Join.tsx`) — Meazi — 9 Dec
- [ ] T12 Fix `Invitations.tsx` TypeScript errors (unused `Badge` import, missing `groupId` in `createInvitation`) — Meazi — 13 Dec
- [ ] T13 Fix `Join.tsx` TypeScript error (`invitationService` import mismatch) — Keri — 13 Dec
- [ ] T14 Wire Phase 2 routes (`/groups`, `/groups/create`, `/groups/:groupId/*`, `/join/:invitationCode?`) in `src/App.tsx` & remove `pages/protected/Groups.tsx` placeholder — Keri — 13 Dec
- [ ] T15 Verify Dashboard states, 4-step Group Creation wizard, Participant search/filters, CSV/XLSX Bulk Upload & Invitations (`typecheck` + `build` green) — Meazi — 14 Dec

## Phase 3: Secret Santa Matching, Draw Management and Assignment Reveal
- [ ] T16 Assignment & draw types (`src/types/assignment.ts`) + weighted bipartite mock matching engine (`assignmentService.ts`) with cross-gender priority & `localStorage` persistence — Keri — 14 Dec
- [ ] T17 Draw Management tab & page (`Draw.tsx` + `GroupTabs.tsx`), readiness warnings, matching policy config, Draw Confirmation + confetti & Draw History — Keri — 15 Dec
- [ ] T18 Seed mock draw/assignment data (`seed.ts`) & build Assignment Reveal page (mystery card, countdown, gift-box animation + confetti, post-reveal card without leaking full list) — Meazi — 15 Dec

## Phase 4: Anonymous Chat, Gift Preferences and Notifications
- [ ] T19 Gift Preferences types, mock service (`preferencesService.ts`) & form UI (visible only to assigned gift giver) — Meazi — 16 Dec
- [ ] T20 Anonymous Chat types, `chatService.ts`, `chatStore.ts` & two-way chat UI (`Chat.tsx`, `"Your Secret Santa"` header, simulated replies, typing indicator, suggested questions) — Meazi — 16 Dec
- [ ] T21 Notification types, `notificationService.ts`, `notificationStore.ts`, full Notification Center (`Notifications.tsx`) & Navbar bell dropdown — Keri — 16 Dec
- [ ] T22 Anonymous identity & privacy rules audit across chat, assignment & notification services/UI — Keri — 17 Dec

## Phase 5: Payments, Profile Management and PWA
- [ ] T23 Payment types, `paymentService.ts`, Participant Payment UI (Payo instructions, tx reference, receipt upload, statuses) & Admin Payment Dashboard (`Payments.tsx`, `GroupTabs` tab, approve/reject with reason, draw eligibility link) — Meazi — 17 Dec
- [ ] T24 User Profile page (`Profile.tsx` replacing placeholder) & Settings views (account, notification preferences, privacy, PWA install guide) — Keri — 18 Dec
- [ ] T25 PWA implementation (`vite-plugin-pwa`, manifest, `icon-192.png`, `icon-512.png`, service worker, offline fallback page, install prompt & mobile app navigation polish) — Keri — 18 Dec

## Phase 6: Frontend Integration, Testing and Final Polish
- [ ] T26 Backend integration readiness (`src/services/api/apiClient.ts`, TypeScript service interfaces, zero direct mock manipulation audit & `localStorage` persistence audit) — Keri — 19 Dec
- [ ] T27 Full 15-scenario end-to-end test pass (auth, groups, CSV upload, duplicate error, join, draw, reveal, chat, payments, reload persistence, PWA install) — Meazi — 19 Dec
- [ ] T28 Responsive (mobile/tablet/desktop), empty/loading/error states, accessibility & final UI polish — Meazi — 20 Dec
- [ ] T29 Final `npm run typecheck`, `npm run build` & fresh-clone verification — Keri — 20 Dec

## Notes / blockers
- Last synced: 13 Dec 2026. Baseline tasks T1–T3 and T7–T11 are in the repo (`c4c0d3c8`); active work resumes at T4–T6 (Part 0 gaps) and T12–T15 (Phase 2 stabilization).
- Scope rule: Frontend-only across all 6 phases. Backend (Node.js + Express, PostgreSQL + Prisma, Socket.IO, Payo API) does not start until Phase 6 (T29) is complete.
- `npm run typecheck` (`tsc -b`) currently fails with 3 errors blocking Phase 2 completion:
  1. `src/pages/groups/Invitations.tsx:17` — `'Badge' is declared but its value is never read` (`TS6133`) -> T12 (Meazi).
  2. `src/pages/groups/Invitations.tsx:102` — `createInvitation(group.id, { inviteeName, inviteeEmail })` missing `groupId` in `CreateInvitationInput` (`TS2345`) -> T12 (Meazi).
  3. `src/pages/Join.tsx:19` — `Module '"@/services/mock/invitationService"' has no exported member 'invitationService'` (`TS2305`) -> T13 (Keri).
- `src/App.tsx` currently mounts `pages/protected/Groups.tsx` (`ComingSoon` placeholder) at `/groups` and has no routes yet for `/groups/create`, `/groups/:groupId/*`, or `/join/:invitationCode?` -> T14 (Keri).
- `pages/protected/Notifications.tsx` and `pages/protected/Profile.tsx` remain `ComingSoon` placeholders until T21 (Phase 4) and T24 (Phase 5).
- `client/package.json` currently has React 18.3.1, TypeScript 5.7.2, Vite 6.0.3, Tailwind CSS 4.1.0, React Router 6.28.0, Zustand 5.0.2, Motion 11.15.0, Lucide React 0.469.0, PapaParse 5.7.1, `xlsx` 0.18.5, `clsx`, and `tailwind-merge`. Still missing from Part 0.1: `react-hook-form`, `zod`, `@hookform/resolvers`, `date-fns`, and `vite-plugin-pwa` -> T4 (Keri).
- `GroupTabs.tsx` currently includes Overview, Participants, Invitations, and Settings tabs. Draw tab will be added in T17 (Keri) and Payments tab in T23 (Meazi).
- Seeded mock accounts in `src/services/mock/seed.ts`: regular participant `emma@example.com` (`password123`) and group admin `oliver@example.com` (`admin1234`).
