import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hasPermission, hasAnyPermission, permissionsForRole, ROLES, ALL_PERMISSIONS,
} from '../shared/permissions.js';

test('super_admin tiene acceso a todo vía comodín', () => {
  assert.equal(hasPermission('super_admin', 'manage_users'), true);
  assert.equal(hasPermission('super_admin', 'manage_ranking_settings'), true);
  assert.equal(hasPermission('super_admin', 'cualquier_cosa_inventada'), true);
});

test('operations tiene todos los permisos menos manage_ranking_settings', () => {
  for (const p of ALL_PERMISSIONS) {
    const expected = p !== 'manage_ranking_settings';
    assert.equal(hasPermission('operations', p), expected, `operations / ${p}`);
  }
  assert.equal(hasPermission('operations', 'view_audit_logs'), true);
  assert.equal(hasPermission('operations', 'manage_users'), true);
});

test('management crea tareas en las 3 salas pero no gestiona clientes/equipos', () => {
  assert.equal(hasPermission('management', 'create_account_tasks'), true);
  assert.equal(hasPermission('management', 'create_editing_tasks'), true);
  assert.equal(hasPermission('management', 'create_management_tasks'), true);
  assert.equal(hasPermission('management', 'manage_clients'), false);
  assert.equal(hasPermission('management', 'manage_managers'), false);
});

test('manager extiende a management con clientes y manage_account_tasks', () => {
  assert.equal(hasPermission('manager', 'manage_clients'), true);
  assert.equal(hasPermission('manager', 'view_managers'), true);
  assert.equal(hasPermission('manager', 'view_editors'), true);
  assert.equal(hasPermission('manager', 'manage_account_tasks'), true);
  // hereda de management
  assert.equal(hasPermission('manager', 'create_account_tasks'), true);
});

test('editor trabaja edición y ve equipos pero no gestiona clientes', () => {
  assert.equal(hasPermission('editor', 'view_editions_room'), true);
  assert.equal(hasPermission('editor', 'manage_editing_tasks'), true);
  assert.equal(hasPermission('editor', 'view_managers'), true);
  assert.equal(hasPermission('editor', 'manage_clients'), false);
  assert.equal(hasPermission('editor', 'view_users'), false);
});

test('viewer solo lectura + creación básica de tareas', () => {
  assert.equal(hasPermission('viewer', 'view_dashboard'), true);
  assert.equal(hasPermission('viewer', 'create_account_tasks'), true);
  assert.equal(hasPermission('viewer', 'manage_editing_tasks'), true);
  assert.equal(hasPermission('viewer', 'view_clients'), false);
  assert.equal(hasPermission('viewer', 'manage_users'), false);
  assert.equal(hasPermission('viewer', 'view_general_calendar'), false);
});

test('hasAnyPermission funciona con listas', () => {
  assert.equal(hasAnyPermission('viewer', ['manage_users', 'view_dashboard']), true);
  assert.equal(hasAnyPermission('viewer', ['manage_users', 'manage_clients']), false);
});

test('cada rol tiene una lista de permisos definida', () => {
  for (const role of ROLES) {
    assert.ok(Array.isArray(permissionsForRole(role)), `${role} sin permisos`);
  }
});
