// Modales compartidos por las tres salas: crear/editar tarea, detalle y
// detalle de día.
import React, { useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { Modal, ConfirmDialog, Field } from '../../components/ui.jsx';
import { statusBadge, statusLabel, PRIORITY_BADGES } from '../../lib/colors.js';
import { ROOMS, PRIORITIES, HIERARCHIES } from './roomConfig.js';
import { todayHonduras, formatDateEs } from '@shared/dates.js';

export function TaskFormModal({ roomId, task, defaultDate, onClose }) {
  const room = ROOMS[roomId];
  const { clients, users, mutate } = useStore();
  const { user } = useAuth();
  const [form, setForm] = useState({
    title: task?.title || '',
    clientId: task?.clientId || '',
    assigneeUserId: task?.assigneeUserId || '',
    status: task?.status || room.statuses[0],
    date: task?.date || defaultDate || todayHonduras(),
    time: task?.time || '',
    notes: task?.notes || '',
    priority: task?.priority || 'normal',
    hierarchy: task?.hierarchy || 'p2',
    notificationsEnabled: task?.notificationsEnabled !== false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function set(key, value) { setForm((f) => ({ ...f, [key]: value })); }
  const assignableUsers = users.filter((u) => u.isActive !== false);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const data = {
      title: form.title,
      assigneeUserId: form.assigneeUserId,
      status: form.status,
      date: form.date,
      notes: form.notes,
    };
    if (room.hasClient) data.clientId = form.clientId;
    if (room.hasTime) data.time = form.time;
    if (room.hasPriority) data.priority = form.priority;
    if (room.hasHierarchy) data.hierarchy = form.hierarchy;
    if (room.hasNotifications) data.notificationsEnabled = form.notificationsEnabled;
    if (room.hasAssignedBy && !task) {
      data.assignedByUserId = user.id;
      data.assignedByEmail = user.email;
    }
    try {
      await mutate((api) => (task
        ? api.update(room.collection, task.id, data, task.updatedAt)
        : api.create(room.collection, data)));
      onClose();
    } catch (err) {
      setError(err.status === 409 ? 'Otro usuario modificó esta tarea. Cierra y vuelve a intentar.' : err.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={task ? 'Editar tarea' : `Nueva tarea — ${room.title}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Título"><input className="input" required value={form.title} onChange={(e) => set('title', e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          {room.hasClient && (
            <Field label="Cliente">
              <select className="input" value={form.clientId} onChange={(e) => set('clientId', e.target.value)}>
                <option value="">— Sin cliente —</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          )}
          <Field label="Asignado a">
            <select className="input" value={form.assigneeUserId} onChange={(e) => set('assigneeUserId', e.target.value)}>
              <option value="">— Sin asignar —</option>
              {assignableUsers.map((u) => <option key={u.id} value={u.id}>{u.name || u.email}</option>)}
            </select>
          </Field>
          <Field label="Fecha"><input type="date" className="input" value={form.date} onChange={(e) => set('date', e.target.value)} /></Field>
          {room.hasTime && (
            <Field label="Hora de vencimiento"><input type="time" className="input" value={form.time} onChange={(e) => set('time', e.target.value)} /></Field>
          )}
          <Field label="Estado">
            <select className="input" value={form.status} onChange={(e) => set('status', e.target.value)}>
              {room.statuses.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
            </select>
          </Field>
          {room.hasPriority && (
            <Field label="Prioridad">
              <select className="input" value={form.priority} onChange={(e) => set('priority', e.target.value)}>
                {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
          )}
          {room.hasHierarchy && (
            <Field label="Jerarquía">
              <select className="input" value={form.hierarchy} onChange={(e) => set('hierarchy', e.target.value)}>
                {HIERARCHIES.map((h) => <option key={h}>{h}</option>)}
              </select>
            </Field>
          )}
        </div>
        <Field label="Notas">
          <textarea className="input min-h-24" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        {room.hasNotifications && (
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={form.notificationsEnabled}
              onChange={(e) => set('notificationsEnabled', e.target.checked)}
              className="accent-indigo-500"
            />
            Notificaciones de vencimiento
          </label>
        )}
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}

export function TaskDetailModal({ roomId, task, onClose }) {
  const room = ROOMS[roomId];
  const { clients, users, mutate } = useStore();
  const { can } = useAuth();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  const canManage = can(room.managePermission);
  const client = clients.find((c) => c.id === task.clientId);
  const assignee = users.find((u) => u.id === task.assigneeUserId);
  const assigner = room.hasAssignedBy ? (users.find((u) => u.id === task.assignedByUserId)?.name || task.assignedByEmail) : null;

  async function setStatus(status) {
    setBusy(true);
    try {
      await mutate((api) => api.update(room.collection, task.id, { status }, task.updatedAt));
      onClose();
    } catch {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    await mutate((api) => api.remove(room.collection, task.id));
    onClose();
  }

  if (editing) return <TaskFormModal roomId={roomId} task={task} onClose={onClose} />;

  return (
    <Modal title={task.title} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <div className="flex flex-wrap gap-2">
          <span className={`badge ${statusBadge(task.status)}`}>{statusLabel(task.status)}</span>
          {room.hasPriority && task.priority && <span className={`badge ${PRIORITY_BADGES[task.priority] || ''}`}>{task.priority}</span>}
          {room.hasHierarchy && task.hierarchy && <span className="badge bg-slate-500/15 text-slate-300">{task.hierarchy}</span>}
        </div>
        {room.hasClient && <p className="text-slate-400">Cliente: <span className="text-slate-200">{client?.name || 'Sin cliente'}</span></p>}
        <p className="text-slate-400">Asignado a: <span className="text-slate-200">{assignee?.name || assignee?.email || 'Sin asignar'}</span></p>
        {assigner && <p className="text-slate-400">Asignado por: <span className="text-slate-200">{assigner}</span></p>}
        <p className="text-slate-400">
          Vence: <span className="text-slate-200">{task.date ? formatDateEs(task.date) : 'Sin fecha'}{task.time ? ` · ${task.time}` : ''}</span>
        </p>
        {task.notes && <p className="whitespace-pre-wrap rounded-lg bg-slate-800/60 p-3 text-slate-300">{task.notes}</p>}

        {canManage && (
          <div className="pt-2">
            <span className="label">Mover a estado</span>
            <div className="flex flex-wrap gap-2">
              {room.statuses.filter((s) => s !== task.status).map((s) => (
                <button key={s} type="button" className="btn-secondary px-3 py-1.5" disabled={busy} onClick={() => setStatus(s)}>
                  {statusLabel(s)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
          {canManage && <button type="button" className="btn-danger" onClick={() => setDeleting(true)}>Eliminar</button>}
          {canManage && <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>Editar</button>}
          <button type="button" className="btn-primary" onClick={onClose}>Cerrar</button>
        </div>
      </div>
      {deleting && (
        <ConfirmDialog
          message={`Se eliminará la tarea "${task.title}".`}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(false)}
          busy={busy}
        />
      )}
    </Modal>
  );
}

export function DayDetailModal({ roomId, date, tasks, onSelectTask, onCreate, onClose }) {
  const room = ROOMS[roomId];
  const { can } = useAuth();
  return (
    <Modal title={formatDateEs(date)} onClose={onClose}>
      {tasks.length === 0 ? <p className="text-sm text-slate-500 mb-4">Sin tareas este día.</p> : (
        <ul className="space-y-2 mb-4">
          {tasks.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => onSelectTask(t)}
                className="w-full flex items-center justify-between gap-3 rounded-lg bg-slate-800/50 hover:bg-slate-800 px-3 py-2 text-sm text-left"
              >
                <span className="truncate">{t.title}</span>
                <span className={`badge shrink-0 ${statusBadge(t.status)}`}>{statusLabel(t.status)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {can(room.createPermission) && (
        <button type="button" className="btn-primary w-full" onClick={() => onCreate(date)}>+ Nueva tarea este día</button>
      )}
    </Modal>
  );
}
