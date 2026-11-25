import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('queplan.consent.v1', JSON.stringify('essential'));
    window.localStorage.setItem('queplan.hint-seen.v1', JSON.stringify(true));
    window.localStorage.setItem('queplan.lang', JSON.stringify('es'));
  });
});

test('?item=<slug> opens the shared detail and clears the query', async ({ page }) => {
  await page.goto('/?item=paprika');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).toHaveURL((url) => !url.searchParams.has('item'));
});

test('an unknown ?item slug reports an unavailable plan', async ({ page }) => {
  await page.goto('/?item=does-not-exist');
  await expect(page.getByText('Este plan ya no está disponible.')).toBeVisible();
  await expect(page).toHaveURL((url) => !url.searchParams.has('item'));
});
