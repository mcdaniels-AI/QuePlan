import { expect, test } from '@playwright/test';

test('cached app shell and recent plans stay usable offline', async ({ page, context }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('queplan.consent.v1', JSON.stringify('essential'));
    window.localStorage.setItem('queplan.hint-seen.v1', JSON.stringify(true));
    window.localStorage.setItem('queplan.lang', JSON.stringify('es'));
  });

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('button', { name: 'Pasar este plan' })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Reload once so the active worker controls the page before the network is cut.
  await page.reload();
  await page.waitForLoadState('networkidle');

  await context.setOffline(true);
  await page.goto('/saved');
  await expect(page.getByText('Estás sin conexión', { exact: false }).first()).toBeVisible();
  await expect(page).toHaveTitle(/Tus guardados/);

  await context.setOffline(false);
  await page.reload();
  await expect(page.getByText('Estás sin conexión', { exact: false })).toHaveCount(0);
});
