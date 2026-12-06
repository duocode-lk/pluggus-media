# Pluggus Media demo

A working demo of the Pluggus Media system: the public website and job board, a staff dashboard for recruitment, scheduling and attendance, and the API and database behind them.

| Folder | What it is | Deployed to |
| --- | --- | --- |
| `frontend/` | React 18 + TypeScript + Vite website and admin dashboard | Vercel |
| `backend/` | Express + Prisma API (Node 24) | Railway, with PostgreSQL and a storage bucket |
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

## Checks

Run these in `backend/` or `frontend/`:

| Command | Does |
| --- | --- |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, strict mode |
| `npm run format:check` / `npm run format` | Prettier |
| `npm test` | Vitest (the backend's API tests use the `pluggus_test` database, created automatically by Docker) |
| `npm run build` | Production build |

GitHub Actions runs all of them on every push (`.github/workflows/ci.yml`).

## More

- `docs/PLAN.md`: architecture, decisions and milestones
- `docs/deploy.md`: deploying to Railway and Vercel
- `CLAUDE.md`: rules for working on this codebase
