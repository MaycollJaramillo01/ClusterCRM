// Ranking mensual de Account Managers (dashboard).
// Puntaje 0–100% = puntosObtenidos / máximoPosible, solo tareas del mes
// seleccionado. Umbral mínimo de tareas configurable (ranking_settings.manager).
import { DEFAULT_RANKING_SETTINGS } from './rankingDefaults.js';
import { isoToHondurasDate, isoToHondurasHour, monthKeyOf, daysBetween } from './dates.js';

const COMPLETED_STATUSES = new Set(['aprobado_internamente', 'aprobado', 'publicado']);

function isCompleted(task) {
  return COMPLETED_STATUSES.has(task.status);
}

function completionDate(task) {
  // Aproximación de cuándo se completó: updatedAt (paridad con v1).
  return task.updatedAt || task.createdAt || '';
}

export function scoreManagerMonth(tasks, settings = {}) {
  const cfg = { ...DEFAULT_RANKING_SETTINGS.manager, ...settings };
  const hp = { ...DEFAULT_RANKING_SETTINGS.manager.hierarchyPoints, ...(settings.hierarchyPoints || {}) };

  let obtained = 0;
  let maxPossible = 0;
  let efficiency = 0;
  let planningCount = 0;
  let creativityCount = 0;

  // bonus de lote: días con N+ clientes distintos completados temprano
  const earlyClientsByDay = new Map();

  for (const task of tasks) {
    const hierPts = hp[task.hierarchy] ?? hp.p4 ?? 2;
    const perTaskMax = hierPts + cfg.publishedBonus + cfg.completionPoints
      + cfg.onTimePoints + cfg.earlyDeliveryPoints + cfg.fastTurnaroundPoints;
    maxPossible += perTaskMax;

    if (!isCompleted(task)) continue;

    // Ejecución
    obtained += hierPts;
    if (task.status === 'publicado') obtained += cfg.publishedBonus;

    // Cumplimiento
    obtained += cfg.completionPoints;

    const doneIso = completionDate(task);
    const doneDate = isoToHondurasDate(doneIso);
    const doneHour = isoToHondurasHour(doneIso);

    // Eficiencia
    if (task.date) {
      const diff = daysBetween(task.date, doneDate); // >0 = atrasado
      if (diff <= 0) {
        obtained += cfg.onTimePoints;
        efficiency += cfg.onTimePoints;
        if (doneHour !== null && doneHour < cfg.earlyCutoffHour) {
          obtained += cfg.earlyDeliveryPoints;
          efficiency += cfg.earlyDeliveryPoints;
          if (task.clientId) {
            const set = earlyClientsByDay.get(doneDate) || new Set();
            set.add(task.clientId);
            earlyClientsByDay.set(doneDate, set);
          }
        }
      } else {
        obtained -= cfg.latePenalty;
        efficiency -= cfg.latePenalty;
      }
    }
    if (task.createdAt && doneIso) {
      const hours = (new Date(doneIso) - new Date(task.createdAt)) / 3600000;
      if (hours >= 0 && hours < cfg.fastTurnaroundHours) {
        obtained += cfg.fastTurnaroundPoints;
        efficiency += cfg.fastTurnaroundPoints;
      }
    }

    // Planificación: creada con ≥N días de anticipación a su fecha
    if (task.createdAt && task.date) {
      const createdDate = isoToHondurasDate(task.createdAt);
      if (daysBetween(createdDate, task.date) >= cfg.planningMinDays) planningCount += 1;
    }

    // Creatividad: señal de keyword en notas
    const notes = String(task.notes || '').toLowerCase();
    if (notes && (cfg.creativityKeywords || []).some((k) => notes.includes(String(k).toLowerCase()))) {
      creativityCount += 1;
    }
  }

  const planningPts = Math.min(planningCount * cfg.planningPoints, cfg.planningMaxPoints);
  const creativityPts = Math.min(creativityCount * cfg.creativityPoints, cfg.creativityMaxPoints);
  obtained += planningPts + creativityPts;
  maxPossible += cfg.planningMaxPoints + cfg.creativityMaxPoints;

  // Bonus de lote
  for (const set of earlyClientsByDay.values()) {
    if (set.size >= cfg.batchMinClients) {
      obtained += cfg.batchBonus;
      efficiency += cfg.batchBonus;
    }
  }

  const scorePct = maxPossible > 0 ? Math.max(0, Math.min(100, (obtained / maxPossible) * 100)) : 0;
  return { obtained, maxPossible, scorePct, efficiency, taskCount: tasks.length };
}

// Construye el ranking del mes para todos los managers.
// managers: [{id, name, userId}], tasks: account_tasks completas, monthKey: 'YYYY-MM'
export function buildManagerRanking({ managers, clients, tasks, monthKey, settings = {} }) {
  const cfg = { ...DEFAULT_RANKING_SETTINGS.manager, ...settings };
  const clientManager = new Map((clients || []).map((c) => [c.id, c.managerId]));

  const byManager = new Map();
  for (const m of managers) byManager.set(m.id, []);

  for (const task of tasks) {
    if (monthKeyOf(task.date) !== monthKey) continue;
    // Atribución: asignado directo (assigneeUserId → manager.userId) o manager del cliente.
    let managerId = null;
    if (task.assigneeUserId) {
      const m = managers.find((mm) => mm.userId === task.assigneeUserId);
      if (m) managerId = m.id;
    }
    if (!managerId && task.clientId) managerId = clientManager.get(task.clientId) || null;
    if (managerId && byManager.has(managerId)) byManager.get(managerId).push(task);
  }

  const rows = managers.map((m) => {
    const monthTasks = byManager.get(m.id) || [];
    const score = scoreManagerMonth(monthTasks, settings);
    return {
      manager: m,
      ...score,
      qualifies: monthTasks.length >= cfg.minTasks,
    };
  });

  // Desempate: score% → puntos absolutos → eficiencia → alfabético.
  rows.sort((a, b) => {
    if (b.qualifies !== a.qualifies) return b.qualifies ? 1 : -1;
    if (b.scorePct !== a.scorePct) return b.scorePct - a.scorePct;
    if (b.obtained !== a.obtained) return b.obtained - a.obtained;
    if (b.efficiency !== a.efficiency) return b.efficiency - a.efficiency;
    return String(a.manager.name || '').localeCompare(String(b.manager.name || ''), 'es');
  });

  return rows;
}
