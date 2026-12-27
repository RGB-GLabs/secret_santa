# Secret Santa — Production Deployment Guide (Frontend + Backend)

This guide covers deploying:

1. **Database:** Supabase PostgreSQL (`prisma migrate deploy` + pooler + backups)
2. **Backend:** Node.js / Express 5 / Socket.IO API (`secret_santa/server`) on Render, Railway, Fly.io, or a VPS
3. **Frontend:** React + Vite PWA (`secret_santa/client`) on Vercel or Netlify

---

## Step 1 — Database Setup (Supabase PostgreSQL)

1. Open your Supabase project → **Project Settings → Database → Connection string**.
2. Copy both connection strings:
   - **Transaction / Session Pooler (port `6543`, `?pgbouncer=true`)** → set as `DATABASE_URL`
   - **Direct Connection (port `5432`)** → set as `DIRECT_URL`
3. From `secret_santa/server` on your machine (outside sandbox / with internet access), apply all Prisma migrations to Supabase:
   ```bash
   cd secret_santa/server
   npx prisma generate
   npx prisma migrate deploy
   ```
   > Why both URLs? `prisma.config.ts` uses `DIRECT_URL` (port `5432`) for migrations so PostgreSQL advisory locks work cleanly, while runtime queries use `DATABASE_URL` (port `6543`).
4. **Enable Backups:** In Supabase Dashboard → **Database → Backups**, verify daily automated backups (and PITR if on a paid plan).

---

## Step 2 — Deploy the Backend (`secret_santa/server`)

Recommended platforms with persistent Node.js + WebSocket support: **Render (Web Service)**, **Railway**, or **Fly.io**.
_(Note: Do NOT deploy Express + Socket.IO to serverless functions like Vercel Functions because Socket.IO requires a long-running Node server.)_

### Service Configuration (Render / Railway)

- **Root Directory:** `secret_santa/server`
- **Build Command:**
  ```bash
  npm ci --ignore-scripts && npx prisma generate && npm run build
  ```
- **Start Command (recommended — applies pending Supabase migrations then boots server):**
  ```bash
  npm run start:migrate
  ```
  *(Or run `npx prisma migrate deploy` manually and use `npm start`.)*
- **Health Check Path:** `/api/v1/health`

### Required Production Environment Variables

Configure these in your Node.js host dashboard (never commit `.env`):

```env
NODE_ENV=production
PORT=5000

# Strict CORS & cookie origins (replace with your deployed Vercel/Netlify frontend + admin URLs, no trailing slash needed)
FRONTEND_URL=https://your-santa-app.vercel.app
APP_URL=https://your-santa-app.vercel.app
ADMIN_URL=https://your-santa-admin.vercel.app
CORS_ORIGINS=https://your-santa-app.vercel.app,https://your-santa-admin.vercel.app
SOCKET_CORS_ORIGIN=https://your-santa-app.vercel.app

# Supabase URLs
DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true
DIRECT_URL=postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres

# Strong 32+ char random secret (e.g. openssl rand -hex 32)
JWT_ACCESS_SECRET=replace-with-a-random-64-char-hex-secret
JWT_ACCESS_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_DAYS=7
BCRYPT_SALT_ROUNDS=12

# Email verification & transactional email (NODE_ENV=production requires 'brevo' or 'smtp')
REQUIRE_EMAIL_VERIFICATION=true
EMAIL_PROVIDER=brevo
EMAIL_FROM=Secret Santa <verified-sender@yourdomain.com>
BREVO_API_KEY=xkeysib-your-brevo-api-v3-key

# Verify.ET 30 ETB Telebirr Registration Payment
REQUIRE_REGISTRATION_PAYMENT=true
REGISTRATION_FEE_ETB=30
REGISTRATION_PENDING_USER_TTL_HOURS=24
TELEBIRR_ACCOUNT_NUMBER=09XXXXXXXX
TELEBIRR_ACCOUNT_NAME="Your Real Name"
VERIFY_ET_API_KEY=your-verify-et-api-key
VERIFY_ET_BASE_URL=https://verify.et
```

> **Frontend API configuration:** The frontend reads its backend URL from Vite environment variables — no API host is committed in source or `vercel.json`. Set `VITE_API_BASE_URL` to the backend `/api/v1` URL (and `VITE_SOCKET_URL` to the backend origin) in Vercel Project Settings → Environment Variables. For local development, copy `client/.env.example` to `client/.env`, keep `VITE_API_BASE_URL=/api/v1`, and set `VITE_API_PROXY_TARGET` to the backend origin so Vite proxies `/api` and `/socket.io` locally with localhost-friendly cookies. Never commit `.env`.
>
> Make sure the backend's `FRONTEND_URL`, `CORS_ORIGINS`, and `SOCKET_CORS_ORIGIN` include the final Vercel URL, otherwise API/socket requests from the deployed frontend will be rejected. Production cookies use `SameSite=None; Secure`; if a browser blocks third-party cookies (notably Safari ITP), serve the API under the same site via a custom domain/proxy.

---

## Step 3 — Deploy the Frontend (`secret_santa/client`)

Deploy `secret_santa/client` as a static SPA on **Vercel** or **Netlify**:

