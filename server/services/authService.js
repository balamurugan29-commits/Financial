import { env } from '../config/env.js';
import { LoginAttempt } from '../models/LoginAttempt.js';
import { PasswordReset } from '../models/PasswordReset.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { sendEmail } from '../utils/email.js';
import {
  generateOpaqueToken,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const ATTEMPT_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function issueTokenPair(user, meta = {}) {
  const tokenId = generateOpaqueToken(16);
  const accessToken = signAccessToken(user._id);
  const refreshToken = signRefreshToken(user._id, tokenId);

  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + env.refreshTokenMaxAgeMs),
    userAgent: (meta.userAgent || '').slice(0, 256),
    ip: meta.ip || '',
  });

  return { accessToken, refreshToken };
}

async function recordFailedLogin(emailHash) {
  const now = new Date();
  let record = await LoginAttempt.findOne({ emailHash });
  if (!record) {
    record = new LoginAttempt({
      emailHash,
      attempts: 1,
      lastAttemptAt: now,
      expiresAt: new Date(now.getTime() + ATTEMPT_WINDOW_MS),
    });
  } else {
    if (record.lockUntil && record.lockUntil <= now) {
      record.attempts = 0;
      record.lockUntil = null;
    }
    record.attempts += 1;
    record.lastAttemptAt = now;
    record.expiresAt = new Date(now.getTime() + ATTEMPT_WINDOW_MS);
  }

  if (record.attempts >= MAX_FAILED_LOGINS) {
    record.lockUntil = new Date(now.getTime() + LOCK_DURATION_MS);
  }
  await record.save();
}

export async function registerUser({ name, email, password }, meta = {}) {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const user = await User.create({
    name,
    email,
    password,
  });

  const tokens = await issueTokenPair(user, meta);
  return { user: user.toJSON(), ...tokens };
}

export async function loginUser({ email, password }, meta = {}) {
  const emailHash = hashToken(email.toLowerCase());
  const attemptRecord = await LoginAttempt.findOne({ emailHash });
  const now = new Date();

  if (attemptRecord?.lockUntil && attemptRecord.lockUntil > now) {
    throw new ApiError(
      429,
      'Too many failed login attempts. Please try again after 15 minutes.'
    );
  }

  const user = await User.findOne({ email }).select('+password');
  const isValid = user ? await user.comparePassword(password) : false;

  if (!user || !isValid) {
    await recordFailedLogin(emailHash);
    // Check if this failure triggered the lockout
    const updated = await LoginAttempt.findOne({ emailHash });
    if (updated?.lockUntil && updated.lockUntil > now) {
      throw new ApiError(
        429,
        'Too many failed login attempts. Please try again after 15 minutes.'
      );
    }
    throw new ApiError(401, 'Invalid email or password');
  }

  if (attemptRecord) {
    await LoginAttempt.deleteOne({ emailHash });
  }

  const tokens = await issueTokenPair(user, meta);
  return { user: user.toJSON(), ...tokens };
}

export async function refreshSession(rawRefreshToken, meta = {}) {
  if (!rawRefreshToken) {
    throw new ApiError(401, 'Refresh token missing');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored) {
    throw new ApiError(401, 'Refresh token is no longer valid');
  }

  // Refresh-token reuse detection: revoke the entire active session family
  if (stored.revokedAt) {
    await RefreshToken.updateMany(
      { userId: stored.userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new ApiError(401, 'Refresh token reuse detected. All sessions revoked.');
  }

  if (stored.expiresAt <= new Date()) {
    throw new ApiError(401, 'Refresh token has expired');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'User account not found');
  }

  // Rotate refresh token
  stored.revokedAt = new Date();
  await stored.save();

  const tokens = await issueTokenPair(user, meta);
  return { user: user.toJSON(), ...tokens };
}

export async function logoutSession(rawRefreshToken) {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await RefreshToken.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function requestPasswordReset(email) {
  const user = await User.findOne({ email });
  if (!user) {
    // Identical response to prevent email enumeration
    return { sent: true };
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await PasswordReset.deleteMany({ userId: user._id, usedAt: null });
  await PasswordReset.create({
    userId: user._id,
    tokenHash,
    expiresAt,
  });

  const clientBase = env.clientUrls[0] || 'http://localhost:5173';
  const resetUrl = `${clientBase}/reset-password?token=${rawToken}`;

  await sendEmail({
    to: user.email,
    subject: 'Reset your FinPulse password',
    text: `You requested a password reset. Use this link within 15 minutes:\n${resetUrl}\n\nReset token: ${rawToken}`,
    html: `<p>You requested a password reset for your FinPulse account.</p><p><a href="${resetUrl}">Reset Password</a> (valid for 15 minutes)</p>`,
  });

  const exposeDevToken =
    (env.isTest || env.nodeEnv === 'development') && !env.emailHost;

  return {
    sent: true,
    ...(exposeDevToken ? { devResetToken: rawToken } : {}),
  };
}

export async function resetUserPassword({ token, password }) {
  const tokenHash = hashToken(token);
  const record = await PasswordReset.findOne({
    tokenHash,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!record) {
    throw new ApiError(400, 'Password reset token is invalid or has expired');
  }

  const user = await User.findById(record.userId).select('+password');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  user.password = password;
  await user.save();

  record.usedAt = new Date();
  await record.save();

  // Revoke all active refresh sessions and clear any login lockout
  await Promise.all([
    RefreshToken.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    ),
    LoginAttempt.deleteOne({ emailHash: hashToken(user.email.toLowerCase()) }),
  ]);

  return { reset: true };
}
