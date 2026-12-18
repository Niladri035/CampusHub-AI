import crypto from 'node:crypto';
import { config } from '../config/index.js';
import {
  isTokenRevoked,
  registerActiveSession,
  revokeTokenJti,
} from '../data/persistence.js';
import { findUserById } from '../data/usersStore.js';

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input) {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLength), 'base64').toString('utf8');
}

function signSegment(signingInput) {
  return crypto
    .createHmac('sha256', config.authSecret)
    .update(signingInput)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

/**
 * Issue a signed HS256 JWT token using JWT_SECRET and record its session.
 * Because verification relies on the signed JWT + DB user/revocation lookup,
 * user logins persist seamlessly across server restarts.
 */
export async function issueSessionToken(user, { rememberMe = true } = {}) {
  const ttlSeconds = rememberMe
    ? config.rememberTokenTtlSeconds
    : config.tokenTtlSeconds;
  const nowSeconds = Math.floor(Date.now() / 1000);
  const exp = nowSeconds + ttlSeconds;
  const jti = crypto.randomUUID();
  const userId = String(user.id);

  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: userId,
      email: user.email,
      role: user.role,
      jti,
      iat: nowSeconds,
      exp,
    }),
  );

  const signingInput = `${header}.${payload}`;
  const signature = signSegment(signingInput);
  const token = `${signingInput}.${signature}`;
  const expiresAt = new Date(exp * 1000).toISOString();

  await registerActiveSession({
    jti,
    userId,
    email: user.email,
    role: user.role,
    expiresAt,
  });

  return {
    token,
    jti,
    expiresAt,
  };
}

/**
 * Verify a bearer token's signature, expiration, persistent revocation status, and active user record.
 */
export async function verifySessionToken(token) {
  if (typeof token !== 'string' || !token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  const expectedSig = signSegment(`${header}.${payload}`);

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  let claims;
  try {
    claims = JSON.parse(base64UrlDecode(payload));
  } catch {
    return null;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!claims?.jti || !claims?.sub || !claims?.exp || claims.exp <= nowSeconds) {
    return null;
  }

  if (await isTokenRevoked(claims.jti)) {
    return null;
  }

  const user = await findUserById(claims.sub);
  if (!user || user.status !== 'active') {
    return null;
  }

  return { user, claims };
}

/**
 * Persist revocation of a bearer token so it can no longer be used after logout.
 */
export async function revokeSessionToken(token) {
  const verified = await verifySessionToken(token);
  if (!verified) return null;
  await revokeTokenJti(verified.claims.jti, verified.claims.exp * 1000);
  return verified.user;
}
