// Reglas por defecto de los dos sistemas de ranking (configurables vía
// ranking_settings en DB). `minTasks` vive aquí — ya no está hardcodeado.

export const DEFAULT_RANKING_SETTINGS = {
  manager: {
    minTasks: 5, // umbral mínimo para clasificar (antes RANKING_MIN_TASKS en el JSX)
    hierarchyPoints: { p1: 12, p2: 8, p3: 4, p4: 2 },
    publishedBonus: 4,
    completionPoints: 2,
    onTimePoints: 8,
    earlyDeliveryPoints: 8,
    earlyCutoffHour: 12, // entrega antes de esta hora (Honduras) = entrega temprana
    fastTurnaroundPoints: 8,
    fastTurnaroundHours: 6,
    latePenalty: 12,
    batchBonus: 18,
    batchMinClients: 4,
    planningPoints: 3,
    planningMaxPoints: 24,
    planningMinDays: 1,
    creativityPoints: 4,
    creativityMaxPoints: 20,
    creativityKeywords: [
      'idea', 'creativo', 'creativa', 'concepto', 'guion', 'guión',
      'hook', 'trend', 'tendencia', 'original', 'storytelling', 'propuesta',
    ],
  },
  editing: {
    hierarchyPoints: { p1: 440, p2: 320, p3: 180, p4: 90 },
    defaultHierarchyPoints: 90,
    priorityPoints: { urgente: 150, alta: 100, normal: 55, recurrente: 35, baja: 15 },
    datePoints: { overdue: 190, today: 130, tomorrow: 75, soon: 30 },
    soonDays: 3,
    statusPenalty: { aprobado: -150, publicado: -260 },
    earlyDeliveryBonus: 50,
  },
};
