// Centro de control: gestión de usuarios/accesos + audit log (solo lectura;
// los logs los escribe únicamente el servidor).
import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { useStore } from '../../lib/store.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { Modal, ConfirmDialog, Field, PageHeader, EmptyState } from '../../components/ui.jsx';

const ROLE_OPTIONS = [
  ['super_admin', 'Super Admin — acceso total'],
  ['operations', 'Operaciones — todo menos config de sistema'],
  ['management', 'Gestión — crea tareas en las 3 salas'],
  ['manager', 'Account Manager — sus clientes y tareas'],
  ['editor', 'Editor — sala de edición'],
  ['viewer', 'Visor — solo lectura + tareas básicas'],
];

function UserForm({ userRecord, onClose }) {
  const { managers, editors, mutate } = useStore();
  const [form, setForm] = useState({
    name: userRecord?.name || '',
    email: userRecord?.email || '',
    role: userRecord?.role || 'viewer',
    isActive: userRecord?.isActive !== false,
    linkedManagerId: userRecord?.linkedManagerId || '',
    linkedEditorId: userRecord?.linkedEditorId || '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function set(key, value) { setForm((f) => ({ ...f, [key]: value })); }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await mutate((apiClient) => (userRecord
        ? apiClient.update('users', userRecord.id, form, userRecord.updatedAt)
        : apiClient.create('users', { ...form, email: form.email.trim().toLowerCase() })));
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={userRecord ? `Editar acceso — ${userRecord.email}` : 'Nuevo usuario'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Nombre"><input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="Email">
          <input className="input" type="email" required disabled={Boolean(userRecord)} value={form.email} onChange={(e) => set('email', e.target.value)} />
        </Field>
        <Field label="Rol">
          <select className="input" value={form.role} onChange={(e) => set('role', e.target.value)}>
            {ROLE_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        {form.role === 'manager' && (
          <Field label="Perfil de Account Manager vinculado">
            <select className="input" value={form.linkedManagerId} onChange={(e) => set('linkedManagerId', e.target.value)}>
              <option value="">— Sin vincular —</option>
              {managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
        )}
        {form.role === 'editor' && (
          <Field label="Perfil de Editor vinculado">
            <select className="input" value={form.linkedEditorId} onChange={(e) => set('linkedEditorId', e.target.value)}>
              <option value="">— Sin vincular —</option>
              {editors.map((ed) => <option key={ed.id} value={ed.id}>{ed.name}</option>)}
            </select>
          </Field>
        )}
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} className="accent-indigo-500" />
          Cuenta activa (al desactivarla, el usuario es expulsado de inmediato)
        </label>
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}

function AuditLogPanel() {
  const [logs, setLogs] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.list('audit_logs', { _limit: 200 })
      .then(setLogs)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <EmptyState message={`No se pudo cargar el audit log: ${error}`} />;
  if (!logs) return <p className="text-sm text-slate-500">Cargando audit log…</p>;
  if (logs.length === 0) return <EmptyState message="Sin registros de auditoría." />;

  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-800 text-left text-xs text-slate-500">
            <th className="px-4 py-2">Fecha</th>
            <th className="px-4 py-2">Actor</th>
            <th className="px-4 py-2">Acción</th>
            <th className="px-4 py-2">Entidad</th>
            <th className="px-4 py-2">Descripción</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log.id} className="border-b border-slate-800/50">
              <td className="px-4 py-2 text-xs text-slate-500 whitespace-nowrap">{String(log.createdAt || '').replace('T', ' ').slice(0, 19)}</td>
              <td className="px-4 py-2 text-slate-300">{log.actorEmail || log.actor?.email || '—'}</td>
              <td className="px-4 py-2"><span className="badge bg-slate-500/15 text-slate-300">{log.action}</span></td>
              <td className="px-4 py-2 text-slate-400">{log.entityType}</td>
              <td className="px-4 py-2 text-slate-300">{log.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ControlCenterView() {
  const { users, mutate } = useStore();
  const { user: me, can } = useAuth();
  const [tab, setTab] = useState('users');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const sorted = useMemo(
    () => users.slice().sort((a, b) => String(a.name || a.email).localeCompare(String(b.name || b.email), 'es')),
    [users],
  );

  async function toggleActive(u) {
    await mutate((apiClient) => apiClient.update('users', u.id, { isActive: u.isActive === false }, u.updatedAt));
  }

  return (
    <div>
      <PageHeader
        title="Centro de Control"
        subtitle="Usuarios, accesos y auditoría"
        actions={can('manage_users') && tab === 'users' && (
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}>+ Nuevo usuario</button>
        )}
      />
      <div className="flex gap-2 mb-5">
        <button type="button" className={tab === 'users' ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab('users')}>Usuarios</button>
        {can('view_audit_logs') && (
          <button type="button" className={tab === 'audit' ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab('audit')}>Audit log</button>
        )}
      </div>

      {tab === 'users' ? (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-left text-xs text-slate-500">
                <th className="px-4 py-2">Usuario</th>
                <th className="px-4 py-2">Rol</th>
                <th className="px-4 py-2">Estado</th>
                <th className="px-4 py-2">Último acceso</th>
                <th className="px-4 py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((u) => (
                <tr key={u.id} className="border-b border-slate-800/50">
                  <td className="px-4 py-2">
                    <p className="font-medium">{u.name || '—'}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-2"><span className="badge bg-indigo-500/15 text-indigo-300">{u.role}</span></td>
                  <td className="px-4 py-2">
                    <span className={`badge ${u.isActive !== false ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
                      {u.isActive !== false ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-xs text-slate-500">{u.lastSeenAt ? String(u.lastSeenAt).slice(0, 10) : 'Nunca'}</td>
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    {can('manage_users') && (
                      <>
                        <button type="button" className="text-xs text-indigo-400 hover:underline mr-3" onClick={() => setEditing(u)}>Editar</button>
                        {u.id !== me.id && (
                          <>
                            <button type="button" className="text-xs text-amber-400 hover:underline mr-3" onClick={() => toggleActive(u)}>
                              {u.isActive !== false ? 'Desactivar' : 'Activar'}
                            </button>
                            <button type="button" className="text-xs text-rose-400 hover:underline" onClick={() => setDeleting(u)}>Eliminar</button>
                          </>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <AuditLogPanel />
      )}

      {creating && <UserForm onClose={() => setCreating(false)} />}
      {editing && <UserForm userRecord={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          message={`Se eliminará el acceso de "${deleting.email}".`}
          busy={busy}
          onConfirm={async () => {
            setBusy(true);
            await mutate((apiClient) => apiClient.remove('users', deleting.id));
            setBusy(false);
            setDeleting(null);
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
