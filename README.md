# Pluggus Media demo

A working demo of the Pluggus Media system: the public website and job board, a staff dashboard for recruitment, scheduling and attendance, and the API and database behind them.

| Folder | What it is | Deployed to |
| --- | --- | --- |
| `frontend/` | React 18 + TypeScript + Vite website and admin dashboard | Vercel |
| `backend/` | Express + Prisma API (Node 24) | Vercel (as a Vercel Function), with Neon PostgreSQL and private Vercel Blob storage (all free plans) |
| `docs/` | Plan, requirements, design prototype, deployment guide | — |

## Run it locally

You need Node.js 24 (see `.nvmrc`), Docker Desktop and Git.

1. Start the database: `docker compose up -d db` (Postgres on port **5433**, so it doesn't clash with another local Postgres).
2. `cd backend && cp .env.example .env && npm install`
3. Create the tables: `npx prisma migrate dev`
4. Add the sample data: `npm run seed` (staff passwords come from `SEED_PASSWORD` in `.env`)
5. Start the API: `npm run dev` → http://localhost:4000/api/health
6. In a second terminal: `cd frontend && cp .env.example .env && npm install`
7. Start the website: `npm run dev` → http://localhost:5173 (the system status page is at `/status`)
8. Staff dashboard: http://localhost:5173/admin. Sign in as `owner@`, `manager@`, `recruiter@` or `coordinator@demo.pluggus.lk` with your `SEED_PASSWORD`. It has the overview, today's roster, jobs (with schedule, assign, attendance and pay & billing tabs), applications, candidates, companies, company requests, messages, reports with CSV export, staff logins, the activity log and settings; each role sees only its screens. Change your password under “Your account” (the person icon)

### Try it on your phone

The phone must be on the same Wi-Fi as the computer. Find the computer's address with `ipconfig` (IPv4, e.g. `192.168.1.20`), then:

1. `backend/.env`: add `,http://192.168.1.20:5173` to `CORS_ORIGIN`, and set `PUBLIC_SITE_URL=http://192.168.1.20:5173` (supervisor links use it). Restart the API
2. `frontend/.env`: `VITE_API_URL=http://192.168.1.20:4000`
3. Start the website with `npm run dev -- --host`, and open `http://192.168.1.20:5173/admin` on the phone. If Windows asks, allow Node.js on private networks

Put both files back when you're done.

## Checks

Run these in `backend/` or `frontend/`:

| Command | Does |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, strict mode |
| `npm run format:check` / `npm run format` | Prettier |
| `npm test` | Vitest (the backend's API tests use the `pluggus_test` database, created automatically by Docker) |
| `npm run build` | Production build |

Smoke tests: `npm run e2e` in `frontend/` runs four journeys in a real browser against the real API, with an accessibility check on every page they visit. See `frontend/e2e/README.md` (first time: `npx playwright install chromium`).

GitHub Actions runs all of them on every push (`.github/workflows/ci.yml`).

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `npm run seed` says "Set SEED_PASSWORD" | Put a password of 10+ characters, not starting with "change-me", in `backend/.env` and save the file |
| Every test fails with "Cannot read properties of undefined (reading 'config')" or "Vitest failed to find the current suite" | Seen intermittently on Windows right after many files were saved. Run the tests again. If it keeps happening, check `node_modules/vitest/dist/chunks` is not empty; if it is, run `rm -rf node_modules/vitest && npm install` in that app |
| `npm ci` fails with EPERM on `esbuild.exe` | A dev server is still running from that folder. Stop it (Ctrl+C) or use `npm install` instead |
| "port already in use" on 4000 or 5173 | A dev server is already running in another terminal |
| The dashboard keeps sending you back to sign in | Your session ended (8 hours, or 7 days with “keep me signed in”), you signed out on another device, or the database was re-seeded. Sign in again |
| Sign-in says "Too many sign-in attempts" | A safety limit after repeated sign-ins from one address. Wait 15 minutes. Locally you can clear it with `docker compose exec db psql -U pluggus pluggus -c 'DELETE FROM "RateLimit"'` |
| Prisma reports drift or a missing column | `npx prisma migrate reset` (wipes the local database), then `npm run seed` |

## More

- `docs/PLAN.md`: architecture, decisions and milestones
- `docs/deploy.md`: deploying to Vercel, Neon and Vercel Blob (free plans)
- `CLAUDE.md`: rules for working on this codebase
