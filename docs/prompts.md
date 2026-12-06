# Prompts for Claude Code

Paste these one at a time into Claude Code, from the root of this folder. Wait for each milestone to finish, try it yourself, and only then send the next one. If something is wrong, say what you saw ("the roster page is blank on my phone") rather than starting a new prompt.

Tip: start each session by letting Claude Code read the brief. `CLAUDE.md` is read automatically; the prompts below point it at the rest.

---

## Milestone 0 — Scaffold

> Read CLAUDE.md, docs/requirements.md and docs/design/design-notes.md. Then plan milestone 0 and show me the plan before writing code.
>
> Milestone 0: create `frontend/` (React + TypeScript + Vite + React Router) and `backend/` (Express + TypeScript + Prisma + zod) exactly as CLAUDE.md describes. Add `.env.example` files, ESLint and TypeScript strict mode, a `GET /api/health` endpoint, and a frontend page that calls it using `VITE_API_URL`. Add a root `.gitignore` and a short README with run instructions. Run both apps and the type checks before you finish.

## Milestone 1 — Database and seed

> Milestone 1 from docs/requirements.md: write the Prisma schema from section 3, create the first migration, and write the seed script from section 6. Use a local PostgreSQL (tell me the one-line Docker command to start it if I don't have one). Make the seed safe to run twice. Add unit tests for shift generation and duration labels.

## Milestone 2 — Public website

> Milestone 2: port docs/design/prototype.html into React components and the routes in section 2. Keep the same colours, fonts, spacing and compass hero. Load jobs from the API with filters kept in the URL. Check the layout at 390, 768 and 1280 px and in dark mode, and tell me anything you could not match.

## Milestone 3 — Public forms

> Milestone 3: connect the application, promoter registration, company request and contact forms to the API with zod validation on both sides, consent checkboxes, and file uploads to local `./uploads` in development and an S3-compatible bucket in production. Files must never be publicly readable. Add API tests for each form.

## Milestone 4 — Staff login and dashboard shell

> Milestone 4: staff authentication with JWT and the three roles, the admin layout from the design notes (sidebar on desktop, bottom tabs on phones), the overview screen, and the applications, candidates, company requests and messages screens with status changes, notes and assignee. Log every staff change to ActivityLog. Add tests for role checks.

## Milestone 5 — Jobs and shifts

> Milestone 5: job create/edit/publish/close in the dashboard, automatic shift generation for every working-day pattern, and protection for shifts that already have attendance. Add the "Post to Facebook" button as a stub that logs the post text when FACEBOOK_ENABLED is false.

## Milestone 6 — Assignments and attendance

> Milestone 6: the job Schedule grid, the Assign screen with candidate search, clash warnings and a standby list, and today's Roster screen for marking attendance on a phone, including Replace from standby. Seeded data should show today's shifts. Test the roster at 390 px.

## Milestone 7 — Reports

> Milestone 7: per-job attendance sheet, pay per person, billable days for the client, CSV export, and reliability scores on candidate profiles, using the formulas in section 4. Add unit tests for pay and reliability.

## Milestone 8 — Deploy

> Milestone 8: prepare for deployment following docs/deploy.md. Add `frontend/vercel.json` with the SPA rewrite, make the backend read PORT from the environment, add a production start script and a Prisma `migrate deploy` step for Railway's pre-deploy command, configure CORS from CORS_ORIGIN, and add a /health check. Then walk me through the Railway and Vercel steps one at a time, waiting for me to confirm each.

---

## Useful follow-ups

- "Review the whole project against docs/requirements.md and list anything missing or different."
- "Run all tests and the production builds; fix anything that fails."
- "Make the admin roster faster to use with one hand on a phone."
- "Explain how to add a new staff member in the live demo."
