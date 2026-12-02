import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { generateOpaqueToken } from '../utils/tokens.js';

export const CSRF_COOKIE_NAME = 'finpulse_csrf_token';
export const REFRESH_COOKIE_NAME = 'finpulse_refresh_token';

export function getCsrfCookieOptions() {
  return {
    httpOnly: false,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    path: '/',
    maxAge: env.refreshTokenMaxAgeMs,
  };
}

export function setCsrfCookie(res) {
  const token = generateOpaqueToken(24);
  res.cookie(CSRF_COOKIE_NAME, token, getCsrfCookieOptions());
  return token;
}

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (env.clientUrls.includes(origin)) return true;
  if (
    !env.isProduction &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  ) {
    return true;
  }
  return false;
}

function safeTimingEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Protects cookie-authenticated state-changing endpoints (/refresh, /logout)
 * using Origin/Referer validation and double-submit CSRF token verification.
 */
export function verifyCsrf(req, _res, next) {
  const origin = req.get('origin');
  if (origin && !isOriginAllowed(origin)) {
    return next(new ApiError(403, 'Cross-site request blocked: untrusted origin'));
  }

  const referer = req.get('referer');
  if (!origin && referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!isOriginAllowed(refOrigin)) {
        return next(new ApiError(403, 'Cross-site request blocked: untrusted referer'));
      }
    } catch {
      return next(new ApiError(403, 'Invalid referer header'));
    }
  }

  // Only enforce CSRF token if a refresh cookie is actually being presented
  const hasRefreshCookie = Boolean(req.cookies?.[REFRESH_COOKIE_NAME]);
  if (!hasRefreshCookie) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get('x-csrf-token');

  if (!cookieToken || !headerToken || !safeTimingEqual(cookieToken, headerToken)) {
    return next(new ApiError(403, 'Invalid or missing CSRF token'));
  }

  return next();
}
