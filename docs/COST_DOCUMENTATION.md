# Cost Documentation & Cloud Budget Proposal

**Project:** Academic & Professional Portfolio Website & Office CMS  
**Stakeholder:** Dr. Madhavan Nair Rajeevan (Vice Chancellor, Atria University)  
**Document Version:** 1.0  
**Date:** 8 December 2026  
**Prepared For:** Vice Chancellor’s Office, University IT & Procurement Approval  
**Reference Baseline:** `VC_Academic_Portfolio_PRD_v1.0` (Sections 9, 13, 15, 17)

---

## 1. Executive Summary

This document defines the estimated **one-time setup costs**, **monthly/annual recurring operating costs**, **hosting option comparisons**, and **scaling projections** for launching and maintaining Dr. Madhavan Nair Rajeevan’s independent academic portfolio and self-service Office CMS.

Because video lectures and podcasts are embedded from YouTube and external platforms (rather than self-hosted), infrastructure overhead remains remarkably low. For an academic leadership portfolio handling typical traffic (1,000–25,000 monthly visits, 50–300 PDFs/images, and 10–150 meeting requests/month), total cloud operating costs fall between **$30 and $65 per month (≈ ₹2,600–₹5,600/month)** in a production-grade configuration with automated daily backups and 99.9% uptime SLA.

> **Currency Note:** Approximate INR figures use an indicative planning rate of **1 USD ≈ ₹86** (excluding applicable Indian GST / cross-border card markup). Exact billing depends on final vendor contracts and university tax exemption status.

---

## 2. Workload & Capacity Assumptions

| Parameter | Launch Baseline (Year 1) | Growth Projection (Year 2–3) | Cost Driver Impact |
| :--- | :--- | :--- | :--- |
| Monthly Visitors | 1,000 – 10,000 | 10,000 – 50,000 | Bandwidth / CDN egress |
| Content Records (Publications, Research, Talks, Media) | 50 – 500 | 500 – 2,500 | Negligible (< 50 MB DB) |
| Approved Uploaded Assets (PDFs, Portraits, Reports) | 20 – 200 files (< 1 GB) | 200 – 1,000 files (< 5 GB) | Object storage & egress |
| Video & Podcast Hosting | Embedded (YouTube / Spotify / Apple) | Embedded | **$0** media streaming cost |
| Office CMS Admin Users | 3 – 5 (VC, PA, 1–3 Editors) | 5 – 10 | Auth MAU (covered in base tier) |
| Transactional Emails (Meeting Alerts & Acknowledgements) | 50 – 300 / month | 300 – 1,500 / month | Covered in free/pennies tier |
| Environments | Production + Staging/UAT | Production + Staging/UAT | Staging project / preview deploy |

---

## 3. Hosting & Infrastructure Options Comparison

Per PRD Section 13.2, **Supabase** is the approved managed backend direction (PostgreSQL, Auth, Storage, RLS, Edge Functions), while **frontend hosting** remains open between **Vercel**, **AWS**, or another approved university cloud host. We also include a **Lean Container / Single-Host** option matching the current Express + React prototype.

### Option A — Recommended: Supabase Pro + Vercel Pro (Fastest Operations, Lowest Maintenance)

Best for minimal university IT overhead, instant preview deployments, global CDN edge caching, and built-in CI/CD.

| Line Item | Plan / Tier | Monthly (USD) | Annual (USD) | Approx. Annual (INR) | Notes |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **Backend Platform (Supabase)** | Pro Plan (Production) | $25.00 | $300.00 | ₹25,800 | Includes 8 GB DB, 100 GB storage, 250 GB egress, 100k MAU, 7-day daily backups, no inactivity pausing. |
| **Staging Backend (Supabase)** | Free Project or Second Micro Compute | $0.00 – $10.00 | $0.00 – $120.00 | ₹0 – ₹10,320 | Free project works for occasional UAT (pauses after 7 days idle); dedicated Micro compute in Pro org is $10/mo. |
| **Frontend Hosting (Vercel)** | Pro Plan (1 Paid Seat) | $20.00 | $240.00 | ₹20,640 | Includes 1 TB CDN transfer, unlimited read-only viewers, preview URLs, automatic HTTPS & DDoS protection. |
| **Transactional Email** | Resend Free / University SMTP / AWS SES | $0.00 | $0.00 | ₹0 | Resend Free includes 3,000 emails/mo (100/day). University Microsoft 365 / Google Workspace SMTP is $0 incremental. |
| **Custom Domain & DNS** | `.com` / `.in` / `.org` + Cloudflare Free DNS | $1.25 | $15.00 | ₹1,290 | Domain registered under university/VC ownership; free DNS + SSL. |
| **CI/CD & Source Repo** | GitHub Free / Team (Private Repo) | $0.00 | $0.00 | ₹0 | 2,000 GitHub Actions minutes/month included on Free tier. |
| **Optional: Privacy Analytics & Error Monitoring** | Plausible / Umami Self-Hosted / Sentry Free | $0.00 – $9.00 | $0.00 – $108.00 | ₹0 – ₹9,288 | Sentry Developer tier is free; Plausible starts at $9/mo if approved by university. |
| **TOTAL — Option A** | | **$46.25 – $65.25** | **$555 – $783** | **₹47,730 – ₹67,338** | **Recommended production baseline** |

