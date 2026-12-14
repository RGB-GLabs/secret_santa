# Secret Santa PWA — Task Breakdown (Keri & Meazi)

**Scope:** Frontend only (`secret_santa/client`)  
**Format:** `[X]` = Done · `[ ]` = Not Done · Every task (`T1`–`T29`) belongs to **one person only**.  
**Workflow:** Work one phase at a time; update `progress.md` and `tasks.md` together after completing each task.

---

## Keri's Tasks (`16` tasks: `16` done, `0` remaining)

### Part 0 & Phase 1 (Keri)
- [X] **T1 — Keri — 9 Dec:** Initialize Vite + React 18 + TypeScript + Tailwind CSS 4 + core dependencies in `secret_santa/client`
- [X] **T3 — Keri — 9 Dec:** Build layouts (`AppLayout`, `AuthLayout`, `Navbar`, `Footer`, `Logo`) and base UI component library (`Button`, `Input`, `PasswordInput`, `Select`, `Checkbox`, `Toggle`, `Card`, `Badge`, `Modal`, `ConfirmDialog`, `Toast`, `Spinner`, `StatCard`, `PageHeader`, `EmptyState`, `Countdown`, `Accordion`, `FormError`)
- [X] **T8 — Keri — 9 Dec:** Build Authentication pages (`Login`, `Register`, `ForgotPassword`, `ResetPassword`, `VerifyEmail`) with frontend validation
- [X] **T9 — Keri — 9 Dec:** Implement mock auth service (`authService.ts`), Zustand `authStore.ts` persistence, and route guards (`RequireAuth`, `RedirectIfAuthenticated`)
- [X] **T4 — Keri — 13 Dec:** Install remaining packages (`react-hook-form`, `zod`, `@hookform/resolvers`, `date-fns`, `vite-plugin-pwa`) and add `.env.example` + `public/logo.svg`
- [X] **T5 — Keri — 13 Dec:** Build remaining UI primitives: `src/components/ui/Dropdown.tsx`, `src/components/ui/Tabs.tsx`, and `src/components/ui/Skeleton.tsx`

### Phase 2 Stabilization (Keri)
- [X] **T13 — Keri — 13 Dec:** Fix TypeScript error in `src/pages/Join.tsx` (`invitationService` import mismatch)
- [X] **T14 — Keri — 13 Dec:** Wire `/groups`, `/groups/create`, `/groups/:groupId` (overview, `participants`, `invitations`, `settings`), and `/join/:invitationCode?` routes in `src/App.tsx`; remove `src/pages/protected/Groups.tsx` placeholder

### Phase 3 (Keri)
- [X] **T16 — Keri — 13 Dec:** Create `src/types/assignment.ts` and implement mock weighted bipartite matching engine (`src/services/mock/assignmentService.ts`) enforcing no self-assignment, 1-to-1 matching, cross-gender priority, same-gender fallback, tie randomization, and `localStorage` persistence (verified with equal and unequal gender datasets)
- [X] **T17 — Keri — 13 Dec:** Add **Draw** tab to `GroupTabs.tsx` and build `src/pages/groups/Draw.tsx` (eligibility stats, gender distribution, readiness warnings, matching policy config, Draw Confirmation with irreversibility warning + processing animation + confetti + notification trigger, and Draw History)

