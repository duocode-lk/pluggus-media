# Deploying the demo

The website runs on **Vercel**. The API, the PostgreSQL database and the file bucket (CVs and photos) run on **Railway**. Both deploy automatically from the GitHub repository `duocode-lk/pluggus-media` whenever `main` changes.

```
Browser ──► Vercel: frontend/ (static React site)
              │ calls VITE_API_URL
              ▼
           Railway: backend/ (Express API)
              ├── Postgres (private network)
              └── Bucket (private; staff get 60-second signed links)
```

Each side needs the other's address, so the order matters:

1. Railway: create the database, the bucket and the API service, and get the API's address.
2. Vercel: deploy the website with the API's address, and get the website's address.
3. Railway: fill in the API's settings, including the website's address. The API starts.
4. Railway: add the sample data once.
5. Check the live demo against the launch checklist.

You need accounts on Railway and Vercel, both signed in with a GitHub account that can see the repository.

## 1. Railway: database, bucket and API address

1. In Railway, **New Project → Empty Project**. Rename it `pluggus-media`.
2. **Create → Database → PostgreSQL.** Railway creates the database and its `DATABASE_URL`.
3. **Create → Bucket.** Name it `files`. Choose the region closest to Sri Lanka that is offered (it can't be changed later). Open the bucket's **Credentials** tab and note whether it says to use **virtual-hosted** or **path-style** URLs.
4. **Create → GitHub Repo → `duocode-lk/pluggus-media`.** Rename the new service `api`. Railway starts a first build straight away; it fails because the service isn't set up yet. That's expected.
5. In the `api` service, **Settings**:

   | Setting | Value |
   | --- | --- |
   | Source → Root Directory | `/backend` |
   | Source → Branch | `main` |
   | Build → Watch Paths | `/backend/**` (website-only changes don't redeploy the API) |
   | Build → Build Command | `npm run build` |
   | Deploy → Start Command | `npm start` |
   | Deploy → Pre-deploy Command | `npx prisma migrate deploy` (updates the database before each new version starts) |
   | Deploy → Healthcheck Path | `/api/health` (a new version only goes live once it can reach the database) |
   | Deploy → Restart Policy | On failure |
   | Networking → Public Networking | **Generate Domain**, target port `8080` (the API listens there once step 3 sets `PORT`). This is the **API address**, e.g. `https://api-production-1234.up.railway.app` |

   These settings live in the dashboard. Railway's `railway.json` config file is being retired, so the repository doesn't have one.

## 2. Vercel: the website

1. In Vercel, **Add New → Project**, import `duocode-lk/pluggus-media`.
2. **Root Directory:** `frontend`. Vercel detects Vite (build `npm run build`, output `dist`). Leave those as they are.
3. **Environment Variables:** `VITE_API_URL` = the API address from step 1.5, without a trailing slash.
4. **Deploy.** The address it gives you, e.g. `https://pluggus-media.vercel.app`, is the **website address**.

`frontend/vercel.json` already sends every page address to the app (so `/jobs/…` and `/admin` open directly), caches built files for a year and adds security headers. The site's `robots.txt` points search engines at the API's sitemap, and is built from `VITE_API_URL`; if you change that variable, redeploy the website.

## 3. Railway: the API's settings

In the `api` service, **Variables → Raw Editor**, paste this and fill in the blanks:

```
NODE_ENV=production
PORT=8080
DATABASE_URL=${{Postgres.DATABASE_URL}}
JWT_SECRET=
CORS_ORIGIN=https://<website address>
PUBLIC_SITE_URL=https://<website address>
PUBLIC_API_URL=https://<API address>
S3_ENDPOINT=${{files.ENDPOINT}}
S3_REGION=${{files.REGION}}
S3_BUCKET=${{files.BUCKET}}
S3_ACCESS_KEY_ID=${{files.ACCESS_KEY_ID}}
S3_SECRET_ACCESS_KEY=${{files.SECRET_ACCESS_KEY}}
S3_FORCE_PATH_STYLE=false
SEED_PASSWORD=
FACEBOOK_ENABLED=false
```

- `JWT_SECRET`: signs staff sign-ins. Make one on your computer with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` and paste it. Don't reuse it anywhere else. Changing it later signs every staff member out.
- `SEED_PASSWORD`: the password for the four demo staff logins, at least 10 characters. Keep it somewhere safe; you'll give it to the people trying the demo.
- `${{Postgres.…}}` and `${{files.…}}` copy values from the database and bucket services. If your services have other names, use those names, or pick the values from the autocomplete list.
- `S3_FORCE_PATH_STYLE=true` only if the bucket's Credentials tab said path-style.
- No trailing slashes on the addresses.

Click **Deploy**. The API refuses to start in production if a bucket setting is missing or an address still says `localhost`; the deploy log names the setting. When it's live, open `<API address>/api/health`: it should show `"status":"ok"` with the database `"ok"`.

## 4. Railway: the sample data (once)

The seed adds the four staff logins, sample companies, jobs, candidates, shifts and attendance. It only adds obviously fake data (555 phone numbers, "Sample … (Pvt) Ltd").

Easiest, from the dashboard:

1. `api` → **Settings → Deploy → Pre-deploy Command**: change it to `npx prisma migrate deploy && npm run seed`.
2. **Deployments → the latest one → ⋮ → Redeploy.** The pre-deploy log ends with the seed's summary.
3. Change the pre-deploy command back to `npx prisma migrate deploy`. Running the seed again later resets the sample jobs' shifts and attendance, so don't leave it in.
4. Optionally remove `SEED_PASSWORD` from the variables; it isn't used after seeding.

Or with the Railway CLI (needs an SSH key added to Railway): `railway ssh --service api -- npm run seed`.

## 5. Launch checklist

Open the website address in a fresh private window.

**Public site**
- [ ] The home page shows jobs from the API, and the "System status" page (`/status`) says everything is working
- [ ] Job filters change the address bar; copying a `/jobs/…` link into a new tab opens that job
- [ ] Applying for a job, joining the team, asking for staff and the contact form each succeed and appear in the dashboard
- [ ] Sharing a job: `<API address>/api/share/jobs/<job slug>` shows the job's title and the Pluggus picture in a link preview (e.g. paste it into a WhatsApp chat)
- [ ] Light and dark theme both look right on a phone

**Dashboard** (`/admin`, `owner@demo.pluggus.lk` and the others with your `SEED_PASSWORD`)
- [ ] All four logins work; the recruiter doesn't see Staff, Activity or Settings
- [ ] A CV uploaded on the public site opens from the candidate's page in the dashboard, and the link stops working after a minute
- [ ] Today's roster shows shifts, and attendance can be marked on a phone
- [ ] A supervisor link opens on a phone without signing in, and confirming the list works
- [ ] A report downloads as CSV and opens in Excel with names intact
- [ ] Creating a staff login shows a one-time password; signing in with it works

**Behind the scenes**
- [ ] The browser console shows no errors
- [ ] Railway's `api` logs show no errors; the database and bucket show usage
- [ ] Pushing a small change to `main` redeploys the website (and the API only if `backend/` changed)

## 6. Later

- **Custom domain:** add `demo.pluggusmedia.lk` in Vercel's Domains settings and `api.pluggusmedia.lk` in Railway's, using the DNS records each one shows. Then update `VITE_API_URL` (and redeploy the website) and `CORS_ORIGIN`, `PUBLIC_SITE_URL`, `PUBLIC_API_URL` on Railway.
- **Backups:** turn on Railway's database backups before anyone relies on the data.
- **Real people's data:** the demo holds sample data only. Before real candidates sign up, complete the data-protection items in the system analysis (privacy notice, retention, who can see CVs).
- **Costs:** both services charge by usage beyond their free or starter allowance. Check current pricing on each provider's site, and set a usage limit in Railway's billing settings.

## If something goes wrong

| Problem | Fix |
| --- | --- |
| Railway deploy log: "Invalid environment variables" | The lines below it name each setting that's missing or wrong. Fix it under Variables; Railway redeploys |
| Railway build log shows a Node version other than 24 | Tell Claude Code; the build needs Node 24 |
| Pre-deploy fails with "Can't reach database server" | `DATABASE_URL` must be `${{Postgres.DATABASE_URL}}`, and the database service must be running |
| The website says it can't reach the server, or the browser console shows a CORS error | `CORS_ORIGIN` on Railway must exactly match the website address (https, no trailing slash), and `VITE_API_URL` on Vercel must be the API address. Redeploy the website after changing `VITE_API_URL` |
| Uploading a CV fails | Check the five `S3_` settings. If the bucket's Credentials tab says path-style, set `S3_FORCE_PATH_STYLE=true` |
| `/admin` or a job link shows Vercel's 404 page | Vercel's Root Directory must be `frontend`, so that `frontend/vercel.json` is used |
| Staff are signed out | Sign-ins end after 8 hours (7 days with "keep me signed in"), and when `JWT_SECRET` changes |
