# Pluggus Media demo — requirements

The demo proves the core system end to end: people find and apply for jobs on the public site, staff manage everything in a dashboard, and part-time jobs are run as dated shifts with assignments and attendance. It covers phase 1 of the full roadmap plus the shift and attendance module.

## 1. Users and roles

| Role | Access |
| --- | --- |
| Public visitor (job seeker, promoter, company, client) | Public website and its forms; no login in the demo |
| `OWNER` | Everything, including staff users and settings |
| `RECRUITER` | Jobs, applications, candidates, company requests, messages |
| `COORDINATOR` | Jobs, shifts, assignments, attendance, candidates (read), campaigns and events |

One candidate record can be both a job seeker and a promoter (two flags), never two separate records. Match on phone number.

## 2. Public website (`frontend/`, routes)

Port the look of `docs/design/prototype.html` into React components. Sections become routes, while the home page keeps all of them in one scroll for the demo:

| Route | Content |
| --- | --- |
| `/` | Hero with job search and compass, audience cards, about + "how it works" tabs, services bento, latest 6 jobs, join CTA, events, contact |
| `/jobs` | Full job board: keyword, type, duration, district filters; pagination 12 per page; filters kept in the URL query |
| `/jobs/:id` | Job detail: description, requirements, dates and hours, pay, Apply form, WhatsApp button, Share on Facebook link |
| `/join` | Promotional staff registration form |
| `/companies` | Company request form (permanent staff, part-time staff, promotion, event, advertising) |
| `/events` | Event management page |
| `/contact` | Contact details and message form |
| `/privacy` | Privacy notice (plain text page, to be written by the client) |
| `/admin/login` | Staff login |
| `/admin/*` | Admin dashboard (section 4) |

Forms: client-side validation with clear messages, disabled submit while sending, a success state, and a friendly error state if the API is down. File inputs accept PDF/DOC/DOCX for CVs (max 5 MB) and JPG/PNG/WebP for photos (max 3 MB).

## 3. Data model (Prisma)

```
StaffUser      id, name, email (unique), passwordHash, role (OWNER|RECRUITER|COORDINATOR), active, lastLoginAt, createdAt
Candidate      id, name, phone (unique, normalised to +94…), email?, dateOfBirth?, gender?, district, languages[], availability[], interests[],
               experience?, photoKey?, cvKey?, isJobSeeker, isPromoter, whatsappOptIn, consentAt, rating? (1–5), notes?, createdAt, updatedAt
Company        id, name, kind (EMPLOYER|CLIENT|BOTH), industry?, address?, createdAt
CompanyContact id, companyId, name, role?, phone, email
Job            id, title, companyId?, type (PART_TIME|PERMANENT|PROMOTION|EVENT), description, requirements?, district, siteAddress?,
               startDate?, endDate?, workingDays (EVERY_DAY|WEEKDAYS|WEEKENDS|CUSTOM), customDates[]?, shiftStart?, shiftEnd?,
               peoplePerDay?, payBasis (PER_DAY|PER_HOUR|PER_MONTH|FIXED), payAmount, closingDate?, status (DRAFT|OPEN|CLOSED|FILLED),
               createdById, createdAt, updatedAt
               duration label is derived: 1 day → "One day", 2–6 days → "A few days", 7–13 → "One week", 14+ → "One month", no end date → "Ongoing"
Shift          id, jobId, date, start, end, peopleNeeded            (generated from the job's dates + workingDays)
Application    id, candidateId, jobId, message?, status (NEW|CONTACTED|SHORTLISTED|PLACED|REJECTED|WITHDRAWN), assignedToId?, createdAt
Assignment     id, candidateId, jobId, allDays (bool), status (OFFERED|CONFIRMED|DECLINED|STANDBY|REPLACED|COMPLETED), rate, role?, createdAt
AssignmentDay  id, assignmentId, shiftId                           (which shifts an assignment covers when allDays = false)
Attendance     id, assignmentId, shiftId, status (PRESENT|LATE|LEFT_EARLY|ABSENT_NOTICE|NO_SHOW|REPLACED), checkIn?, checkOut?,
               hoursWorked?, markedById, clientConfirmed (bool), note?, updatedAt     unique(assignmentId, shiftId)
ServiceRequest id, companyId, contactName, phone, email, need (PERMANENT_STAFF|PART_TIME_STAFF|PROMOTION|EVENT|ADVERTISING),
               roleTitle?, positions?, startDate?, budgetRange?, district, detail?, status (NEW|CONTACTED|QUOTED|WON|LOST), assignedToId?, consentAt, createdAt
Message        id, name, contact, senderType, body, status (NEW|REPLIED|CLOSED), consentAt, createdAt
ActivityLog    id, staffUserId?, entity, entityId, action, before (json)?, after (json)?, createdAt
```

Shift generation: when a job with `startDate` is created or its dates change, create/delete `Shift` rows so that there is exactly one per working date. Never delete a shift that has attendance; return a 409 explaining which dates are locked.

## 4. Admin dashboard (`/admin`)

