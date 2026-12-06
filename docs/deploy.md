# Deploying the demo

The frontend runs on **Vercel**; the backend API, PostgreSQL database and file storage run on **Railway**. Both deploy automatically from one GitHub repository whenever you push.

```
Browser ──► Vercel (frontend/, static React app)
              │  calls VITE_API_URL
              ▼
           Railway: backend service (backend/, Express API)
              ├── Postgres (DATABASE_URL, private network)
              └── Bucket (CVs and photos, private)
```

## 1. Put the code on GitHub
1. Create a private repository, for example `pluggus-media-demo`.
2. Push this folder. Check that no `.env` file is included.

## 2. Railway: database, storage and API
1. Create a new Railway project.
2. **+ New → Database → PostgreSQL.** Railway creates the database and its `DATABASE_URL` variable.
3. **+ New → Bucket** for uploads. Note its credentials (endpoint, bucket name, access key, secret key).
4. **+ New → GitHub Repo** and pick the repository. In the new service's **Settings**, set **Root Directory** to `/backend`, so Railway builds only the API.
5. In the service's **Variables** tab add:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (reference to the database, uses the private network) |
   | `JWT_SECRET` | a long random string |
   | `CORS_ORIGIN` | your Vercel address, added after step 3 (for example `https://pluggus-media-demo.vercel.app`) |
   | `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION` | from the bucket (reference variables if offered) |
   | `SEED_PASSWORD` | password for the three demo staff logins |
   | `FACEBOOK_ENABLED` | `false` |

6. In **Settings → Deploy**, set the **pre-deploy command** to `npx prisma migrate deploy`, so each deploy updates the database first. Build command `npm run build`, start command `npm start`.
7. In **Settings → Networking**, click **Generate Domain**. This is your API address, for example `https://pluggus-api.up.railway.app`.
8. Open `<API address>/api/health`. It should say ok.
9. Seed the demo once: from your computer, with the Railway CLI linked to the project, run `railway run npm run seed` inside `backend/`. Or ask Claude Code to add a one-off seed command and run it from the Railway dashboard.

## 3. Vercel: the website
1. In Vercel, **Add New → Project** and import the same repository.
2. Set **Root Directory** to `frontend`. Vercel detects Vite: build `npm run build`, output `dist`.
3. Add the environment variable `VITE_API_URL` = your Railway API address from step 2.7.
4. Deploy. Copy the Vercel address and put it in Railway's `CORS_ORIGIN`, then redeploy the backend.
5. `frontend/vercel.json` must rewrite all routes to `index.html` so that links like `/jobs/12` and `/admin` work when opened directly:

   ```json
   { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
   ```

## 4. Check the live demo
- [ ] Home page loads with jobs from the API
- [ ] Job filters work, and `/jobs/<id>` opens directly from a fresh tab
- [ ] Each public form submits and appears in the dashboard
- [ ] A CV uploaded on the site can be downloaded only after staff login
- [ ] Staff login works for all three roles, and a recruiter cannot open Staff or Activity
- [ ] Today's roster shows seeded shifts and attendance can be marked on a phone
- [ ] CSV export downloads
- [ ] No errors in the browser console; Railway logs show no crashes

## 5. Custom domain (later)
Point `pluggusmedia.lk` (or `demo.pluggusmedia.lk`) at Vercel and `api.pluggusmedia.lk` at Railway from each dashboard's Domains settings, then update `VITE_API_URL` and `CORS_ORIGIN`.

## Costs and limits
Both services have free or low-cost starting plans, with usage-based charges as traffic and storage grow. Check current pricing on each provider's site before inviting real users. The demo holds sample data only; before real candidates register, complete the data-protection items in the system analysis.
