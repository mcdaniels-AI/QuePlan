import { expect, test, type Page } from '@playwright/test';

const viewports = [
  { name: '360×640 es light', width: 360, height: 640, theme: 'light', lang: 'es' },
  { name: '390×844 en dark', width: 390, height: 844, theme: 'dark', lang: 'en' },
  { name: '768×1024 es light', width: 768, height: 1024, theme: 'light', lang: 'es' },
  { name: '1280×800 en dark', width: 1280, height: 800, theme: 'dark', lang: 'en' },
  { name: '1440×900 es light', width: 1440, height: 900, theme: 'light', lang: 'es' },
] as const;
const routes = ['/', '/map', '/p/paprika'];

async function prepare(page: Page, config: (typeof viewports)[number]) {
  await page.setViewportSize({ width: config.width, height: config.height });
  await page.addInitScript(({ theme, lang }) => {
    window.localStorage.setItem('queplan.consent.v1', JSON.stringify('essential'));
    window.localStorage.setItem('queplan.hint-seen.v1', JSON.stringify(true));
    window.localStorage.setItem('queplan.lang', JSON.stringify(lang));
    window.localStorage.setItem('queplan.theme.v1', JSON.stringify(theme));
  }, config);
}

/** Layout invariants that complement the reviewed screenshot matrix. */
test.describe('Visual layout', () => {
  for (const config of viewports) {
    for (const route of routes) {
      test(`${route} at ${config.name} has no horizontal overflow`, async ({ page }) => {
        test.skip(
          test.info().project.name !== 'mobile-chrome',
          'Viewport matrix is exercised once.',
        );
        await prepare(page, config);
        await page.goto(route);
        await page.waitForLoadState('domcontentloaded');
        await expect(page.locator('main')).toBeVisible();
        await page.waitForTimeout(300);

        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          viewport: window.innerWidth,
        }));
        expect(metrics.scrollWidth, `${route} overflows at ${config.name}`).toBeLessThanOrEqual(
          metrics.viewport + 1,
        );
      });
    }
  }

  test('detail sheet stays inside a 320 px viewport', async ({ page }) => {
    test.skip(test.info().project.name !== 'mobile-chrome', 'Viewport matrix is exercised once.');
    await page.setViewportSize({ width: 320, height: 720 });
    await page.addInitScript(() => {
      window.localStorage.setItem('queplan.consent.v1', JSON.stringify('essential'));
      window.localStorage.setItem('queplan.hint-seen.v1', JSON.stringify(true));
      window.localStorage.setItem('queplan.lang', JSON.stringify('es'));
    });
    await page.goto('/?item=paprika');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(-1);
    expect(box!.x + box!.width).toBeLessThanOrEqual(321);
    await expect(dialog.getByRole('button', { name: /Cerrar|Close/ })).toBeVisible();
  });
});