### Phase 4 (Keri)
- [X] **T21 — Keri — 13 Dec:** Create `src/types/notification.ts`, `src/services/mock/notificationService.ts`, `src/stores/notificationStore.ts`, replace `src/pages/protected/Notifications.tsx` with full Notification Center (read/unread, mark all read, filters), and add Navbar bell dropdown
- [X] **T22 — Keri — 13 Dec:** Audit all Phase 3 & 4 services and UI views to enforce anonymous identity rules (recipient sees `"Your Secret Santa"` only — never giver's real name, ID, gender, or account info)

### Phase 5 (Keri)
- [X] **T24 — Keri — 13 Dec:** Replace `src/pages/protected/Profile.tsx` with full Profile Management (name, email, avatar preview, phone, gender, password change UI, logout) and Settings views (account, notification preferences, privacy, PWA installation guide)
- [X] **T25 — Keri — 13 Dec:** Implement PWA support (`public/icons/icon-192.png`, `public/icons/icon-512.png`, `vite-plugin-pwa` manifest & service worker in `vite.config.ts`, offline fallback page, install prompt, and mobile app navigation polish)

### Phase 6 (Keri)
- [X] **T26 — Keri — 13 Dec:** Create `src/services/api/apiClient.ts`, formalize TypeScript service interfaces in `src/services/contracts.ts` (`AuthServiceContract`, `GroupServiceContract`, `ParticipantServiceContract`, `InvitationServiceContract`, `AssignmentServiceContract`, `NotificationServiceContract`, `PreferencesServiceContract`, `ChatServiceContract`, `PaymentServiceContract`), and audit `localStorage` persistence + service-layer isolation
- [X] **T29 — Keri — 13 Dec:** Run final `npm run typecheck`, `npm run build`, PWA manifest/SW build check, and end-to-end service verification

---

## Meazi's Tasks (`13` tasks: `13` done, `0` remaining)

### Part 0 & Phase 1 (Meazi)
- [X] **T2 — Meazi — 9 Dec:** Configure design system tokens (`#922F3E` wine, `#315C49` forest, `#F6F2EA` cream, `#E7D8C6` beige, `#252923` charcoal) and typography (`Fraunces`, `Inter`) in `src/index.css`
- [X] **T7 — Meazi — 9 Dec:** Build public Landing page (`Hero`, `HowItWorks`, `Features`, `AnonymousMessaging`, `Faq`, `FinalCta`), `PrivacyPolicy`, `TermsOfService`, and `NotFound`
- [X] **T6 — Meazi — 13 Dec:** Build remaining UI primitives: `src/components/ui/Avatar.tsx` and `src/components/ui/Table.tsx`

### Phase 2 Stabilization (Meazi)
- [X] **T10 — Meazi — 9 Dec:** Create group, participant, invitation & activity types, mock services (`groupService.ts`, `participantService.ts`, `invitationService.ts`, `seed.ts`), and `groupStore.ts`
- [X] **T11 — Meazi — 9 Dec:** Create initial Phase 2 pages & components (`Dashboard.tsx`, `CreateGroup.tsx`, `GroupDetail.tsx`, `GroupSettings.tsx`, `Participants.tsx`, `BulkUpload.tsx`, `Invitations.tsx`, `Join.tsx`)
- [X] **T12 — Meazi — 13 Dec:** Fix TypeScript errors in `src/pages/groups/Invitations.tsx` (remove unused `Badge` import on line 17; pass `groupId` in `createInvitation` on line 102)
- [X] **T15 — Meazi — 13 Dec:** Verify Dashboard states, 4-step Group Creation wizard (ETB budget, schedule, Payo 50 ETB default, review), Participant search/filters, CSV/XLSX Bulk Upload (template, duplicates, row error editing), and Invitations; confirm `typecheck` + `build` green

### Phase 3 (Meazi)
- [X] **T18 — Meazi — 13 Dec:** Seed mock draw/assignment records in `src/services/mock/seed.ts` (`grp-winter-004`) and build "My Secret Santa Assignment" page (`src/pages/groups/Assignment.tsx` with pre-reveal mystery card + countdown, gift-box reveal animation + confetti, post-reveal recipient/gender/preferences/budget/exchange date + chat CTA, without exposing full assignment list to ordinary participants)

### Phase 4 (Meazi)
- [X] **T19 — Meazi — 13 Dec:** Create `src/types/preferences.ts`, `src/services/mock/preferencesService.ts`, and `GiftPreferencesForm.tsx` UI (colors, hobbies, categories, wish list, avoid list, dietary/other notes — visible only to assigned gift giver)
- [X] **T20 — Meazi — 13 Dec:** Create `src/types/message.ts`, `src/services/mock/chatService.ts`, `src/stores/chatStore.ts`, and Anonymous Chat UI (`src/pages/chat/Chat.tsx` + routes, `"Your Secret Santa"` header, two-way simulated replies, typing indicator, suggested questions, auto-scroll, unread counter, notification trigger)

### Phase 5 (Meazi)
- [X] **T23 — Meazi — 13 Dec:** Create `src/types/payment.ts`, `src/services/mock/paymentService.ts`, Participant Payment flow (Payo instructions, tx reference, receipt upload, statuses), **Payments** tab in `GroupTabs.tsx`, and Admin Payment Dashboard (`src/pages/groups/Payments.tsx` summary cards, table, receipt preview, approve/reject with reason, linked to draw eligibility)

### Phase 6 (Meazi)
- [X] **T27 — Meazi — 13 Dec:** Execute and verify end-to-end test scenarios (register, login, create group, add participant, bulk import, duplicate error, join group, generate draw, complete draw, reveal assignment, send chat message, submit payment, approve payment, storage persistence)
- [X] **T28 — Meazi — 13 Dec:** Audit mobile/tablet/desktop responsive layouts, empty/loading/error states, form validation, keyboard navigation/accessibility, and final UI consistency
