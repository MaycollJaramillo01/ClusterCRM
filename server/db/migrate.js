// Esquema Postgres (Neon) de ClusterAG v2 — tablas normalizadas con columnas
// tipadas + `extra` JSONB para campos flexibles no contemplados.
// Las fechas de negocio se guardan como texto ISO (paridad con v1, donde el
// frontend opera con strings en zona horaria de Honduras).
import { db } from './knex.js';
import { DEFAULT_RANKING_SETTINGS } from '../../shared/rankingDefaults.js';

function baseColumns(table) {
  table.text('id').primary();
  table.text('createdAt');
  table.text('updatedAt');
  table.jsonb('extra');
}

async function createIfMissing(name, builder) {
  const exists = await db.schema.hasTable(name);
  if (exists) return false;
  await db.schema.createTable(name, builder);
  console.log(`✔ tabla creada: ${name}`);
  return true;
}

export async function migrate() {
  await createIfMissing('users', (t) => {
    baseColumns(t);
    t.text('email').notNullable();
    t.text('name');
    t.text('role').notNullable().defaultTo('viewer');
    t.boolean('isActive').notNullable().defaultTo(true);
    t.text('authUid');
    t.boolean('emailVerified').defaultTo(false);
    t.jsonb('emailVerification');
    t.text('linkedManagerId');
    t.text('linkedEditorId');
    t.text('managementKey');
    t.boolean('seeded').defaultTo(false);
    t.text('lastSeenAt');
    t.index(['email']);
  });

  await createIfMissing('clients', (t) => {
    baseColumns(t);
    t.text('name');
    t.text('status');
    t.text('mood');
    t.text('niche');
    t.text('instagram');
    t.text('package');
    t.text('managerId');
    t.text('managerUserId');
    t.text('manager'); // legacy texto
    t.jsonb('workflow'); // {week1..week4: bool}
    t.index(['managerId']);
  });

  await createIfMissing('managers', (t) => {
    baseColumns(t);
    t.text('name');
    t.text('email');
    t.text('color');
    t.jsonb('assignedAccounts');
    t.text('userId');
    t.boolean('recovered');
  });

  await createIfMissing('editors', (t) => {
    baseColumns(t);
    t.text('name');
    t.text('email');
    t.text('color');
    t.text('userId');
  });

  await createIfMissing('account_tasks', (t) => {
    baseColumns(t);
    t.text('title');
    t.text('clientId');
    t.text('contextId');
    t.text('assigneeUserId');
    t.text('status');
    t.text('date');
    t.text('time');
    t.text('notes');
    t.boolean('notificationsEnabled');
    t.text('overdueSentAt');
    t.text('lastOverdueNagAt');
    t.boolean('timerRunning');
    t.text('timerStartedAt');
    t.text('timerUserId');
    t.integer('trackedSeconds');
    t.index(['date']);
    t.index(['clientId']);
    t.index(['assigneeUserId']);
  });

  await createIfMissing('editing', (t) => {
    baseColumns(t);
    t.text('title');
    t.text('clientId');
    t.text('contextId');
    t.text('assigneeUserId');
    t.text('status'); // editar/correccion/aprobado/publicado
    t.text('priority'); // urgente/alta/normal/baja/recurrente
    t.text('hierarchy'); // p1..p4
    t.text('date');
    t.text('notes');
    t.index(['date']);
    t.index(['assigneeUserId']);
  });

  await createIfMissing('management_tasks', (t) => {
    baseColumns(t);
    t.text('title');
    t.text('status'); // ... / cerrado
    t.text('assignedByUserId');
    t.text('assignedByEmail');
    t.text('assigneeUserId');
    t.text('contextId');
    t.text('date');
    t.text('notes');
    t.boolean('notificationsEnabled');
    t.index(['date']);
    t.index(['assigneeUserId']);
  });

  await createIfMissing('events', (t) => {
    baseColumns(t);
    t.text('title');
    t.text('type');
    t.text('date');
    t.index(['date']);
  });

  await createIfMissing('audit_logs', (t) => {
    baseColumns(t); // ⚠️ solo escribible por el servidor
    t.text('actorUserId');
    t.text('actorEmail');
    t.text('action');
    t.text('entityType');
    t.text('entityId');
    t.text('description');
    t.jsonb('metadata');
    t.index(['createdAt']);
    t.index(['actorEmail']);
  });

  await createIfMissing('ranking_settings', (t) => {
    baseColumns(t);
    t.integer('version');
    t.jsonb('manager');
    t.jsonb('editing');
  });

  // ---- Auth ----
  await createIfMissing('auth_sessions', (t) => {
    t.text('id').primary();
    t.text('userId').notNullable();
    t.text('tokenHash').notNullable().unique();
    t.timestamp('expiresAt', { useTz: true }).notNullable();
    t.timestamp('revokedAt', { useTz: true });
    t.text('ip');
    t.text('userAgent');
    t.timestamp('createdAt', { useTz: true }).defaultTo(db.fn.now());
    t.index(['userId']);
  });

  await createIfMissing('auth_magic_links', (t) => {
    t.text('id').primary();
    t.text('email').notNullable();
    t.text('tokenHash').notNullable().unique();
    t.timestamp('expiresAt', { useTz: true }).notNullable();
    t.timestamp('usedAt', { useTz: true });
    t.text('redirect');
    t.timestamp('createdAt', { useTz: true }).defaultTo(db.fn.now());
    t.index(['email']);
  });

  await createIfMissing('auth_oauth_states', (t) => {
    t.text('id').primary();
    t.text('state').notNullable().unique();
    t.text('redirect');
    t.timestamp('expiresAt', { useTz: true }).notNullable();
    t.timestamp('usedAt', { useTz: true });
    t.timestamp('createdAt', { useTz: true }).defaultTo(db.fn.now());
  });

  // Semilla de ranking_settings (incluye minTasks, antes hardcodeado en el JSX).
  const existing = await db('ranking_settings').first();
  if (!existing) {
    const now = new Date().toISOString();
    await db('ranking_settings').insert({
      id: 'default',
      version: 1,
      manager: JSON.stringify(DEFAULT_RANKING_SETTINGS.manager),
      editing: JSON.stringify(DEFAULT_RANKING_SETTINGS.editing),
      createdAt: now,
      updatedAt: now,
    });
    console.log('✔ ranking_settings sembrado');
  }
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isMain) {
  migrate()
    .then(() => {
      console.log('Migración completa.');
      return db.destroy();
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
