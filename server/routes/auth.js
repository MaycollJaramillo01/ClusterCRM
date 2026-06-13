// Rutas de autenticación: magic link + Google OAuth (sin Firebase).
// Rate limiting aplicado, redirects validados contra whitelist, postMessage
// con origin específico y comparación de tokens en tiempo constante.
import crypto from 'node:crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { config, isAllowedRedirect } from '../config.js';
import { db } from '../db/knex.js';
import { findFirstByField, createRecord, updateRecord } from '../db/records.js';
import {
  createSession, revokeSession, setSessionCookie, clearSessionCookie, hashToken,
} from '../auth/sessions.js';
import { requireAuth } from '../auth/middleware.js';
import { sendMagicLinkEmail, isMailerConfigured } from '../mailer.js';
import { permissionsForRole } from '../../shared/permissions.js';
import { audit } from '../audit.js';

export const authRouter = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos, inténtalo más tarde.' },
});
authRouter.use(authLimiter);

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    linkedManagerId: user.linkedManagerId || '',
    linkedEditorId: user.linkedEditorId || '',
    emailVerified: Boolean(user.emailVerified),
    permissions: permissionsForRole(user.role),
  };
}

// Busca el usuario autorizado por email; los super admins sembrados por env
// se crean al primer login (roles desde DB/config, sin backdoors en código).
async function resolveUserForLogin(email, source) {
  const normalized = String(email).trim().toLowerCase();
  let user = await findFirstByField('users', 'email', normalized);
  if (!user && config.seedSuperAdminEmails.includes(normalized)) {
    user = await createRecord('users', {
      email: normalized,
      name: normalized.split('@')[0],
      role: 'super_admin',
      isActive: true,
      seeded: true,
      emailVerified: true,
      emailVerification: { status: 'verified', source, lastError: '' },
    });
  }
  if (!user) return { error: 'Este correo no tiene acceso a ClusterAG.' };
  if (user.isActive === false) return { error: 'Tu cuenta está inactiva. Contacta a un administrador.' };
  return { user };
}

async function completeLogin(req, res, user, source) {
  const { token, expiresAt } = await createSession(user.id, req);
  setSessionCookie(res, token, expiresAt);
  await updateRecord('users', user.id, {
    lastSeenAt: new Date().toISOString(),
    emailVerified: true,
    emailVerification: { status: 'verified', source, lastError: '' },
  });
  await audit({
    actor: user, action: 'login', entityType: 'auth', entityId: user.id,
    description: `Inicio de sesión vía ${source}`,
  });
}

// ---- Sesión actual ----
authRouter.get('/session', (req, res) => {
  if (!req.user) return res.json({ user: null });
  res.json({ user: publicUser(req.user) });
});

authRouter.post('/logout', requireAuth, async (req, res) => {
  await revokeSession(req.sessionToken);
  clearSessionCookie(res);
  await audit({ actor: req.user, action: 'logout', entityType: 'auth', entityId: req.user.id, description: 'Cierre de sesión' });
  res.json({ ok: true });
});

// ---- Magic link ----
authRouter.post('/magic-link/request', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'Email inválido' });

    const { user, error } = await resolveUserForLogin(email, 'magic-link');
    // Respuesta genérica para no revelar qué correos existen.
    const generic = { ok: true, message: 'Si el correo tiene acceso, recibirás un enlace.' };
    if (error || !user) return res.json(generic);

    const token = crypto.randomBytes(32).toString('base64url');
    const redirect = isAllowedRedirect(req.body?.redirect) ? req.body.redirect : '/';
    await db('auth_magic_links').insert({
      id: crypto.randomUUID(),
      email,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + config.magicLinkTtlMinutes * 60000),
      redirect,
    });
    const link = `${config.appBaseUrl}/api/auth/magic-link/verify?token=${token}`;
    if (!isMailerConfigured() && !config.isProd) {
      console.log(`[dev] Magic link para ${email}: ${link}`);
      return res.json({ ...generic, devLink: link });
    }
    await sendMagicLinkEmail(email, link);
    res.json(generic);
  } catch (err) {
    next(err);
  }
});

authRouter.get('/magic-link/verify', async (req, res, next) => {
  try {
    const token = String(req.query.token || '');
    if (!token) return res.status(400).send('Enlace inválido');
    const row = await db('auth_magic_links').where({ tokenHash: hashToken(token) }).first();
    if (!row || row.usedAt || new Date(row.expiresAt) < new Date()) {
      return res.status(400).send('El enlace expiró o ya fue usado. Solicita uno nuevo.');
    }
    await db('auth_magic_links').where({ id: row.id }).update({ usedAt: new Date() });
    const { user, error } = await resolveUserForLogin(row.email, 'magic-link');
    if (error || !user) return res.status(403).send(error || 'Sin acceso');
    await completeLogin(req, res, user, 'magic-link');
    const redirect = isAllowedRedirect(row.redirect) ? row.redirect : '/';
    res.redirect(redirect);
  } catch (err) {
    next(err);
  }
});

// ---- Google OAuth ----
authRouter.get('/google/start', async (req, res, next) => {
  try {
    if (!config.google.clientId) return res.status(503).json({ error: 'Google OAuth no configurado' });
    const state = crypto.randomBytes(24).toString('base64url');
    const redirect = isAllowedRedirect(req.query.redirect) ? req.query.redirect : '/';
    await db('auth_oauth_states').insert({
      id: crypto.randomUUID(),
      state,
      redirect,
      expiresAt: new Date(Date.now() + 10 * 60000),
    });
    const params = new URLSearchParams({
      client_id: config.google.clientId,
      redirect_uri: config.google.callbackUrl || `${config.appBaseUrl}/api/auth/google/callback`,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  } catch (err) {
    next(err);
  }
});

authRouter.get('/google/callback', async (req, res, next) => {
  try {
    const { code, state } = req.query;
    const stateRow = state
      ? await db('auth_oauth_states').where({ state: String(state) }).first()
      : null;
    if (!code || !stateRow || stateRow.usedAt || new Date(stateRow.expiresAt) < new Date()) {
      return res.status(400).send('Estado OAuth inválido o expirado.');
    }
    await db('auth_oauth_states').where({ id: stateRow.id }).update({ usedAt: new Date() });

    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: config.google.clientId,
        client_secret: config.google.clientSecret,
        redirect_uri: config.google.callbackUrl || `${config.appBaseUrl}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });
    const tokens = await tokenResp.json();
    if (!tokens.access_token) return res.status(400).send('No se pudo validar con Google.');

    const profileResp = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const profile = await profileResp.json();
    if (!profile.email) return res.status(400).send('Google no devolvió un email.');

    const { user, error } = await resolveUserForLogin(profile.email, 'google');
    const appOrigin = new URL(config.appBaseUrl).origin;
    if (error || !user) {
      // postMessage con origin específico (nunca '*').
      return res.send(`<script>
        if (window.opener) { window.opener.postMessage({ type: 'auth-error', error: ${JSON.stringify(error || 'Sin acceso')} }, ${JSON.stringify(appOrigin)}); window.close(); }
        else { document.body.textContent = ${JSON.stringify(error || 'Sin acceso')}; }
      </script>`);
    }
    await completeLogin(req, res, user, 'google');
    const redirect = isAllowedRedirect(stateRow.redirect) ? stateRow.redirect : '/';
    res.send(`<script>
      if (window.opener) { window.opener.postMessage({ type: 'auth-success' }, ${JSON.stringify(appOrigin)}); window.close(); }
      else { window.location.href = ${JSON.stringify(redirect)}; }
    </script>`);
  } catch (err) {
    next(err);
  }
});
