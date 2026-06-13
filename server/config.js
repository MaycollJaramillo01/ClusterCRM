import dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

function required(name, devDefault) {
  const value = process.env[name];
  if (value) return value;
  if (!isProd && devDefault !== undefined) return devDefault;
  throw new Error(`Variable de entorno obligatoria ausente: ${name}`);
}

export const config = {
  isProd,
  port: Number(process.env.PORT || 3000),
  appBaseUrl: process.env.APP_BASE_URL || `http://localhost:${process.env.PORT || 3000}`,
  databaseUrl: required('DATABASE_URL'),
  // Obligatorio en producción: el servidor no arranca con un default inseguro.
  sessionSecret: required('SESSION_SECRET', 'dev-only-secret-no-usar-en-prod'),
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'cluster_session',
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || 720),
  magicLinkTtlMinutes: Number(process.env.MAGIC_LINK_TTL_MINUTES || 30),
  seedSuperAdminEmails: (process.env.SEED_SUPER_ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  cronSecret: process.env.CRON_SECRET || '',
  // Whitelist de redirects post-login (evita open redirect en OAuth).
  allowedRedirectOrigins: [
    process.env.APP_BASE_URL,
    'http://localhost:3000',
    'http://localhost:5173',
    'capacitor://localhost',
    ...(process.env.EXTRA_REDIRECT_ORIGINS || '').split(',').map((s) => s.trim()),
  ].filter(Boolean),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    from: process.env.SMTP_FROM || '',
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    callbackUrl: process.env.GOOGLE_CALLBACK_URL || '',
  },
};

export function isAllowedRedirect(url) {
  if (!url) return false;
  if (url.startsWith('/') && !url.startsWith('//')) return true; // ruta relativa interna
  try {
    const origin = new URL(url).origin;
    return config.allowedRedirectOrigins.some((allowed) => {
      try {
        return new URL(allowed).origin === origin;
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}
