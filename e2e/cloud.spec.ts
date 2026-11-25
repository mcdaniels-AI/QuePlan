import { expect, test } from '@playwright/test';

/**
 * Cloud-mode contract checks. Run with `PLAYWRIGHT_CLOUD=1` after building with
 * Supabase env vars. Rows written by these tests use an `e2e-cloud-` session
 * prefix so they can be removed from the live project afterwards.
 */
test.beforeEach(async ({ page }) => {
  test.skip(!process.env.PLAYWRIGHT_CLOUD, 'cloud-mode only');
  await page.addInitScript(() => {
    const today = new Date().toISOString().slice(0, 10);
    const id = `e2e-cloud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem('queplan.consent.v1', JSON.stringify('accepted'));
    window.localStorage.setItem('queplan.hint-seen.v1', JSON.stringify(true));
    window.localStorage.setItem('queplan.lang', JSON.stringify('es'));
    window.localStorage.setItem(
      'queplan.session.v1',
      JSON.stringify({ date: today, id } satisfies { date: string; id: string }),
    );
  });
});

test('anonymous deck loads from Supabase and actions stay local', async ({ page }) => {
  await page.goto('/');
  const skip = page.getByRole('button', { name: 'Pasar este plan' });
  await expect(skip).toBeEnabled({ timeout: 20_000 });
  await expect(page.getByText('Por qué te sale', { exact: false }).first()).toBeVisible();

  const analytics = page.waitForResponse(
    (response) =>
      response.url().includes('/rest/v1/analytics_events') &&
      response.request().method() === 'POST',
  );
  await skip.click();
  await expect(page.getByText('Plan descartado')).toBeVisible();
  expect((await analytics).status()).toBe(201);

  const actions = await page.evaluate(
    () =>
      JSON.parse(window.localStorage.getItem('queplan.actions.v1') ?? '{}') as Record<
        string,
        unknown
      >,
  );
  expect(Object.keys(actions).length).toBeGreaterThan(0);
});

test('anonymous report is accepted by Supabase with the test session', async ({ page }) => {
  await page.goto('/?item=paprika');
  const detail = page.getByRole('dialog').first();
  await expect(detail).toBeVisible({ timeout: 20_000 });
  await detail.getByRole('button', { name: 'Reportar' }).first().click();

  const dialog = page.getByRole('dialog').filter({ hasText: 'Reportar un problema' });
  await dialog.getByRole('radio', { name: 'Otro problema' }).check();
  await dialog.getByLabel('Detalle adicional').fill(`e2e-cloud-${Date.now()}`);

  const report = page.waitForResponse(
    (response) =>
      response.url().includes('/rest/v1/reports') && response.request().method() === 'POST',
  );
  await dialog.getByRole('button', { name: 'Enviar reporte' }).click();
  expect((await report).status()).toBe(201);
  await expect(page.getByText('Gracias. Revisaremos este reporte.')).toBeVisible();
});
