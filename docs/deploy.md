# Deploying the demo

Everything runs on free or low-cost plans:

| Part | Where | What it is |
| --- | --- | --- |
| Website (`frontend/`) | **Vercel**, project `pluggus-media` | The static React site |
| API (`backend/`) | **Vercel**, project `pluggus-media-api` | The Express API, running as one Vercel Function in Singapore |
| Database | **Neon** (through Vercel) | PostgreSQL, Singapore |
| CVs and photos | **Cloudflare R2** | A private S3-compatible bucket; staff get 60-second links |

```
Browser ──► Vercel: pluggus-media (static site)
              │ calls VITE_API_URL
              ▼
           Vercel: pluggus-media-api (one function, region sin1)
              ├── Neon PostgreSQL (pooled address for the API, direct address for migrations)
              └── Cloudflare R2 bucket (private, presigned links)
```

Both Vercel projects deploy automatically from the GitHub repository `duocode-lk/pluggus-media` whenever `main` changes. Production builds of the API also update the database (migrations) before the new version goes live.

You need: a Vercel account signed in with a GitHub account that can see the repository, and a Cloudflare account.

## How the API runs on Vercel

You don't need this to deploy; it explains the files involved.

- `backend/vercel.json` tells Vercel to build with `npm run vercel-build`, run the API in Singapore (`sin1`, next to the database), and send every path to `backend/api/index.js`.
- `backend/api/index.js` loads the Express app compiled to `backend/dist/`. Locally the API still starts from `src/server.ts` with `npm run dev`.
- `npm run vercel-build` compiles the API, then, on production builds only, runs `prisma migrate deploy` against Neon's direct address. If a migration fails, the build fails and the previous version stays live. Preview builds (other branches) skip migrations, so they can't change the live database.
- Vercel rejects requests over 4.5 MB, so uploads are limited to a 3 MB CV and a 1 MB photo.
- Sign-in and form limits are counted in the database (`RateLimit` table), because Vercel runs many short-lived copies of the API.

## Step 1. Cloudflare R2: the file bucket

1. In the Cloudflare dashboard, open **R2 Object Storage**. The first time, Cloudflare asks you to turn R2 on and may ask for a payment method; the free allowance (10 GB stored) is far more than the demo needs.
2. **Create bucket.** Name `pluggus-media-files`. Location: **Automatic**, with the location hint **Asia-Pacific**. Leave it private (no public access, no custom domain).
3. Back on the R2 overview, **Manage API tokens → Create API token**:
   - Permissions: **Object Read & Write**
   - Specify bucket: **only `pluggus-media-files`**
   - TTL: forever
4. Cloudflare then shows the token's **Access Key ID**, **Secret Access Key** and the **S3 endpoint** (`https://<account id>.r2.cloudflarestorage.com`). Copy them somewhere safe now: the secret is shown only once. They go into Vercel in step 4.

## Step 2. Vercel: the API project and its database

1. In Vercel, **Add New → Project**, import `duocode-lk/pluggus-media`.
2. **Project Name:** `pluggus-media-api`. **Root Directory:** `backend`. Framework Preset: **Other** (the build settings come from `backend/vercel.json`).
3. **Deploy.** This first build fails at the migration step because there's no database yet. That's expected.
4. In the project, **Storage → Create Database → Neon** (Serverless Postgres). Accept the terms, then:
   - Region: **Singapore (aws-ap-southeast-1)**
   - Plan: **Free**
   - Name: `pluggus-media`
5. When asked which environments to connect, tick **Production** (Preview and Development are optional). Vercel adds `DATABASE_URL` (pooled, used by the API) and `DATABASE_URL_UNPOOLED` (direct, used by migrations) to the project. You never copy the database password by hand.
6. Note the API's address: **Settings → Domains** shows `pluggus-media-api.vercel.app` (or a variant if that name was taken). This is the **API address**.

## Step 3. Vercel: the website project

1. **Add New → Project**, import `duocode-lk/pluggus-media` again.
2. **Project Name:** `pluggus-media`. **Root Directory:** `frontend`. Vercel detects Vite; leave the build settings as they are.
3. **Environment Variables:** `VITE_API_URL` = `https://<API address>` (no trailing slash).
4. **Deploy.** Its address, e.g. `https://pluggus-media.vercel.app`, is the **website address**.

`frontend/vercel.json` already sends every page address to the app (so `/jobs/…` and `/admin` open directly), caches built files for a year and adds security headers. The site's `robots.txt` is built from `VITE_API_URL`; redeploy the website if you change that variable.

