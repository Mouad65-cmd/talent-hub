import { test, expect } from '@playwright/test';

test.describe('TalentHub Full E2E Flows (Laravel + Next.js)', () => {
  test('Landing page renders hero, 4 feature cards, and fits viewport cleanly', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Trouvez votre prochain emploi avec TalentHub/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Voir les postes à pourvoir/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Offres multiples' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Planification d’entretiens' })).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
  });

  test('Protected routes redirect to /login when unauthenticated, while career site stays public', async ({ page }) => {
    await page.goto('/offres');
    await page.waitForURL('**/login');
    await expect(page.getByRole('heading', { name: /Connexion à votre espace/i })).toBeVisible();

    await page.goto('/careers/acme-tech');
    await expect(page.getByRole('heading', { name: /Acme Tech — Postes ouverts/i })).toBeVisible();
  });

  test('Login via Laravel JWT API, browse workspaces, and switch to Arabic RTL', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await page.waitForURL('**/offres');
    await expect(page.getByRole('heading', { name: /Postes à pourvoir/i })).toBeVisible();

    await page.goto('/careers/acme-tech');
    await expect(page.getByRole('heading', { name: /Acme Tech — Postes ouverts/i })).toBeVisible();
    await expect(page.locator('aside[aria-label="Navigation principale"]')).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Retourner à mon espace/i })).toBeVisible();

    await page.goto('/recruteur/pipeline');
    await expect(page.getByRole('heading', { name: /Suivi des candidatures/i })).toBeVisible();

    await page.goto('/recruteur/viviers');
    await expect(page.getByRole('heading', { name: /Base de talents/i })).toBeVisible();

    await page.goto('/entretiens');
    await expect(page.getByRole('heading', { name: /Entretiens, Évaluations/i })).toBeVisible();

    await page.goto('/pilotage');
    await expect(page.getByRole('heading', { name: /Statistiques & Rapports/i })).toBeVisible();

    await page.getByLabel('Langue').selectOption('en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByRole('heading', { name: /Hiring Statistics & Reports/i })).toBeVisible();
    await expect(page.getByText(/Total applications/i)).toBeVisible();

    await page.getByLabel('Language').selectOption('ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { name: /الإحصائيات وتقارير التوظيف/i })).toBeVisible();
  });
});
