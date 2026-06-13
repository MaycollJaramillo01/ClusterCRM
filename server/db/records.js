// Capa de acceso a datos sobre Knex/Postgres. Reemplaza el acceso REST a
// Firestore de la v1. Columnas tipadas + `extra` JSONB para campos no
// contemplados (no se pierde información en escrituras).
import crypto from 'node:crypto';
import { db } from './knex.js';

// Columnas tipadas por tabla (todo lo demás cae en `extra`).
const TABLE_COLUMNS = {
  users: ['email', 'name', 'role', 'isActive', 'authUid', 'emailVerified', 'emailVerification',
    'linkedManagerId', 'linkedEditorId', 'managementKey', 'seeded', 'lastSeenAt'],
  clients: ['name', 'status', 'mood', 'niche', 'instagram', 'package', 'managerId',
    'managerUserId', 'manager', 'workflow'],
  managers: ['name', 'email', 'color', 'assignedAccounts', 'userId', 'recovered'],
  editors: ['name', 'email', 'color', 'userId'],
  account_tasks: ['title', 'clientId', 'contextId', 'assigneeUserId', 'status', 'date', 'time',
    'notes', 'notificationsEnabled', 'overdueSentAt', 'lastOverdueNagAt',
    'timerRunning', 'timerStartedAt', 'timerUserId', 'trackedSeconds'],
  editing: ['title', 'clientId', 'contextId', 'assigneeUserId', 'status', 'priority',
    'hierarchy', 'date', 'notes'],
  management_tasks: ['title', 'status', 'assignedByUserId', 'assignedByEmail', 'assigneeUserId',
    'contextId', 'date', 'notes', 'notificationsEnabled'],
  events: ['title', 'type', 'date'],
  audit_logs: ['actorUserId', 'actorEmail', 'action', 'entityType', 'entityId', 'description', 'metadata'],
  ranking_settings: ['version', 'manager', 'editing'],
};

const JSONB_COLUMNS = new Set(['emailVerification', 'workflow', 'assignedAccounts', 'metadata', 'manager', 'editing', 'extra']);

export const KNOWN_COLLECTIONS = Object.keys(TABLE_COLUMNS);

export function isKnownCollection(name) {
  return Object.prototype.hasOwnProperty.call(TABLE_COLUMNS, name);
}

export function newId() {
  return crypto.randomUUID();
}

function splitRecord(collection, data) {
  const cols = TABLE_COLUMNS[collection];
  const row = {};
  const extra = {};
  for (const [key, value] of Object.entries(data)) {
    if (['id', 'createdAt', 'updatedAt', 'extra'].includes(key)) continue;
    if (cols.includes(key)) {
      // ranking_settings.manager es jsonb pero clients.manager es texto
      const isJsonb = JSONB_COLUMNS.has(key) && !(collection === 'clients' && key === 'manager');
      row[key] = isJsonb && value !== null && typeof value === 'object' ? JSON.stringify(value) : value;
    } else {
      extra[key] = value;
    }
  }
  return { row, extra };
}

function mergeRecord(record) {
  if (!record) return null;
  const { extra, ...rest } = record;
  const merged = { ...(extra || {}), ...rest };
  for (const key of Object.keys(merged)) if (merged[key] === null) delete merged[key];
  return merged;
}

export async function listRecords(collection, { where = {}, limit, orderBy } = {}, trx = db) {
  let q = trx(collection);
  for (const [key, value] of Object.entries(where)) q = q.where(key, value);
  if (orderBy) q = q.orderBy(orderBy.column, orderBy.direction || 'asc');
  if (limit) q = q.limit(limit);
  const rows = await q;
  return rows.map(mergeRecord);
}

export async function getRecord(collection, id, trx = db) {
  const row = await trx(collection).where({ id }).first();
  return mergeRecord(row);
}

// Query indexada (corrige findFirstRecordByEmail de v1 que bajaba toda la colección).
export async function findFirstByField(collection, field, value, trx = db) {
  const row = await trx(collection).whereRaw(`lower("${field}") = lower(?)`, [value]).first();
  return mergeRecord(row);
}

export async function createRecord(collection, data, trx = db) {
  const now = new Date().toISOString();
  const id = data.id || newId();
  const { row, extra } = splitRecord(collection, data);
  await trx(collection).insert({
    id,
    ...row,
    extra: Object.keys(extra).length ? JSON.stringify(extra) : null,
    createdAt: data.createdAt || now,
    updatedAt: now,
  });
  return getRecord(collection, id, trx);
}

export class ConflictError extends Error {
  constructor(message) {
    super(message);
    this.status = 409;
  }
}

export class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.status = 404;
  }
}

// PATCH con control de concurrencia: si `expectedUpdatedAt` viene y no
// coincide, 409 (evita lost updates del GET+merge+PATCH de la v1).
export async function updateRecord(collection, id, data, { expectedUpdatedAt, replace = false } = {}, trx = db) {
  const current = await trx(collection).where({ id }).first();
  if (!current) throw new NotFoundError(`No existe ${collection}/${id}`);
  if (expectedUpdatedAt && current.updatedAt && current.updatedAt !== expectedUpdatedAt) {
    throw new ConflictError(`Conflicto de concurrencia en ${collection}/${id}: el registro cambió.`);
  }
  const { row, extra } = splitRecord(collection, data);
  const currentExtra = current.extra || {};
  const newExtra = replace ? extra : { ...currentExtra, ...extra };
  const patch = {
    ...row,
    extra: Object.keys(newExtra).length ? JSON.stringify(newExtra) : null,
    updatedAt: new Date().toISOString(),
  };
  if (replace) {
    // PUT: limpiar columnas tipadas no provistas
    for (const col of TABLE_COLUMNS[collection]) {
      if (!(col in row)) patch[col] = null;
    }
  }
  await trx(collection).where({ id }).update(patch);
  return getRecord(collection, id, trx);
}

export async function deleteRecord(collection, id, trx = db) {
  const count = await trx(collection).where({ id }).del();
  if (!count) throw new NotFoundError(`No existe ${collection}/${id}`);
  return { id };
}

// Batch transaccional REAL sobre Postgres (la v1 ignoraba el trx).
export async function runBatch(operations, executor) {
  return db.transaction(async (trx) => {
    const results = [];
    for (const op of operations) {
      results.push(await executor(op, trx));
    }
    return results;
  });
}

export { db };
