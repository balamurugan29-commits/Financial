import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { Budget } from '../models/Budget.js';
import { IdempotencyRecord } from '../models/IdempotencyRecord.js';
import { LoginAttempt } from '../models/LoginAttempt.js';
import { Notification } from '../models/Notification.js';
import { PasswordReset } from '../models/PasswordReset.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Transaction } from '../models/Transaction.js';
import { User } from '../models/User.js';
import { hashToken } from '../utils/tokens.js';

describe('QA Functional Test Suite (Auth, Transactions, Budgets, Dashboard)', () => {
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
      IdempotencyRecord.deleteMany({}),
    ]);
  });

  async function register(overrides = {}) {
    return request(app)
      .post('/api/auth/register')
      .send({
        name: 'QA Tester',
        email: 'qa@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
        ...overrides,
      });
  }

  describe('Section 2: Authentication Test Cases (TC-AUTH-001 to TC-AUTH-013)', () => {
    it('TC-AUTH-001: Register with valid details creates account', async () => {
      const res = await register();
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('qa@example.com');
      expect(res.body.data.accessToken).toBeTruthy();
    });

    it('TC-AUTH-002: Register with existing email rejects duplicate', async () => {
      await register();
      const dup = await register();
      expect(dup.status).toBe(409);
      expect(dup.body.success).toBe(false);
    });

    it('TC-AUTH-003: Register with invalid email returns validation error', async () => {
      const res = await register({ email: 'not-an-email' });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('TC-AUTH-004: Register with weak password enforces password policy', async () => {
      const short = await register({ password: 'abc', confirmPassword: 'abc' });
      expect(short.status).toBe(400);

      const noDigit = await register({
        password: 'WeakPasswordOnly',
        confirmPassword: 'WeakPasswordOnly',
      });
      expect(noDigit.status).toBe(400);

      const noUpper = await register({
        password: 'lowercase123',
        confirmPassword: 'lowercase123',
      });
      expect(noUpper.status).toBe(400);
    });

    it('TC-AUTH-005 & TC-AUTH-006 & TC-AUTH-007: Valid login succeeds; wrong password and unregistered email return identical generic 401', async () => {
      await register();

      const ok = await request(app)
        .post('/api/auth/login')
        .send({ email: 'qa@example.com', password: 'Password123' });
      expect(ok.status).toBe(200);
      expect(ok.body.data.accessToken).toBeTruthy();

      const wrongPass = await request(app)
        .post('/api/auth/login')
        .send({ email: 'qa@example.com', password: 'WrongPassword1' });
      expect(wrongPass.status).toBe(401);

      const unknownEmail = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'WrongPassword1' });
      expect(unknownEmail.status).toBe(401);
      expect(wrongPass.body.message).toBe(unknownEmail.body.message);
    });

    it('TC-AUTH-009 & TC-AUTH-010: Protected API without token and expired JWT return 401', async () => {
      const noTok = await request(app).get('/api/auth/me');
      expect(noTok.status).toBe(401);

      const expired = jwt.sign(
        {
          sub: new mongoose.Types.ObjectId().toString(),
          type: 'access',
          iss: 'finpulse-api',
          aud: 'finpulse-client',
        },
        env.jwtAccessSecret,
        { algorithm: 'HS256', expiresIn: -10 }
      );
      const expRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expired}`);
      expect(expRes.status).toBe(401);
    });

    it('TC-AUTH-011 & TC-AUTH-012: Logout invalidates session and reusing old refresh token is detected and rejected', async () => {
      const reg = await register();
      const cookies = reg.headers['set-cookie'];
      const csrf = reg.body.data.csrfToken;

      const rot = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrf);
      expect(rot.status).toBe(200);

      // Replay old refresh token -> rejected
      const replay = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrf);
      expect(replay.status).toBe(401);

      // Logout revokes current session
      const reg2 = await register({ email: 'qa2@example.com' });
      const out = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', reg2.headers['set-cookie'])
        .set('X-CSRF-Token', reg2.body.data.csrfToken);
      expect(out.status).toBe(200);

      const afterOut = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', reg2.headers['set-cookie'])
        .set('X-CSRF-Token', reg2.body.data.csrfToken);
      expect(afterOut.status).toBe(401);
    });

    it('TC-AUTH-013: Password reset with expired token is rejected', async () => {
      const reg = await register();
      const rawExpiredToken = 'expired-reset-token-1234567890';
      await PasswordReset.create({
        userId: reg.body.data.user.id,
        tokenHash: hashToken(rawExpiredToken),
        expiresAt: new Date(Date.now() - 60_000),
      });

      const res = await request(app).post('/api/auth/reset-password').send({
        token: rawExpiredToken,
        password: 'NewPassword123',
        confirmPassword: 'NewPassword123',
      });
      expect(res.status).toBe(400);
    });
  });

  describe('Section 3: Transaction Test Cases (TC-TRANS-001 to TC-TRANS-014)', () => {
    it('TC-TRANS-001 to TC-TRANS-014: Full transaction validation, CRUD, filtering, and idempotency', async () => {
      const reg = await register();
      const token = reg.body.data.accessToken;
      const authHeader = { Authorization: `Bearer ${token}` };

      // TC-TRANS-001: Valid income
      const inc = await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'income',
          amount: 50000,
          category: 'Salary',
          description: 'October Salary',
          date: '2026-10-01',
        });
      expect(inc.status).toBe(201);

      // TC-TRANS-002: Valid expense
      const exp = await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'expense',
          amount: 1200.5,
          category: 'Food',
          description: 'Organic Groceries',
          date: '2026-10-15',
        });
      expect(exp.status).toBe(201);
      const expId = exp.body.data.transaction.id;

      // TC-TRANS-003: Zero amount
      const zero = await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'expense',
          amount: 0,
          category: 'Food',
          description: 'Zero',
          date: '2026-10-15',
        });
      expect(zero.status).toBe(400);

      // TC-TRANS-004: Negative amount
      const neg = await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'expense',
          amount: -25,
          category: 'Food',
          description: 'Negative',
          date: '2026-10-15',
        });
      expect(neg.status).toBe(400);

      // TC-TRANS-005: Missing category
      const noCat = await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'expense',
          amount: 100,
          description: 'No category',
          date: '2026-10-15',
        });
      expect(noCat.status).toBe(400);

      // TC-TRANS-006: Invalid type
      const badType = await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'wire',
          amount: 100,
          category: 'Food',
          description: 'Invalid type',
          date: '2026-10-15',
        });
      expect(badType.status).toBe(400);

      // TC-TRANS-013: Very large amount exceeding limit (1,000,000,000)
      const huge = await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'income',
          amount: 999999999999,
          category: 'Salary',
          description: 'Too huge',
          date: '2026-10-15',
        });
      expect(huge.status).toBe(400);

      // TC-TRANS-014: Duplicate request with Idempotency-Key prevented
      const idemPayload = {
        type: 'expense',
        amount: 450,
        category: 'Transport',
        description: 'Metro Card Topup',
        date: '2026-10-20',
      };
      const firstIdem = await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .set('Idempotency-Key', 'tx-key-001')
        .send(idemPayload);
      expect(firstIdem.status).toBe(201);

      const secondIdem = await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .set('Idempotency-Key', 'tx-key-001')
        .send(idemPayload);
      expect(secondIdem.status).toBe(200);
      expect(secondIdem.body.data.replayed).toBe(true);
      expect(secondIdem.body.data.transaction.id).toBe(firstIdem.body.data.transaction.id);

      // Verify only 3 transactions exist in DB (no duplicate created)
      const all = await request(app).get('/api/transactions').set(authHeader);
      expect(all.body.data.pagination.total).toBe(3);

      // TC-TRANS-007: Edit existing transaction
      const upd = await request(app)
        .put(`/api/transactions/${expId}`)
        .set(authHeader)
        .send({ description: 'Fresh Market Groceries', amount: 1350.75 });
      expect(upd.status).toBe(200);
      expect(upd.body.data.transaction.amount).toBe(1350.75);

      // TC-TRANS-009, 010, 011, 012: History, search, category filter, date range filter
      const searchRes = await request(app)
        .get('/api/transactions?search=Fresh%20Market')
        .set(authHeader);
      expect(searchRes.body.data.transactions).toHaveLength(1);

      const catRes = await request(app)
        .get('/api/transactions?category=Transport')
        .set(authHeader);
      expect(catRes.body.data.transactions).toHaveLength(1);

      const dateRes = await request(app)
        .get('/api/transactions?startDate=2026-10-14&endDate=2026-10-16')
        .set(authHeader);
      expect(dateRes.body.data.transactions).toHaveLength(1);
      expect(dateRes.body.data.transactions[0].id).toBe(expId);

      // TC-TRANS-008: Delete existing transaction
      const del = await request(app)
        .delete(`/api/transactions/${expId}`)
        .set(authHeader);
      expect(del.status).toBe(200);
      const afterDel = await request(app)
        .get(`/api/transactions/${expId}`)
        .set(authHeader);
      expect(afterDel.status).toBe(404);
    });
  });

  describe('Section 4: Budget Test Cases (TC-BUDGET-001 to TC-BUDGET-008)', () => {
    it('TC-BUDGET-001 to TC-BUDGET-008: Budget lifecycle, duplicate check, and 70/90/100% alert thresholds', async () => {
      const reg = await register();
      const authHeader = { Authorization: `Bearer ${reg.body.data.accessToken}` };
      const now = new Date();
      const month = now.getUTCMonth() + 1;
      const year = now.getUTCFullYear();

      // TC-BUDGET-001
      const createRes = await request(app)
        .post('/api/budgets')
        .set(authHeader)
        .send({ category: 'Food', limit: 10000, month, year });
      expect(createRes.status).toBe(201);
      const budgetId = createRes.body.data.budget.id;

      // TC-BUDGET-002
      const dupRes = await request(app)
        .post('/api/budgets')
        .set(authHeader)
        .send({ category: 'Food', limit: 5000, month, year });
      expect(dupRes.status).toBe(409);

      // TC-BUDGET-003: Within budget (50%)
      await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'expense',
          amount: 5000,
          category: 'Food',
          description: 'Spend 50%',
          date: now.toISOString(),
        });
      let bList = await request(app)
        .get(`/api/budgets?month=${month}&year=${year}`)
        .set(authHeader);
      expect(bList.body.data.budgets[0].remaining).toBe(5000);
      expect(bList.body.data.budgets[0].alertLevel).toBe('normal');

      // TC-BUDGET-004: Reach 70%
      await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'expense',
          amount: 2000,
          category: 'Food',
          description: 'Spend +20%',
          date: now.toISOString(),
        });
      bList = await request(app)
        .get(`/api/budgets?month=${month}&year=${year}`)
        .set(authHeader);
      expect(bList.body.data.budgets[0].utilization).toBe(70);
      expect(bList.body.data.budgets[0].alertLevel).toBe('warning');

      // TC-BUDGET-005: Reach 90%
      await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'expense',
          amount: 2000,
          category: 'Food',
          description: 'Spend +20%',
          date: now.toISOString(),
        });
      bList = await request(app)
        .get(`/api/budgets?month=${month}&year=${year}`)
        .set(authHeader);
      expect(bList.body.data.budgets[0].utilization).toBe(90);
      expect(bList.body.data.budgets[0].alertLevel).toBe('high_warning');

      // TC-BUDGET-006: Exceed 100%
      await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'expense',
          amount: 1500,
          category: 'Food',
          description: 'Exceed',
          date: now.toISOString(),
        });
      bList = await request(app)
        .get(`/api/budgets?month=${month}&year=${year}`)
        .set(authHeader);
      expect(bList.body.data.budgets[0].utilization).toBe(105);
      expect(bList.body.data.budgets[0].alertLevel).toBe('exceeded');

      // TC-BUDGET-007: Edit budget
      const editRes = await request(app)
        .put(`/api/budgets/${budgetId}`)
        .set(authHeader)
        .send({ limit: 15000 });
      expect(editRes.status).toBe(200);
      expect(editRes.body.data.budget.limit).toBe(15000);
      expect(editRes.body.data.budget.utilization).toBe(70);

      // TC-BUDGET-008: Delete budget
      const delRes = await request(app)
        .delete(`/api/budgets/${budgetId}`)
        .set(authHeader);
      expect(delRes.status).toBe(200);
    });
  });

  describe('Section 5: Dashboard & Financial Calculation Tests (TC-DASH-001 to TC-DASH-010)', () => {
    it('TC-DASH-001 to TC-DASH-010: Empty dashboard, precise monetary math, add/delete live updates, and date filters', async () => {
      const reg = await register();
      const authHeader = { Authorization: `Bearer ${reg.body.data.accessToken}` };

      // TC-DASH-009: Empty dashboard for new user
      const emptySum = await request(app).get('/api/dashboard/summary').set(authHeader);
      expect(emptySum.status).toBe(200);
      expect(emptySum.body.data.totalIncome).toBe(0);
      expect(emptySum.body.data.totalExpenses).toBe(0);
      expect(emptySum.body.data.currentBalance).toBe(0);
      expect(emptySum.body.data.savingsRate).toBe(0);

      // Add transactions across two months (decimal precision test: 100.10 + 200.20 = 300.30)
      const now = new Date();
      const thisMonthStr = now.toISOString().split('T')[0];

      await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'income',
          amount: 1000.5,
          category: 'Salary',
          description: 'Current Pay',
          date: thisMonthStr,
        });
      const exp1 = await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'expense',
          amount: 100.1,
          category: 'Food',
          description: 'Lunch',
          date: thisMonthStr,
        });
      await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'expense',
          amount: 200.2,
          category: 'Transport',
          description: 'Cab',
          date: thisMonthStr,
        });

      // Historical transaction outside current month
      await request(app)
        .post('/api/transactions')
        .set(authHeader)
        .send({
          type: 'income',
          amount: 500,
          category: 'Freelancing',
          description: 'Older Gig',
          date: '2025-01-15',
        });

      // TC-DASH-001..007: Totals, savings rate, charts
      const sum1 = await request(app).get('/api/dashboard/summary').set(authHeader);
      expect(sum1.body.data.totalIncome).toBe(1500.5);
      expect(sum1.body.data.totalExpenses).toBe(300.3);
      expect(sum1.body.data.currentBalance).toBe(1200.2);

      const charts = await request(app).get('/api/dashboard/charts').set(authHeader);
      expect(charts.body.data.expenseByCategory).toHaveLength(2);
      expect(charts.body.data.monthlyIncomeVsExpense).toHaveLength(6);

      // TC-DASH-010: Date filter isolates 2025-01-01 to 2025-12-31
      const filteredSum = await request(app)
        .get('/api/dashboard/summary?startDate=2025-01-01&endDate=2025-12-31')
        .set(authHeader);
      expect(filteredSum.body.data.totalIncome).toBe(500);
      expect(filteredSum.body.data.totalExpenses).toBe(0);
      expect(filteredSum.body.data.currentBalance).toBe(500);
      expect(filteredSum.body.data.savingsRate).toBe(100);

      // TC-DASH-008: Delete transaction updates dashboard immediately
      await request(app)
        .delete(`/api/transactions/${exp1.body.data.transaction.id}`)
        .set(authHeader);
      const sumAfterDel = await request(app).get('/api/dashboard/summary').set(authHeader);
      expect(sumAfterDel.body.data.totalExpenses).toBe(200.2);
      expect(sumAfterDel.body.data.currentBalance).toBe(1300.3);
    });
  });
});
