# Pluggus Media demo: implementation plan

Status: **approved 6 Dec 2026** (Node 24 LTS, TypeScript 6). Milestones 1–8 done. Sources: the build brief (the main prompt), `CLAUDE.md`, `docs/requirements.md`, `docs/design/design-notes.md`, `docs/design/prototype.html`, `docs/deploy.md`. Where they disagree, the brief wins; the differences are listed in section 9.

---

## 1. Folder structure

```
pluggus-media/
├─ .github/workflows/ci.yml        lint, type check, unit + API tests (Postgres service), both builds
├─ docker-compose.yml              Postgres 17 only (db service, host port 5433, creates `pluggus` + `pluggus_test`)
├─ .gitignore  .nvmrc  .editorconfig  README.md  CLAUDE.md
├─ docs/  PLAN.md  requirements.md  deploy.md  prompts.md  design/
├─ backend/
│  ├─ package.json  tsconfig.json  eslint.config.js  .prettierrc  vitest.config.ts
│  ├─ vercel.json                  Vercel project: build (migrations on production builds), all paths → api/
│  ├─ api/index.js                 Vercel Function entry: the compiled Express app
│  ├─ public/robots.txt            the API domain's only static file
│  ├─ scripts/                     shared-code sync/check, migrate-on-deploy
│  ├─ prisma.config.ts             Prisma 7 config (schema path, seed command, direct URL for migrations)
│  ├─ .env.example
│  ├─ prisma/  schema.prisma  migrations/  seed.ts  seed-data/*.ts
│  ├─ uploads/                     dev-only private files (git-ignored)
│  ├─ src/
│  │  ├─ server.ts                 reads PORT, starts app (local development and tests)
│  │  ├─ app.ts                    express app: helmet, cors, pino-http, routers, error handler
│  │  ├─ config/env.ts             zod-validated environment (fails fast on missing vars)
│  │  ├─ db.ts                     Prisma client with @prisma/adapter-pg over a pg pool (Neon pooled URL on Vercel)
│  │  ├─ lib/                      errors, pagination, phone, money, dates (Asia/Colombo), slug, csv, logger
│  │  ├─ shared/schemas.ts         zod schemas for public forms (identical copy in frontend, CI checks it)
│  │  ├─ auth/                     jwt, password, requireAuth, permissions map, requirePermission
│  │  ├─ storage/                  Storage interface → LocalStorage | S3Storage (chosen by env)
│  │  ├─ services/                 pure business rules, unit tested:
│  │  │    shifts.ts duration.ts clash.ts coverage.ts pay.ts billing.ts reliability.ts
│  │  │    candidates.ts (dedupe, merge, anonymise) activity.ts facebook.ts (stub → real later)
│  │  └─ routes/
│  │       public/  jobs meta settings applications candidates service-requests messages sitemap health share
│  │       supervisor.ts
│  │       admin/   auth overview jobs shifts applications candidates assignments attendance roster
│  │                pay companies requests messages reports staff activity settings facebook files
│  └─ test/  unit/*.test.ts  api/*.test.ts  helpers (test db reset, login as role)
└─ frontend/
   ├─ package.json  tsconfig.json  vite.config.ts  eslint.config.js  vercel.json  .env.example
   ├─ public/  logo.webp  icon-32.png  icon-192.png  og-image.jpg  (robots.txt generated at build from VITE_API_URL)
   ├─ src/
   │  ├─ main.tsx  App.tsx  router.tsx (lazy routes: public chunk, admin chunk)
   │  ├─ styles/  tokens.css (prototype variables, light/dark)  global.css (ported base styles)
   │  ├─ lib/  api.ts (fetch wrapper, errors, auth header)  format.ts (LKR, dates)  seo.ts  whatsapp.ts
   │  ├─ shared/schemas.ts         copy of backend/src/shared/schemas.ts
   │  ├─ components/  Header Footer Compass JobCard JobFilters FileInput Checks Segmented Toast ...  (*.module.css)
   │  ├─ pages/public/  Home About Services Jobs JobDetail Join Companies Events Contact Privacy NotFound
   │  ├─ forms/  ApplyForm JoinForm CompanyRequestForm MessageForm
   │  ├─ admin/  layout (Sidebar, BottomTabs), DataTable (stacks on phones), pages per screen, auth context
   │  └─ supervisor/  SupervisorRoster (token page)
   ├─ src/**/*.test.tsx            React Testing Library
   └─ e2e/                         Playwright smoke tests (4)
```