---

### Option B — Institutional Cloud: Supabase Pro + AWS Amplify / App Runner + Amazon SES

Best if Atria University already maintains an institutional AWS account with centralized billing, IAM governance, and compliance controls.

| Line Item | Plan / Tier | Monthly (USD) | Annual (USD) | Approx. Annual (INR) | Notes |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **Backend Platform (Supabase)** | Pro Plan (Production) | $25.00 | $300.00 | ₹25,800 | Managed PostgreSQL, Auth, Storage, RLS, daily backups. |
| **Frontend Hosting (AWS Amplify)** | Pay-As-You-Go (No per-seat fee) | $2.00 – $12.00 | $24.00 – $144.00 | ₹2,064 – ₹12,384 | $0/seat; ~$0.01/build min, ~$0.15/GB egress, low SSR compute cost at portfolio scale. |
| **Transactional Email (Amazon SES)** | Pay-As-You-Go ($0.10 / 1,000 emails) | $0.10 – $1.00 | $1.20 – $12.00 | ₹103 – ₹1,032 | Requires SPF, DKIM, DMARC setup on sending domain. |
| **DNS & Custom Domain (Route 53)** | Hosted Zone ($0.50/mo) + Domain ($15/yr) | $1.75 | $21.00 | ₹1,806 | Managed inside university AWS account. |
| **Off-site Storage Backup (S3 Glacier)** | Periodic export of Storage PDFs/images | $0.50 | $6.00 | ₹516 | Satisfies PRD Section 13.5 separate storage backup requirement. |
| **CloudWatch Logs & Alerts** | Basic log retention & uptime alarm | $1.00 – $3.00 | $12.00 – $36.00 | ₹1,032 – ₹3,096 | Health check alarms + error monitoring. |
| **TOTAL — Option B** | | **$30.35 – $43.25** | **$364 – $519** | **₹31,321 – ₹44,634** | **Lowest recurring cost with AWS governance** |

---

### Option C — Lean Prototype / Low-Budget Launch: Single Container (Google Cloud Run / VPS) + Managed Backup

Suitable for immediate pilot launch or UAT using the exact Express + React full-stack codebase built in this workspace before migrating to Supabase PostgreSQL.

| Line Item | Plan / Tier | Monthly (USD) | Annual (USD) | Approx. Annual (INR) | Notes |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **App Hosting (VPS / Cloud Run + Persistent Volume)** | Small Linux VPS (2 vCPU, 2–4 GB RAM) or Managed Container | $8.00 – $18.00 | $96.00 – $216.00 | ₹8,256 – ₹18,576 | Hosts `server.ts`, static build, and persistent `data/` volume. |
| **Automated Off-Site Snapshots** | Daily volume snapshot / S3 sync | $2.00 – $5.00 | $24.00 – $60.00 | ₹2,064 – ₹5,160 | Required since no managed RDS/Supabase backup is attached. |
| **Email & Domain** | Resend Free / University SMTP + Domain | $1.25 | $15.00 | ₹1,290 | Verified sender domain with SPF/DKIM/DMARC. |
| **TOTAL — Option C** | | **$11.25 – $24.25** | **$135 – $291** | **₹11,610 – ₹25,026** | **Best for staging/pilot; upgrade to A or B for long-term governance** |

---

## 4. One-Time Implementation, Hardening & Launch Costs (Optional / External Agency Reference)

If implementation, content migration, security QA, and training are handled **in-house** by university staff, direct external labor cost is **$0**. If contracted to an external vendor or freelancer team (per PRD Section 15 Phases 1–7), use the following effort & budget benchmark:

