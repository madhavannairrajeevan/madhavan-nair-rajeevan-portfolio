# Production Deployment Runbook — Vercel + Supabase + Live Email

**Project:** Academic & Professional Portfolio Website & Office CMS — Dr. Madhavan Nair Rajeevan  
**Target Hosting:** Vercel (Production & Preview Deployments)  
**Target Managed Backend:** Supabase (PostgreSQL, Auth, Storage, Row Level Security, Automated Backups)  
**Target Transactional Email:** Resend API, Amazon SES SMTP, or Atria University SMTP (with SPF, DKIM, DMARC)

---

## 1. Provision Supabase (PostgreSQL + Storage + RLS + Automated Backups)

1. Create a **Supabase Pro** organization owned by Atria University / Vice Chancellor’s Office (separate projects for **Staging** and **Production**).
2. Open **SQL Editor → New Query**, paste the full contents of `supabase/migrations/0001_initial_schema.sql`, and run it.
   - Creates all normalized relational tables (`profiles`, `content_items`, `publications`, `publication_authors`, `research_projects`, `media_items`, `events`, `gallery_photos`, `assets`, `meeting_requests`, `enquiries`, `site_settings`, `audit_logs`).
   - Enables full-text search (`GIN` index) and strict **Row Level Security (RLS)** on every table.
   - Provisions `portfolio-public` (public read) and `portfolio-private` (private-by-default) Storage buckets with 5 MB limits and MIME allowlists.
3. Under **Database → Backups**, verify **Daily Automated Backups** (7-day retention included in Pro; enable Point-in-Time Recovery if RPO < 24 hours is required).
4. Under **Project Settings → API**, copy:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` *(server-side secret only — never expose in browser code or `VITE_*` variables)*
5. Under **Authentication → Providers / MFA**, enforce TOTP Multi-Factor Authentication for administrator accounts.

---

## 2. Configure Live Transactional Email & DNS Records (SPF, DKIM, DMARC)

Choose **one** verified sender channel and configure its secrets in Vercel:

### Option A — Resend (Recommended for Fast Setup)
- Verify your sending domain (e.g., `mail.rajeevan-portfolio.edu` or university subdomain) in Resend.
- Set Vercel server environment variables:
  - `RESEND_API_KEY=<your-resend-api-key>`
  - `EMAIL_FROM="Office of Dr. M. N. Rajeevan <office@your-domain.edu>"`

### Option B — Institutional SMTP or Amazon SES SMTP
- Obtain verified SMTP relay credentials from Atria University IT (Microsoft 365 / Google Workspace Relay) or Amazon SES (`email-smtp.ap-south-1.amazonaws.com`).
- Set Vercel server environment variables:
  - `SMTP_HOST=<smtp-hostname>`
  - `SMTP_PORT=587` *(or `465` with `SMTP_SECURE=true`)*
  - `SMTP_USER=<smtp-username>`
  - `SMTP_PASS=<smtp-password>`
  - `SMTP_FROM="Office of Dr. M. N. Rajeevan <office@your-domain.edu>"`

### Required DNS Records on Sending Domain (PRD Section 6.5)
| Record Type | Host | Purpose |
| :--- | :--- | :--- |
| **TXT (SPF)** | `@` (or subdomain) | Authorizes Resend / Amazon SES / University mail servers (`v=spf1 include:... ~all`) |
| **CNAME / TXT (DKIM)** | Provider-supplied selector | Cryptographically signs outgoing meeting alerts and visitor acknowledgements |
| **TXT (DMARC)** | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:it-security@your-domain.edu` (move to `p=reject` after 14 days of clean reports) |

Once configured, sign in to `/admin` → **Routing & Settings**, enter the official **PA Email** and **VC Email**, save, and click **Send Live Test Email** to confirm end-to-end delivery.

---

## 3. Deploy Frontend & Serverless API to Vercel + Custom Domain

1. Push this repository to the university-controlled GitHub organization.
2. In **Vercel → Add New Project**, import the repository. Vercel automatically detects `vercel.json`:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **API / SEO Serverless Entry:** `api/index.ts` (handles `/api/*`, `/sitemap.xml`, `/robots.txt`)
   - **Hardened HTTP Headers:** HSTS, CSP, `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy` are pre-configured in `vercel.json`.
3. Under **Vercel → Settings → Environment Variables** (Production & Preview), add:
   - `APP_URL` (e.g., `https://rajeevan.atriauniversity.edu.in`)
   - `CUSTOM_DOMAIN` (e.g., `rajeevan.atriauniversity.edu.in`)
   - `ADMIN_PASSCODE` *(strong initial Super Admin passcode)*
   - `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY`
   - `RESEND_API_KEY` + `EMAIL_FROM` *(or `SMTP_*` variables)*
4. Under **Vercel → Settings → Domains**, attach your custom domain:
   - Add the `A` record (`76.76.21.21`) for apex domains or `CNAME` (`cname.vercel-dns.com`) for subdomains at your DNS registrar.
   - Vercel automatically provisions and renews TLS/HTTPS certificates.
5. Verify post-deploy health:
   - `GET https://<custom-domain>/api/health` → confirms `database: "supabase_postgresql"`, `email: "resend"` (or `"smtp_or_ses"`), and `hosting: "vercel"`.
   - `GET https://<custom-domain>/sitemap.xml` → lists published public pages only (zero drafts or `/admin`).
   - `GET https://<custom-domain>/api/admin/overview` (unauthenticated) → returns `HTTP 401`.
