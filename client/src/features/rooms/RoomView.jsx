// Vista genérica de sala (tablero por estado) + cola de prioridad en edición.
import React, { useMemo, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { PageHeader, EmptyState } from '../../components/ui.jsx';
import { statusBadge, statusLabel, PRIORITY_BADGES } from '../../lib/colors.js';
import { ROOMS } from './roomConfig.js';
import { TaskFormModal, TaskDetailModal } from './TaskModals.jsx';
import { buildEditingQueue } from '@shared/editingRanking.js';
import { todayHonduras } from '@shared/dates.js';

function useRoomTasks(roomId) {
  const store = useStore();
  if (roomId === 'account') return store.accountTasks;
  if (roomId === 'editing') return store.editingTasks;
  return store.managementTasks;
}

function TaskCard({ roomId, task, clients, users, onClick, queuePosition }) {
  const room = ROOMS[roomId];
  const client = room.hasClient ? clients.find((c) => c.id === task.clientId) : null;
  const assignee = users.find((u) => u.id === task.assigneeUserId);
  const overdue = task.date && task.date < todayHonduras() && !room.doneStatuses.includes(task.status);

  return (
    <button type="button" onClick={onClick} className="card w-full p-3 text-left hover:border-indigo-600 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-snug">{task.title}</p>
        {queuePosition ? <span className="badge bg-indigo-500/20 text-indigo-300 shrink-0">#{queuePosition}</span> : null}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 mt-2">
        {room.hasPriority && task.priority && <span className={`badge ${PRIORITY_BADGES[task.priority] || ''}`}>{task.priority}</span>}
        {room.hasHierarchy && task.hierarchy && <span className="badge bg-slate-500/15 text-slate-300">{task.hierarchy}</span>}
        {task.date && (
          <span className={`badge ${overdue ? 'bg-rose-500/15 text-rose-300' : 'bg-slate-500/15 text-slate-400'}`}>
            {task.date}{task.time ? ` ${task.time}` : ''}
          </span>
        )}
      </div>
      <p className="text-xs text-slate-500 mt-2 truncate">
        {client ? `${client.name} · ` : ''}{assignee?.name || assignee?.email || 'Sin asignar'}
      </p>
    </button>
  );
}

export function RoomView({ roomId }) {
  const room = ROOMS[roomId];
  const tasks = useRoomTasks(roomId);
  const { clients, users, rankingSettings } = useStore();
  const { can } = useAuth();
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState(null);
  const [hideDone, setHideDone] = useState(true);
  const [mode, setMode] = useState(roomId === 'editing' ? 'queue' : 'board'); // edición abre en cola

  // Cola de prioridad (solo sala de edición): orden sugerido de trabajo.
  const queue = useMemo(() => {
    if (roomId !== 'editing') return null;
    const pending = tasks.filter((t) => t.status !== 'publicado');
    return buildEditingQueue(pending, rankingSettings?.editing || {});
  }, [roomId, tasks, rankingSettings]);

  const queuePositions = useMemo(() => {
    if (!queue) return new Map();
    return new Map(queue.map((row) => [row.task.id, row.position]));
  }, [queue]);

  const visibleStatuses = hideDone
    ? room.statuses.filter((s) => !room.doneStatuses.includes(s))
    : room.statuses;

  const byStatus = useMemo(() => {
    const map = new Map(room.statuses.map((s) => [s, []]));
    for (const t of tasks) {
      if (map.has(t.status)) map.get(t.status).push(t);
      else map.get(room.statuses[0]).push(t); // estados legacy → primera columna
    }
    for (const list of map.values()) {
      list.sort((a, b) => String(a.date || '9999').localeCompare(String(b.date || '9999')));
    }
    return map;
  }, [tasks, room.statuses]);

  const selectedTask = selected ? tasks.find((t) => t.id === selected) : null;

  return (
    <div>
      <PageHeader
        title={room.title}
        subtitle={room.subtitle}
        actions={(
          <>
            {roomId === 'editing' && (
              <button type="button" className="btn-secondary" onClick={() => setMode(mode === 'queue' ? 'board' : 'queue')}>
                {mode === 'queue' ? 'Ver tablero' : 'Ver cola de prioridad'}
              </button>
            )}
            {can(room.createPermission) && (
              <button type="button" className="btn-primary" onClick={() => setCreating(true)}>+ Nueva tarea</button>
            )}
          </>
        )}
      />

      {roomId === 'editing' && mode === 'queue' ? (
        queue.length === 0 ? <EmptyState message="No hay videos pendientes. 🎉" /> : (
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs text-slate-500 mb-3">Orden sugerido de trabajo (tiempo real, según jerarquía, prioridad, fechas y estado).</p>
            {queue.map(({ task, score, position }) => {
              const client = clients.find((c) => c.id === task.clientId);
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => setSelected(task.id)}
                  className="card w-full flex items-center gap-4 p-3 text-left hover:border-indigo-600 transition-colors"
                >
                  <span className="text-lg font-bold text-indigo-400 w-10 text-center shrink-0">#{position}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{task.title}</p>
                    <p className="text-xs text-slate-500 truncate">{client?.name || 'Sin cliente'} · {task.date || 'Sin fecha'}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {task.priority && <span className={`badge ${PRIORITY_BADGES[task.priority] || ''}`}>{task.priority}</span>}
                    {task.hierarchy && <span className="badge bg-slate-500/15 text-slate-300">{task.hierarchy}</span>}
                    <span className={`badge ${statusBadge(task.status)}`}>{statusLabel(task.status)}</span>
                    <span className="text-xs text-slate-600 w-12 text-right">{score} pts</span>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : (
        <>
          <label className="flex items-center gap-2 text-sm text-slate-400 mb-4">
            <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} className="accent-indigo-500" />
            Ocultar completadas
          </label>
          <div className="grid gap-4 items-start" style={{ gridTemplateColumns: `repeat(${visibleStatuses.length}, minmax(0, 1fr))` }}>
            {visibleStatuses.map((status) => {
              const list = byStatus.get(status) || [];
              return (
                <div key={status} className="min-w-0">
                  <div className="flex items-center justify-between mb-2 px-1">
                    <span className={`badge ${statusBadge(status)}`}>{statusLabel(status)}</span>
                    <span className="text-xs text-slate-500">{list.length}</span>
                  </div>
                  <div className="space-y-2">
                    {list.map((task) => (
                      <TaskCard
                        key={task.id}
                        roomId={roomId}
                        task={task}
                        clients={clients}
                        users={users}
                        queuePosition={queuePositions.get(task.id)}
                        onClick={() => setSelected(task.id)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {creating && <TaskFormModal roomId={roomId} onClose={() => setCreating(false)} />}
      {selectedTask && <TaskDetailModal roomId={roomId} task={selectedTask} onClose={() => setSelected(null)} />}
    </div>
  );
}
