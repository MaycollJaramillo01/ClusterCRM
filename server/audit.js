// Audit log escrito EXCLUSIVAMENTE por el servidor (en v1 cualquier cliente
// podía falsificarlo). No debe romper la operación principal si falla.
import { createRecord } from './db/records.js';

export async function audit({ actor, action, entityType, entityId, description, metadata }, trx) {
  try {
    await createRecord('audit_logs', {
      actorUserId: actor?.id || null,
      actorEmail: actor?.email || null,
      action,
      entityType,
      entityId: entityId || null,
      description: description || '',
      metadata: metadata || null,
    }, trx);
  } catch (err) {
    console.error('[audit] error escribiendo audit log:', err.message);
  }
}
