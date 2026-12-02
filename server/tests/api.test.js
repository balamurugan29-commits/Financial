import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { Budget } from '../models/Budget.js';
import { LoginAttempt } from '../models/LoginAttempt.js';
import { Notification } from '../models/Notification.js';
import { PasswordReset } from '../models/PasswordReset.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Transaction } from '../models/Transaction.js';
import { User } from '../models/User.js';

describe('FinPulse Backend API Integration Tests', () => {
  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Transaction.deleteMany({}),
      Budget.deleteMany({}),
      RefreshToken.deleteMany({}),
      PasswordReset.deleteMany({}),
      Notification.deleteMany({}),
      LoginAttempt.deleteMany({}),
    ]);
  });

  async function registerUser(overrides = {}) {
    const payload = {
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      ...overrides,
    };
    const res = await request(app).post('/api/auth/register').send(payload);
    return res;
  }

  describe('Authentication & Security', () => {
    it('registers a new user and never leaks password', async () => {
      const res = await registerUser();
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeTruthy();
      expect(res.body.data.user.email).toBe('alice@example.com');
      expect(res.body.data.user.password).toBeUndefined();
      expect(res.headers['set-cookie']).toBeDefined();
    });

    it('rejects duplicate email registration with 409', async () => {
      await registerUser();
      const dup = await registerUser();
      expect(dup.status).toBe(409);
      expect(dup.body.success).toBe(false);
    });

    it('logs in with valid credentials and rejects invalid password', async () => {
      await registerUser();

      const bad = await request(app).post('/api/auth/login').send({
        email: 'alice@example.com',
        password: 'WrongPassword1',
      });
      expect(bad.status).toBe(401);

      const good = await request(app).post('/api/auth/login').send({
        email: 'alice@example.com',
        password: 'Password123',
      });
      expect(good.status).toBe(200);
      expect(good.body.data.accessToken).toBeTruthy();
    });

    it('blocks unauthorized access and expired tokens', async () => {
      const noToken = await request(app).get('/api/transactions');
      expect(noToken.status).toBe(401);

      const fakeUserId = new mongoose.Types.ObjectId();
      const expiredToken = jwt.sign(
        { sub: fakeUserId.toString(), type: 'access' },
        env.jwtAccessSecret,
        { expiresIn: -10 }
      );
      const expiredRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
    });

    it('supports refresh token rotation, logout, and password reset', async () => {
      const reg = await registerUser();
      const cookies = reg.headers['set-cookie'];
      const csrfToken = reg.body.data.csrfToken;

      const refreshRes = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfToken);
      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.data.accessToken).toBeTruthy();

      const newCookies = refreshRes.headers['set-cookie'];
      const newCsrfToken = refreshRes.body.data.csrfToken;
      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', newCookies)
        .set('X-CSRF-Token', newCsrfToken);
      expect(logoutRes.status).toBe(200);

      // Reusing revoked refresh token fails
      const afterLogout = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', newCookies)
        .set('X-CSRF-Token', newCsrfToken);
      expect(afterLogout.status).toBe(401);

      // Forgot + reset password
      const forgotRes = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'alice@example.com' });
      expect(forgotRes.status).toBe(200);
      const resetToken = forgotRes.body.data.devResetToken;
      expect(resetToken).toBeTruthy();

      const resetRes = await request(app).post('/api/auth/reset-password').send({
        token: resetToken,
        password: 'NewPassword99',
        confirmPassword: 'NewPassword99',
      });
      expect(resetRes.status).toBe(200);

      const loginNew = await request(app).post('/api/auth/login').send({
        email: 'alice@example.com',
        password: 'NewPassword99',
      });
      expect(loginNew.status).toBe(200);
    });
  });

  describe('Transactions CRUD, Validation & Isolation', () => {
    it('creates, reads, updates, filters, sorts, and deletes transactions accurately', async () => {
      const reg = await registerUser();
      const token = reg.body.data.accessToken;

      const inc = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({
          type: 'income',
          amount: 50000.25,
          category: 'Salary',
          description: 'Monthly salary',
          date: '2026-11-01',
          paymentMethod: 'Bank Transfer',
        });
      expect(inc.status).toBe(201);
      expect(inc.body.data.transaction.amount).toBe(50000.25);

      const exp = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({
          type: 'expense',
          amount: 1250.5,
          category: 'Food',
          description: 'Grocery shopping',
          date: '2026-11-05',
          paymentMethod: 'UPI',
        });
      expect(exp.status).toBe(201);
      const expId = exp.body.data.transaction.id;

      // Update
      const upd = await request(app)
        .put(`/api/transactions/${expId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ amount: 1500, description: 'Weekly groceries' });
      expect(upd.status).toBe(200);
      expect(upd.body.data.transaction.amount).toBe(1500);

      // Search & Filter
      const list = await request(app)
        .get('/api/transactions?search=groceries&type=expense&sortBy=amount&sortOrder=desc')
        .set('Authorization', `Bearer ${token}`);
      expect(list.status).toBe(200);
      expect(list.body.data.transactions).toHaveLength(1);
      expect(list.body.data.transactions[0].description).toBe('Weekly groceries');

      // Invalid amount & invalid type
      const invalidAmt = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({
          type: 'expense',
          amount: -100,
          category: 'Food',
          description: 'Bad',
          date: '2026-11-05',
        });
      expect(invalidAmt.status).toBe(400);

      const invalidType = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({
          type: 'transfer',
          amount: 100,
          category: 'Food',
          description: 'Bad type',
          date: '2026-11-05',
        });
      expect(invalidType.status).toBe(400);

      // Delete
      const del = await request(app)
        .delete(`/api/transactions/${expId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(del.status).toBe(200);
    });

    it('prevents one user from viewing, editing, or deleting another user transactions', async () => {
      const userA = await registerUser({ email: 'usera@example.com' });
      const userB = await registerUser({ email: 'userb@example.com' });

      const txRes = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${userA.body.data.accessToken}`)
        .send({
          type: 'expense',
          amount: 450,
          category: 'Food',
          description: 'User A lunch',
          date: '2026-11-05',
        });
      const txId = txRes.body.data.transaction.id;

      const getB = await request(app)
        .get(`/api/transactions/${txId}`)
        .set('Authorization', `Bearer ${userB.body.data.accessToken}`);
      expect(getB.status).toBe(404);

      const putB = await request(app)
        .put(`/api/transactions/${txId}`)
        .set('Authorization', `Bearer ${userB.body.data.accessToken}`)
        .send({ amount: 999 });
      expect(putB.status).toBe(404);

      const delB = await request(app)
        .delete(`/api/transactions/${txId}`)
        .set('Authorization', `Bearer ${userB.body.data.accessToken}`);
      expect(delB.status).toBe(404);
    });
  });

  describe('Budgets, Thresholds, Dashboard, Analytics & Exports', () => {
    it('calculates budget utilization, triggers threshold alerts, and prevents duplicates', async () => {
      const reg = await registerUser();
      const token = reg.body.data.accessToken;
      const now = new Date();
      const month = now.getUTCMonth() + 1;
      const year = now.getUTCFullYear();

      const bRes = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${token}`)
        .send({ category: 'Food', limit: 8000, month, year });
      expect(bRes.status).toBe(201);
      const budgetId = bRes.body.data.budget.id;

      // Duplicate rejected
      const dup = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${token}`)
        .send({ category: 'Food', limit: 9000, month, year });
      expect(dup.status).toBe(409);

      // Spend 5000 -> 62.5% normal
      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({
          type: 'expense',
          amount: 5000,
          category: 'Food',
          description: 'Groceries',
          date: now.toISOString(),
        });

      let list = await request(app)
        .get(`/api/budgets?month=${month}&year=${year}`)
        .set('Authorization', `Bearer ${token}`);
      expect(list.body.data.budgets[0].spent).toBe(5000);
      expect(list.body.data.budgets[0].remaining).toBe(3000);
      expect(list.body.data.budgets[0].utilization).toBe(62.5);
      expect(list.body.data.budgets[0].alertLevel).toBe('normal');

      // Spend another 1000 -> 6000 / 8000 = 75% warning
      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({
          type: 'expense',
          amount: 1000,
          category: 'Food',
          description: 'Dining',
          date: now.toISOString(),
        });

      list = await request(app)
        .get(`/api/budgets?month=${month}&year=${year}`)
        .set('Authorization', `Bearer ${token}`);
      expect(list.body.data.budgets[0].utilization).toBe(75);
      expect(list.body.data.budgets[0].alertLevel).toBe('warning');

      // Notifications created
      const notifRes = await request(app)
        .get('/api/users/notifications')
        .set('Authorization', `Bearer ${token}`);
      expect(notifRes.body.data.notifications.length).toBeGreaterThanOrEqual(1);

      // Update budget to 6500 -> 92.3% high_warning
      const upd = await request(app)
        .put(`/api/budgets/${budgetId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ limit: 6500 });
      expect(upd.status).toBe(200);
      expect(upd.body.data.budget.alertLevel).toBe('high_warning');

      // Delete budget
      const del = await request(app)
        .delete(`/api/budgets/${budgetId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(del.status).toBe(200);
    });

    it('computes accurate dashboard totals, analytics, and exports CSV/PDF', async () => {
      const reg = await registerUser();
      const token = reg.body.data.accessToken;
      const now = new Date();
      const isoToday = now.toISOString().split('T')[0];

      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({
          type: 'income',
          amount: 100000,
          category: 'Salary',
          description: 'Monthly pay',
          date: isoToday,
        });

      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({
          type: 'expense',
          amount: 25000.75,
          category: 'Rent',
          description: 'Apartment rent',
          date: isoToday,
        });

      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${token}`)
        .send({
          type: 'expense',
          amount: 4999.25,
          category: 'Food',
          description: 'Monthly food',
          date: isoToday,
        });

      const summary = await request(app)
        .get('/api/dashboard/summary')
        .set('Authorization', `Bearer ${token}`);
      expect(summary.status).toBe(200);
      expect(summary.body.data.totalIncome).toBe(100000);
      expect(summary.body.data.totalExpenses).toBe(30000);
      expect(summary.body.data.currentBalance).toBe(70000);
      expect(summary.body.data.savingsRate).toBe(70);
      expect(summary.body.data.highestSpendingCategory.category).toBe('Rent');

      const charts = await request(app)
        .get('/api/dashboard/charts')
        .set('Authorization', `Bearer ${token}`);
      expect(charts.status).toBe(200);
      expect(charts.body.data.expenseByCategory).toHaveLength(2);
      expect(charts.body.data.monthlyIncomeVsExpense).toHaveLength(6);

      const analytics = await request(app)
        .get('/api/analytics/overview?granularity=daily')
        .set('Authorization', `Bearer ${token}`);
      expect(analytics.status).toBe(200);
      expect(analytics.body.data.summary.netSavings).toBe(70000);

      const csv = await request(app)
        .get('/api/reports/export/csv')
        .set('Authorization', `Bearer ${token}`);
      expect(csv.status).toBe(200);
      expect(csv.headers['content-type']).toContain('text/csv');
      expect(csv.text).toContain('Apartment rent');

      const pdf = await request(app)
        .get('/api/reports/export/pdf')
        .set('Authorization', `Bearer ${token}`);
      expect(pdf.status).toBe(200);
      expect(pdf.headers['content-type']).toContain('application/pdf');
      expect(pdf.body.slice(0, 4).toString()).toBe('%PDF');
    });
  });
});
