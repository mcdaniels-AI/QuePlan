#!/usr/bin/env node
/**
 * Builds public/sitemap.xml from static routes plus item slugs found in the
 * demo seed. With Supabase credentials it can be extended to query the DB;
 * the checked-in demo data keeps CI deterministic.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = (process.env.SITE_URL ?? 'https://queplan.app').replace(/\/$/, '');
const seed = readFileSync(resolve(root, 'src/lib/demo/seed.ts'), 'utf8');

const slugs = [...seed.matchAll(/slug:\s*'([a-z0-9-]+)'/g)].map((match) => match[1]);
const staticRoutes = [
  '/',
  '/saved',
  '/map',
  '/profile',
  '/for-businesses',
  '/privacy',
  '/terms',
  '/cookies',
];

const urls = [
  ...staticRoutes.map((path) => ({ path, priority: path === '/' ? '1.0' : '0.6' })),
  ...slugs.map((slug) => ({ path: `/p/${slug}`, priority: '0.8' })),
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    ({ path, priority }) => `  <url>
    <loc>${site}${path}</loc>
    <changefreq>weekly</changefreq>
    <priority>${priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;

mkdirSync(resolve(root, 'public'), { recursive: true });
writeFileSync(resolve(root, 'public/sitemap.xml'), xml);
console.log(`sitemap: wrote ${urls.length} URLs to public/sitemap.xml`);
