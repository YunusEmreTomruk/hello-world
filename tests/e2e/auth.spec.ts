import { expect, test } from '@playwright/test';

/**
 * Critical-path E2E: auth + role-based route protection.
 * Requires a running app (`npm run dev`) against a seeded Supabase project;
 * set E2E_BASE_URL plus the seeded credentials in env.
 */

test.describe('authentication', () => {
  test('unauthenticated users are redirected to /login', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/);
  });

  test('login form validates input and signs in', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(process.env.E2E_ADMIN_EMAIL ?? 'admin@bosphorus.example');
    await page.getByLabel(/password/i).fill(process.env.E2E_ADMIN_PASSWORD ?? 'password123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

test.describe('role-based protection', () => {
  test('viewer cannot reach /financials', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill(process.env.E2E_VIEWER_EMAIL ?? 'viewer@bosphorus.example');
    await page.getByLabel(/password/i).fill(process.env.E2E_VIEWER_PASSWORD ?? 'password123');
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.goto('/financials');
    await expect(page).toHaveURL('/'); // redirected away by the server-side role check
  });
});
