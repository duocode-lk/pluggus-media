// Keeps backend/src/shared and frontend/src/shared identical.
//   node scripts/shared.mjs check   → exit 1 if they differ (CI)
//   node scripts/shared.mjs sync    → copy backend → frontend
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const from = resolve(import.meta.dirname, '../src/shared');
const to = resolve(import.meta.dirname, '../../frontend/src/shared');
const mode = process.argv[2];

if (mode === 'sync') {
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
  console.log(`Copied ${from} → ${to}`);
} else if (mode === 'check') {
  const list = (dir) => (existsSync(dir) ? readdirSync(dir).sort() : []);
  const a = list(from);
  const b = list(to);
  const problems = [];
  for (const f of new Set([...a, ...b])) {
    if (!a.includes(f) || !b.includes(f))
      problems.push(`${f}: only in ${a.includes(f) ? 'backend' : 'frontend'}`);
    else if (readFileSync(join(from, f), 'utf8') !== readFileSync(join(to, f), 'utf8'))
      problems.push(`${f}: differs`);
  }
  if (problems.length) {
    console.error(
      'Shared code is out of sync (run `npm run sync:shared` in backend/):\n  ' +
        problems.join('\n  '),
    );
    process.exit(1);
  }
  console.log('Shared code is in sync.');
} else {
  console.error('Usage: node scripts/shared.mjs check|sync');
  process.exit(2);
}
