import React, { useMemo, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { Modal, ConfirmDialog, Field, PageHeader, EmptyState } from '../../components/ui.jsx';
import { MOOD_BADGES, statusBadge } from '../../lib/colors.js';

const CLIENT_STATUSES = ['Activo', 'Pausado', 'Inactivo'];
const MOODS = ['Contento', 'Neutral', 'En Riesgo'];
const WEEKS = ['week1', 'week2', 'week3', 'week4'];

export function ClientForm({ client, onClose }) {
  const { managers, mutate } = useStore();
  const [form, setForm] = useState({
    name: client?.name || '',
    status: client?.status || 'Activo',
    mood: client?.mood || 'Neutral',
    niche: client?.niche || '',
    instagram: client?.instagram || '',
    package: client?.package || '',
    managerId: client?.managerId || '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function set(key, value) { setForm((f) => ({ ...f, [key]: value })); }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await mutate((api) => (client
        ? api.update('clients', client.id, form, client.updatedAt)
        : api.create('clients', { ...form, workflow: { week1: false, week2: false, week3: false, week4: false } })));
      onClose();
    } catch (err) {
      setError(err.status === 409 ? 'Otro usuario modificó este cliente. Recarga e intenta de nuevo.' : err.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={client ? `Editar ${client.name}` : 'Nuevo cliente'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Nombre"><input className="input" required value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Estado">
            <select className="input" value={form.status} onChange={(e) => set('status', e.target.value)}>
              {CLIENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Ánimo">
            <select className="input" value={form.mood} onChange={(e) => set('mood', e.target.value)}>
              {MOODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nicho"><input className="input" value={form.niche} onChange={(e) => set('niche', e.target.value)} /></Field>
          <Field label="Paquete"><input className="input" value={form.package} onChange={(e) => set('package', e.target.value)} /></Field>
        </div>
        <Field label="Instagram"><input className="input" value={form.instagram} onChange={(e) => set('instagram', e.target.value)} /></Field>
        <Field label="Account Manager">
          <select className="input" value={form.managerId} onChange={(e) => set('managerId', e.target.value)}>
            <option value="">— Sin asignar —</option>
            {managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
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

export function ClientsView({ onNavigate }) {
  const { clients, managers } = useStore();
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const managerName = useMemo(() => new Map(managers.map((m) => [m.id, m.name])), [managers]);

  const filtered = useMemo(() => clients
    .filter((c) => c.name?.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'es')), [clients, search]);

  return (
    <div>
      <PageHeader
        title="Clientes"
        subtitle={`${clients.length} en cartera`}
        actions={can('manage_clients') && (
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}>+ Nuevo cliente</button>
        )}
      />
      <input className="input max-w-sm mb-4" placeholder="Buscar cliente…" value={search} onChange={(e) => setSearch(e.target.value)} />
      {filtered.length === 0 ? <EmptyState message="No hay clientes que coincidan." /> : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((client) => (
            <button
              key={client.id}
              type="button"
              onClick={() => onNavigate(`clients/${client.id}`)}
              className="card p-4 text-left hover:border-indigo-600 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold truncate">{client.name}</p>
                <span className={`badge shrink-0 ${statusBadge(client.status)}`}>{client.status || '—'}</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">{client.niche || 'Sin nicho'} · {client.package || 'Sin paquete'}</p>
              <div className="flex items-center justify-between mt-3">
                <span className={`badge ${MOOD_BADGES[client.mood] || MOOD_BADGES.Neutral}`}>{client.mood || 'Neutral'}</span>
                <span className="text-xs text-slate-400 truncate">{managerName.get(client.managerId) || 'Sin manager'}</span>
              </div>
            </button>
          ))}
        </div>
      )}
      {creating && <ClientForm onClose={() => setCreating(false)} />}
    </div>
  );
}

export function ClientDetailView({ clientId, onNavigate }) {
  const { clients, managers, accountTasks, mutate } = useStore();
  const { can } = useAuth();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  const client = clients.find((c) => c.id === clientId);
  if (!client) return <EmptyState message="Cliente no encontrado." />;

  const manager = managers.find((m) => m.id === client.managerId);
  const tasks = accountTasks.filter((t) => t.clientId === client.id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const workflow = client.workflow || {};

  async function toggleWeek(week) {
    if (!can('manage_clients')) return;
    await mutate((api) => api.update('clients', client.id, {
      workflow: { ...workflow, [week]: !workflow[week] },
    }, client.updatedAt));
  }

  async function confirmDelete() {
    setBusy(true);
    await mutate((api) => api.remove('clients', client.id));
    onNavigate('clients');
  }

  return (
    <div>
      <button type="button" className="text-sm text-indigo-400 hover:text-indigo-300 mb-4" onClick={() => onNavigate('clients')}>← Clientes</button>
      <PageHeader
        title={client.name}
        subtitle={`${client.niche || 'Sin nicho'} · ${client.package || 'Sin paquete'}`}
        actions={can('manage_clients') && (
          <>
            <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>Editar</button>
            <button type="button" className="btn-danger" onClick={() => setDeleting(true)}>Eliminar</button>
          </>
        )}
      />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card p-5 space-y-3">
          <h2 className="font-semibold">Ficha</h2>
          <div className="flex gap-2">
            <span className={`badge ${statusBadge(client.status)}`}>{client.status || '—'}</span>
            <span className={`badge ${MOOD_BADGES[client.mood] || MOOD_BADGES.Neutral}`}>{client.mood || 'Neutral'}</span>
          </div>
          <p className="text-sm text-slate-400">Manager: <span className="text-slate-200">{manager?.name || client.manager || 'Sin asignar'}</span></p>
          {client.instagram && (
            <a href={client.instagram} target="_blank" rel="noreferrer" className="text-sm text-indigo-400 hover:underline break-all">{client.instagram}</a>
          )}

          <h3 className="font-semibold pt-3">Workflow semanal</h3>
          <div className="grid grid-cols-4 gap-2">
            {WEEKS.map((week, i) => (
              <button
                key={week}
                type="button"
                onClick={() => toggleWeek(week)}
                className={`rounded-lg px-2 py-3 text-sm font-medium border transition-colors ${
                  workflow[week]
                    ? 'bg-emerald-500/15 border-emerald-600 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500'
                }`}
              >
                S{i + 1} {workflow[week] ? '✓' : ''}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 card p-5">
          <h2 className="font-semibold mb-4">Tareas de Account ({tasks.length})</h2>
          {tasks.length === 0 ? <p className="text-sm text-slate-500">Sin tareas para este cliente.</p> : (
            <ul className="space-y-2 max-h-[28rem] overflow-y-auto pr-1">
              {tasks.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-800/50 px-3 py-2 text-sm">
                  <span className="truncate">{t.title}</span>
                  <span className="text-xs text-slate-500 shrink-0">{t.date}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {editing && <ClientForm client={client} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmDialog
          message={`Se eliminará el cliente "${client.name}". Esta acción no se puede deshacer.`}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(false)}
          busy={busy}
        />
      )}
    </div>
  );
}
