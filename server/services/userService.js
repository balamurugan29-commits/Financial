import { env } from '../config/env.js';
import { Notification } from '../models/Notification.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { sendEmail } from '../utils/email.js';
import { generateOpaqueToken, hashToken } from '../utils/tokens.js';
import { issueTokenPair } from './authService.js';

export async function getUserProfile(userId) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');
  return user.toJSON();
}

export async function updateUserProfile(userId, updates) {
  const isChangingEmail = Boolean(updates.email);
  const user = isChangingEmail
    ? await User.findById(userId).select('+password')
    : await User.findById(userId);

  if (!user) throw new ApiError(404, 'User not found');

  if (updates.name !== undefined) user.name = updates.name;
  if (updates.currency !== undefined) user.currency = updates.currency;
  if (updates.dateFormat !== undefined) user.dateFormat = updates.dateFormat;
  if (updates.theme !== undefined) user.theme = updates.theme;
  if (updates.notifications !== undefined) {
    user.notifications = {
      ...user.notifications?.toObject?.(),
      ...user.notifications,
      ...updates.notifications,
    };
  }

  let emailVerificationPending = false;
  let devEmailVerificationToken = null;

  if (updates.email && updates.email !== user.email) {
    if (!updates.currentPassword) {
      throw new ApiError(400, 'Current password is required to change email address');
    }
    const passwordOk = await user.comparePassword(updates.currentPassword);
    if (!passwordOk) {
      throw new ApiError(401, 'Current password is incorrect');
    }

    const existing = await User.findOne({ email: updates.email });
    if (existing) {
      throw new ApiError(409, 'Email is already in use by another account');
    }

    const rawToken = generateOpaqueToken(16);
    user.pendingEmail = updates.email;
    user.emailVerificationTokenHash = hashToken(rawToken);
    user.emailVerificationExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    emailVerificationPending = true;

    await sendEmail({
      to: updates.email,
      subject: 'Verify your new FinPulse email address',
      text: `Use this verification token within 30 minutes to confirm your new email address: ${rawToken}`,
      html: `<p>Use this verification token within 30 minutes to confirm your new email address:</p><p><strong>${rawToken}</strong></p>`,
    });

    const exposeDevToken =
      (env.isTest || env.nodeEnv === 'development') && !env.emailHost;
    if (exposeDevToken) {
      devEmailVerificationToken = rawToken;
    }
  }

  await user.save();
  return {
    user: user.toJSON(),
    emailVerificationPending,
    ...(devEmailVerificationToken ? { devEmailVerificationToken } : {}),
  };
}

export async function verifyPendingEmail(userId, token) {
  const user = await User.findById(userId).select(
    '+emailVerificationTokenHash +emailVerificationExpiresAt'
  );
  if (!user || !user.pendingEmail) {
    throw new ApiError(400, 'No pending email update found');
  }

  if (
    !user.emailVerificationTokenHash ||
    user.emailVerificationTokenHash !== hashToken(token) ||
    !user.emailVerificationExpiresAt ||
    user.emailVerificationExpiresAt <= new Date()
  ) {
    throw new ApiError(400, 'Email verification token is invalid or expired');
  }

  const conflict = await User.findOne({
    email: user.pendingEmail,
    _id: { $ne: user._id },
  });
  if (conflict) {
    throw new ApiError(409, 'Email is already in use');
  }

  user.email = user.pendingEmail;
  user.pendingEmail = null;
  user.emailVerificationTokenHash = null;
  user.emailVerificationExpiresAt = null;
  await user.save();

  return user.toJSON();
}

export async function changeUserPassword(
  userId,
  { currentPassword, newPassword },
  meta = {}
) {
  const user = await User.findById(userId).select('+password');
  if (!user) throw new ApiError(404, 'User not found');

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  user.password = newPassword;
  await user.save();

  // Revoke all prior sessions, then issue a fresh rotated session for the current client
  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  const tokens = await issueTokenPair(user, meta);
  return { changed: true, ...tokens };
}

export async function listUserNotifications(userId) {
  const docs = await Notification.find({ userId }).sort({ createdAt: -1 }).limit(30);
  return docs.map((d) => d.toJSON());
}

export async function markNotificationRead(userId, notificationId) {
  const doc = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { $set: { read: true } },
    { new: true }
  );
  if (!doc) throw new ApiError(404, 'Notification not found');
  return doc.toJSON();
}
