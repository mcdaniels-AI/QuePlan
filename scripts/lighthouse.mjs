/**
 * Repeatable Lighthouse audit against a running preview/production build.
 *
 *   npm run preview   # in another terminal, on :4173
 *   npm run lighthouse
 *
 * Uses the Chromium binary bundled with Playwright so no system Chrome or
 * keychain prompt is required. Exits non-zero when a category falls below its
 * production budget.
 */
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';
import { chromium } from 'playwright';

const url = process.env.LIGHTHOUSE_URL ?? 'http://localhost:4173/';
const minimum = {
  performance: 70,
  accessibility: 100,
  'best-practices': 100,
  seo: 100,
};

const chrome = await launch({
  chromePath: chromium.executablePath(),
  chromeFlags: ['--headless', '--no-sandbox'],
});

try {
  const result = await lighthouse(url, {
    port: chrome.port,
    output: 'json',
    logLevel: 'error',
    onlyCategories: Object.keys(minimum),
  });
  if (!result?.lhr) throw new Error('Lighthouse did not return a report');

  const scores = Object.fromEntries(
    Object.entries(result.lhr.categories).map(([key, category]) => [
      key,
      Math.round((category.score ?? 0) * 100),
    ]),
  );
  const metrics = {
    lcp: result.lhr.audits['largest-contentful-paint']?.displayValue,
    cls: result.lhr.audits['cumulative-layout-shift']?.displayValue,
    tbt: result.lhr.audits['total-blocking-time']?.displayValue,
  };
  console.log('Lighthouse scores', JSON.stringify(scores));
  console.log('Core metrics', JSON.stringify(metrics));

  const failures = Object.entries(minimum).filter(([key, floor]) => (scores[key] ?? 0) < floor);
  if (failures.length) {
    console.error('Below budget:', failures.map(([key, floor]) => `${key} < ${floor}`).join(', '));
    process.exitCode = 1;
  }
} finally {
  await new Promise((resolve) => chrome.kill(resolve));
}
