# Deploying the demo

Everything runs on free plans, with no card needed:

| Part | Where | Free plan |
| --- | --- | --- |
| Website (`frontend/`) | **Vercel**, project `pluggus-media` | Hobby |
| API (`backend/`) | **Vercel**, project `pluggus-media-api`: the Express API as one Vercel Function in Singapore | Hobby |
| Database | **Neon** PostgreSQL in Singapore, added from inside Vercel | Free: 1 GB |
| CVs and photos | **Vercel Blob**, a private store added from inside Vercel; staff get 60-second links | Hobby: 1 GB |

```
Browser ──► Vercel: pluggus-media (static site)
              │ calls VITE_API_URL
              ▼
           Vercel: pluggus-media-api (one function, region sin1)
              ├── Neon PostgreSQL (pooled address for the API, direct address for migrations)
              └── Vercel Blob (private; files pass through the API on a signed 60-second link)
```

Both Vercel projects deploy automatically from the GitHub repository `duocode-lk/pluggus-media` whenever `main` changes. Production builds of the API also update the database (migrations) before the new version goes live.

You need one account: Vercel, signed in with a GitHub account that can see the repository. Neon and Blob are created from inside Vercel.

**When the free limits are reached** nothing is charged on the Hobby plan: Vercel Blob is blocked until the next month, and Neon pauses the database until the next month. The demo uses a tiny fraction of the limits (Blob: 1 GB stored, 2,000 uploads and 10,000 file views a month; Neon: 1 GB of data per project and 100 compute hours a month).

## How the API runs on Vercel

You don't need this to deploy; it explains the files involved.

- `backend/vercel.json` tells Vercel to build with `npm run vercel-build`, run the API in Singapore (`sin1`, next to the database), and send every path to `backend/api/index.js`.
- `backend/api/index.js` loads the Express app compiled to `backend/dist/`. Locally the API still starts from `src/server.ts` with `npm run dev`.
- `npm run vercel-build` compiles the API, then, on production builds only, runs `prisma migrate deploy` against Neon's direct address. If a migration fails, the build fails and the previous version stays live. Preview builds (other branches) skip migrations, so they can't change the live database.
- CVs and photos are stored as **private** files in Vercel Blob. Staff get a 60-second link to the API (`/api/files/…`); the API checks the link and passes the file on. Nobody can open a file from Blob directly.
- Vercel rejects requests over 4.5 MB, so uploads are limited to a 3 MB CV and a 1 MB photo.
- Sign-in and form limits are counted in the database (`RateLimit` table), because Vercel runs many short-lived copies of the API.

## Step 1. Vercel: the API project, its database and its file store

1. In Vercel, **Add New → Project**, import `duocode-lk/pluggus-media`.
2. **Project Name:** `pluggus-media-api`. **Root Directory:** `backend`. Framework Preset: **Other** (the build settings come from `backend/vercel.json`).
3. **Deploy.** This first build fails at the migration step because there's no database yet. That's expected.
4. **The database.** In the project, **Storage → Create Database → Neon** (Serverless Postgres). Accept the terms, then:
   - Region: **Singapore (aws-ap-southeast-1)**
   - Plan: **Free**
   - Name: `pluggus-media`
   - Environments: tick **Production** (Preview and Development are optional)

   Vercel adds `DATABASE_URL` (pooled, used by the API) and `DATABASE_URL_UNPOOLED` (direct, used by migrations) to the project. You never copy the database password by hand.
