# Secret Santa

A modern, elegant Secret Santa web application. Frontend-first build — Phase 1 delivers the public landing page, authentication, mock auth backend, and the application shell for future phases (eventually a PWA).

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # TypeScript project check
npm run build      # production build
npm run preview    # serve the production build
```

## Tech stack

- **React 18 + TypeScript** on Vite
- **React Router v6** — public/protected routing with auth guards
- **Zustand** — authentication and toast stores
- **Tailwind CSS v4** — design tokens (colors, fonts, shadows) defined in `src/index.css`
- **Lucide React** — icons
- **Motion** — animations and transitions
- **Fraunces + Inter** — display and body typography

## Design system

| Token | Value | Usage |
| --- | --- | --- |
| Wine red | `#922F3E` | Primary actions, highlights |
| Forest green | `#315C49` | Positive statuses, secondary accents |
| Cream | `#F6F2EA` | Primary background |
| Beige | `#E7D8C6` | Subtle surfaces and borders |
| Charcoal | `#252923` | Primary text |

## Development test accounts

Two predefined mock accounts are seeded automatically on first load:

| Role | Email | Password |
| --- | --- | --- |
| Regular participant | `emma@example.com` | `password123` |
| Group administrator | `oliver@example.com` | `admin1234` |

You can also register new accounts through the UI (mock-only, no real email is sent).

### Password reset (mock flow)

1. Go to `/forgot-password` and submit the email of a registered account (e.g. `emma@example.com`).
2. The confirmation screen includes a **Continue to reset password** link carrying a mock token.
3. Choose a new password, then sign in with it.

## Architecture

```
src/
  components/
    layout/        # Navbar, Footer, AuthLayout, AppLayout, Logo
    routing/       # RequireAuth / RedirectIfAuthenticated guards
    ui/            # Button, Input, PasswordInput, Checkbox, Card, Badge,
                   # Modal, Toast, Spinner, FormError, Accordion
  data/            # Landing page copy (features, steps, FAQ)
  lib/             # cn() merge helper, email + password validation
  pages/
    landing/       # Hero, HowItWorks, Features, AnonymousMessaging, FinalCta, Faq
    auth/          # Login, Register, ForgotPassword, ResetPassword, VerifyEmail
    protected/     # Groups, Profile, Notifications (Coming Soon placeholders)
    Dashboard, Landing, NotFound, Legal pages
  services/mock/   # authService — localStorage-backed mock backend
  stores/          # authStore, toastStore (Zustand)
  types/           # user.ts domain types
```

### Swapping in a real backend

All data access flows through `src/services/mock/authService.ts`. Replace its
functions with HTTP calls (keeping the same signatures and error semantics via
`AuthError`) and the UI needs no changes.

### Notes on the mock auth

- Sessions persist in `localStorage` ("remember me") or `sessionStorage` (per-tab).
- Passwords are never stored in plaintext — a stand-in hash is kept for the
  mock matcher only. This is a demo, not production authentication.

## Phase 1 scope

Landing page (hero, how it works, features, anonymous messaging showcase, CTA,
FAQ, footer), authentication (register, login, forgot/reset password, email
verification), mock auth with session persistence, protected routing with a
functional dashboard placeholder and coming-soon pages, and a reusable
component library. Group creation, draws, chat, payments, and real backend
integration arrive in later phases.
