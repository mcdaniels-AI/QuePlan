/**
 * Fail the release build if a server-only credential leaked into dist/.
 * The browser may contain the Supabase anon key and the restricted Maps JS
 * key; service-role keys, management tokens and cron secrets must never ship.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const forbidden = [
  [/sb_secret_[A-Za-z0-9_-]{16,}/, 'Supabase secret key'],
  [/sbp_[A-Za-z0-9]{16,}/, 'Supabase management token'],
  [/service_role/i, 'service-role credential'],
  [/SUPABASE_DB_URL|SUPABASE_JWKS|CRON_SECRET/, 'server-only environment name'],
];

async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return filesIn(path);
      return /\.(js|css|html|json|map)$/.test(entry.name) ? [path] : [];
    }),
  );
  return files.flat();
}

const leaks = [];
for (const file of await filesIn('dist')) {
  const content = await readFile(file, 'utf8');
  for (const [pattern, label] of forbidden) {
    if (pattern.test(content)) leaks.push(`${file}: ${label}`);
  }
}

if (leaks.length) {
  console.error('Server credentials found in the client bundle:', leaks);
  process.exit(1);
}
console.log('No server credentials in dist/');