## 2. Libraries and versions

Checked against npm today (6 Dec 2026). Pinned with `^` to these versions.

| Area | Package | Version | Note |
| --- | --- | --- | --- |
| Runtime | Node.js | **24 LTS** (see question 1) | `.nvmrc` + `engines` so Vercel and CI use it |
| Frontend | react, react-dom | 18.3.1 | as briefed (React 19 exists; not used) |
| | react-router | 7.18.x | switched from v6 (open advisories) on 6 Dec 2026; v8 needs React 19 |
| | @tanstack/react-query | 5.108.x | |
| | react-hook-form / @hookform/resolvers | 7.92.x / 7.0.x | |
| | zod | 4.6.x | same version in both apps |
| | vite / @vitejs/plugin-react | 8.4.x / 6.3.x | |
| | recharts | 3.11.x | overview line chart only |
| Backend | express | 5.3.x | async errors handled natively |
| | prisma, @prisma/client, @prisma/adapter-pg | 7.10.1 (exact) | npm `latest` is an 8.0 release candidate; staying on stable 7 |
| | jsonwebtoken / bcrypt | 9.0.x / 6.0.x | bcrypt cost 12 |
| | multer | 2.5.x | memory storage, size limits |
| | file-type | 22.3.x | magic-byte checks (needs Node 22+) |
| | @aws-sdk/client-s3, s3-request-presigner | 3.11xx | optional S3-compatible bucket (production uses Vercel Blob) |
| | pino / pino-http | 10.4.x / 11.0.x | |
| | helmet / cors / express-rate-limit | 8.3.x / 2.8.x / 8.7.x | |
| | date-fns + @date-fns/tz | 4.4.x / 1.5.x | Asia/Colombo dates |
| | tsx | 4.23.x | dev server and seed |
| Both | typescript | **6.0.x** | TypeScript 7 is out, but typescript-eslint does not support it yet |
| | eslint + typescript-eslint / prettier | 10.16.x + 8.74.x / 3.10.x | flat config, `strict: true` |
| Tests | vitest / supertest | 5.1.x / 7.3.x | Vitest 5 needs Node 22+; fine on 24 |
| | @testing-library/react (+ jsdom) | 16.3.x | |
| | @playwright/test | 1.65.x | run locally; optional CI job |

No UI kit, no date-picker library (the CUSTOM-dates calendar is a small own component).

## 3. Database schema summary (Prisma, PostgreSQL)

All models have `id` (cuid), `createdAt`, `updatedAt`; `deletedAt` on Candidate, Company, Job. Indexes on every foreign key and on filter fields (status, district, type, dates, phone).

| Model | Key points beyond the brief's outline |
| --- | --- |
| StaffUser | role enum `OWNER \| MANAGER \| RECRUITER \| COORDINATOR`; `tokenVersion` int so logout-everywhere, password reset and deactivation invalidate tokens |
| Candidate | `phone` unique (normalised `+94…`); enum arrays for availability and interests; `blacklistReason?`; `anonymisedAt?` for "delete my data" |
| CandidateNote, Company, CompanyContact | as outlined; Company `kind` enum EMPLOYER/CLIENT/BOTH |
| Job | **`slug` unique** (title + short id) for `/jobs/:slug`; stored **`duration`** enum (recomputed on save) so the board can filter by it; `payRate` and `clientRate` as `Decimal(12,2)`; `customDates Date[]`; `shiftStart/shiftEnd` as `"HH:mm"` strings; `ownerId` = staff in charge |
| Shift | `date @db.Date`, `start/end "HH:mm"`, unique(jobId, date) |
| Application | status incl. INTERVIEW; `source`; `consentAt`; unique(candidateId, jobId) so re-applying updates instead of duplicating |
| Assignment, AssignmentDay | `allDays`; `replacedById` self-relation; `rate` defaults to job pay rate |
| Attendance | unique(assignmentId, shiftId); `supervisorConfirmedAt`, `approvedById/At` |
| PayLine | one per assignment, recalculated when attendance is approved; status PENDING → APPROVED → PAID (+ `reference`, `paidAt`) |
| ServiceRequest, Message | `consentAt` required; ServiceRequest can link to the draft Job created by "convert to job" (`jobId?`) |
| SupervisorLink | stores only a SHA-256 hash of the token; `expiresAt` (default end of that day + 12 h) |
| FacebookPost | `STUB_LOGGED \| POSTED \| FAILED` |
| Setting | `key` unique, `value Json` |
| ActivityLog | `before/after Json?`, `ip?`; indexes on (entity, entityId), staffUserId, createdAt |

