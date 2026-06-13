// Sesiones revocables en DB (corrige el token HMAC stateless irrevocable de v1).
// El cookie lleva un token aleatorio; en DB solo se guarda su hash (con el
// SESSION_SECRET como pepper). Logout o inactivar usuario invalidan de inmediato.
import crypto from 'node:crypto';
import { db } from '../db/knex.js';
import { config } from '../config.js';

export function hashToken(token) {
  return crypto.createHmac('sha256', config.sessionSecret).update(token).digest('hex');
}

// Comparación en tiempo constante.
export function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function createSession(userId, req) {
  const token = crypto.randomBytes(48).toString('base64url');
  const expiresAt = new Date(Date.now() + config.sessionTtlHours * 3600000);
  await db('auth_sessions').insert({
    id: crypto.randomUUID(),
    userId,
    tokenHash: hashToken(token),
    expiresAt,
    ip: req?.ip || null,
    userAgent: req?.get?.('user-agent')?.slice(0, 500) || null,
  });
  return { token, expiresAt };
}

export async function findSession(token) {
  if (!token) return null;
  const session = await db('auth_sessions').where({ tokenHash: hashToken(token) }).first();
  if (!session) return null;
  if (session.revokedAt) return null;
  if (new Date(session.expiresAt) < new Date()) return null;
  return session;
}

export async function revokeSession(token) {
  if (!token) return;
  await db('auth_sessions')
    .where({ tokenHash: hashToken(token) })
    .update({ revokedAt: new Date() });
}

export async function revokeAllUserSessions(userId) {
  await db('auth_sessions').where({ userId }).whereNull('revokedAt').update({ revokedAt: new Date() });
}

export function setSessionCookie(res, token, expiresAt) {
  res.cookie(config.sessionCookieName, token, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'lax',
    expires: expiresAt,
    path: '/',
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(config.sessionCookieName, { path: '/' });
}
