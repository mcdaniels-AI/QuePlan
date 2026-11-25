import { expect, test, type Page } from '@playwright/test';

interface Vitals {
  lcp?: number;
  cls: number;
  inp?: number;
}

/** Collect Core Web Vitals from the browser before app scripts run. */
function instrumentVitals() {
  const perf = window as unknown as { __vitals: Vitals };
  perf.__vitals = { cls: 0 };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) perf.__vitals.lcp = entry.startTime;
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const shift = entry as PerformanceEntry & { hadRecentInput?: boolean; value: number };
      if (!shift.hadRecentInput) perf.__vitals.cls += shift.value;
    }
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const event = entry as PerformanceEntry & { duration: number };
      perf.__vitals.inp = Math.max(perf.__vitals.inp ?? 0, event.duration);
    }
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('queplan.consent.v1', JSON.stringify('essential'));
    window.localStorage.setItem('queplan.hint-seen.v1', JSON.stringify(true));
    window.localStorage.setItem('queplan.lang', JSON.stringify('es'));
  });
  await page.addInitScript(instrumentVitals);
});

async function assertVitals(page: Page) {
  await page.waitForTimeout(800);
  const vitals = await page.evaluate(() => (window as unknown as { __vitals: Vitals }).__vitals);
  expect(vitals.lcp, 'LCP must be under 2.5s').toBeLessThan(2500);
  expect(vitals.cls, 'CLS must be under 0.1').toBeLessThan(0.1);
  if (vitals.inp !== undefined) {
    expect(vitals.inp, 'INP must be under 200ms').toBeLessThan(200);
  }
}

test('swipe deck stays within Core Web Vitals budgets', async ({ page }) => {
  test.skip(
    !!process.env.PLAYWRIGHT_CLOUD,
    'remote API latency is excluded from the local demo budgets',
  );
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Pasar este plan' }).click();
  await assertVitals(page);
});

test('map stays within Core Web Vitals budgets', async ({ page }) => {
  test.skip(
    !!process.env.PLAYWRIGHT_CLOUD,
    'remote API latency is excluded from the local demo budgets',
  );
  await page.goto('/map');
  await page.waitForLoadState('networkidle');
  await page
    .getByRole('button', { name: /Comida/ })
    .first()
    .click();
  await assertVitals(page);
});