Dates: timestamps stored in UTC; shift dates as plain `DATE`; "today" and all day boundaries computed in Asia/Colombo (UTC+05:30, no daylight saving).

**Business rules** live in `backend/src/services` as pure functions with unit tests: shift generation (all four working-day patterns, add/remove on change, 409 with locked dates), duration labels, clash detection (time overlap + availability), coverage FULL/SHORT/OVER, pay (four pay bases), client billing (NO_SHOW/ABSENT_NOTICE not billable, REPLACED counted once), reliability (≥ 3 marked shifts), phone normalisation and dedupe, age 18+.

### Rule details decided while building (milestone 2)

| Rule | As implemented |
| --- | --- |
| Shift generation | One shift per working date. Permanent jobs never get shifts. Ongoing jobs (no end date) get shifts up to 56 days ahead, rolling forward on each save and never shrinking. Missing times/head count default to 09:00–17:00 and 1 person. Changing the job's times or head count updates future shifts that nobody edited by hand. |
| Clash: availability | No stated availability → no warning. Sat/Sun need WEEKENDS; weekdays need WEEKDAYS, or EVENINGS when the shift starts at 17:00 or later. HOLIDAYS isn't checked (the system has no holiday calendar). Overlap is checked on the same date; an end time at or before the start means the shift runs past midnight. |
| Coverage | Counts CONFIRMED and COMPLETED assignments that cover the shift, minus anyone marked ABSENT_NOTICE, NO_SHOW or REPLACED for it. Colours: green = full or over, amber = short 1–2, red = short 3+. |
| Replacement | "Replace for this day" marks the original person REPLACED and gives the standby person their own one-day assignment (`allDays = false` + one AssignmentDay), so pay and billing follow the person who worked. Replacing someone for all remaining days sets the original's status to REPLACED and `replacedById`. |
| Pay rounding | Each shift's day units and hours are rounded to 2 decimals before multiplying, so stored days × rate = stored amount exactly (e.g. 1 h of an 8 h shift = 0.13 days). |
| Pay lines | Created once approved attendance exists. If an APPROVED line's amount changes, it goes back to PENDING. PAID lines are never recalculated. |
| Reliability | As briefed: REPLACED counts against the score (the person didn't work the shift); ABSENT_NOTICE is ignored. |
| Seed | Re-running updates staff, companies, candidates and jobs in place, resets the demo staff passwords, and rebuilds the schedules of seeded jobs around today. Applications from real (non-sample) people and settings edited in the dashboard are kept. |

## 4. Key design decisions

1. **Staff auth: `Authorization: Bearer` header, not cookies.** The website and the API are separate Vercel projects on different `*.vercel.app` hosts (originally Railway's `*.up.railway.app`), so they are different sites, so a cookie set by the API is a third-party cookie, which Safari and Chrome increasingly block. Proxying the API through a Vercel rewrite would fix that, but Vercel's proxy limits request bodies, which would break 5 MB CV uploads. So: a signed JWT (8 hours; 7 days with "remember me") kept in `sessionStorage` (or `localStorage` with remember me), sent as a header. Expiry means re-login. `tokenVersion` revokes tokens on logout, password reset and deactivation. XSS risk is reduced by React's escaping, a strict Content-Security-Policy on the API, and no `dangerouslySetInnerHTML` except for the sanitised privacy text.
2. **Permissions:** one map in `auth/permissions.ts` (e.g. `jobs.manage`, `applications.manage`, `attendance.mark`, `pay.approve`, `requests.read`, `requests.manage`, `reports.all`, `reports.ownJobs`, `staff.manage`, `activity.read`, `settings.manage`) mirroring the brief's table. `requirePermission()` on every admin route; the same map is copied to the frontend (CI checks they match) to hide menus and buttons. "Own jobs" for coordinator reports = jobs where `ownerId` is them.
3. **Activity log:** a helper `withActivity(tx, staff, entity, id, action, before, after)` called inside the same transaction as each change.
4. **Files:** multer memory → `file-type` magic-byte check → random key (`cv/<uuid>.pdf`) → `LocalStorage` (dev, `backend/uploads/`), `BlobStorage` (prod: private Vercel Blob, when `BLOB_READ_WRITE_TOKEN` is set) or `S3Storage` (optional, when `S3_BUCKET` is set). Staff call `GET /api/admin/candidates/:id/files/:kind` and get a URL valid for 60 seconds: an HMAC-signed `/api/files/…` link that the API checks before passing the file on (local folder and Blob), or an S3 presigned URL.
5. **Shared code:** the `shared/` folder (constants, age and phone helpers, form schemas) is copied into both apps; `npm run check:shared` in CI fails if the copies differ.
6. **Open Graph for job pages:** the site is a single-page app, so Facebook's crawler (which doesn't run JavaScript) can't see per-page tags. The "Share on Facebook" link uses `GET /api/share/jobs/:slug`, a tiny server-rendered page with the job's OG tags that redirects people to `/jobs/:slug`. Titles and meta descriptions are also set client-side for every page.
7. **Sitemap:** `GET /api/sitemap.xml` on the backend lists public routes and open jobs with the `PUBLIC_SITE_URL` host; `robots.txt` is generated at frontend build time and points to it (cross-host sitemaps referenced from robots.txt are allowed).
8. **Dark mode:** the prototype's `light-dark()` tokens and `data-theme` attribute, plus a theme toggle in the header (system / light / dark, saved in `localStorage`).
9. **Routes vs. one page:** the home page keeps every section in one scroll with active-section highlighting, as in the prototype. The nav links go to the dedicated routes (`/about`, `/jobs`, …); on those routes the current route is highlighted instead.
10. **Apply flow:** job cards' "Apply" opens the prototype's modal; `/jobs/:slug` shows the same form inline.
11. **Tests and database:** API tests run against a separate database `pluggus_test` (reset with `prisma migrate reset --force` before the run); CI uses a Postgres service container.
12. **Rate limiting:** `app.set('trust proxy', 1)` for Vercel's proxy; sign-in (10 per 15 min per IP) and public forms (20 per hour per IP) are counted in Postgres so the limits hold across Vercel's many function copies; public GETs have a looser per-copy limit in memory.

## 5. Milestones

Each ends with: lint, type check, tests, both production builds, a short summary (what was built, URLs, logins, open items) and a commit.

| # | Milestone | Main output |
| --- | --- | --- |
| 1 | Scaffold | Both apps, Docker Postgres, ESLint/Prettier/strict TS, `/api/health` (checks DB), frontend page calling it, CI workflow, README, `.env.example` files, `git init` |
| 2 | Database + seed | Full schema + first migration; idempotent seed (4 staff, 8 companies, 15 jobs around today, 60 candidates in 8+ districts, assignments with attendance, 10 applications, 5 requests, 5 messages, settings); unit tests for all business rules |
| 3 | Public website | All public routes ported from the prototype, theme toggle, job board on the API with filters in the URL; checked at 390/768/1024/1440 px, light and dark. **⏸ CHECKPOINT** |
| 4 | Public forms + uploads | Four forms, dedupe by phone, age rule, consent, private files, sitemap, OG share page, API tests |
| 5 | Auth + roles + shell + overview | Login, permission middleware, sidebar/bottom tabs, overview cards and chart, per-role API tests |
| 6 | Core admin screens | Jobs (form, preview, publish/close/complete, duplicate, Facebook stub), applications, candidates (profile, notes, files, merge, export/delete-my-data), companies, requests (convert to job), messages |
| 7 | Scheduling | Shift generation in the job form, schedule grid, assign screen with clash warnings and standby, WhatsApp offer text, attendance tab, today's roster (one-thumb at 390 px), supervisor link. **⏸ CHECKPOINT** |
| 8 | Money and admin | Pay & billing tab, reports with CSV, staff management, activity log, settings |
| 9 | Hardening | Accessibility pass, code splitting, image sizes, error boundaries, 4 Playwright smoke tests |
| 10 | Deployment | Website and API on Vercel (API as a Vercel Function), Neon PostgreSQL, private Vercel Blob for files (all free plans); `docs/deploy.md`, launch checklist; guided deployment one step at a time. **⏸ CHECKPOINT** before each Vercel/Neon/Cloudflare step |

## 6. Seed data rules

Phones `+9477555xxxx` style (555 pattern), emails `@example.com`, companies "Sample … (Pvt) Ltd", no real photos. Idempotent: upserts keyed on email, phone, company name and job slug; generated child rows (shifts, assignments, attendance) are rebuilt for seeded jobs only. Job dates are relative to the day the seed runs, so there are always past, current and future shifts.

## 7. Local development (target for README)

`docker compose up -d db` → `cd backend && cp .env.example .env && npm i && npx prisma migrate dev && npm run seed && npm run dev` → `cd frontend && cp .env.example .env && npm i && npm run dev` → open http://localhost:5173 and http://localhost:5173/admin.

## 8. What I need from you

1. **Node version (decision).** The brief says Node 20, but Node 20 reached end of life in April 2026 and current releases of several required tools (file-type, Vitest 5, Prisma 8) need Node 22+. Your machine has Node 26. **I recommend Node 24 LTS** for Railway and CI (supported until April 2028). Alternative: Node 22 (supported until April 2027). Staying on 20 would mean older library versions and an unsupported runtime.
2. **TypeScript 6 instead of 7.** TypeScript 7 is the newest, but ESLint's TypeScript plugin doesn't support it yet. I'll use 6.0 unless you object.
3. **Docker Desktop running** when milestone 1 starts (Docker 29 is installed).
4. **Real contact details** (WhatsApp number, phone, email, social links, privacy text) whenever you have them. Until then I'll use the prototype's placeholders, editable in Settings.
5. Later, for milestone 10: GitHub and Vercel accounts (Neon and Blob are added from inside Vercel).

## 9. Differences between the brief and the existing docs (following the brief)

| Topic | Existing docs | Brief (followed) |
| --- | --- | --- |
| Roles | OWNER, RECRUITER, COORDINATOR (`CLAUDE.md`, `requirements.md`) | adds **MANAGER** and the full permission table; I'll update `CLAUDE.md` |
| Schema | smaller model | adds CandidateNote, PayLine, SupervisorLink, FacebookPost, Setting, soft delete, `clientRate`, approval fields, more statuses |
| Job URL | `/jobs/:id` | `/jobs/:slug` (adds `Job.slug`) |
| Seed size | 12 jobs, 40 candidates, 6 districts, 6/3/3 | 15 jobs, 60 candidates, 8+ districts, 10/5/5, plus a manager login |
| Milestones | 0–8 | 1–10 |
| Test widths | 390, 768, 1280 px | 390, 768, 1024, 1440 px |
| Districts | prototype lists 16 (includes Negombo, a city) | the 25 official districts + Island-wide; prototype's Negombo job becomes Gampaha |
| Join form | prototype asks age | brief asks date of birth (age 18+ computed) |
| Node | "Node 20+" | "Node 20"; see question 1 |

`docs/prompts.md` and `requirements.md` describe the older plan; I'll leave them as history and treat the brief plus this plan as the source of truth, unless you'd like them rewritten.

## 10. Decision log

Newest last. Add a row whenever a decision changes the stack, the data model or a business rule.

| Date | Decision | Why | By |
| --- | --- | --- | --- |
| 2026-12-06 | Node 24 LTS instead of Node 20 | Node 20 reached end of life in April 2026; current tools need Node 22+ | Owner, at plan review |
| 2026-12-06 | TypeScript 6.0 instead of 7 | typescript-eslint does not support TypeScript 7 yet | Plan (no objection) |
| 2026-12-06 | Staff auth token in the `Authorization` header, not a cookie | Vercel and Railway are different sites, so API cookies are third-party and often blocked; proxying through Vercel would break 5 MB uploads | Plan |
| 2026-12-06 | Local Postgres on host port 5433 | Port 5432 is used by another project on the development machine | Milestone 1 |
| 2026-12-06 | Vitest 5 instead of 4 | Current testing-library jest-dom requires it; supported on Node 24 | Milestone 1 |
| 2026-12-06 | `prisma` and `tsx` are production dependencies; Prisma pinned to exactly 7.10.1 | Railway runs migrations and the seed in production; npm's `allowScripts` approvals are per version | Milestone 1 |
| 2026-12-06 | React Router 7.18 (`react-router`) instead of 6 | v6 has security advisories fixed only in v7.18+; v8 needs React 19 | Owner |
| 2026-12-06 | `Job.duration` stored, recomputed on every save | The job board filters by duration; a stored enum can be indexed | Milestone 2 |
| 2026-12-06 | One application per candidate per job | Re-applying updates the existing application instead of duplicating it | Milestone 2 |
| 2026-12-06 | Business-rule details in section 3 ("Rule details decided while building") | Gaps in the brief: ongoing horizon, availability, coverage, replacement, rounding | Milestone 2 |
| 2026-12-06 | Public job pages show the client's industry ("Food and beverage"), never the client's name | Clients are often confidential; the admin still sees the real name. To confirm at the milestone 3 review | Milestone 3 |
| 2026-12-06 | Privacy notice is plain text with `## ` headings, rendered as React elements | Staff edit it in Settings; no HTML means nothing typed there can inject markup | Milestone 3 |
| 2026-12-06 | Job-page Facebook share links to the job page until `/api/share/jobs/:slug` exists | Facebook needs server-rendered Open Graph tags; the share page comes in milestone 4 | Milestone 3 |
| 2026-12-06 | Job-vacancy line 078 337 9901 stored as `contact.jobsPhone` and `contact.whatsapp` in Settings; shown on the job board, job pages and Contact, and used by every WhatsApp button | Owner request; a real number, so it is the one exception to the 555 sample-number rule. Re-seeding fills in new setting fields without overwriting edits | Owner |
| 2026-12-06 | Public forms match people by phone (+94 form). A repeat applicant or registrant updates the same candidate: empty fields are filled, the newest CV/photo replaces the old one (old file deleted), promoter details are replaced on re-registration, the name is left for staff to correct | One person, one candidate, without letting a public form overwrite what staff have checked | Milestone 4 |
| 2026-12-06 | Re-applying to the same job updates the earlier application (200, `alreadyApplied`); closed or filled jobs answer 409 JOB_CLOSED, drafts and unknown jobs 404 JOB_NOT_FOUND | The unique (candidate, job) rule; clear messages on the form | Milestone 4 |
| 2026-12-06 | A new candidate from the apply form gets the job's district as a first guess | The apply form doesn't ask for a district but the field is required; staff correct it | Milestone 4 |
| 2026-12-06 | Uploads are checked by their first bytes (file-type), stored under random keys and the detected extension; local files are served only through HMAC-signed links that expire (60 s for staff) | A renamed .exe can't pass as a CV; no guessable or public file URLs | Milestone 4 |
| 2026-12-06 | Share page sets og:url to itself, not the website, and forwards people with a meta refresh; robots.txt is generated at build and points to the API sitemap | Facebook re-scrapes og:url, and the website (a SPA) has no per-job tags | Milestone 4 |
| 2026-12-06 | Permission map lives in `shared/permissions.ts` (copied to the dashboard, CI-checked); a `settings.view` permission gives managers read-only settings; a unit test checks every cell of the brief's table | One source for the API checks and the menus | Milestone 5 |
| 2026-12-06 | Signing out bumps `tokenVersion`, so it signs out every device; the API re-reads the staff user on each request, so switching an account off works at once | Simple, safe revocation without a token blacklist | Milestone 5 |
| 2026-12-06 | Overview definitions: "new" = status NEW; new registrations = promoters created in the last 7 days; placements = confirmed or completed assignments, dated by response (or offer) time; attendance to approve = unapproved marks up to today; coverage counts running jobs (OPEN, CLOSED, FILLED) | The brief names the cards but not how to count them | Milestone 5 |
| 2026-12-06 | Dashboard routes are lazy-loaded; Recharts loads only with the Overview | Keeps the public site's bundle unchanged | Milestone 5 |
| 2026-12-06 | Admin list filters live in the address bar (`?status=OPEN&page=2`); tables turn into cards under 760 px; on phones the tab bar shows four screens and the rest under "More" | Filtered lists can be shared and survive "back"; seven tabs don't fit at 390 px | Milestone 6 |
| 2026-12-06 | Job status changes follow `JOB_TRANSITIONS` in `shared/admin.ts` (e.g. a draft can only be published; a completed job can only be closed); publishing needs a pay rate above 0; a job with people assigned can't be deleted, only closed or completed | Keeps the schedule and pay history consistent | Milestone 6 |
| 2026-12-06 | Job duration rules moved to `shared/duration.ts` so the dashboard's job preview matches the website | One rule, two places | Milestone 6 |
| 2026-12-06 | Merging keeps the record you start from; the duplicate's applications, assignments and notes move across, empty fields are filled from it, and it is hidden (`mergedIntoId`). Adding a merged record's number again points at the kept record | Staff decide which record is right | Milestone 6 |
| 2026-12-06 | "Delete their data" erases the person's details, notes, application messages, CV and photo, and those of any records merged into theirs; shift and pay rows stay without the name. Export gives a JSON file of everything held | PDPA requests; the accounts still add up | Milestone 6 |
| 2026-12-06 | Clash warnings (same day, overlapping times, outside stated availability) never block adding someone; staff see them and decide | People often agree to extra shifts on the phone | Milestone 7 |
| 2026-12-06 | Attendance can be marked only up to today. A mark clears any approval; changing an approved mark needs `pay.approve` (owner, manager), and the day is approved again | Pay comes only from approved marks; a coordinator can't change paid hours after the manager signs off | Milestone 7 |
| 2026-12-06 | REPLACED is set only by "Replace for the day": the person is marked Replaced for that shift and the standby person gets a one-day confirmed assignment at their own rate. Days that already have marks can't be removed from someone | Keeps the swap visible and the pay lines right | Milestone 7 |
| 2026-12-06 | Supervisor links: random token, only its SHA-256 hash stored; works until 12 noon (Colombo) the day after the shift; the page shows names, roles and marks only, never phone numbers; it is noindex and sends no Referer | The link travels over WhatsApp to someone outside the company | Milestone 7 |
| 2026-12-06 | One-tap attendance shows as the pressed button, without a toast | A roster of 30 people would otherwise fill the screen with toasts | Milestone 7 |
| 2026-12-06 | Pay & billing needs `pay.approve`. A worker's pay can be approved only when all their attendance is approved; "paid" needs a bank or cash reference, and paid lines never change. Marking paid can't be undone in the dashboard | Pay matches signed-off attendance; payments leave a trail | Milestone 8 |
| 2026-12-06 | Client billing is worked out from approved attendance × the job's client rate when shown, not stored | It can never drift from the attendance it is based on | Milestone 8 |
| 2026-12-06 | Report definitions: attendance rate = present, late or left early ÷ shifts marked (replaced shifts left out); placements counted in the month the person said yes; pay and billing by shift date in the period. Default period: the last six whole months. Coordinators see only jobs they are in charge of | The brief names the reports but not how to count them | Milestone 8 |
| 2026-12-06 | CSV files start with a UTF-8 BOM, and text cells starting with = + - @ get an apostrophe | Excel shows Sinhala and Tamil names correctly; a name or reference can't run as a formula | Milestone 8 |
| 2026-12-06 | New staff and password resets get a one-time password from the server, shown once to the owner (there is no email sending). Staff change their own password under "Your account", which signs them out everywhere. The owner can't change their own role or switch themself off, and there is always one active owner | No email service in the demo; nobody can lock the company out | Milestone 8 |
| 2026-12-06 | Managers read Settings and the Activity log; only the owner changes settings. Social links must start with https://. The activity log never shows fields whose names contain "hash", "password" or "token" | The brief's permission table; no unsafe links on the public site | Milestone 8 |
| 2026-12-06 | Default pay rates in Settings fill in new jobs; the client rate adds the markup, rounded to LKR 50 | One place to change the usual rates | Milestone 8 |
| 2026-12-06 | Candidate files open through a 60-second signed link, and every view, export and erase is in the activity log | Files stay private | Milestone 6 |
| 2026-12-06 | "Create draft job" from a company request makes the company and contact if new and fills pay from Settings; advertising requests can't become jobs | Requests are the main way client work arrives | Milestone 6 |
| 2026-12-06 | Brand orange `#f26b1f` stays for shapes and accents; white text sits on a deeper `#c44c0b`, and orange text is `#b84508` in light mode. The WhatsApp green text is `#0e7a40` | White on the brand orange is 3:1; WCAG AA needs 4.5:1 for normal text | Milestone 9 |
| 2026-12-06 | Public pages other than the home page, every admin screen and the form code (zod, React Hook Form) load on demand. A failed or crashed page shows an error screen inside the site's layout; after a new release, a page whose file is gone reloads the site once | A visitor's first download went from 149 KB to 102 KB (gzipped); a stale tab recovers by itself | Milestone 9 |
| 2026-12-06 | Logo as WebP, icons as 32 and 192 px PNGs, share image as a 1200×630 JPEG | The old PNGs were large for what they show | Milestone 9 |
| 2026-12-06 | Four Playwright smoke tests run against the real API and the test database, with axe checking each page they visit for WCAG 2.1 AA; they run in CI | Catches broken journeys and accessibility regressions before deployment | Milestone 9 |
| 2026-12-06 | Railway build, start, pre-deploy (`prisma migrate deploy`) and health-check settings are set in the dashboard, not in a `railway.json` | Railway is retiring `railway.json` (new services can't use it; existing ones stop on 1 Jan 2027) | Milestone 10 |
| 2026-12-06 | In production the API won't start without the bucket settings, with a `localhost` address, or with the example sign-in secret. Bucket addresses are virtual-hosted unless `S3_FORCE_PATH_STYLE=true` | Files saved to Railway's disk would vanish on the next deploy; new Railway buckets use virtual-hosted addresses | Milestone 10 |
| 2026-12-06 | The live demo is seeded once, through a one-time pre-deploy command | No CLI or SSH key needed; seeding again would reset the sample shifts and attendance | Milestone 10 |
| 2026-12-06 | Hosting moves from Railway to **Vercel** (website and API, two projects from one repository), **Neon** PostgreSQL and **Cloudflare R2** for files. Replaces the Railway rows above | The Railway trial ended. Vercel runs the existing Express app as one function with no route changes; R2 is S3-compatible, so the storage code is unchanged | Milestone 10 |
| 2026-12-06 | The API runs on Vercel through `backend/api/index.js`, which loads the app compiled to `dist/`; `backend/vercel.json` sends every path to it. Migrations run at the end of production builds (a failed migration fails the build, so the old version stays live); preview builds skip them. The API connects through Neon's pooled address; migrations use the direct one (`DATABASE_URL_UNPOOLED`) | Same behaviour as Railway's pre-deploy step; a test branch can never change the live database | Milestone 10 |
| 2026-12-06 | Upload limits lowered to CV 3 MB and photo 1 MB (were 5 MB and 3 MB, as in requirements.md) | Vercel rejects requests over 4.5 MB, and an application sends both files in one request | Milestone 10 |
| 2026-12-06 | Sign-in and public-form rate limits are counted in a `RateLimit` table in Postgres | On Vercel each function copy has its own memory, so in-memory counts would let someone try far more passwords | Milestone 10 |
| 2026-12-06 | The live demo is seeded once from a computer against Neon's direct address | Neon accepts outside connections, so no extra tooling is needed; seeding again resets the sample shifts and attendance | Milestone 10 |
| 2026-12-07 | CVs and photos go to a **private Vercel Blob** store instead of Cloudflare R2. The API serves them through its own signed 60-second `/api/files/…` links (as in development) and reads Blob without its cache. The S3 code stays as an option | The whole demo runs on free plans with no card: Cloudflare may ask for a payment method to turn on R2. On Vercel's Hobby plan, Blob stops at its limit instead of charging; files stay private; an erased CV can't be served from a cache | Milestone 10 |