## Step 4. Vercel: the API's settings

In `pluggus-media-api`, **Settings → Environment Variables**. Add each of these for the **Production** environment (tick Preview too if you want preview deployments of the API to work):

| Name | Value |
| --- | --- |
| `JWT_SECRET` | A new random secret. Make one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. Mark it **Sensitive** |
| `CORS_ORIGIN` | `https://<website address>` |
| `PUBLIC_SITE_URL` | `https://<website address>` |
| `PUBLIC_API_URL` | `https://<API address>` |
| `S3_ENDPOINT` | The R2 S3 endpoint from step 1 |
| `S3_REGION` | `auto` |
| `S3_BUCKET` | `pluggus-media-files` |
| `S3_ACCESS_KEY_ID` | From step 1. Mark it **Sensitive** |
| `S3_SECRET_ACCESS_KEY` | From step 1. Mark it **Sensitive** |
| `NODEJS_HELPERS` | `0` (lets Express and the upload handler read request bodies themselves) |
| `FACEBOOK_ENABLED` | `false` |

No trailing slashes on the addresses. `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are already there from step 2. `NODE_ENV` doesn't need setting: on Vercel the API always runs in production mode.

Then **Deployments → the failed deployment → ⋮ → Redeploy**. This time the build log ends with the migrations being applied. Open `https://<API address>/api/health`: it should show `"status":"ok"` and `"database":"ok"`.

The API refuses to start in production if a bucket setting is missing or an address still says `localhost`; the function's log (**Logs** tab) names the setting.

## Step 5. The sample data (once, from your computer)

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

## Step 6. Launch checklist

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
- [ ] `pluggus-media-api` → **Logs** shows no errors; the R2 bucket lists the uploaded files
- [ ] Pushing a small change to `main` redeploys the website, and the API too if `backend/` changed

The first request after about 5 minutes of no use takes a second or two longer: Neon's free plan pauses the database when idle and wakes it on the next request.

## Later

- **Custom domain:** add `demo.pluggusmedia.lk` to the website project and `api.pluggusmedia.lk` to the API project (Settings → Domains, then the DNS records Vercel shows). Then update `VITE_API_URL` (and redeploy the website) and `CORS_ORIGIN`, `PUBLIC_SITE_URL`, `PUBLIC_API_URL` on the API (and redeploy it).
- **Vercel plan:** the free Hobby plan is for personal, non-commercial use. Showing the demo to clients may count as commercial use; check Vercel's fair-use guidelines and move to Pro if needed.
- **Backups:** Neon's free plan keeps a short restore window. Move to a paid plan before anyone relies on the data.
- **Real people's data:** the demo holds sample data only. Before real candidates sign up, complete the data-protection items in the system analysis (privacy notice, retention, who can see CVs).
- **Costs:** Vercel, Neon and Cloudflare charge only beyond their free allowances. Check current pricing on each provider's site, and set spending limits where offered.

## If something goes wrong

| Problem | Fix |
| --- | --- |
| API build fails at "prisma migrate deploy" | The project has no database yet (step 2.4), or `DATABASE_URL_UNPOOLED` is missing from the Production environment |
| `/api/health` shows "Invalid environment variables" in the function log | The lines below it name each setting that's missing or wrong. Fix it in Environment Variables, then redeploy |
| The website says it can't reach the server, or the browser console shows a CORS error | `CORS_ORIGIN` on the API must exactly match the website address (https, no trailing slash), and `VITE_API_URL` on the website must be the API address. Redeploy after changing either |
| Forms or sign-in fail with a server error, or uploads hang | Check `NODEJS_HELPERS` is `0` on the API project, then redeploy |
| Uploading a CV fails | Check the five `S3_` settings, and that the R2 token can read and write `pluggus-media-files` |
| An upload says "Request Entity Too Large" (413) | The files together are over Vercel's 4.5 MB limit. The form's own limits (3 MB CV, 1 MB photo) should prevent this |
| `/admin` or a job link shows Vercel's 404 page | The website project's Root Directory must be `frontend`, so that `frontend/vercel.json` is used |
| The seed says "Can't reach database server" | Use `DATABASE_URL_UNPOOLED` (no `-pooler` in the host), and check your internet connection |
| Staff are signed out | Sign-ins end after 8 hours (7 days with "keep me signed in"), and whenever `JWT_SECRET` changes |
