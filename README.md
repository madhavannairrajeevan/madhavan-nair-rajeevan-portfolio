# Dr. Madhavan Nair Rajeevan — Academic Portfolio & Office CMS

Independent academic and professional portfolio platform, searchable research & publications archive, and self-service Office CMS for **Dr. Madhavan Nair Rajeevan**.

---

## Architecture & Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4
- **Backend / API:** Express (`server.ts`, exported via `api/index.ts` for Vercel Serverless)
- **Database, Auth & Storage:** Supabase (PostgreSQL with `GIN` full-text search & RLS, Supabase Auth + TOTP MFA, `portfolio-public` / `portfolio-private` Storage buckets) with local JSON store fallback for development
- **Transactional Email:** Resend API or SMTP / Amazon SES (`server/email.ts`)
- **Security & Bot Protection:** `HttpOnly; SameSite=Lax` HMAC-signed session cookies, CSRF origin/header validation, RBAC enforcement, distributed rate limiting, and optional Cloudflare Turnstile

---

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables (optional for local preview):**
   ```bash
   cp .env.example .env
   ```
   Without Supabase or email secrets, the app runs using the local JSON store (`data/portfolio-db.json`) and logs outbound notification previews in the dashboard queue.

3. **Run development server:**
   ```bash
   npm run dev
   ```
   Opens the full-stack Vite + Express server (defaults to `http://localhost:3000`).

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start local Vite + Express development server (`tsx server.ts`) |
| `npm run build` | Build production frontend bundle into `dist/` |
| `npm run lint` | Run TypeScript typechecking (`tsc --noEmit`) |
| `npm test` | Run unit and API security integration tests (`tsx --test`) |
| `npm run backup:supabase` | Export Supabase PostgreSQL tables and Storage objects with SHA-256 manifest |
| `npm run clean` | Remove `dist/` and compiled `server.js` artifacts |

---

## Environment Variables

See [`.env.example`](.env.example) for the full template:

- **Domain & Sessions:** `APP_URL`, `CUSTOM_DOMAIN`, `SESSION_SECRET`, `CRON_SECRET` *(admin credentials live in Supabase Auth + `public.profiles`)*
- **Supabase:** `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_ANON_KEY`), `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`), `SUPABASE_STORAGE_PUBLIC_BUCKET`, `SUPABASE_STORAGE_PRIVATE_BUCKET`
- **Email (choose Resend or SMTP):** `RESEND_API_KEY` + `EMAIL_FROM`, or `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- **Bot Protection & Retention (optional):** `VITE_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `MEETING_RETENTION_DAYS`

---

## Database Setup & Migrations

Run the SQL migrations in order inside your **Production Supabase** project's **SQL Editor** (local development uses the JSON fallback store in `data/portfolio-db.json` without needing a separate Staging Supabase project):

1. `supabase/migrations/0001_initial_schema.sql` — Normalized tables, `GIN` full-text search index, Storage buckets, and strict Row Level Security (RLS) policies
2. `supabase/migrations/0002_relational_parity_and_retention.sql` — Distributed `check_rate_limit` RPC, `revoked_sessions`, asset versioning, notification retry fields, and retention timestamps

---

## Roles & Key Routes

- **Public Pages:** `/`, `/about`, `/research`, `/publications`, `/articles`, `/media`, `/talks`, `/awards`, `/resources`, `/gallery`, `/connect`, `/privacy`, `/sitemap`
- **SEO & Health:** `/api/health`, `/sitemap.xml`, `/robots.txt`
- **Office CMS (`/admin`):** Role-based access for `super_admin`, `publisher`, `editor`, `pa_coordinator`, and `vc_viewer`, covering draft/review/publish workflows, duplicate publication checks, Media Library uploads & versioning, PA/VC email routing, zero-PII aggregate analytics, retention cleanup, and audit logs.

---

## Deployment & Backups

- **Vercel (Hobby / Free & Pro):** Configured via `vercel.json` (`npm run build`, output `dist`, API entry `api/index.ts`, HSTS/CSP security headers, and a once-daily `/api/cron/maintenance` schedule compatible with Vercel Hobby). Configure environment secrets in Vercel Project Settings and attach your custom domain with `SPF`, `DKIM`, and `DMARC` DNS records for your sending domain.
- **Supabase Free Tier Notes:**
  - Single Production Supabase project (500 MB database, 1 GB Storage); local dev and CI tests run against the local JSON fallback store.
  - Free-tier projects auto-pause after 7 days of inactivity; the daily `/api/cron/maintenance` job (when `CRON_SECRET` is set) keeps the database active automatically.
  - Supabase Storage Image Transformations (`SUPABASE_IMAGE_TRANSFORMS="true"`) are Pro-only; by default thumbnails safely serve the original image without errors on Free tier.
  - Automated daily database backups require Supabase Pro; on Free tier, run `npm run backup:supabase` (or enable the GitHub Actions backup workflow with `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` secrets) and verify with `npx tsx scripts/backup-supabase.ts --verify backups/<timestamp>`.
