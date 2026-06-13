// API REST genérica por colección. TODA operación requiere sesión válida y
// el permiso correspondiente (autorización aplicada en el servidor, §3/§7).
import express from 'express';
import {
  listRecords, getRecord, createRecord, updateRecord, deleteRecord, runBatch,
  isKnownCollection,
} from '../db/records.js';
import { COLLECTION_PERMISSIONS } from '../../shared/permissions.js';
import { requireAuth, userCanAny } from '../auth/middleware.js';
import { audit } from '../audit.js';

export const collectionsRouter = express.Router();
collectionsRouter.use(requireAuth);

function permsFor(collection, action) {
  const spec = COLLECTION_PERMISSIONS[collection];
  if (!spec) return null;
  if (action === 'read') return spec.read || [];
  if (spec.serverOnlyWrite) return null; // audit_logs: nadie escribe desde el cliente
  if (action === 'create') return spec.create || [];
  return spec.manage || [];
}

function authorize(req, res, collection, action) {
  if (!isKnownCollection(collection) || !COLLECTION_PERMISSIONS[collection]) {
    res.status(404).json({ error: `Colección desconocida: ${collection}` });
    return false;
  }
  const perms = permsFor(collection, action);
  if (perms === null) {
    res.status(403).json({ error: `La colección ${collection} solo es escribible por el servidor.` });
    return false;
  }
  if (!userCanAny(req.user, perms)) {
    res.status(403).json({ error: `Sin permiso para ${action} en ${collection}.` });
    return false;
  }
  return true;
}

const AUDITED_COLLECTIONS = new Set([
  'clients', 'managers', 'editors', 'users', 'account_tasks', 'editing',
  'management_tasks', 'events', 'ranking_settings',
]);

function auditMutation(req, action, collection, record) {
  if (!AUDITED_COLLECTIONS.has(collection)) return;
  const title = record?.title || record?.name || record?.email || record?.id;
  audit({
    actor: req.user,
    action,
    entityType: collection,
    entityId: record?.id,
    description: `${action} en ${collection}: ${title}`,
  });
}

// Batch transaccional REAL en Postgres: o todo o nada.
// (Registrado antes que las rutas /:collection para que no lo capturen.)
collectionsRouter.post('/_batch', async (req, res, next) => {
  try {
    const operations = req.body?.operations;
    if (!Array.isArray(operations) || operations.length === 0 || operations.length > 100) {
      return res.status(400).json({ error: 'operations debe ser un array (1-100).' });
    }
    // Autorizar TODAS las operaciones antes de tocar la DB.
    for (const op of operations) {
      const action = op.type === 'create' ? 'create' : 'manage';
      if (!authorize(req, res, op.collection, action)) return;
      if (!['create', 'update', 'delete'].includes(op.type)) {
        return res.status(400).json({ error: `Tipo de operación inválido: ${op.type}` });
      }
    }
    const results = await runBatch(operations, async (op, trx) => {
      if (op.type === 'create') return createRecord(op.collection, op.data || {}, trx);
      if (op.type === 'update') {
        return updateRecord(op.collection, op.id, op.data || {}, { expectedUpdatedAt: op.expectedUpdatedAt }, trx);
      }
      return deleteRecord(op.collection, op.id, trx);
    });
    audit({
      actor: req.user, action: 'batch', entityType: 'batch',
      description: `Batch de ${operations.length} operaciones`,
      metadata: { operations: operations.map((o) => ({ type: o.type, collection: o.collection, id: o.id })) },
    });
    res.json({ results });
  } catch (err) {
    next(err);
  }
});

// Filtros simples vía query string (?field=value), con whitelist por seguridad.
const FILTERABLE = new Set(['clientId', 'assigneeUserId', 'status', 'date', 'managerId', 'userId', 'role', 'email', 'contextId']);

collectionsRouter.get('/:collection', async (req, res, next) => {
  try {
    const { collection } = req.params;
    if (!authorize(req, res, collection, 'read')) return;
    const where = {};
    for (const [key, value] of Object.entries(req.query)) {
      if (FILTERABLE.has(key)) where[key] = value;
    }
    const limit = req.query._limit ? Math.min(Number(req.query._limit), 5000) : undefined;
    const orderBy = collection === 'audit_logs' ? { column: 'createdAt', direction: 'desc' } : undefined;
    const records = await listRecords(collection, { where, limit, orderBy });
    res.json({ records });
  } catch (err) {
    next(err);
  }
});

collectionsRouter.get('/:collection/:id', async (req, res, next) => {
  try {
    const { collection, id } = req.params;
    if (!authorize(req, res, collection, 'read')) return;
    const record = await getRecord(collection, id);
    if (!record) return res.status(404).json({ error: 'No encontrado' });
    res.json({ record });
  } catch (err) {
    next(err);
  }
});

collectionsRouter.post('/:collection', async (req, res, next) => {
  try {
    const { collection } = req.params;
    if (!authorize(req, res, collection, 'create')) return;
    const record = await createRecord(collection, req.body || {});
    auditMutation(req, 'create', collection, record);
    res.status(201).json({ record });
  } catch (err) {
    next(err);
  }
});

async function handleUpdate(req, res, next, replace) {
  try {
    const { collection, id } = req.params;
    if (!authorize(req, res, collection, 'manage')) return;
    const expectedUpdatedAt = req.get('x-expected-updated-at') || req.body?._expectedUpdatedAt;
    const body = { ...(req.body || {}) };
    delete body._expectedUpdatedAt;
    const record = await updateRecord(collection, id, body, { expectedUpdatedAt, replace });
    auditMutation(req, 'update', collection, record);
    res.json({ record });
  } catch (err) {
    next(err);
  }
}

collectionsRouter.put('/:collection/:id', (req, res, next) => handleUpdate(req, res, next, true));
collectionsRouter.patch('/:collection/:id', (req, res, next) => handleUpdate(req, res, next, false));

collectionsRouter.delete('/:collection/:id', async (req, res, next) => {
  try {
    const { collection, id } = req.params;
    if (!authorize(req, res, collection, 'manage')) return;
    await deleteRecord(collection, id);
    auditMutation(req, 'delete', collection, { id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
