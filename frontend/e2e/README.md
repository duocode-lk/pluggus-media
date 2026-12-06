# Smoke tests

Four journeys in a real browser (Chromium), against the real API and the `pluggus_test` database:

1. A visitor finds a job and applies.
2. A company asks for staff.
3. The owner creates and publishes a job, and it appears on the job board.
4. A coordinator marks attendance on a phone, and the site supervisor confirms the list from their link.

Each journey also runs [axe](https://github.com/dequelabs/axe-core) on the pages it visits and fails on any WCAG 2.1 A/AA problem it finds.

## Run them

Needs the Docker database (`docker compose up -d db`) and `npm install` in both `backend/` and `frontend/`. The first time, install the browser: `npx playwright install chromium`.

```
cd frontend
npm run e2e
```

Playwright starts its own API on port 4101 and a production build of the site on port 5175, so it doesn't touch the dev servers on 4000 and 5173. Before the tests it brings `pluggus_test` up to date (migrations, then the sample data). Set `TEST_DATABASE_URL` to use another database; its name must end in `_test`.

When a test fails, `npx playwright show-report` shows the screenshot and a step-by-step trace.
