import { expect, test, type Page } from '@playwright/test';

async function openMap(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem('queplan.consent.v1', JSON.stringify('essential'));
    window.localStorage.setItem('queplan.hint-seen.v1', JSON.stringify(true));
    window.localStorage.setItem('queplan.lang', JSON.stringify('es'));
  });
  await page.goto('/map');
  await expect(page.locator('.leaflet-container, .gm-style').first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/planes en el mapa/)).toBeVisible();
  // Let the initial fitBounds animation settle before interacting with markers.
  await page.waitForTimeout(400);
}

test('a marker mini-card opens the shared detail sheet', async ({ page }) => {
  test.skip(!!process.env.PLAYWRIGHT_CLOUD, 'Leaflet marker DOM is absent with Google Maps');
  await openMap(page);
  const marker = page.locator('.queplan-marker').first();
  await expect(marker).toBeVisible();
  await marker.focus();
  await page.keyboard.press('Enter');

  const popup = page.locator('.leaflet-popup');
  await expect(popup).toBeVisible();
  await expect(popup.getByRole('button', { name: 'Ver detalles' })).toBeVisible();
  await popup.locator('[data-detail]').dispatchEvent('click');
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('using my location persists coordinates and recentres the map', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -17.3938, longitude: -66.157 });
  await openMap(page);
  await page.getByRole('button', { name: 'Centrar en mi ubicación' }).click();
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(window.localStorage.getItem('queplan.coords.v1') ?? 'null')),
    )
    .toEqual({ lat: -17.3938, lng: -66.157 });
});

test('type chips and legend keep the map result count in sync', async ({ page }) => {
  await openMap(page);
  await expect(page.getByText(/planes en el mapa/)).toBeVisible();
  await page
    .getByRole('button', { name: /Comida/ })
    .first()
    .click();
  await expect(page.getByText(/de \d+ planes/)).toBeVisible();
  await expect(page.getByText('Voluntariado (misión)', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Centrar en la ciudad' }).click();
  await expect(page.getByText(/de \d+ planes/)).toBeVisible();
});
