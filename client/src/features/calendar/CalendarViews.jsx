// Calendario general de producción (tareas de las 3 salas) y calendario de
// eventos.
import React, { useMemo, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { Modal, ConfirmDialog, Field, PageHeader } from '../../components/ui.jsx';
import { statusBadge, statusLabel } from '../../lib/colors.js';
import { currentMonthKey, addMonths, monthLabelEs, todayHonduras, formatDateEs } from '@shared/dates.js';
import { TaskDetailModal } from '../rooms/TaskModals.jsx';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function monthGrid(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const startOffset = (first.getUTCDay() + 6) % 7; // lunes = 0
  const cells = [];
  for (let i = 0; i < startOffset; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(`${monthKey}-${String(d).padStart(2, '0')}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function MonthNav({ monthKey, setMonthKey }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" className="btn-secondary px-2 py-1" onClick={() => setMonthKey(addMonths(monthKey, -1))}>←</button>
      <span className="text-sm text-slate-300 w-40 text-center">{monthLabelEs(monthKey)}</span>
      <button type="button" className="btn-secondary px-2 py-1" onClick={() => setMonthKey(addMonths(monthKey, 1))}>→</button>
      <button type="button" className="btn-secondary px-3 py-1" onClick={() => setMonthKey(currentMonthKey())}>Hoy</button>
    </div>
  );
}

function CalendarGrid({ monthKey, renderDay, onDayClick }) {
  const cells = monthGrid(monthKey);
  const today = todayHonduras();
  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-7 border-b border-slate-800">
        {WEEKDAYS.map((d) => <div key={d} className="px-2 py-2 text-xs font-medium text-slate-500 text-center">{d}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((date, i) => (
          <div
            key={date || `empty-${i}`}
            className={`min-h-24 border-b border-r border-slate-800/60 p-1.5 ${date ? 'cursor-pointer hover:bg-slate-800/40' : 'bg-slate-900/40'} ${date === today ? 'bg-indigo-500/5' : ''}`}
            onClick={date ? () => onDayClick(date) : undefined}
          >
            {date && (
              <>
                <span className={`text-xs ${date === today ? 'font-bold text-indigo-400' : 'text-slate-500'}`}>{Number(date.slice(8))}</span>
                <div className="mt-1 space-y-1">{renderDay(date)}</div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const ROOM_DOTS = {
  account: 'bg-sky-400',
  editing: 'bg-violet-400',
  management: 'bg-amber-400',
};

export function GeneralCalendarView() {
  const { accountTasks, editingTasks, managementTasks } = useStore();
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [dayOpen, setDayOpen] = useState(null);
  const [selected, setSelected] = useState(null); // {roomId, task}

  const byDate = useMemo(() => {
    const map = new Map();
    const add = (task, roomId) => {
      if (!task.date) return;
      if (!map.has(task.date)) map.set(task.date, []);
      map.get(task.date).push({ task, roomId });
    };
    accountTasks.forEach((t) => add(t, 'account'));
    editingTasks.forEach((t) => add(t, 'editing'));
    managementTasks.forEach((t) => add(t, 'management'));
    return map;
  }, [accountTasks, editingTasks, managementTasks]);

  return (
    <div>
      <PageHeader title="Calendario General" subtitle="Producción de las tres salas" actions={<MonthNav monthKey={monthKey} setMonthKey={setMonthKey} />} />
      <div className="flex gap-4 mb-3 text-xs text-slate-400">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sky-400" />Account</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-violet-400" />Edición</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" />Gestión</span>
      </div>
      <CalendarGrid
        monthKey={monthKey}
        onDayClick={setDayOpen}
        renderDay={(date) => {
          const items = byDate.get(date) || [];
          return items.slice(0, 3).map(({ task, roomId }) => (
            <div key={task.id} className="flex items-center gap-1 text-xs text-slate-300 truncate">
              <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${ROOM_DOTS[roomId]}`} />
              <span className="truncate">{task.title}</span>
            </div>
          )).concat(items.length > 3 ? [<p key="more" className="text-xs text-slate-500">+{items.length - 3} más</p>] : []);
        }}
      />

      {dayOpen && (
        <Modal title={formatDateEs(dayOpen)} onClose={() => setDayOpen(null)}>
          {(byDate.get(dayOpen) || []).length === 0 ? <p className="text-sm text-slate-500">Sin tareas este día.</p> : (
            <ul className="space-y-2">
              {(byDate.get(dayOpen) || []).map(({ task, roomId }) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => { setSelected({ roomId, taskId: task.id }); setDayOpen(null); }}
                    className="w-full flex items-center justify-between gap-3 rounded-lg bg-slate-800/50 hover:bg-slate-800 px-3 py-2 text-sm text-left"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className={`h-2 w-2 rounded-full shrink-0 ${ROOM_DOTS[roomId]}`} />
                      <span className="truncate">{task.title}</span>
                    </span>
                    <span className={`badge shrink-0 ${statusBadge(task.status)}`}>{statusLabel(task.status)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
      {selected && (() => {
        const all = { account: accountTasks, editing: editingTasks, management: managementTasks };
        const task = all[selected.roomId].find((t) => t.id === selected.taskId);
        return task ? <TaskDetailModal roomId={selected.roomId} task={task} onClose={() => setSelected(null)} /> : null;
      })()}
    </div>
  );
}

const EVENT_TYPES = ['production', 'meeting', 'deadline', 'other'];
const EVENT_TYPE_LABELS = { production: 'Producción', meeting: 'Reunión', deadline: 'Entrega', other: 'Otro' };
const EVENT_TYPE_BADGES = {
  production: 'bg-violet-500/15 text-violet-300',
  meeting: 'bg-sky-500/15 text-sky-300',
  deadline: 'bg-rose-500/15 text-rose-300',
  other: 'bg-slate-500/15 text-slate-300',
};

function EventForm({ event, defaultDate, onClose }) {
  const { mutate } = useStore();
  const [form, setForm] = useState({
    title: event?.title || '',
    type: event?.type || 'production',
    date: event?.date || defaultDate || todayHonduras(),
  });
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    await mutate((api) => (event
      ? api.update('events', event.id, form, event.updatedAt)
      : api.create('events', form)));
    onClose();
  }

  return (
    <Modal title={event ? 'Editar evento' : 'Nuevo evento'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Título"><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tipo">
            <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {EVENT_TYPES.map((t) => <option key={t} value={t}>{EVENT_TYPE_LABELS[t]}</option>)}
            </select>
          </Field>
          <Field label="Fecha"><input type="date" className="input" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}

export function EventsCalendarView() {
  const { events, mutate } = useStore();
  const { can } = useAuth();
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [creating, setCreating] = useState(null); // fecha o true
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [dayOpen, setDayOpen] = useState(null);
  const [busy, setBusy] = useState(false);

  const byDate = useMemo(() => {
    const map = new Map();
    for (const ev of events) {
      if (!map.has(ev.date)) map.set(ev.date, []);
      map.get(ev.date).push(ev);
    }
    return map;
  }, [events]);

  const canCreate = can('create_calendar_events') || can('manage_calendar');
  const canManage = can('manage_calendar');

  return (
    <div>
      <PageHeader
        title="Calendario de Eventos"
        actions={(
          <>
            <MonthNav monthKey={monthKey} setMonthKey={setMonthKey} />
            {canCreate && <button type="button" className="btn-primary" onClick={() => setCreating(true)}>+ Evento</button>}
          </>
        )}
      />
      <CalendarGrid
        monthKey={monthKey}
        onDayClick={setDayOpen}
        renderDay={(date) => (byDate.get(date) || []).slice(0, 3).map((ev) => (
          <div key={ev.id} className={`badge w-full justify-start truncate ${EVENT_TYPE_BADGES[ev.type] || EVENT_TYPE_BADGES.other}`}>
            {ev.title}
          </div>
        ))}
      />

      {dayOpen && (
        <Modal title={formatDateEs(dayOpen)} onClose={() => setDayOpen(null)}>
          {(byDate.get(dayOpen) || []).length === 0 ? <p className="text-sm text-slate-500 mb-4">Sin eventos este día.</p> : (
            <ul className="space-y-2 mb-4">
              {(byDate.get(dayOpen) || []).map((ev) => (
                <li key={ev.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-800/50 px-3 py-2 text-sm">
                  <span className="truncate">{ev.title}</span>
                  <span className="flex items-center gap-2 shrink-0">
                    <span className={`badge ${EVENT_TYPE_BADGES[ev.type] || EVENT_TYPE_BADGES.other}`}>{EVENT_TYPE_LABELS[ev.type] || ev.type}</span>
                    {canManage && (
                      <>
                        <button type="button" className="text-xs text-indigo-400 hover:underline" onClick={() => { setEditing(ev); setDayOpen(null); }}>Editar</button>
                        <button type="button" className="text-xs text-rose-400 hover:underline" onClick={() => { setDeleting(ev); setDayOpen(null); }}>Eliminar</button>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {canCreate && (
            <button type="button" className="btn-primary w-full" onClick={() => { setCreating(dayOpen); setDayOpen(null); }}>+ Evento este día</button>
          )}
        </Modal>
      )}
      {creating && <EventForm defaultDate={typeof creating === 'string' ? creating : undefined} onClose={() => setCreating(null)} />}
      {editing && <EventForm event={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          message={`Se eliminará el evento "${deleting.title}".`}
          busy={busy}
          onConfirm={async () => {
            setBusy(true);
            await mutate((api) => api.remove('events', deleting.id));
            setBusy(false);
            setDeleting(null);
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
