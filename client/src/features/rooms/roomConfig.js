// Configuración de las tres salas de trabajo.
export const ROOMS = {
  account: {
    collection: 'account_tasks',
    title: 'Sala Account',
    subtitle: 'Tareas del equipo de cuentas',
    statuses: ['por_disenar', 'aprobacion_interna', 'aprobado_internamente', 'publicado'],
    doneStatuses: ['aprobado_internamente', 'publicado'],
    createPermission: 'create_account_tasks',
    managePermission: 'manage_account_tasks',
    hasClient: true,
    hasTime: true,
    hasNotifications: true,
  },
  editing: {
    collection: 'editing',
    title: 'Sala de Edición',
    subtitle: 'Cola de videos ordenada por prioridad',
    statuses: ['editar', 'correccion', 'aprobado', 'publicado'],
    doneStatuses: ['publicado'],
    createPermission: 'create_editing_tasks',
    managePermission: 'manage_editing_tasks',
    hasClient: true,
    hasPriority: true,
    hasHierarchy: true,
  },
  management: {
    collection: 'management_tasks',
    title: 'Sala de Gestión',
    subtitle: 'Tareas internas y de coordinación',
    statuses: ['pendiente', 'en_progreso', 'cerrado'],
    doneStatuses: ['cerrado'],
    createPermission: 'create_management_tasks',
    managePermission: 'manage_management_tasks',
    hasNotifications: true,
    hasAssignedBy: true,
  },
};

export const PRIORITIES = ['urgente', 'alta', 'normal', 'baja', 'recurrente'];
export const HIERARCHIES = ['p1', 'p2', 'p3', 'p4'];
