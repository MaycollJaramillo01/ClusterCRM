import React, { useMemo, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { PageHeader, EmptyState } from '../../components/ui.jsx';
import { buildManagerRanking } from '@shared/managerRanking.js';
import { currentMonthKey, addMonths, monthLabelEs, todayHonduras } from '@shared/dates.js';
import { statusBadge, statusLabel } from '../../lib/colors.js';

const MEDALS = ['🥇', '🥈', '🥉'];

function MetricCard({ label, value, hint }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-2xl font-bold mt-1">{value}</p>
      {hint ? <p className="text-xs text-slate-500 mt-1">{hint}</p> : null}
    </div>
  );
}

export function ManagerRankingPanel() {
  const { managers, clients, accountTasks, rankingSettings } = useStore();
  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const maxMonth = currentMonthKey(); // el mes actual es el tope

  const ranking = useMemo(
    () => buildManagerRanking({
      managers, clients, tasks: accountTasks, monthKey,
      settings: rankingSettings?.manager || {},
    }),
    [managers, clients, accountTasks, monthKey, rankingSettings],
  );

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold">Ranking mensual — Account Managers</h2>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-secondary px-2 py-1" onClick={() => setMonthKey(addMonths(monthKey, -1))}>←</button>
          <span className="text-sm text-slate-300 w-36 text-center">{monthLabelEs(monthKey)}</span>
          <button
            type="button"
            className="btn-secondary px-2 py-1"
            disabled={monthKey >= maxMonth}
            onClick={() => setMonthKey(addMonths(monthKey, 1))}
          >→</button>
        </div>
      </div>
      {managers.length === 0 ? <EmptyState message="Sin account managers registrados." /> : (
        <div className="space-y-2">
          {ranking.map((row, i) => (
            <div key={row.manager.id} className="flex items-center gap-3 rounded-lg bg-slate-800/50 px-3 py-2">
              <span className="w-8 text-center text-lg">
                {row.qualifies && i < 3 ? MEDALS[i] : <span className="text-sm text-slate-500">#{i + 1}</span>}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{row.manager.name}</p>
                <p className="text-xs text-slate-500">
                  {row.taskCount} tarea{row.taskCount === 1 ? '' : 's'} · {row.obtained} pts
                </p>
              </div>
              {row.qualifies ? (
                <div className="flex items-center gap-3 w-44">
                  <div className="flex-1 h-2 rounded-full bg-slate-700 overflow-hidden">
                    <div className="h-full bg-indigo-500" style={{ width: `${row.scorePct.toFixed(1)}%` }} />
                  </div>
                  <span className="text-sm font-semibold w-14 text-right">{row.scorePct.toFixed(1)}%</span>
                </div>
              ) : (
                <span className="text-xs text-slate-500">Datos insuficientes</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DashboardView({ onNavigate }) {
  const { clients, accountTasks, editingTasks, managementTasks } = useStore();
  const today = todayHonduras();

  const stats = useMemo(() => {
    const activeClients = clients.filter((c) => c.status === 'Activo').length;
    const atRisk = clients.filter((c) => c.mood === 'En Riesgo').length;
    const pendingAccount = accountTasks.filter((t) => !['aprobado_internamente', 'publicado'].includes(t.status)).length;
    const pendingEditing = editingTasks.filter((t) => t.status !== 'publicado').length;
    const overdue = [...accountTasks, ...managementTasks]
      .filter((t) => t.date && t.date < today && !['aprobado_internamente', 'publicado', 'cerrado'].includes(t.status)).length;
    const dueToday = [...accountTasks, ...editingTasks, ...managementTasks]
      .filter((t) => t.date === today && !['aprobado_internamente', 'publicado', 'cerrado'].includes(t.status));
    return { activeClients, atRisk, pendingAccount, pendingEditing, overdue, dueToday };
  }, [clients, accountTasks, editingTasks, managementTasks, today]);

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Resumen operativo de la agencia" />
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
        <MetricCard label="Clientes activos" value={stats.activeClients} />
        <MetricCard label="Clientes en riesgo" value={stats.atRisk} />
        <MetricCard label="Tareas Account pendientes" value={stats.pendingAccount} />
        <MetricCard label="Videos en edición" value={stats.pendingEditing} />
        <MetricCard label="Tareas vencidas" value={stats.overdue} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ManagerRankingPanel />
        </div>
        <div className="card p-5">
          <h2 className="font-semibold mb-4">Para hoy ({today})</h2>
          {stats.dueToday.length === 0 ? (
            <p className="text-sm text-slate-500">Nada vence hoy. 🎉</p>
          ) : (
            <ul className="space-y-2">
              {stats.dueToday.slice(0, 12).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">{t.title}</span>
                  <span className={`badge shrink-0 ${statusBadge(t.status)}`}>{statusLabel(t.status)}</span>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="btn-secondary w-full mt-4" onClick={() => onNavigate('general-calendar')}>
            Ver calendario general
          </button>
        </div>
      </div>
    </div>
  );
}
