/**
 * npm run seed — fills the database with sample demo data. Safe to run repeatedly: staff, companies,
 * candidates and jobs are updated in place, and seeded jobs get a fresh schedule around today.
 * Settings already edited in the dashboard are left alone.
 */
import { prisma } from '../src/db.js';
import { runSeed } from '../src/seed/index.js';

const password = process.env.SEED_PASSWORD;
if (!password || password.length < 10 || password.startsWith('change-me')) {
  console.error(
    'Set SEED_PASSWORD (at least 10 characters, not the example value) before seeding.',
  );
  process.exit(1);
}

try {
  const summary = await runSeed(prisma, { password, log: (m) => console.log(`• ${m}`) });
  console.log('Seed complete:');
  console.table(summary);
} catch (err) {
  console.error('Seed failed:', err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
