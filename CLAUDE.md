# ClusterAG v2 — guía de arquitectura (real)

Sistema operativo de una agencia de marketing de contenido (español, zona horaria de Honduras
UTC-6). Esta es la **v2**: Neon (Postgres) + Express + React/Vite, con autorización real en
servidor. Sustituye a la v1 (Firestore público sin auth, frontend monolítico).

## Stack
- **DB**: Neon (Postgres serverless), acceso vía **Knex**.
- **Backend**: Express + Node ESM (`server/`).
- **Frontend**: React 18 + Vite (`client/`), Tailwind precompilado.
- **Auth**: magic link (SMTP/nodemailer) + Google OAuth. Sin Firebase.
- **Móvil**: Capacitor 8 (`capacitor.config.json`).
- **Deploy**: Vercel (`vercel.json`, con cron diario a `/api/cron`).

## Estructura
```
shared/          # lógica compartida server↔client (alias @shared en Vite)
  permissions.js   # catálogo de permisos, matriz rol→permisos, mapa colección→permiso
  rankingDefaults.js  # reglas por defecto de ambos rankings (incluye minTasks)
  managerRanking.js   # ranking mensual de account managers
  editingRanking.js   # cola de prioridad de edición (tiempo real)
  dates.js         # helpers de zona horaria de Honduras
server/
  config.js        # env vars; SESSION_SECRET obligatorio en prod; whitelist de redirects
  index.js         # app Express (export default para Vercel); sirve dist/ compilado
  db/
    knex.js        # conexión a Neon
    migrate.js     # esquema (tablas normalizadas + columna extra JSONB)
    import.js      # importa db/_full-database.json → Neon (idempotente, upsert)
    records.js     # capa de datos: CRUD, concurrencia por updatedAt, batch transaccional
  auth/
    sessions.js    # sesiones revocables en DB (token aleatorio, hash con pepper)
    middleware.js  # attachUser (verifica isActive en cada request), requireAuth/Permission
  routes/
    auth.js        # magic link + Google OAuth, rate-limited
    collections.js # API REST genérica por colección, autorización por permiso
    notifications.js # /api/notifications (polling) y /api/cron (avisos email + housekeeping)
  audit.js         # audit log escrito SOLO por el servidor
client/src/
  lib/             # api client, auth context, store (polling 15s), colors, notifications
  components/      # Layout (nav filtrada por permisos), ui (Modal, Confirm, etc.)
  features/        # dashboard, clients, team, rooms, calendar, users, reports, onboarding, auth
  App.jsx          # router por hash, guards de permiso
tests/             # node:test — permisos y ambos rankings
```

## Modelo de datos
Tablas normalizadas con columnas tipadas + columna `extra` JSONB para campos no contemplados
(nada se pierde en escrituras). `records.js` divide cada registro en columnas conocidas vs `extra`
y los re-mezcla al leer. Fechas de negocio como texto ISO (`date` = 'YYYY-MM-DD', el frontend
opera en horario de Honduras).

## Seguridad (correcciones clave vs v1)
- **Toda lectura requiere sesión** — no hay colecciones públicas.
- **Sesiones revocables** en `auth_sessions`; logout e inactivar usuario las invalidan al instante.
- **`isActive` se verifica en cada request** (`attachUser`): inactivar expulsa de inmediato.
- **Autorización por rol en el servidor** (`COLLECTION_PERMISSIONS`), nunca por email hardcodeado.
- **audit_logs solo escribible por el servidor** (`serverOnlyWrite`).
- **Batch transaccional real** con `db.transaction` (rollback si una op falla).
- **Concurrencia**: PATCH con `x-expected-updated-at` → 409 si el registro cambió.
- **OAuth**: state en DB, redirects validados contra whitelist, postMessage con origin específico.
- **Tokens** comparados con `crypto.timingSafeEqual`; rate limiting en `/api/auth/*`.

## Rankings (lógica de negocio)
- **Manager (mensual)**: `shared/managerRanking.js`. Score 0–100% = obtenido/máximo. Componentes:
  ejecución (jerarquía + bonus publicado), cumplimiento, eficiencia (a tiempo/temprano/turnaround/
  atraso/lote), planificación, creatividad. Umbral `minTasks` (config, ya no hardcodeado). Desempate:
  score% → puntos → eficiencia → alfabético.
- **Edición (cola, tiempo real)**: `shared/editingRanking.js`. Ordena pendientes por jerarquía +
  prioridad + cercanía de fecha + penalización por estado + bonus entrega temprana. Muestra #1, #2…

## Comandos
```
npm install
npm run db:migrate      # crea esquema en Neon (idempotente)
npm run db:import        # importa dump v1 (db/_full-database.json)
npm run build            # compila frontend → dist/
npm run dev              # backend en :3000 (sirve dist/)
npm run dev:client       # Vite dev server en :5173 (proxy /api → :3000)
npm test                 # tests de permisos y rankings
npm run cap:sync         # build + cap sync (móvil)
```

## Variables de entorno
Ver `.env.example`. `DATABASE_URL` y `SESSION_SECRET` son obligatorios en producción.
`SEED_SUPER_ADMIN_EMAILS` crea super admins al primer login. `CRON_SECRET` protege `/api/cron`.

## Notas de desarrollo
- Sin SMTP en dev, `/api/auth/magic-link/request` devuelve `devLink` en la respuesta para login local.
- Colores Tailwind: usar `lib/colors.js` (mapa estático). Nunca `bg-${x}-500` dinámico.
- El polling es de 15s en el store del cliente (antes 4s en v1).
