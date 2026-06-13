// Catálogo de permisos y matriz rol → permisos (compartido entre server y client).
// Los roles viven en config/DB, nunca hardcodeados por email.

export const ALL_PERMISSIONS = [
  'view_dashboard',
  'view_clients', 'manage_clients',
  'view_managers', 'manage_managers',
  'view_editors', 'manage_editors',
  'view_account_room', 'create_account_tasks', 'manage_account_tasks',
  'view_editions_room', 'create_editing_tasks', 'manage_editing_tasks',
  'view_management_room', 'create_management_tasks', 'manage_management_tasks',
  'view_general_calendar', 'view_calendar', 'create_calendar_events', 'manage_calendar',
  'view_users', 'manage_users',
  'view_audit_logs',
  'manage_ranking_settings',
];

const MANAGEMENT_PERMS = [
  'view_dashboard',
  'view_clients',
  'view_account_room', 'create_account_tasks',
  'view_editions_room', 'create_editing_tasks', 'manage_editing_tasks',
  'view_management_room', 'create_management_tasks', 'manage_management_tasks',
  'view_general_calendar', 'view_calendar', 'create_calendar_events',
];

export const ROLE_PERMISSIONS = {
  super_admin: ['*'],
  operations: ALL_PERMISSIONS.filter((p) => p !== 'manage_ranking_settings'),
  management: MANAGEMENT_PERMS,
  manager: [
    ...MANAGEMENT_PERMS,
    'manage_clients',
    'view_managers',
    'view_editors',
    'manage_account_tasks',
  ],
  editor: [
    'view_dashboard',
    'view_managers',
    'view_account_room', 'create_account_tasks',
    'view_editors',
    'view_editions_room', 'create_editing_tasks', 'manage_editing_tasks',
    'view_management_room', 'create_management_tasks',
    'view_general_calendar', 'view_calendar', 'create_calendar_events',
  ],
  viewer: [
    'view_dashboard',
    'view_account_room', 'create_account_tasks',
    'view_editions_room', 'create_editing_tasks', 'manage_editing_tasks',
    'view_management_room', 'create_management_tasks',
  ],
};

export const ROLES = Object.keys(ROLE_PERMISSIONS);

export function permissionsForRole(role) {
  return ROLE_PERMISSIONS[role] || [];
}

export function hasPermission(role, permission) {
  const perms = permissionsForRole(role);
  return perms.includes('*') || perms.includes(permission);
}

export function hasAnyPermission(role, permissions) {
  return permissions.some((p) => hasPermission(role, p));
}

// Mapa colección → permisos. `read` es any-of (paridad funcional: las salas
// necesitan leer clients/managers para mostrar nombres). `create`/`manage`
// controlan escritura; `serverOnlyWrite` bloquea toda escritura desde el cliente.
export const COLLECTION_PERMISSIONS = {
  clients: {
    read: ['view_clients', 'view_account_room', 'view_editions_room', 'view_dashboard'],
    create: ['manage_clients'],
    manage: ['manage_clients'],
  },
  managers: {
    read: ['view_managers', 'view_dashboard', 'view_account_room'],
    create: ['manage_managers'],
    manage: ['manage_managers'],
  },
  editors: {
    read: ['view_editors', 'view_editions_room'],
    create: ['manage_editors'],
    manage: ['manage_editors'],
  },
  account_tasks: {
    read: ['view_account_room', 'view_dashboard', 'view_general_calendar'],
    create: ['create_account_tasks', 'manage_account_tasks'],
    manage: ['manage_account_tasks'],
  },
  editing: {
    read: ['view_editions_room', 'view_general_calendar'],
    create: ['create_editing_tasks', 'manage_editing_tasks'],
    manage: ['manage_editing_tasks'],
  },
  management_tasks: {
    read: ['view_management_room', 'view_general_calendar'],
    create: ['create_management_tasks', 'manage_management_tasks'],
    manage: ['manage_management_tasks'],
  },
  events: {
    read: ['view_calendar', 'view_general_calendar'],
    create: ['create_calendar_events', 'manage_calendar'],
    manage: ['manage_calendar'],
  },
  users: {
    read: ['view_users'],
    create: ['manage_users'],
    manage: ['manage_users'],
  },
  audit_logs: {
    read: ['view_audit_logs'],
    serverOnlyWrite: true, // solo el servidor escribe audit_logs
  },
  ranking_settings: {
    read: ['view_dashboard', 'view_editions_room'],
    create: ['manage_ranking_settings'],
    manage: ['manage_ranking_settings'],
  },
};

export const COLLECTIONS = Object.keys(COLLECTION_PERMISSIONS);