5. **The file store.** Still in **Storage**, **Create Database → Blob**:
   - Name: `pluggus-media-files`
   - Access: **Private** (never Public: CVs hold personal details)
   - Region, if offered: **Singapore (sin1)**
   - Connect it to `pluggus-media-api` (the store's **Projects** tab → **Connect to Project**). Tick **Production** (and Preview if you ticked it for the database), and tick **Add a read-write token env var to this connection**

   That last box makes Vercel add `BLOB_READ_WRITE_TOKEN` to the project, the only setting the API needs for files. Without it the API refuses to start and its log says so.
6. Note the API's address: **Settings → Domains** shows `pluggus-media-api.vercel.app` (or a variant if that name was taken). This is the **API address**.

## Step 2. Vercel: the website project

1. **Add New → Project**, import `duocode-lk/pluggus-media` again.
2. **Project Name:** `pluggus-media`. **Root Directory:** `frontend`. Vercel detects Vite; leave the build settings as they are.
3. **Environment Variables:** `VITE_API_URL` = `https://<API address>` (no trailing slash).
4. **Deploy.** Its address, e.g. `https://pluggus-media.vercel.app`, is the **website address**.

`frontend/vercel.json` already sends every page address to the app (so `/jobs/…` and `/admin` open directly), caches built files for a year and adds security headers. The site's `robots.txt` is built from `VITE_API_URL`; redeploy the website if you change that variable.

## Step 3. Vercel: the API's settings

In `pluggus-media-api`, **Settings → Environment Variables**. Add each of these for the **Production** environment (tick Preview too if you want preview deployments of the API to work):

| Name | Value |
| --- | --- |
| `JWT_SECRET` | A new random secret. Make one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. Mark it **Sensitive** |
| `CORS_ORIGIN` | `https://<website address>` |
| `PUBLIC_SITE_URL` | `https://<website address>` |
| `PUBLIC_API_URL` | `https://<API address>` |
| `NODEJS_HELPERS` | `0` (lets Express and the upload handler read request bodies themselves) |
| `FACEBOOK_ENABLED` | `false` |

No trailing slashes on the addresses. `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and `BLOB_READ_WRITE_TOKEN` are already there from step 1. `NODE_ENV` doesn't need setting: on Vercel the API always runs in production mode.

Then **Deployments → the failed deployment → ⋮ → Redeploy**. This time the build log ends with the migrations being applied. Open `https://<API address>/api/health`: it should show `"status":"ok"` and `"database":"ok"`.

The API refuses to start in production if the file store is missing or an address still says `localhost`; the function's log (**Logs** tab) names the setting.

## Step 4. The sample data (once, from your computer)

The seed adds the four staff logins, sample companies, jobs, candidates, shifts and attendance. It only adds obviously fake data (555 phone numbers, "Sample … (Pvt) Ltd").

1. In Vercel, **Storage → pluggus-media → `.env.local` tab** (or the Neon console's **Connect** dialog with "Connection pooling" off): copy the value of `DATABASE_URL_UNPOOLED`. It starts with `postgresql://` and its host does **not** contain `-pooler`.
2. You need the project set up locally as in the README (`npm install` and `backend/.env`). Open a **new** PowerShell window (so these settings don't leak into your normal work), and run:

   ```powershell
   cd "<path to>\pluggus-media\backend"
   $env:DATABASE_URL = "<the DATABASE_URL_UNPOOLED value>"
   $env:SEED_PASSWORD = "<a password of 10+ characters for the staff logins>"
   npm run seed
   ```

3. Close that window. Keep the staff password somewhere safe; you'll give it to the people trying the demo.

Don't run the seed again later: it resets the sample jobs' shifts and attendance.

## Step 5. Launch checklist

Open the website address in a fresh private window.

**Public site**
- [ ] The home page shows jobs from the API, and the "System status" page (`/status`) says everything is working
- [ ] Job filters change the address bar; copying a `/jobs/…` link into a new tab opens that job
- [ ] Applying for a job (with a CV and a photo), joining the team, asking for staff and the contact form each succeed and appear in the dashboard
- [ ] A CV over 3 MB is refused with a clear message
- [ ] Sharing a job: `https://<API address>/api/share/jobs/<job slug>` shows the job's title and the Pluggus picture in a link preview (e.g. paste it into a WhatsApp chat)
- [ ] Light and dark theme both look right on a phone

**Dashboard** (`/admin`, `owner@demo.pluggus.lk`, `manager@`, `recruiter@` and `coordinator@demo.pluggus.lk` with your seed password)
- [ ] All four logins work; the recruiter doesn't see Staff, Activity or Settings
- [ ] A CV uploaded on the public site opens from the candidate's page, and the link stops working after a minute
- [ ] Eleven wrong passwords in a row get "Too many sign-in attempts", even when tried from two browsers
- [ ] Today's roster shows shifts, and attendance can be marked on a phone
- [ ] A supervisor link opens on a phone without signing in, and confirming the list works
- [ ] A report downloads as CSV and opens in Excel with names intact
- [ ] Creating a staff login shows a one-time password; signing in with it works

**Behind the scenes**
- [ ] The browser console shows no errors
- [ ] `pluggus-media-api` → **Logs** shows no errors; **Storage → pluggus-media-files** lists the uploaded files under `cv/` and `photo/`
- [ ] Pushing a small change to `main` redeploys the website, and the API too if `backend/` changed

The first request after about 5 minutes of no use takes a second or two longer: Neon's free plan pauses the database when idle and wakes it on the next request.

## Later

- **Custom domain:** add `demo.pluggusmedia.lk` to the website project and `api.pluggusmedia.lk` to the API project (Settings → Domains, then the DNS records Vercel shows). Then update `VITE_API_URL` (and redeploy the website) and `CORS_ORIGIN`, `PUBLIC_SITE_URL`, `PUBLIC_API_URL` on the API (and redeploy it).
- **Vercel plan:** the free Hobby plan is for personal, non-commercial use. Showing the demo to clients may count as commercial use; check Vercel's fair-use guidelines and move to Pro if needed.
- **Backups:** Neon's free plan keeps a short restore window. Move to a paid plan before anyone relies on the data.
- **Real people's data:** the demo holds sample data only. Before real candidates sign up, complete the data-protection items in the system analysis (privacy notice, retention, who can see CVs).
- **Costs:** on the free plans nothing is charged; services pause or slow down at their limits instead. Moving to paid plans later (Vercel Pro, a paid Neon plan) adds monthly costs; check current pricing first.

## If something goes wrong

| Problem | Fix |
| --- | --- |
| API build fails at "prisma migrate deploy" | The project has no database yet (step 1.4), or `DATABASE_URL_UNPOOLED` is missing from the Production environment |
| `/api/health` shows "Invalid environment variables" in the function log | The lines below it name each setting that's missing or wrong. Fix it in Environment Variables, then redeploy |
| The website says it can't reach the server, or the browser console shows a CORS error | `CORS_ORIGIN` on the API must exactly match the website address (https, no trailing slash), and `VITE_API_URL` on the website must be the API address. Redeploy after changing either |
| Forms or sign-in fail with a server error, or uploads hang | Check `NODEJS_HELPERS` is `0` on the API project, then redeploy |
| Uploading a CV fails, or the log says `BLOB_READ_WRITE_TOKEN` is required | The Blob store must be connected to the Production environment (step 1.5). If the variable is missing, open the store's settings, copy `BLOB_READ_WRITE_TOKEN`, add it under Environment Variables (Sensitive), then redeploy |
| Uploads stop with a storage error near the end of a month | The free Blob allowance is used up; it resets next month. Delete test files under **Storage → pluggus-media-files**, or move to Vercel Pro |
| An upload says "Request Entity Too Large" (413) | The files together are over Vercel's 4.5 MB limit. The form's own limits (3 MB CV, 1 MB photo) should prevent this |
| `/admin` or a job link shows Vercel's 404 page | The website project's Root Directory must be `frontend`, so that `frontend/vercel.json` is used |
| The seed says "Can't reach database server" | Use `DATABASE_URL_UNPOOLED` (no `-pooler` in the host), and check your internet connection |
| Staff are signed out | Sign-ins end after 8 hours (7 days with "keep me signed in"), and whenever `JWT_SECRET` changes |
