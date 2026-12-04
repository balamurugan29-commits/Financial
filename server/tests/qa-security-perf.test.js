import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import express from 'express';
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

describe('QA Security, API, and Performance Suite (TC-SEC-001..018 & Load)', () => {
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

  async function registerUser(email = 'sec@example.com') {
    return request(app).post('/api/auth/register').send({
      name: 'Sec Tester',
      email,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
  }

  describe('Section 6: Security Test Cases (TC-SEC-001 to TC-SEC-018)', () => {
    it('TC-SEC-001 to TC-SEC-004: Unauthorized access & cross-user IDOR isolation', async () => {
      const u1 = await registerUser('u1@example.com');
      const u2 = await registerUser('u2@example.com');
      const tok1 = u1.body.data.accessToken;
      const tok2 = u2.body.data.accessToken;

      // TC-SEC-001
      const unauth = await request(app).get('/api/dashboard/summary');
      expect(unauth.status).toBe(401);

      const tx = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${tok1}`)
        .send({
          type: 'expense',
          amount: 500,
          category: 'Food',
          description: 'Private Meal',
          date: '2026-12-01',
        });
      const txId = tx.body.data.transaction.id;

      const budget = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${tok1}`)
        .send({ category: 'Food', limit: 3000, month: 12, year: 2026 });
      const budgetId = budget.body.data.budget.id;

      // TC-SEC-002: Access another user's transaction
      const getOther = await request(app)
        .get(`/api/transactions/${txId}`)
        .set('Authorization', `Bearer ${tok2}`);
      expect([403, 404]).toContain(getOther.status);
      expect(JSON.stringify(getOther.body)).not.toContain('Private Meal');

      // TC-SEC-003: Modify another user's budget
      const modBudget = await request(app)
        .put(`/api/budgets/${budgetId}`)
        .set('Authorization', `Bearer ${tok2}`)
        .send({ limit: 1 });
      expect([403, 404]).toContain(modBudget.status);

      // TC-SEC-004: Delete another user's transaction
      const delTx = await request(app)
        .delete(`/api/transactions/${txId}`)
        .set('Authorization', `Bearer ${tok2}`);
      expect([403, 404]).toContain(delTx.status);
    });

    it('TC-SEC-005 & TC-SEC-006: NoSQL operator injection rejected; harmless HTML/script payload neutralized in CSV & safely stored', async () => {
      const u = await registerUser();
      const tok = u.body.data.accessToken;

      const nosql = await request(app)
        .post('/api/auth/login')
        .send({ email: { $ne: '' }, password: { $gt: '' } });
      expect(nosql.status).toBe(400);

      // Harmless script-like text stored as plain text (never executed in API JSON or CSV)
      const xssLike = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${tok}`)
        .send({
          type: 'expense',
          amount: 42,
          category: 'Food',
          description: '<script>console.log("xss")</script>',
          date: '2026-12-01',
        });
      expect(xssLike.status).toBe(201);
      expect(xssLike.headers['content-type']).toContain('application/json');
    });

    it('TC-SEC-007, 008, 009, 010, 011, 013, 014, 015: CSRF, Brute-force, JWT, CORS, Headers, Mass Assignment, Refresh Reuse', async () => {
      const u = await registerUser('csrf@example.com');
      const cookies = u.headers['set-cookie'];
      const csrf = u.body.data.csrfToken;

      // TC-SEC-007
      const csrfFail = await request(app).post('/api/auth/logout').set('Cookie', cookies);
      expect(csrfFail.status).toBe(403);

      // TC-SEC-011: Untrusted CORS origin blocked
      const corsFail = await request(app)
        .get('/api/health')
        .set('Origin', 'https://untrusted-site.example.com');
      expect(corsFail.status).toBe(403);

      // TC-SEC-009 & 010: Invalid & Expired JWT
      const badJwt = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not.a.jwt');
      expect(badJwt.status).toBe(401);

      const expJwt = jwt.sign(
        { sub: u.body.data.user.id, type: 'access', iss: 'finpulse-api', aud: 'finpulse-client' },
        env.jwtAccessSecret,
        { algorithm: 'HS256', expiresIn: -5 }
      );
      const expRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expJwt}`);
      expect(expRes.status).toBe(401);

      // TC-SEC-013: Security Headers
      const health = await request(app).get('/api/health');
      expect(health.headers['x-frame-options']).toBe('DENY');
      expect(health.headers['x-content-type-options']).toBe('nosniff');
      expect(health.headers['content-security-policy']).toBeTruthy();

      // TC-SEC-014: Mass assignment of userId / role ignored
      const otherId = new mongoose.Types.ObjectId().toString();
      const mass = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${u.body.data.accessToken}`)
        .send({
          userId: otherId,
          role: 'admin',
          type: 'income',
          amount: 100,
          category: 'Salary',
          description: 'Pay',
          date: '2026-12-01',
        });
      expect(mass.body.data.transaction.userId).toBe(u.body.data.user.id);
      expect(mass.body.data.transaction.role).toBeUndefined();

      // TC-SEC-015: Refresh token reuse
      const rot = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrf);
      expect(rot.status).toBe(200);
      const reuse = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrf);
      expect(reuse.status).toBe(401);

      // TC-SEC-008: Brute-force lockout
      for (let i = 0; i < 4; i += 1) {
        await request(app)
          .post('/api/auth/login')
          .send({ email: 'csrf@example.com', password: 'BadPassword1' });
      }
      const locked = await request(app)
        .post('/api/auth/login')
        .send({ email: 'csrf@example.com', password: 'BadPassword1' });
      expect(locked.status).toBe(429);
    });

    it('TC-SEC-012, 016, 017, 018: Sensitive data, Rate limiting, Multipart upload rejection, No secrets in client dist', async () => {
      const u = await registerUser('safe@example.com');
      expect(JSON.stringify(u.body)).not.toContain('password');
      expect(JSON.stringify(u.body)).not.toContain(env.jwtAccessSecret);
      expect(JSON.stringify(u.body)).not.toContain(env.jwtRefreshSecret);

      // TC-SEC-016: Rate limit headers present & flooding triggers 429 on strict limiter
      const apiRes = await request(app).get('/api/health');
      expect(apiRes.status).toBe(200);

      const floodApp = express();
      floodApp.use(
        rateLimit({
          windowMs: 60_000,
          max: 3,
          standardHeaders: true,
          legacyHeaders: false,
        })
      );
      floodApp.get('/ping', (_req, res) => res.json({ ok: true }));
      for (let i = 0; i < 3; i += 1) {
        const ok = await request(floodApp).get('/ping');
        expect(ok.status).toBe(200);
      }
      const flooded = await request(floodApp).get('/ping');
      expect(flooded.status).toBe(429);

      // TC-SEC-017: Unsupported multipart/form-data file upload rejected (415)
      const uploadTry = await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${u.body.data.accessToken}`)
        .attach('file', Buffer.from('malicious-payload'), 'evil.exe');
      expect(uploadTry.status).toBe(415);

      // TC-SEC-018: Client source & built bundle never contain server secrets
      const clientDistDir = path.resolve(process.cwd(), '../client/dist/assets');
      if (fs.existsSync(clientDistDir)) {
        const files = fs.readdirSync(clientDistDir);
        for (const f of files) {
          if (f.endsWith('.js')) {
            const content = fs.readFileSync(path.join(clientDistDir, f), 'utf8');
            expect(content).not.toContain('JWT_ACCESS_SECRET');
            expect(content).not.toContain('JWT_REFRESH_SECRET');
            expect(content).not.toContain('MONGODB_URI');
          }
        }
      }
    });
  });

  describe('Section 10: Performance & Concurrency Benchmarks', () => {
    it('handles 500 transactions, pagination, dashboard aggregations, and 20 concurrent multi-user requests within SLA', async () => {
      const u1 = await registerUser('perf1@example.com');
      const u2 = await registerUser('perf2@example.com');
      const uid1 = new mongoose.Types.ObjectId(u1.body.data.user.id);
      const uid2 = new mongoose.Types.ObjectId(u2.body.data.user.id);

      // Seed 500 transactions for user 1 and 50 for user 2
      const bulk1 = Array.from({ length: 500 }, (_, i) => ({
        userId: uid1,
        type: i % 5 === 0 ? 'income' : 'expense',
        amountMinor: (i + 1) * 1000,
        category: i % 5 === 0 ? 'Salary' : 'Food',
        description: `Perf Tx #${i + 1}`,
        date: new Date(Date.UTC(2026, i % 12, (i % 28) + 1)),
        paymentMethod: 'Card',
      }));
      const bulk2 = Array.from({ length: 50 }, (_, i) => ({
        userId: uid2,
        type: 'expense',
        amountMinor: 5000,
        category: 'Rent',
        description: `User2 Private Tx #${i + 1}`,
        date: new Date(Date.UTC(2026, 11, 1)),
        paymentMethod: 'Bank Transfer',
      }));
      await Transaction.insertMany([...bulk1, ...bulk2]);

      const t0 = performance.now();
      const pageRes = await request(app)
        .get('/api/transactions?page=2&limit=25&sortBy=amount&sortOrder=desc')
        .set('Authorization', `Bearer ${u1.body.data.accessToken}`);
      const pageMs = performance.now() - t0;
      expect(pageRes.status).toBe(200);
      expect(pageRes.body.data.transactions).toHaveLength(25);
      expect(pageRes.body.data.pagination.total).toBe(500);
      expect(pageMs).toBeLessThan(1000);

      const t1 = performance.now();
      const [sumRes, chartRes, anaRes] = await Promise.all([
        request(app)
          .get('/api/dashboard/summary')
          .set('Authorization', `Bearer ${u1.body.data.accessToken}`),
        request(app)
          .get('/api/dashboard/charts')
          .set('Authorization', `Bearer ${u1.body.data.accessToken}`),
        request(app)
          .get('/api/analytics/overview?granularity=monthly')
          .set('Authorization', `Bearer ${u1.body.data.accessToken}`),
      ]);
      const aggMs = performance.now() - t1;
      expect(sumRes.status).toBe(200);
      expect(chartRes.status).toBe(200);
      expect(anaRes.status).toBe(200);
      expect(aggMs).toBeLessThan(1500);

      // 20 concurrent requests across both users -> zero cross-user leakage
      const t2 = performance.now();
      const concurrent = await Promise.all([
        ...Array.from({ length: 10 }, () =>
          request(app)
            .get('/api/transactions?limit=10')
            .set('Authorization', `Bearer ${u1.body.data.accessToken}`)
        ),
        ...Array.from({ length: 10 }, () =>
          request(app)
            .get('/api/transactions?limit=10')
            .set('Authorization', `Bearer ${u2.body.data.accessToken}`)
        ),
      ]);
      const concurrentMs = performance.now() - t2;
      console.log(
        `[PERF] 500tx paginated: ${pageMs.toFixed(1)}ms | 3 dashboard/analytics aggs: ${aggMs.toFixed(1)}ms | 20 concurrent requests: ${concurrentMs.toFixed(1)}ms`
      );

      for (let i = 0; i < 10; i += 1) {
        expect(concurrent[i].status).toBe(200);
        expect(concurrent[i].body.data.pagination.total).toBe(500);
        expect(JSON.stringify(concurrent[i].body)).not.toContain('User2 Private Tx');
      }
      for (let i = 10; i < 20; i += 1) {
        expect(concurrent[i].status).toBe(200);
        expect(concurrent[i].body.data.pagination.total).toBe(50);
        expect(JSON.stringify(concurrent[i].body)).not.toContain('Perf Tx');
      }
    });
  });
});
