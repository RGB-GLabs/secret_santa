# Secret Santa Backend — Deployment & Operations Guide

## 1. Required Production Environment Variables

Configure these variables in your hosting platform (never commit `server/.env`):

- `NODE_ENV=production`
- `PORT=5000` (or platform-assigned `PORT`)
- `FRONTEND_URL=https://your-frontend-domain.com` (strict CORS origin)
- `SOCKET_CORS_ORIGIN=https://your-frontend-domain.com`
- `DATABASE_URL` — Supabase **Transaction/Session Pooler** URL (port `6543`, `?pgbouncer=true`)
- `DIRECT_URL` — Supabase **Direct Connection** URL (port `5432`) for migrations
- `JWT_ACCESS_SECRET` — strong random 32+ byte secret
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` — production email provider
- `REQUIRE_REGISTRATION_PAYMENT=true`, `REGISTRATION_FEE_ETB=30`, `TELEBIRR_ACCOUNT_NUMBER`, `TELEBIRR_ACCOUNT_NAME` — manual Telebirr registration fee configuration

## 2. Database Migrations & Backups

```bash
# Generate Prisma Client
npm run prisma:generate

# Apply migrations in production against DIRECT_URL
npm run prisma:deploy
```

- **Backups:** Enable automated daily Supabase PostgreSQL backups and Point-in-Time Recovery (PITR) in Supabase Dashboard → Project Settings → Database → Backups.

## 3. HTTPS, CORS, Logging & Monitoring

- **HTTPS:** Terminate TLS at the reverse proxy / hosting platform (`app.set("trust proxy", 1)` is enabled in `src/app.ts`).
- **CORS:** Restricted to `FRONTEND_URL` (HTTP) and `SOCKET_CORS_ORIGIN` (Socket.IO).
- **Logging & Redaction:** Morgan logs requests in `combined` format in production; `error.middleware.ts` redacts PostgreSQL URLs and omits stack traces when `NODE_ENV=production`.
- **Health Monitoring:** Point uptime monitors at `GET /api/v1/health` (returns `200` when connected to PostgreSQL, `503` when degraded).

## 4. Direct Node.js Hosting Build & Start

Configure these commands in your Node.js hosting platform (e.g., Render, Railway, Fly.io, VPS):

- **Build command:**
```bash
npm ci && npm run prisma:generate && npm run build
```

- **Pre-start / Release command (migrations):**
```bash
npm run prisma:deploy
```

- **Start command:**
```bash
npm start
```
