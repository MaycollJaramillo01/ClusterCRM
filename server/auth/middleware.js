// Middleware de autenticación/autorización. TODA lectura de API requiere
// sesión válida (sin PUBLIC_READ_COLLECTIONS). En cada request se verifica
// `isActive`: inactivar a un usuario lo expulsa de inmediato.
import { config } from '../config.js';
import { findSession, revokeSession, clearSessionCookie } from './sessions.js';
import { getRecord } from '../db/records.js';
import { hasPermission, hasAnyPermission } from '../../shared/permissions.js';

export async function attachUser(req, res, next) {
  try {
    const token = req.cookies?.[config.sessionCookieName];
    if (!token) return next();
    const session = await findSession(token);
    if (!session) {
      clearSessionCookie(res);
      return next();
    }
    const user = await getRecord('users', session.userId);
    if (!user || user.isActive === false) {
      // Usuario inactivado → revocar sesión y expulsar ya (bug crítico de v1).
      await revokeSession(token);
      clearSessionCookie(res);
      return next();
    }
    req.user = user;
    req.sessionToken = token;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'No autenticado' });
  next();
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'No autenticado' });
    if (!hasPermission(req.user.role, permission)) {
      return res.status(403).json({ error: `Permiso requerido: ${permission}` });
    }
    next();
  };
}

export function userCan(user, permission) {
  return Boolean(user) && hasPermission(user.role, permission);
}

export function userCanAny(user, permissions) {
  return Boolean(user) && hasAnyPermission(user.role, permissions);
}
