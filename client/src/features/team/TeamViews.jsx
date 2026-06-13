// Equipos: Account Managers y Editores (listas + fichas).
import React, { useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { Modal, ConfirmDialog, Field, PageHeader, EmptyState } from '../../components/ui.jsx';
import { colorClasses, COLOR_CLASSES } from '../../lib/colors.js';

const TEAM_CONFIG = {
  managers: {
    collection: 'managers',
    singular: 'Account Manager',
    plural: 'Account Managers',
    managePermission: 'manage_managers',
    listRoute: 'managers',
  },
  editors: {
    collection: 'editors',
    singular: 'Editor',
    plural: 'Editores',
    managePermission: 'manage_editors',
    listRoute: 'editors',
  },
};

function MemberForm({ kind, member, onClose }) {
  const cfg = TEAM_CONFIG[kind];
  const { mutate } = useStore();
  const [form, setForm] = useState({
    name: member?.name || '',
    email: member?.email || '',
    color: member?.color && COLOR_CLASSES[member.color] ? member.color : 'indigo',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await mutate((api) => (member
        ? api.update(cfg.collection, member.id, form, member.updatedAt)
        : api.create(cfg.collection, form)));
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={member ? `Editar ${member.name}` : `Nuevo ${cfg.singular}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Nombre"><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Email"><input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Color">
          <div className="flex flex-wrap gap-2">
            {Object.entries(COLOR_CLASSES).map(([name, cls]) => (
              <button
                key={name}
                type="button"
                onClick={() => setForm({ ...form, color: name })}
                className={`h-8 w-8 rounded-full ${cls.bg} ${form.color === name ? 'ring-2 ring-white' : 'opacity-60 hover:opacity-100'}`}
                aria-label={name}
              />
            ))}
          </div>
        </Field>
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}

export function TeamListView({ kind, onNavigate }) {
  const cfg = TEAM_CONFIG[kind];
  const store = useStore();
  const { can } = useAuth();
  const [creating, setCreating] = useState(false);
  const members = (kind === 'managers' ? store.managers : store.editors)
    .slice()
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));

  return (
    <div>
      <PageHeader
        title={cfg.plural}
        subtitle={`${members.length} en el equipo`}
        actions={can(cfg.managePermission) && (
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}>+ Nuevo</button>
        )}
      />
      {members.length === 0 ? <EmptyState message={`Sin ${cfg.plural.toLowerCase()} registrados.`} /> : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {members.map((m) => {
            const cls = colorClasses(m.color, m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onNavigate(`${cfg.listRoute}/${m.id}`)}
                className="card p-4 text-left hover:border-indigo-600 transition-colors flex items-center gap-3"
              >
                <div className={`h-10 w-10 rounded-full ${cls.bg} flex items-center justify-center font-bold text-white shrink-0`}>
                  {String(m.name || '?').trim().charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold truncate">{m.name}</p>
                  <p className="text-xs text-slate-500 truncate">{m.email || 'Sin email'}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}
      {creating && <MemberForm kind={kind} onClose={() => setCreating(false)} />}
    </div>
  );
}

export function TeamDetailView({ kind, memberId, onNavigate }) {
  const cfg = TEAM_CONFIG[kind];
  const store = useStore();
  const { can } = useAuth();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  const members = kind === 'managers' ? store.managers : store.editors;
  const member = members.find((m) => m.id === memberId);
  if (!member) return <EmptyState message={`${cfg.singular} no encontrado.`} />;

  const cls = colorClasses(member.color, member.id);
  const assignedClients = kind === 'managers'
    ? store.clients.filter((c) => c.managerId === member.id)
    : [];
  const tasks = kind === 'managers'
    ? store.accountTasks.filter((t) => t.assigneeUserId && t.assigneeUserId === member.userId)
    : store.editingTasks.filter((t) => t.assigneeUserId && t.assigneeUserId === member.userId);
  const pending = tasks.filter((t) => !['publicado', 'aprobado_internamente'].includes(t.status));

  async function confirmDelete() {
    setBusy(true);
    await store.mutate((api) => api.remove(cfg.collection, member.id));
    onNavigate(cfg.listRoute);
  }

  return (
    <div>
      <button type="button" className="text-sm text-indigo-400 hover:text-indigo-300 mb-4" onClick={() => onNavigate(cfg.listRoute)}>← {cfg.plural}</button>
      <div className="flex items-center gap-4 mb-6">
        <div className={`h-14 w-14 rounded-full ${cls.bg} flex items-center justify-center text-xl font-bold text-white`}>
          {String(member.name || '?').trim().charAt(0).toUpperCase()}
        </div>
        <div className="flex-1">
          <h1 className="text-xl font-bold">{member.name}</h1>
          <p className="text-sm text-slate-400">{member.email || 'Sin email'}</p>
        </div>
        {can(cfg.managePermission) && (
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>Editar</button>
            <button type="button" className="btn-danger" onClick={() => setDeleting(true)}>Eliminar</button>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {kind === 'managers' && (
          <div className="card p-5">
            <h2 className="font-semibold mb-3">Clientes asignados ({assignedClients.length})</h2>
            {assignedClients.length === 0 ? <p className="text-sm text-slate-500">Sin clientes asignados.</p> : (
              <ul className="space-y-2">
                {assignedClients.map((c) => (
                  <li key={c.id}>
                    <button type="button" className="text-sm text-indigo-400 hover:underline" onClick={() => onNavigate(`clients/${c.id}`)}>
                      {c.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="card p-5">
          <h2 className="font-semibold mb-3">Tareas pendientes ({pending.length})</h2>
          {pending.length === 0 ? <p className="text-sm text-slate-500">Sin tareas pendientes.</p> : (
            <ul className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {pending.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-800/50 px-3 py-2 text-sm">
                  <span className="truncate">{t.title}</span>
                  <span className="text-xs text-slate-500 shrink-0">{t.date || 'Sin fecha'}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {editing && <MemberForm kind={kind} member={member} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmDialog
          message={`Se eliminará a "${member.name}" del equipo.`}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(false)}
          busy={busy}
        />
      )}
    </div>
  );
}
