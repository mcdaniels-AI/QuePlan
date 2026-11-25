import { expect, test, type Page } from '@playwright/test';

/** Dismiss first-visit overlays (privacy banner + swipe hint) if present. */
async function dismissOverlays(page: Page) {
  const essential = page.getByRole('button', { name: 'Solo lo esencial' });
  if (await essential.isVisible().catch(() => false)) {
    await essential.click();
  }

  const hint = page.getByRole('dialog');
  if (await hint.isVisible().catch(() => false)) {
    await hint.getByRole('button', { name: 'Entendido' }).click();
  }
}

test.describe('QuePlan smoke', () => {
  test.beforeEach(async ({ page }) => {
    // Skip first-visit prompts so every test starts on a clean, unobstructed view.
    await page.addInitScript(() => {
      window.localStorage.setItem('queplan.consent.v1', JSON.stringify('essential'));
      window.localStorage.setItem('queplan.hint-seen.v1', JSON.stringify(true));
      window.localStorage.setItem('queplan.lang', JSON.stringify('es'));
    });
  });

  test('home opens on the swipe deck and can skip a card', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Desliza para decidir' })).toBeVisible();
    await dismissOverlays(page);

    const skip = page.getByRole('button', { name: 'Pasar este plan' });
    await expect(skip).toBeEnabled({ timeout: 15_000 });
    await expect(page.getByText('Por qué te sale', { exact: false }).first()).toBeVisible();
    await skip.click();
    await expect(page.getByText('Plan descartado')).toBeVisible();
  });

  test('saved, map and profile routes render their headings', async ({ page }) => {
    await page.goto('/saved');
    await expect(page.getByRole('heading', { name: 'Guardados', level: 1 })).toBeVisible();

    await page.goto('/map');
    await expect(page.getByRole('heading', { name: 'Mapa', level: 1 })).toBeVisible();
    await expect(page.locator('.leaflet-container, .gm-style').first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText('Voluntariado (misión)', { exact: true })).toBeVisible();

    await page.goto('/profile');
    await expect(page.getByRole('heading', { name: 'Perfil', level: 1 })).toBeVisible();
  });

  test('keyboard shortcuts skip and undo a card', async ({ page }) => {
    await page.goto('/');
    await dismissOverlays(page);
    await expect(page.getByRole('button', { name: 'Pasar este plan' })).toBeEnabled({
      timeout: 15_000,
    });
    const original = await page.getByRole('heading', { level: 2 }).first().innerText();

    await page.keyboard.press('ArrowLeft');
    await expect(page.getByText('Plan descartado')).toBeVisible();

    await page.keyboard.press('z');
    await expect(page.getByText('Tarjeta recuperada')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(original);
  });

  test('a volunteer mission can be claimed and stays claimed', async ({ page }) => {
    await page.goto('/missions');
    await dismissOverlays(page);
    await expect(
      page.getByRole('heading', { name: 'Misiones voluntarias', level: 1 }),
    ).toBeVisible();

    await page
      .getByRole('button', { name: /Completar misión/ })
      .first()
      .click();
    await expect(page.getByText('Misión completada').first()).toBeVisible();
    await page.reload();
    await expect(page.getByText('Misión completada').first()).toBeVisible();
  });

  test('map search narrows the result list', async ({ page }) => {
    await page.goto('/map');
    await dismissOverlays(page);
    await page.getByPlaceholder('Buscar por nombre, barrio o categoría…').fill('Paprika');
    await expect(page.getByText('Paprika', { exact: true }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/de \d+ planes/)).toBeVisible();
  });

  test('public item page is available logged out', async ({ page }) => {
    await page.goto('/p/paprika');
    await expect(page.getByRole('heading', { name: 'Paprika', level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /Descubrir más planes/ })).toBeVisible();
  });

  test('demo admin can sign in and switch tabs', async ({ page }) => {
    test.skip(!!process.env.PLAYWRIGHT_CLOUD, 'demo sign-in is hidden in cloud mode');
    await page.goto('/admin');
    await expect(page.getByText('Necesitas acceso de administrador')).toBeVisible();
    await page.getByRole('button', { name: 'Entrar como admin demo' }).click();
    await expect(page.getByRole('heading', { name: 'Administración', level: 1 })).toBeVisible();

    await page.getByRole('tab', { name: 'Importar CSV' }).click();
    await expect(page.getByText('Importar CSV').first()).toBeVisible();

    await page.getByRole('tab', { name: 'Analítica' }).click();
    await expect(page.getByText('Resumen')).toBeVisible();
  });

  test('demo editor cannot approve candidates or change flags', async ({ page }) => {
    test.skip(!!process.env.PLAYWRIGHT_CLOUD, 'demo sign-in is hidden in cloud mode');
    await page.goto('/admin');
    await page.getByRole('button', { name: 'Entrar como editor demo' }).click();
    await expect(page.getByRole('heading', { name: 'Administración', level: 1 })).toBeVisible();
    await expect(page.getByText('Tu rol de editor permite', { exact: false })).toBeVisible();

    await page.getByRole('tab', { name: 'Candidatos' }).click();
    await expect(page.getByRole('button', { name: 'Aprobar' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Rechazar' })).toHaveCount(0);

    await page.getByRole('tab', { name: 'Fuentes' }).click();
    await expect(page.getByText('Configuración', { exact: true })).toHaveCount(0);
  });

  test('language toggle switches the interface to English', async ({ page }) => {
    await page.goto('/profile');
    await dismissOverlays(page);
    await page
      .getByRole('group', { name: 'Idioma' })
      .getByRole('button', { name: 'English' })
      .click();
    await expect(page.getByRole('heading', { name: 'Profile', level: 1 })).toBeVisible();
  });
});
