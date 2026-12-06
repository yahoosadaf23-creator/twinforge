import { expect, test } from '@playwright/test';

const OPERATOR_USER = process.env.E2E_OPERATOR_USER ?? 'operator';
const OPERATOR_PASS = process.env.E2E_OPERATOR_PASS ?? '';
const ADMIN_USER = process.env.E2E_ADMIN_USER ?? 'admin';
const ADMIN_PASS = process.env.E2E_ADMIN_PASS ?? '';

test.describe('TwinForge Phase 7 — Live AWS End-to-End Verification', () => {
  test('fails closed when unauthenticated and blocks all fake demo bypasses', async ({ page }) => {
    await page.goto('/factory');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('link', { name: 'SIGNED OUT' })).toBeVisible();
    await expect(page.getByText(/AWS DISCONNECTED/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /use admin|use operator|use viewer/i })).toHaveCount(0);

    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test('signs in as Cognito OPERATOR, connects to AWS, renders 3D WebGL factory, and executes live AWS commands', async ({
    page,
  }) => {
    test.skip(!OPERATOR_PASS, 'Set E2E_OPERATOR_PASS to run live Cognito operator E2E test.');

    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/login');
    await page.getByPlaceholder('operator@factory.example').fill(OPERATOR_USER);
    await page.getByPlaceholder('••••••••').fill(OPERATOR_PASS);
    await page.getByRole('button', { name: /sign in with aws cognito/i }).click();

    await expect(page).toHaveURL(/\/factory$/);
    await expect(page.getByText('AWS CONNECTED')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('OPERATOR')).toBeVisible();

    // Verify 3D WebGL canvas renders with real dimensions
    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect((box?.width ?? 0) > 400).toBe(true);
    expect((box?.height ?? 0) > 300).toBe(true);

    // Verify camera preset switching
    await page.getByRole('button', { name: 'Top', exact: true }).click();
    await page.getByRole('button', { name: 'Follow AGV', exact: true }).click();
    await page.getByRole('button', { name: 'Isometric', exact: true }).first().click();

    // Verify live command dispatch through API Gateway -> IoT Core -> Edge -> WebSocket
    const startBtn = page.getByRole('button', { name: /^start$/i });
    if (await startBtn.isVisible()) {
      await startBtn.click();
    }
    await expect(page.locator('header').getByText('RUNNING', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole('button', { name: /generate box/i }).click();

    // Verify operator is blocked from Admin-only Settings route by RoleGuard
    await page.goto('/admin/settings');
    await expect(page.getByText('Restricted Access')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('signs in as Cognito ADMIN and verifies AWS Dashboard, Inventory Batches, Analytics, and Settings', async ({
    page,
  }) => {
    test.skip(!ADMIN_PASS, 'Set E2E_ADMIN_PASS to run live Cognito admin E2E test.');

    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/admin/login');
    await page.getByPlaceholder('operator@factory.example').fill(ADMIN_USER);
    await page.getByPlaceholder('••••••••').fill(ADMIN_PASS);
    await page.getByRole('button', { name: /sign in with aws cognito/i }).click();

    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.getByText('Operations Dashboard')).toBeVisible();
    await expect(page.getByText('AWS CONNECTED')).toBeVisible({ timeout: 20_000 });

    await page.goto('/admin/inventory');
    await expect(page.getByText(/AWS DynamoDB Colour Batches/i)).toBeVisible();

    await page.goto('/admin/analytics');
    await expect(page.getByRole('heading', { name: /Analytics/i })).toBeVisible();

    await page.goto('/admin/settings');
    await expect(page.getByText(/AWS_CONNECTED/i)).toBeVisible();
    await expect(page.getByText(/AWS_IOT_CORE_TLS/i)).toBeVisible();

    // Sign out cleanly
    await page.getByTitle('Sign Out').click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    expect(pageErrors).toEqual([]);
  });
});
