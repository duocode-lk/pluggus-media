// Runs at the end of the Vercel build (npm run vercel-build). Production builds update the database
// before the new version goes live; if a migration fails, the build fails and the old version stays.
// Preview builds skip it, so a test branch can never change the live database.
import { execSync } from 'node:child_process';

if (process.env.VERCEL_ENV === 'production') {
  execSync('npx prisma migrate deploy', { stdio: 'inherit' });
} else {
  console.log(`Skipping database migrations (VERCEL_ENV=${process.env.VERCEL_ENV ?? 'unset'}).`);
}
