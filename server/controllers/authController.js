import { env } from '../config/env.js';
import {
  CSRF_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  getCsrfCookieOptions,
  setCsrfCookie,
} from '../middleware/csrfMiddleware.js';
import * as authService from '../services/authService.js';

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: env.refreshTokenMaxAgeMs,
  };
}

export function getCsrfToken(_req, res) {
  const csrfToken = setCsrfCookie(res);
  res.status(200).json({
    success: true,
    data: { csrfToken },
  });
}

export async function register(req, res, next) {
  try {
    const { user, accessToken, refreshToken } = await authService.registerUser(
      req.body,
      {
        userAgent: req.get('user-agent'),
        ip: req.ip,
      }
    );

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getCookieOptions());
    const csrfToken = setCsrfCookie(res);
    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: { user, accessToken, csrfToken },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { user, accessToken, refreshToken } = await authService.loginUser(
      req.body,
      {
        userAgent: req.get('user-agent'),
        ip: req.ip,
      }
    );

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getCookieOptions());
    const csrfToken = setCsrfCookie(res);
    res.status(200).json({
      success: true,
      message: 'Logged in successfully',
      data: { user, accessToken, csrfToken },
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const { user, accessToken, refreshToken } = await authService.refreshSession(
      rawRefreshToken,
      {
        userAgent: req.get('user-agent'),
        ip: req.ip,
      }
    );

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getCookieOptions());
    const csrfToken = setCsrfCookie(res);
    res.status(200).json({
      success: true,
      data: { user, accessToken, csrfToken },
    });
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE_NAME, { ...getCookieOptions(), maxAge: undefined });
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await authService.logoutSession(rawRefreshToken);
    res.clearCookie(REFRESH_COOKIE_NAME, { ...getCookieOptions(), maxAge: undefined });
    res.clearCookie(CSRF_COOKIE_NAME, { ...getCsrfCookieOptions(), maxAge: undefined });
    res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const result = await authService.requestPasswordReset(req.body.email);
    res.status(200).json({
      success: true,
      message: 'If an account with that email exists, a reset link has been sent.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    await authService.resetUserPassword(req.body);
    res.status(200).json({
      success: true,
      message: 'Password has been reset successfully. Please log in.',
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res) {
  res.status(200).json({
    success: true,
    data: { user: req.user.toJSON() },
  });
}
