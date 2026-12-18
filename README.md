# SiteCare — Website Monitoring & Monthly Client Care Reports

SiteCare is a multi-tenant B2B SaaS for freelance web developers and agencies managing 5–50 client websites. It monitors HTTP/HTTPS availability and SSL certificate expiry, tracks maintenance tasks, sends deduplicated alerts via Resend, and generates branded monthly PDF reports with revocable public links.

## Tech Stack
- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 + accessible UI primitives
- **Database & Auth:** Supabase PostgreSQL, Supabase Auth, Row Level Security (RLS)
- **Validation:** Zod
- **Charts & PDF:** Recharts + `@react-pdf/renderer`
- **Email:** Resend
- **Testing:** Vitest

## Plans & Pricing (Middle-Class Friendly)
- **Free:** ₹0 / \$0 (3 websites, 15-minute checks)
- **Starter:** ₹299/mo / \$5/mo (15 websites, 5-minute checks, branded PDFs & public links)
- **Agency:** ₹799/mo / \$15/mo (50 websites, 1-minute checks, custom logo, team access)

## Local Development Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your Supabase URL, anon key, and service-role key:
   ```bash
   cp .env.example .env.local
   ```

3. **Run database migrations**
   Apply `supabase/migrations/0001_initial_schema.sql` in your Supabase SQL Editor (or via Supabase CLI `supabase db push`).
   *(Optional local dev only)* See `supabase/seed.sql` for sample data instructions.

4. **Start the development server**
   ```bash
   npm run dev
   ```

## Background Worker & Scheduling

Checks run on the server via `src/worker/run-checks.ts` (never browser timers):
- **Run manually via CLI:**
  ```bash
  npm run worker:run
  ```
- **Run via Cron / Scheduler:**
  Send an authenticated `POST /api/worker/run` with header:
  `Authorization: Bearer <WORKER_CRON_SECRET>`

## Billing & Payment Provider Abstraction

SiteCare uses a configurable `PAYMENT_PROVIDER` (`local_dev`, `razorpay`, `dodo`, `lemon_squeezy`, `stripe`):
- In non-production (`NODE_ENV !== 'production'`) without live keys, a clearly labeled **Local Dev Billing Simulator** is available on `/dashboard/billing`.
- In production (`NODE_ENV === 'production'`), the simulator is **automatically blocked**.
- Webhook endpoint `/api/billing/webhook` verifies HMAC-SHA256 signatures and enforces idempotency.

## Verification Commands

```bash
npm run typecheck
npm test
npm run lint
npm run build
```

## Deployment
1. Deploy the Next.js app to Vercel (or any Node.js host).
2. Set all required environment variables from `.env.example` (never expose `SUPABASE_SERVICE_ROLE_KEY`).
3. Apply migration 0006 and use a single minute-capable scheduler as described in MONITORING.md.

## Monitoring storage

See STORAGE.md for migration 0007, controlled activation, capacity and rollback.

## Monthly client delivery

See REPORTS.md for migration 0008, branding and optional client email schedules.

## Workspace access

See ACCESS.md for migration 0009, Supabase callback setup, invitations and account recovery.

## Notification management

See [alert operations](NOTIFICATIONS.md) for migration 0010, workspace preferences, delivery history and owner retries.

## Production operations

See [release checks and recovery](OPERATIONS.md) for Phase 8 and migration 0011.
