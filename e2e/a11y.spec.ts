import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Dismiss first-visit overlays before auditing the underlying page. */
async function prepare(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript((preferredTheme) => {
    window.localStorage.setItem('queplan.consent.v1', JSON.stringify('essential'));
    window.localStorage.setItem('queplan.hint-seen.v1', JSON.stringify(true));
    window.localStorage.setItem('queplan.lang', JSON.stringify('es'));
    window.localStorage.setItem('queplan.theme.v1', JSON.stringify(preferredTheme));
  }, theme);
}

const routes = ['/', '/saved', '/map', '/profile', '/p/paprika', '/admin'];

test.describe('Accessibility', () => {
  for (const theme of ['light', 'dark'] as const) {
    for (const route of routes) {
      test(`${route} in ${theme} has no serious or critical axe violations`, async ({ page }) => {
        await prepare(page, theme);
        await page.goto(route);
        // Remote analytics/fetch connections never settle to networkidle in cloud mode.
        await page.waitForLoadState(
          process.env.PLAYWRIGHT_CLOUD ? 'domcontentloaded' : 'networkidle',
        );
        await expect(page.locator('main')).toBeVisible();
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        const blocking = results.violations.filter(
          (violation) => violation.impact === 'serious' || violation.impact === 'critical',
        );
        expect(
          blocking.map(
            (violation) =>
              `${violation.id}: ${violation.nodes.map((node) => node.target).join(', ')}`,
          ),
        ).toEqual([]);
      });
    }
  }
});