| Screen | What it does |
| --- | --- |
| Overview | Counts: new applications, new registrations, new requests, new messages, open jobs; today's shifts with people confirmed vs needed; shortfalls highlighted |
| Jobs | Table with search and status filter; create/edit form (all Job fields), preview, publish/close; "Post to Facebook" button (stub) |
| Job detail → Schedule | Grid: rows = assigned people, columns = shift dates; each cell shows assignment state and attendance; header row shows confirmed / needed per day in green, amber or red |
| Job detail → Assign | Search candidates (district, availability, interests, language, rating, reliability); add to whole job or selected days; warn on clashes with other assignments on the same date; standby list |
| Roster (today) | Mobile-first list of today's shifts across all jobs; per person one-tap status buttons (Present, Late, Left early, Absent with notice, No-show), check-in/out times, note; "Replace" picks from that job's standby list |
| Applications | Table + status changes + notes + assign to recruiter; open candidate profile |
| Candidates | Searchable table; profile page with details, photo, CV download, applications, assignments, attendance history and reliability score |
| Company requests | Table + status + assignee + notes |
| Messages | Table + status |
| Reports | Per job: attendance sheet (CSV export), total days worked and pay per person, billable days for the client |
| Staff (OWNER only) | Create staff users, set roles, deactivate |
| Activity log (OWNER only) | Filterable list |

Reliability score = (present + late×0.8 + left early×0.8) / (all marked shifts excluding absent-with-notice), shown as a percentage once a person has at least 3 marked shifts.

Pay per person per job: PER_DAY → days present/late × rate (left early counts hours ÷ shift hours × rate); PER_HOUR → hours worked × rate.

## 5. API (`backend/`, all JSON, prefix `/api`)

Public (rate-limited, no auth):
- `GET /jobs?q&type&duration&district&page` · `GET /jobs/:id`
- `POST /applications` (multipart: candidate fields + jobId + cv?)
- `POST /candidates/register` (multipart: promoter registration + photo?)
- `POST /service-requests` · `POST /messages`
- `GET /meta` (districts, job types, durations)

Staff (JWT):
- `POST /auth/login` · `GET /auth/me`
- CRUD `/admin/jobs`, `POST /admin/jobs/:id/publish|close|facebook`
- `GET /admin/jobs/:id/schedule` · `POST /admin/jobs/:id/assignments` · `PATCH /admin/assignments/:id` · `DELETE /admin/assignments/:id`
- `GET /admin/roster?date=YYYY-MM-DD` · `PUT /admin/attendance` (assignmentId, shiftId, status, checkIn?, checkOut?, note?)
- `GET/PATCH /admin/applications` · `GET/PATCH /admin/candidates` · `GET /admin/candidates/:id/files/:kind` (signed URL)
- `GET/PATCH /admin/service-requests` · `GET/PATCH /admin/messages`
- `GET /admin/reports/jobs/:id` (+ `?format=csv`) · `GET /admin/overview`
- `GET/POST/PATCH /admin/staff` (OWNER) · `GET /admin/activity` (OWNER)
- `GET /health` (no auth, for Railway)

## 6. Seed data (`npm run seed`)

- Staff: owner@demo.pluggus.lk / recruiter@demo.pluggus.lk / coordinator@demo.pluggus.lk, password from `SEED_PASSWORD`
- 12 jobs across all types and durations (one day, a few days, one week, one month, ongoing) starting from the current week, so the roster has shifts today
- 40 candidates across 6 districts, with assignments and a mix of attendance statuses on past shifts
- 6 applications, 3 company requests, 3 messages
- Everything clearly sample (555 phone numbers, "Sample …" company names)

## 7. Milestones and acceptance checks

| # | Milestone | Done when |
| --- | --- | --- |
| 0 | Scaffold | Both apps run locally; `/api/health` returns ok; frontend shows a page calling it; lint + typecheck pass |
| 1 | Database + seed | Prisma schema as section 3; migration created; seed runs twice without duplicates |
| 2 | Public site | All public routes match the prototype at 390, 768 and 1280 px; job board filters work against the API |
| 3 | Public forms | All four forms save to the database, with uploads stored privately; validation errors shown inline |
| 4 | Staff auth + dashboard shell | Login, logout, role checks, overview counts, applications, candidates, requests, messages tables |
| 5 | Jobs + shifts | Create/edit jobs; shifts generated correctly for every working-day pattern; locked shifts protected |
| 6 | Assignments + roster | Assign people to all or some days with clash warnings and standby; today's roster marks attendance on a phone |
| 7 | Reports | Attendance sheet, pay and billable days per job; CSV export; reliability scores on profiles |
| 8 | Deploy | Backend + Postgres + bucket on Railway, frontend on Vercel, seeded demo reachable by URL (see `docs/deploy.md`) |

Tests: unit tests for shift generation, duration labels, pay and reliability calculations; API tests for auth, role checks and each public form.

## 8. Out of scope for the demo

Candidate and company logins, WhatsApp Business API messages, real Facebook posting and Lead Ads, quotations and invoices, Sinhala and Tamil translations, payments. Keep the code structured so these can be added later.
