import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const JWT_ISSUER = 'finpulse-api';
const JWT_AUDIENCE = 'finpulse-client';

export function signAccessToken(userId) {
  return jwt.sign({ sub: String(userId), type: 'access' }, env.jwtAccessSecret, {
    algorithm: 'HS256',
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    expiresIn: env.accessTokenExpiresIn,
  });
}

export function signRefreshToken(userId, tokenId) {
  return jwt.sign(
    { sub: String(userId), jti: tokenId, type: 'refresh' },
    env.jwtRefreshSecret,
    {
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: env.refreshTokenExpiresIn,
    }
  );
}

export function verifyAccessToken(token) {
  const decoded = jwt.verify(token, env.jwtAccessSecret, {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
  if (decoded.type !== 'access' || !decoded.sub) {
    throw new Error('Invalid token type');
  }
  return decoded;
}

export function verifyRefreshToken(token) {
  const decoded = jwt.verify(token, env.jwtRefreshSecret, {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
  if (decoded.type !== 'refresh' || !decoded.sub || !decoded.jti) {
    throw new Error('Invalid token type');
  }
  return decoded;
}

export function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}