| Phase (PRD Section 15) | Key Deliverables | Estimated Effort (Hours) | Indicative India Agency/Consultant Budget (INR) | Indicative Global Budget (USD) |
| :--- | :--- | ---: | ---: | ---: |
| **1–2. Discovery, Content Audit & UX** | Verified biography, publications inventory, IA & UI approval | 20 – 30 hrs | ₹40,000 – ₹75,000 | $1,000 – $2,000 |
| **3–5. Production Backend Migration & Email Setup** | Supabase PostgreSQL migrations, RLS policies, Auth MFA, Storage buckets, SMTP/SES DNS (SPF/DKIM/DMARC) | 30 – 45 hrs | ₹60,000 – ₹1,15,000 | $1,500 – $3,000 |
| **6. Security, Accessibility & UAT QA** | WCAG 2.2 AA audit, RBAC/IDOR security testing, backup restore drill (PRD AC-01 to AC-18) | 15 – 25 hrs | ₹30,000 – ₹65,000 | $750 – $1,750 |
| **7. Content Migration, Launch & Training** | Verified publication/media entry, custom domain cutover, VC/PA CMS training session & runbooks | 15 – 20 hrs | ₹30,000 – ₹50,000 | $750 – $1,250 |
| **TOTAL — One-Time Setup (If Outsourced)** | | **80 – 120 hrs** | **₹1,60,000 – ₹3,05,000** | **$4,000 – $8,000** |

> **Cost Savings Already Realized:** Core frontend pages, public search/filters, Connect/Request-a-Time-Slot workflow, Admin CMS, RBAC logic, duplicate detection, embed validation, and unit tests are already built in this codebase—reducing remaining production engineering effort by roughly **55–65%** if carried forward directly.

---

## 5. Ongoing Operations & Support Costs (Annual)

| Operational Activity | Frequency | In-House (University IT / PA) | External Retainer (Optional) |
| :--- | :--- | :--- | :--- |
| Routine content updates (publications, talks, media) | Ongoing | Included (Self-service CMS; 0 dev cost) | Not needed |
| Dependency & security patch updates | Monthly / Quarterly | ~2 hrs/quarter | ₹10,000 – ₹25,000 / quarter |
| Backup & recovery verification drill (PRD 13.5) | Semi-annual | ~2 hrs/drill | Included in retainer |
| Domain & SSL oversight | Annual | ~1 hr/year | Included in retainer |

---

## 6. Optional Future Roadmap Cost Impact (PRD Section 14.2)

None of the items below are required for MVP launch; they represent incremental costs only if approved later:

| Future Enhancement | Incremental Monthly Cost | One-Time Effort Impact |
| :--- | :--- | :--- |
| **Point-in-Time Recovery (PITR) on Supabase** | +$100/mo (Supabase add-on) | Minimal configuration (only needed if RPO < 24 hrs is mandated) |
| **Google Calendar / Microsoft 365 Availability Integration** | $0 (uses existing institutional workspace API) | Medium (OAuth consent, availability rules, calendar security review) |
| **Crossref / DOI Auto-Lookup & CSV/BibTeX Bulk Import** | $0 (public Crossref API) | Low–Medium (parser + admin review queue) |
| **AI-Assisted Research Search (RAG with citations)** | $5 – $30/mo (Gemini API usage-based) | Medium (indexing pipeline + access control verification) |
| **Multilingual Support (e.g., English + Regional)** | $0 hosting impact | Medium (translation workflow + i18n routing) |

---

## 7. Cost Control & Governance Guardrails

1. **Zero Video/Audio Re-Hosting:** All lectures, interviews, and podcasts must remain embedded via YouTube or approved podcast platforms—preventing unpredictable bandwidth overages.
2. **File Upload Caps:** Enforced 5 MB maximum upload limit and MIME/magic-byte validation keep object storage well inside base quotas (< 5 GB).
3. **Billing Alerts:** Set automated cloud spend alerts at **50%, 80%, and 100%** of the monthly budget ($50/mo threshold) routed to the university IT billing owner.
4. **Account Ownership (PRD 13.6):** All paid accounts (Domain Registrar, Supabase, Vercel/AWS, Email Provider) must be registered under official Atria University / VC Office accounts—never under an individual developer’s personal billing account.

---

## 8. Decision Sign-Off Checklist (For Budget Approval)

- [ ] **Select Hosting Option:** Option A (Supabase + Vercel — ~$46–$65/mo) vs. Option B (Supabase + AWS — ~$30–$43/mo) vs. Option C (Pilot Container — ~$11–$24/mo)
- [ ] **Confirm Email Provider:** University SMTP ($0) vs. Amazon SES (~$0.10/1k emails) vs. Resend Free ($0 up to 3k/mo)
- [ ] **Confirm Backup RPO/RTO:** Standard daily backups (included in Supabase Pro) vs. PITR (+$100/mo)
- [ ] **Assign Billing Owner:** Named university department / cost center for domain and cloud subscriptions
- [ ] **Confirm Execution Model:** In-house university IT team vs. external vendor handover