- **Root Directory:** `secret_santa/client`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Routing:** `client/vercel.json` is already included so deep links (`/dashboard`, `/register/payment`, `/admin/payments`, `/groups/:id`) rewrite cleanly to `index.html`.
- **Frontend Environment Variables (Vercel Project Settings → Environment Variables):**
  ```env
  VITE_APP_NAME=Secret Santa
  VITE_API_BASE_URL=https://your-santa-api.onrender.com/api/v1
  VITE_SOCKET_URL=https://your-santa-api.onrender.com
  VITE_USE_MOCK_SERVICES=false
  VITE_DEFAULT_CURRENCY=ETB
  ```
  `VITE_SOCKET_URL` may be omitted when `VITE_API_BASE_URL` is an absolute URL — the socket client derives the backend origin from it automatically.

---

## Step 3B — Deploy Standalone Admin Portal (`secret_santa/admin`)

Deploy `secret_santa/admin` as a **second independent Vercel or Netlify project** (separate URL from the public app):

- **Root Directory:** `secret_santa/admin`
- **Build Command:** `npm run build` (`dist` output; `admin/vercel.json` handles SPA routing)
- **Admin Environment Variables (Vercel Project Settings → Environment Variables):**
  ```env
  VITE_APP_NAME=Secret Santa Admin
  VITE_API_BASE_URL=https://your-santa-api.onrender.com/api/v1
  ```
  For local development, copy `admin/.env.example` to `admin/.env`, keep `VITE_API_BASE_URL=/api/v1`, and set `VITE_API_PROXY_TARGET` to the backend origin.
- Make sure `ADMIN_URL=https://your-santa-admin.vercel.app` is set on your backend (`secret_santa/server`) so CORS, Socket checks, and refresh-token CSRF checks accept requests from the standalone Admin domain.

---

## Step 4 — Admin Setup, Monitoring & Post-Deploy Verification

1. **Promote Admin Account (for read-only payment monitoring):**
   In Supabase SQL Editor (never ship an automated admin-promotion script in production), set your administrator user's role/activation status:

   ```sql
   UPDATE users
   SET role = 'ADMIN',
       is_active = true,
       is_email_verified = true,
       registration_payment_status = 'VERIFIED'
   WHERE email = 'your-admin@example.com';
   ```

   Once signed in as that admin, **`Registration Payments`** (`/admin/payments`) appears in the sidebar as a read-only monitoring view — verification is handled automatically by Verify.ET.

2. **Monitoring & Logging:**
   - Configure **UptimeRobot / Better Stack / Render Health Checks** to ping `GET https://your-santa-api.onrender.com/api/v1/health` every 5 minutes (expects HTTP `200`).
   - Production logs use Morgan `combined` format, `error.middleware.ts` redacts PostgreSQL URLs, and `server.ts` logs uncaught errors before graceful shutdown.

3. **Smoke-Test Checklist After Deployment:**
   - [ ] `GET /api/v1/health` returns `200` (`database: connected`).
   - [ ] Register new user → navigates to `/register/payment` with your real Telebirr account details & 30 ETB instructions.
   - [ ] Submit a Telebirr transaction ID → Verify.ET confirms or rejects it automatically; the result appears in `/admin/payments` for read-only monitoring.
   - [ ] Once Verify.ET confirms the payment → verification email arrives via Brevo/SMTP → user verifies email & logs in.
   - [ ] Create group, add/import participants, run draw, reveal assignment, verify anonymous gift preferences & real-time Socket.IO chat (`wss://`).
   - [ ] Refresh browser across `/dashboard` and `/groups/:id` → refresh-token cookie re-authenticates seamlessly without redirect to `/login`.

## Verify.ET Payment Verification

Set these backend environment variables so Telebirr payments are verified through Verify.ET:

```env
TELEBIRR_ACCOUNT_NUMBER=0900000000
TELEBIRR_ACCOUNT_NAME="Secret Santa Admin"
VERIFY_ET_API_KEY=YOUR_VERIFY_ET_API_KEY
VERIFY_ET_BASE_URL=https://verify.et
VERIFY_ET_WAIT_MS=8000
VERIFY_ET_TIMEOUT_MS=30000
```

`VERIFY_ET_API_KEY` must have `verification:read` and `verification:write` permissions. Never expose it to the browser or admin frontend.

### Email delivery troubleshooting

- If using Brevo's HTTPS API (`EMAIL_PROVIDER=brevo`), `BREVO_API_KEY` must be a Brevo API v3 key (`xkeysib-...`), not an SMTP key (`xsmtpsib-...`).
- Render free web services block outbound SMTP ports `25`, `465`, and `587`. Use `EMAIL_PROVIDER=brevo` with an API v3 key on Render's free tier (or upgrade to a paid instance to use SMTP).
- A Brevo API `401` with `unrecognised IP address` means Brevo's **Settings → Security → Authorized IPs** blocking is active. Authorize your Render service's outbound IP ranges (Render Dashboard → service → **Connect → Outbound**) and your local test IP, or deactivate API IP blocking.
- If using SMTP (`EMAIL_PROVIDER=smtp`), use the SMTP login/password from Brevo under **SMTP & API → SMTP**. Some hosts block outbound port 587; use `SMTP_PORT=465` with `SMTP_SECURE=true` in that case, or switch to `EMAIL_PROVIDER=brevo`.
- `EMAIL_FROM` is always visible to recipients. To avoid exposing a personal address, use a role address on a domain you control (for example `Secret Santa <no-reply@yourdomain.com>`) and authenticate that domain in Brevo (**Senders & Domains → Domains**). A verified Gmail address (or Gmail alias) will still expose the underlying address in many mail clients.
- Transactional emails load the app logo from `${APP_URL}/email-logo.png` (`client/public/email-logo.png`). Make sure `APP_URL` is your public frontend URL so mail clients can load the image.
