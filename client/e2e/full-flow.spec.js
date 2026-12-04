import fs from 'node:fs';
import { expect, test } from '@playwright/test';

const RUN_ID = Date.now();
const DEMO_EMAIL = `arjun.${RUN_ID}@example.com`;
const DEMO_NAME = 'Arjun Kapoor';
const INITIAL_PASS = 'DemoPass123';
const UPDATED_PASS = 'NewDemoPass123';

test.describe('FinPulse Complete E2E Flow, Security & Responsive Suite', () => {
  test('Flows 1-11: Complete User Journey Demonstration (Recorded Video)', async ({ page }) => {
    const consoleErrors = [];
    const unexpected5xx = [];

    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!text.includes('401 (Unauthorized)')) {
          consoleErrors.push(text);
        }
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 500) {
        unexpected5xx.push(`${res.status()} ${res.url()}`);
      }
    });

    // API Health Check
    const healthRes = await page.request.get('/api/health');
    expect(healthRes.status()).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.status).toBe('ok');

    // Landing Page
    await page.goto('/');
    await expect(page.getByText(/master your money/i)).toBeVisible();
    await page.waitForTimeout(500);

    // FLOW 1: USER REGISTRATION + Validation
    await page.getByRole('link', { name: /get started/i }).click();
    await expect(page).toHaveURL(/\/register$/);

    // Invalid validation check
    await page.getByLabel(/full name/i).fill('A');
    await page.getByLabel(/email address/i).fill('invalid-email');
    await page.getByLabel(/^password$/i).fill('weak');
    await page.getByLabel(/confirm password/i).fill('mismatch');
    await page.getByRole('button', { name: /create account/i }).click();
    await expect(page.getByText(/at least 2 characters/i)).toBeVisible();
    await expect(page.getByText(/valid email/i)).toBeVisible();
    await expect(page.getByText(/passwords do not match/i)).toBeVisible();

    // Valid registration
    await page.getByLabel(/full name/i).fill(DEMO_NAME);
    await page.getByLabel(/email address/i).fill(DEMO_EMAIL);
    await page.getByLabel(/^password$/i).fill(INITIAL_PASS);
    await page.getByLabel(/confirm password/i).fill(INITIAL_PASS);
    await page.getByRole('button', { name: /create account/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(/welcome back, arjun/i)).toBeVisible();
    await page.waitForTimeout(500);

    // FLOW 2: USER LOGIN (Logout -> Invalid Password -> Valid Login)
    await page.getByRole('button', { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel(/email address/i).fill(DEMO_EMAIL);
    await page.locator('#login-password').fill('WrongPassword99');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByText(/invalid email or password/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);

    await page.locator('#login-password').fill(INITIAL_PASS);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(/welcome back, arjun/i)).toBeVisible();

    // FLOW 3: INITIAL DASHBOARD CHECK
    await expect(page.getByText('Total Income')).toBeVisible();
    await expect(page.getByText('Total Expenses')).toBeVisible();
    await expect(page.getByText('Current Balance')).toBeVisible();
    await expect(page.getByText('Savings Rate')).toBeVisible();

    // FLOW 4: ADD INCOME
    const todayIso = new Date().toISOString().split('T')[0];
    await page.getByRole('button', { name: /quick add/i }).click();
    const modal = page.getByRole('dialog');
    await modal.getByRole('button', { name: /^income$/i }).click();
    await modal.getByLabel(/amount/i).fill('100000');
    await modal.getByLabel(/category/i).selectOption('Salary');
    await modal.getByLabel(/description/i).fill('Monthly Tech Salary');
    await modal.getByLabel(/transaction date/i).fill(todayIso);
    await modal.getByRole('button', { name: /add transaction/i }).click();
    await expect(modal).toBeHidden();
    await expect(page.getByText('₹1,00,000.00').first()).toBeVisible();
    await page.waitForTimeout(400);

    // FLOW 5: ADD EXPENSES (Food, Transport, Shopping)
    const expensesToAdd = [
      { category: 'Food', amount: '5000', desc: 'Organic Supermarket' },
      { category: 'Transport', amount: '2500', desc: 'Metro & Fuel' },
      { category: 'Shopping', amount: '3500', desc: 'Electronics & Gear' },
    ];
    for (const item of expensesToAdd) {
      await page.getByRole('button', { name: /quick add/i }).click();
      const d = page.getByRole('dialog');
      await d.getByRole('button', { name: /^expense$/i }).click();
      await d.getByLabel(/amount/i).fill(item.amount);
      await d.getByLabel(/category/i).selectOption(item.category);
      await d.getByLabel(/description/i).fill(item.desc);
      await d.getByLabel(/transaction date/i).fill(todayIso);
      await d.getByRole('button', { name: /add transaction/i }).click();
      await expect(d).toBeHidden();
    }

    // Verify Dashboard Charts & Updated Balance (100000 - 11000 = 89000)
    await expect(page.getByText('₹11,000.00').first()).toBeVisible();
    await expect(page.getByText('₹89,000.00').first()).toBeVisible();
    expect(await page.locator('svg.recharts-surface').count()).toBeGreaterThanOrEqual(4);
    await page.waitForTimeout(500);

    // FLOW 6: EDIT AND DELETE TRANSACTIONS
    await page.getByRole('link', { name: /^transactions$/i }).click();
    await expect(page).toHaveURL(/\/transactions$/);
    await expect(page.getByText('Monthly Tech Salary')).toBeVisible();
    await expect(page.getByText('Electronics & Gear')).toBeVisible();

    // Edit "Electronics & Gear" from 3500 -> 4000
    const gearRow = page.locator('tr', { hasText: 'Electronics & Gear' });
    await gearRow.getByRole('button', { name: /edit transaction/i }).click();
    const editModal = page.getByRole('dialog');
    await editModal.getByLabel(/amount/i).fill('4000');
    await editModal.getByRole('button', { name: /update transaction/i }).click();
    await expect(editModal).toBeHidden();
    await expect(page.locator('tr', { hasText: 'Electronics & Gear' })).toContainText(
      '₹4,000.00'
    );

    // Add & Delete temporary transaction
    await page.getByRole('link', { name: /add transaction/i }).first().click();
    await expect(page).toHaveURL(/\/transactions\/new$/);
    await page.getByLabel(/amount/i).fill('500');
    await page.getByLabel(/category/i).selectOption('Food');
    await page.getByLabel(/description/i).fill('Temp Coffee');
    await page.getByRole('button', { name: /create transaction/i }).click();
    await expect(page).toHaveURL(/\/transactions$/);
    await expect(page.getByText('Temp Coffee')).toBeVisible();

    const tempRow = page.locator('tr', { hasText: 'Temp Coffee' });
    await tempRow.getByRole('button', { name: /delete transaction/i }).click();
    const delDialog = page.getByRole('dialog');
    await delDialog.getByRole('button', { name: /^delete$/i }).click();
    await expect(delDialog).toBeHidden();
    await expect(page.getByText('Temp Coffee')).toHaveCount(0);

    // Verify Dashboard recalculation (11,500 expenses, 88,500 balance)
    await page.getByRole('link', { name: /^dashboard$/i }).click();
    await expect(page.getByText('₹11,500.00').first()).toBeVisible();
    await expect(page.getByText('₹88,500.00').first()).toBeVisible();

    // FLOW 7: BUDGET MANAGEMENT (70%, 90%, 100% thresholds)
    await page.getByRole('link', { name: /^budgets$/i }).click();
    await expect(page).toHaveURL(/\/budgets$/);

    await page.getByRole('button', { name: /create budget/i }).click();
    const bModal = page.getByRole('dialog');
    await bModal.getByLabel(/category/i).selectOption('Food');
    await bModal.getByLabel(/spending limit/i).fill('8000');
    await bModal.getByRole('button', { name: /^create budget$/i }).click();
    await expect(bModal).toBeHidden();

    // 5000 / 8000 = 62.5% On Track, ₹3,000.00 remaining
    await expect(page.getByText('62.5%')).toBeVisible();
    await expect(page.getByText('On Track')).toBeVisible();
    await expect(page.getByText('₹3,000.00')).toBeVisible();

    // Add 1000 Food -> 75% Warning (70%+)
    await page.getByRole('link', { name: /add transaction/i }).first().click();
    await page.getByLabel(/amount/i).fill('1000');
    await page.getByLabel(/category/i).selectOption('Food');
    await page.getByLabel(/description/i).fill('Food 75%');
    await page.getByRole('button', { name: /create transaction/i }).click();
    await expect(page).toHaveURL(/\/transactions$/);
    await page.getByRole('link', { name: /^budgets$/i }).click();
    await expect(page).toHaveURL(/\/budgets$/);
    await expect(page.getByText('75%')).toBeVisible();
    await expect(page.getByText('Warning (70%+)')).toBeVisible();

    // Add 1500 Food -> 93.8% High Warning (90%+)
    await page.getByRole('link', { name: /add transaction/i }).first().click();
    await page.getByLabel(/amount/i).fill('1500');
    await page.getByLabel(/category/i).selectOption('Food');
    await page.getByLabel(/description/i).fill('Food 93%');
    await page.getByRole('button', { name: /create transaction/i }).click();
    await expect(page).toHaveURL(/\/transactions$/);
    await page.getByRole('link', { name: /^budgets$/i }).click();
    await expect(page).toHaveURL(/\/budgets$/);
    await expect(page.getByText('93.8%')).toBeVisible();
    await expect(page.getByText('High Warning (90%+)')).toBeVisible();

    // Add 1000 Food -> 106.3% Budget Exceeded
    await page.getByRole('link', { name: /add transaction/i }).first().click();
    await page.getByLabel(/amount/i).fill('1000');
    await page.getByLabel(/category/i).selectOption('Food');
    await page.getByLabel(/description/i).fill('Food Exceed');
    await page.getByRole('button', { name: /create transaction/i }).click();
    await expect(page).toHaveURL(/\/transactions$/);
    await page.getByRole('link', { name: /^budgets$/i }).click();
    await expect(page).toHaveURL(/\/budgets$/);
    await expect(page.getByText('106.3%')).toBeVisible();
    await expect(page.getByText('Budget Exceeded')).toBeVisible();
    await page.waitForTimeout(400);

    // FLOW 8: ANALYTICS (Monthly, Yearly, Category Breakdown)
    await page.getByRole('link', { name: /^analytics$/i }).click();
    await expect(page).toHaveURL(/\/analytics$/);
    await expect(page.getByText('Income vs Expense (monthly)')).toBeVisible();
    await expect(page.getByText('Top Spending Categories')).toBeVisible();
    await page.getByRole('button', { name: /^yearly$/i }).click();
    await expect(page.getByText('Income vs Expense (yearly)')).toBeVisible();
    await page.waitForTimeout(400);

    // FLOW 9: REPORT EXPORT (CSV & PDF content verification)
    await page.getByRole('link', { name: /^reports$/i }).click();
    await expect(page).toHaveURL(/\/reports$/);

    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /export csv/i }).click(),
    ]);
    const csvPath = await csvDownload.path();
    const csvText = fs.readFileSync(csvPath, 'utf8');
    expect(csvText).toContain('Monthly Tech Salary');
    expect(csvText).toContain('Organic Supermarket');

    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /export pdf report/i }).click(),
    ]);
    const pdfPath = await pdfDownload.path();
    const pdfBytes = fs.readFileSync(pdfPath);
    expect(pdfBytes.subarray(0, 4).toString()).toBe('%PDF');
    expect(pdfBytes.length).toBeGreaterThan(1000);

    // FLOW 10: PROFILE AND SETTINGS
    await page.getByRole('link', { name: /^profile$/i }).first().click();
    await expect(page).toHaveURL(/\/profile$/);
    await page.locator('input[name="name"]').fill('Arjun Kapoor Updated');
    await page.getByRole('button', { name: /save profile/i }).click();
    await expect(page.getByText('Arjun Kapoor Updated').first()).toBeVisible();

    await page.locator('input[name="currentPassword"]').last().fill(INITIAL_PASS);
    await page.locator('input[name="newPassword"]').fill(UPDATED_PASS);
    await page.locator('input[name="confirmPassword"]').fill(UPDATED_PASS);
    await page.getByRole('button', { name: /update password/i }).click();
    await expect(page.getByText(/password changed successfully/i)).toBeVisible();

    await page.getByRole('link', { name: /^settings$/i }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByLabel(/preferred currency/i).selectOption('USD');
    await page.locator('#set-theme').selectOption('dark');
    await page.getByRole('button', { name: /save settings/i }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    await page.getByRole('link', { name: /^dashboard$/i }).click();
    await expect(page.getByText('$100,000.00').first()).toBeVisible();

    // Persistence check across full page reload
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.getByText('$100,000.00').first()).toBeVisible();
    await page.waitForTimeout(500);

    // FLOW 11: LOGOUT & PROTECTED ROUTE REDIRECT
    await page.getByRole('button', { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);

    // Log back in with updated password to confirm password persistence
    await page.getByLabel(/email address/i).fill(DEMO_EMAIL);
    await page.locator('#login-password').fill(UPDATED_PASS);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(/welcome back, arjun/i)).toBeVisible();
    await page.waitForTimeout(500);

    expect(unexpected5xx).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('Security Cross-User Isolation & 7-Viewport Responsive Check', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();

    // Create two isolated test users via API
    const uAEmail = `secA.${RUN_ID}@example.com`;
    const uBEmail = `secB.${RUN_ID}@example.com`;

    const regA = await page.request.post('/api/auth/register', {
      data: {
        name: 'Sec User A',
        email: uAEmail,
        password: INITIAL_PASS,
        confirmPassword: INITIAL_PASS,
      },
    });
    expect(regA.status()).toBe(201);
    const jsonA = await regA.json();
    const tokA = jsonA.data.accessToken;

    const regB = await page.request.post('/api/auth/register', {
      data: {
        name: 'Sec User B',
        email: uBEmail,
        password: INITIAL_PASS,
        confirmPassword: INITIAL_PASS,
      },
    });
    expect(regB.status()).toBe(201);
    const jsonB = await regB.json();
    const tokB = jsonB.data.accessToken;

    // User A creates transaction & budget
    const txA = await page.request.post('/api/transactions', {
      headers: { Authorization: `Bearer ${tokA}` },
      data: {
        type: 'expense',
        amount: 999,
        category: 'Food',
        description: 'UserA Secret Dinner',
        date: '2026-12-01',
      },
    });
    expect(txA.status()).toBe(201);
    const txIdA = (await txA.json()).data.transaction.id;

    const budA = await page.request.post('/api/budgets', {
      headers: { Authorization: `Bearer ${tokA}` },
      data: { category: 'Food', limit: 5000, month: 12, year: 2026 },
    });
    expect(budA.status()).toBe(201);
    const budIdA = (await budA.json()).data.budget.id;

    // Security checks
    expect((await page.request.get('/api/transactions')).status()).toBe(401);
    expect(
      (
        await page.request.get('/api/transactions', {
          headers: { Authorization: 'Bearer invalid.jwt.token' },
        })
      ).status()
    ).toBe(401);
    expect(
      (
        await page.request.get(`/api/transactions/${txIdA}`, {
          headers: { Authorization: `Bearer ${tokB}` },
        })
      ).status()
    ).toBe(404);
    expect(
      (
        await page.request.put(`/api/budgets/${budIdA}`, {
          headers: { Authorization: `Bearer ${tokB}` },
          data: { limit: 1 },
        })
      ).status()
    ).toBe(404);
    expect(
      (
        await page.request.post('/api/auth/login', {
          data: { email: { $ne: '' }, password: { $gt: '' } },
        })
      ).status()
    ).toBe(400);

    // Authenticate browser as User A for 7-viewport responsive check
    await context.clearCookies();
    await page.goto('/login');
    await page.getByLabel(/email address/i).fill(uAEmail);
    await page.locator('#login-password').fill(INITIAL_PASS);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    const viewports = [
      { width: 320, height: 640 },
      { width: 375, height: 812 },
      { width: 425, height: 812 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const route of ['/dashboard', '/transactions']) {
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);

        if (vp.width < 1024) {
          const menuBtn = page.getByRole('button', { name: /open navigation menu/i });
          await expect(menuBtn).toBeVisible();
          await menuBtn.click();
          await expect(page.getByRole('button', { name: /close navigation menu/i })).toBeVisible();
          await page.getByRole('button', { name: /close navigation menu/i }).click();
        }
      }
    }

    await context.close();
  });
});
