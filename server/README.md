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
   DATABASE_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true"
   DIRECT_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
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

## API Endpoints (Phase 1)

- `GET /` — Root API metadata
- `GET /api/v1/health` — Service & real PostgreSQL database health check (`200` when connected, `503` when disconnected)
