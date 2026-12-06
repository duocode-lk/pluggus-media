# Pluggus Media — demo system

Pluggus Media (Sri Lanka) connects people with part-time and permanent jobs and provides promotional staff, event management and advertising to businesses. This repo is a **working demo** of its system: a public website, a staff admin dashboard, and the APIs and database behind them.

Read these before starting any task:
- `docs/PLAN.md` — the agreed plan: architecture, decisions, milestones (wins over older docs)
- `docs/requirements.md` — what to build, data model, API list, milestones and acceptance checks
- `docs/design/design-notes.md` — colours, fonts, components
- `docs/design/prototype.html` — the approved look of the public site (open it in a browser). Match it.
- `docs/deploy.md` — how it is deployed (Vercel + Neon + Vercel Blob)

## Stack (do not change without asking)
- `frontend/` — React 18 + TypeScript + Vite, React Router 7 (`react-router` package, library mode), plain CSS modules or one global stylesheet ported from the prototype (no UI kit). Deployed to **Vercel** as a static single-page app.
- `backend/` — Node 24 LTS, TypeScript, Express, Prisma ORM, PostgreSQL, zod for validation, JWT auth for staff, bcrypt for passwords. Deployed to **Vercel** as one Vercel Function (`backend/api/index.js` loads the compiled Express app; `backend/vercel.json`).
- Database — PostgreSQL on **Neon** (pooled `DATABASE_URL` for the API, direct `DATABASE_URL_UNPOOLED` for migrations).
- File uploads (CVs, photos) — a private **Vercel Blob** store via `@vercel/blob`, served to staff through signed 60-second API links; local `./uploads` folder in development (an S3-compatible bucket also works). Vercel rejects requests over 4.5 MB, so keep a form's files together under that.
- Package manager: npm. Each app has its own `package.json`; there is no shared workspace.

## Commands
- Database: `docker compose up -d db` (Postgres on host port 5433; `pluggus` and `pluggus_test` databases)
- Backend: `cd backend && npm run dev` (port 4000), `npm run build`, `npm start`, `npx prisma migrate dev`, `npm run seed`, `npm test`
- Frontend: `cd frontend && npm run dev` (port 5173), `npm run build`, `npm run preview`, `npm test`
- Both: `npm run lint`, `npm run typecheck`, `npm run format:check`
- The frontend reads the API address from `VITE_API_URL`. The backend reads `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `BLOB_READ_WRITE_TOKEN` and optionally the `S3_*` variables (see `backend/.env.example`).

## Rules
- Never commit `.env` files or secrets. Keep `.env.example` files up to date whenever a variable is added.
- All money is LKR, shown as `LKR 3,500`. All dates use the Asia/Colombo time zone. Store timestamps in UTC; store shift dates as plain dates.
- Every public form has a required consent checkbox; store the consent time on the record.
- Minimum age for promotional staff is 18.
- Candidate photos and CVs are private: never return a public URL. Serve them through an authenticated staff endpoint or short-lived signed URLs.
- Staff endpoints require a JWT and check permissions for the role (`OWNER`, `MANAGER`, `RECRUITER`, `COORDINATOR`; map in `backend/src/auth/permissions.ts`). Every create/update/delete by staff writes an `ActivityLog` row.
- Validate every request body with zod; return `{ error: { code, message, fields? } }` on failure.
- Seed data must be obviously sample (phone numbers in the `555` range, company names like "Sample Foods (Pvt) Ltd").
- WhatsApp is click-to-chat links only (`https://wa.me/<number>?text=...`). Facebook auto-posting is a stub behind `FACEBOOK_ENABLED=false` that only logs what it would post.
- Prisma 7: the client is generated into `backend/src/generated/prisma` (git-ignored); the database URL lives in `prisma.config.ts`, not the schema. Prisma packages are pinned exactly because `allowScripts` in package.json approves their install scripts per version.
- Work milestone by milestone (see `docs/PLAN.md`). At the end of each milestone: run the build and tests, fix failures, and summarise what changed and how to try it.
- Prefer small, readable files. No dead code, no placeholder TODO screens in finished milestones.
