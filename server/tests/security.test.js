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

describe('FinPulse Security Hardening Verification Suite', () => {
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

  async function createUser(overrides = {}) {
    return request(app)
      .post('/api/auth/register')
      .send({
        name: 'Security User',
        email: 'secuser@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
        ...overrides,
      });
  }

  it('enforces security response headers and disables X-Powered-By', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
  });

  it('rejects non-JSON Content-Type on state-changing requests with payload (415)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'text/plain')
      .send('{"email":"a@b.com","password":"x"}');
    expect(res.status).toBe(415);
  });

  it('blocks CSRF attacks on /refresh and /logout when CSRF token or Origin is invalid', async () => {
    const reg = await createUser();
    const cookies = reg.headers['set-cookie'];
    const csrfToken = reg.body.data.csrfToken;

    // Missing CSRF header -> 403
    const noCsrf = await request(app).post('/api/auth/refresh').set('Cookie', cookies);
    expect(noCsrf.status).toBe(403);

    // Mismatched CSRF header -> 403
    const badCsrf = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', 'invalid-csrf-token');
    expect(badCsrf.status).toBe(403);

    // Untrusted Origin -> 403
    const badOrigin = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookies)
      .set('Origin', 'https://evil-attacker.example.com')
      .set('X-CSRF-Token', csrfToken);
    expect(badOrigin.status).toBe(403);
  });

  it('revokes entire refresh token family upon replay of a rotated refresh token', async () => {
    const reg = await createUser();
    const oldCookies = reg.headers['set-cookie'];
    const oldCsrf = reg.body.data.csrfToken;

    // Legitimate rotation
    const rotated = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', oldCookies)
      .set('X-CSRF-Token', oldCsrf);
    expect(rotated.status).toBe(200);
    const newCookies = rotated.headers['set-cookie'];
    const newCsrf = rotated.body.data.csrfToken;

    // Attacker replays oldCookies -> triggers family revocation
    const replay = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', oldCookies)
      .set('X-CSRF-Token', oldCsrf);
    expect(replay.status).toBe(401);

    // Now even the previously valid rotated session is revoked
    const victimRetry = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', newCookies)
      .set('X-CSRF-Token', newCsrf);
    expect(victimRetry.status).toBe(401);
  });

  it('locks out account after 5 failed logins without leaking email existence', async () => {
    await createUser({ email: 'target@example.com' });

    for (let i = 0; i < 4; i += 1) {
      const fail = await request(app)
        .post('/api/auth/login')
        .send({ email: 'target@example.com', password: 'WrongPassword1' });
      expect(fail.status).toBe(401);
    }

    const fifth = await request(app)
      .post('/api/auth/login')
      .send({ email: 'target@example.com', password: 'WrongPassword1' });
    expect(fifth.status).toBe(429);

    // Even valid password is blocked during lockout window
    const validDuringLock = await request(app)
      .post('/api/auth/login')
      .send({ email: 'target@example.com', password: 'Password123' });
    expect(validDuringLock.status).toBe(429);

    // Non-existent email also locks uniformly after 5 tries (anti-enumeration)
    for (let i = 0; i < 4; i += 1) {
      const failUnknown = await request(app)
        .post('/api/auth/login')
        .send({ email: 'ghost@example.com', password: 'WrongPassword1' });
      expect(failUnknown.status).toBe(401);
    }
    const fifthUnknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: 'WrongPassword1' });
    expect(fifthUnknown.status).toBe(429);
  });

  it('rejects JWT tokens with missing issuer/audience or wrong algorithm', async () => {
    const reg = await createUser();
    const userId = reg.body.data.user.id;

    const unsigned = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString(
      'base64url'
    );
    const payload = Buffer.from(
      JSON.stringify({ sub: userId, type: 'access', iss: 'finpulse-api', aud: 'finpulse-client' })
    ).toString('base64url');
    const algNoneToken = `${unsigned}.${payload}.`;

    const resAlgNone = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${algNoneToken}`);
    expect(resAlgNone.status).toBe(401);

    const noClaimsToken = jwt.sign({ sub: userId, type: 'access' }, env.jwtAccessSecret, {
      expiresIn: '5m',
    });
    const resNoClaims = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${noClaimsToken}`);
    expect(resNoClaims.status).toBe(401);
  });

  it('requires currentPassword reauthentication to initiate email change', async () => {
    const reg = await createUser();
    const token = reg.body.data.accessToken;

    const missingPass = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'newemail@example.com' });
    expect(missingPass.status).toBe(400);

    const wrongPass = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'newemail@example.com', currentPassword: 'WrongPassword1' });
    expect(wrongPass.status).toBe(401);

    const ok = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'newemail@example.com', currentPassword: 'Password123' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.emailVerificationPending).toBe(true);
  });

  it('prevents NoSQL injection, HPP query attacks, mass-assignment of userId, and invalid ObjectIds', async () => {
    const userA = await createUser({ email: 'a@example.com' });
    const userB = await createUser({ email: 'b@example.com' });

    // Attempt NoSQL operator injection in login body
    const sqliLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: { $gt: '' }, password: { $ne: '' } });
    expect(sqliLogin.status).toBe(400);

    // Attempt mass-assignment of another userId when creating a transaction
    const txRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.body.data.accessToken}`)
      .send({
        userId: userB.body.data.user.id,
        type: 'expense',
        amount: 250,
        category: 'Food',
        description: 'Lunch',
        date: '2026-12-01',
      });
    expect(txRes.status).toBe(201);
    expect(txRes.body.data.transaction.userId).toBe(userA.body.data.user.id);

    // Invalid ObjectId rejected with 400
    const badId = await request(app)
      .get('/api/transactions/not-a-valid-object-id')
      .set('Authorization', `Bearer ${userA.body.data.accessToken}`);
    expect(badId.status).toBe(400);

    // Excessive pagination limit or array HPP rejected with 400
    const badLimit = await request(app)
      .get('/api/transactions?limit=5000')
      .set('Authorization', `Bearer ${userA.body.data.accessToken}`);
    expect(badLimit.status).toBe(400);

    const hppArray = await request(app)
      .get('/api/transactions?type=income&type=expense')
      .set('Authorization', `Bearer ${userA.body.data.accessToken}`);
    expect(hppArray.status).toBe(400);
  });

  it('neutralizes CSV formula injection payloads during export', async () => {
    const reg = await createUser();
    const token = reg.body.data.accessToken;

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amount: 100,
        category: 'Food',
        description: "=CMD|'/C calc'!A0",
        notes: '+SUM(1,2)',
        date: '2026-12-01',
      });

    const csv = await request(app)
      .get('/api/reports/export/csv')
      .set('Authorization', `Bearer ${token}`);
    expect(csv.status).toBe(200);
    expect(csv.text).toContain("'=CMD|'/C calc'!A0");
    expect(csv.text).toContain("'+SUM(1,2)");
  });

  it('enforces strict IDOR isolation on budgets and notifications across users', async () => {
    const userA = await createUser({ email: 'isoa@example.com' });
    const userB = await createUser({ email: 'isob@example.com' });

    const budgetA = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${userA.body.data.accessToken}`)
      .send({ category: 'Food', limit: 5000, month: 12, year: 2026 });
    const budgetId = budgetA.body.data.budget.id;

    const updB = await request(app)
      .put(`/api/budgets/${budgetId}`)
      .set('Authorization', `Bearer ${userB.body.data.accessToken}`)
      .send({ limit: 1 });
    expect(updB.status).toBe(404);

    const delB = await request(app)
      .delete(`/api/budgets/${budgetId}`)
      .set('Authorization', `Bearer ${userB.body.data.accessToken}`);
    expect(delB.status).toBe(404);

    const fakeNotifId = new mongoose.Types.ObjectId().toString();
    const readB = await request(app)
      .put(`/api/users/notifications/${fakeNotifId}/read`)
      .set('Authorization', `Bearer ${userB.body.data.accessToken}`);
    expect(readB.status).toBe(404);
  });
});
