// Ranking de prioridad de la cola de edición (tiempo real, no histórico):
// ordena los videos pendientes por cuál debe salir primero (#1, #2, #3…).
import { DEFAULT_RANKING_SETTINGS } from './rankingDefaults.js';
import { todayHonduras, daysBetween } from './dates.js';

export function scoreEditingTask(task, settings = {}, today = todayHonduras()) {
  const cfg = { ...DEFAULT_RANKING_SETTINGS.editing, ...settings };
  const hp = { ...DEFAULT_RANKING_SETTINGS.editing.hierarchyPoints, ...(settings.hierarchyPoints || {}) };
  const pp = { ...DEFAULT_RANKING_SETTINGS.editing.priorityPoints, ...(settings.priorityPoints || {}) };
  const dp = { ...DEFAULT_RANKING_SETTINGS.editing.datePoints, ...(settings.datePoints || {}) };
  const sp = { ...DEFAULT_RANKING_SETTINGS.editing.statusPenalty, ...(settings.statusPenalty || {}) };

  let score = 0;
  score += hp[task.hierarchy] ?? cfg.defaultHierarchyPoints;
  score += pp[task.priority] ?? pp.normal ?? 0;

  if (task.date) {
    const diff = daysBetween(today, task.date); // <0 overdue, 0 hoy, 1 mañana
    if (diff < 0) score += dp.overdue;
    else if (diff === 0) score += dp.today;
    else if (diff === 1) score += dp.tomorrow;
    else if (diff <= cfg.soonDays) score += dp.soon;
    // Bonus entrega temprana: aún hay margen y ya está avanzado
    if (diff > 0 && (task.status === 'aprobado' || task.status === 'publicado')) {
      score += cfg.earlyDeliveryBonus;
    }
  }

  score += sp[task.status] ?? 0;
  return score;
}

export function buildEditingQueue(tasks, settings = {}, today = todayHonduras()) {
  return tasks
    .map((task) => ({ task, score: scoreEditingTask(task, settings, today) }))
    .sort((a, b) => b.score - a.score || String(a.task.title || '').localeCompare(String(b.task.title || ''), 'es'))
    .map((row, i) => ({ ...row, position: i + 1 }));
}
