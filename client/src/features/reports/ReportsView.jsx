// Reportes: agregados operativos del mes seleccionado.
import React, { useMemo, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { PageHeader } from '../../components/ui.jsx';
import { currentMonthKey, addMonths, monthLabelEs, monthKeyOf } from '@shared/dates.js';
import { statusLabel } from '../../lib/colors.js';

function CountTable({ title, rows }) {
  const total = rows.reduce((sum, [, n]) => sum + n, 0);
  return (
    <div className="card p-5">
      <h2 className="font-semibold mb-3">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-slate-500">Sin datos este mes.</p> : (
        <div className="space-y-2">
          {rows.map(([label, count]) => (
            <div key={label} className="flex items-center gap-3 text-sm">
              <span className="w-44 truncate text-slate-300">{label}</span>
              <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-indigo-500" style={{ width: total ? `${(count / total) * 100}%` : 0 }} />
              </div>
              <span className="w-8 text-right text-slate-400">{count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ReportsView() {
  const { clients, managers, accountTasks, editingTasks, managementTasks } = useStore();
  const [monthKey, setMonthKey] = useState(currentMonthKey());

  const data = useMemo(() => {
    const inMonth = (t) => monthKeyOf(t.date) === monthKey;
    const acc = accountTasks.filter(inMonth);
    const edi = editingTasks.filter(inMonth);
    const man = managementTasks.filter(inMonth);

    const countBy = (list, key, labelFn = (v) => v || 'Sin valor') => {
      const map = new Map();
      for (const item of list) {
        const label = labelFn(item[key]);
        map.set(label, (map.get(label) || 0) + 1);
      }
      return [...map.entries()].sort((a, b) => b[1] - a[1]);
    };

    const clientName = new Map(clients.map((c) => [c.id, c.name]));
    const managerName = new Map(managers.map((m) => [m.id, m.name]));

    return {
      accByStatus: countBy(acc, 'status', (s) => statusLabel(s)),
      ediByStatus: countBy(edi, 'status', (s) => statusLabel(s)),
      manByStatus: countBy(man, 'status', (s) => statusLabel(s)),
      accByClient: countBy(acc, 'clientId', (id) => clientName.get(id) || 'Sin cliente').slice(0, 10),
      clientsByManager: countBy(clients, 'managerId', (id) => managerName.get(id) || 'Sin manager'),
      totals: { acc: acc.length, edi: edi.length, man: man.length },
    };
  }, [clients, managers, accountTasks, editingTasks, managementTasks, monthKey]);

  return (
    <div>
      <PageHeader
        title="Reportes"
        subtitle={`Account: ${data.totals.acc} · Edición: ${data.totals.edi} · Gestión: ${data.totals.man} tareas en el mes`}
        actions={(
          <div className="flex items-center gap-2">
            <button type="button" className="btn-secondary px-2 py-1" onClick={() => setMonthKey(addMonths(monthKey, -1))}>←</button>
            <span className="text-sm text-slate-300 w-40 text-center">{monthLabelEs(monthKey)}</span>
            <button type="button" className="btn-secondary px-2 py-1" onClick={() => setMonthKey(addMonths(monthKey, 1))}>→</button>
          </div>
        )}
      />
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        <CountTable title="Account — por estado" rows={data.accByStatus} />
        <CountTable title="Edición — por estado" rows={data.ediByStatus} />
        <CountTable title="Gestión — por estado" rows={data.manByStatus} />
        <CountTable title="Account — top clientes" rows={data.accByClient} />
        <CountTable title="Cartera por manager" rows={data.clientsByManager} />
      </div>
    </div>
  );
}
