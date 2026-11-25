import { expect, test, type Page } from '@playwright/test';

const routes = ['/', '/saved', '/map', '/profile', '/p/paprika', '/admin'];

/**
 * WCAG 2.2 AA 2.5.8 requires a 24x24 CSS px target unless an exception applies.
 * Exempt here: the focus-only skip link, and third-party map attribution links
 * whose hit area is controlled by Google/Leaflet rather than by QuePlan.
 */
async function undersizedTargets(page: Page) {
  return page.evaluate(() => {
    const selector = 'a[href], button, [role="button"], input, select, textarea';
    return Array.from(document.querySelectorAll(selector))
      .filter((el) => {
        const className = el.getAttribute('class') ?? '';
        if (className.includes('sr-only')) return false;
        if (el.closest('.leaflet-control-attribution, .gm-style')) return false;
        // Google injects its own auth-error panel outside .gm-style.
        if (el.closest('a[href*="developers.google.com/maps"]')) return false;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      })
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      })
      .filter((target) => target.width < 24 || target.height < 24);
  });
}

test.describe('Mobile touch targets', () => {
  for (const route of routes) {
    test(`${route} meets the 24 px minimum`, async ({ page }) => {
      test.skip(
        test.info().project.name !== 'mobile-chrome',
        'Touch targets are checked on mobile.',
      );
      await page.addInitScript(() => {
        window.localStorage.setItem('queplan.consent.v1', JSON.stringify('essential'));
        window.localStorage.setItem('queplan.hint-seen.v1', JSON.stringify(true));
        window.localStorage.setItem('queplan.lang', JSON.stringify('es'));
      });
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      expect(await undersizedTargets(page), `${route} undersized targets`).toEqual([]);
    });
  }
});
