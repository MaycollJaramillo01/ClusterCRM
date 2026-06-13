import React, { useState } from 'react';
import { useAuth } from '../lib/auth.jsx';

// Vistas y permisos (§4 del brief)
export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', permission: 'view_dashboard', icon: '📊' },
  { id: 'clients', label: 'Clientes', permission: 'view_clients', icon: '👥' },
  { id: 'managers', label: 'Account Managers', permission: 'view_managers', icon: '🧑‍💼' },
  { id: 'editors', label: 'Editores', permission: 'view_editors', icon: '🎬' },
  { id: 'account-room', label: 'Sala Account', permission: 'view_account_room', icon: '📋' },
  { id: 'editions', label: 'Sala de Edición', permission: 'view_editions_room', icon: '✂️' },
  { id: 'management-room', label: 'Sala de Gestión', permission: 'view_management_room', icon: '🗂️' },
  { id: 'general-calendar', label: 'Calendario General', permission: 'view_general_calendar', icon: '🗓️' },
  { id: 'calendar', label: 'Calendario de Eventos', permission: 'view_calendar', icon: '📅' },
  { id: 'reports', label: 'Reportes', permission: 'view_dashboard', icon: '📈' },
  { id: 'control-center', label: 'Centro de Control', permission: 'view_users', icon: '🛡️' },
];

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  operations: 'Operaciones',
  management: 'Gestión',
  manager: 'Account Manager',
  editor: 'Editor',
  viewer: 'Visor',
};

export function Layout({ view, onNavigate, children }) {
  const { user, can, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const items = NAV_ITEMS.filter((item) => can(item.permission));

  const nav = (
    <nav className="space-y-1">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => { onNavigate(item.id); setMenuOpen(false); }}
          className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-left transition-colors ${
            view === item.id || view.startsWith(`${item.id}/`)
              ? 'bg-indigo-600/20 text-indigo-300 font-medium'
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <span aria-hidden>{item.icon}</span>
          {item.label}
        </button>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar escritorio */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 border-r border-slate-800 bg-slate-900/60 p-4 sticky top-0 h-screen overflow-y-auto">
        <div className="flex items-center gap-2 px-2 mb-6">
          <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center font-bold">C</div>
          <span className="font-bold text-lg">ClusterAG</span>
        </div>
        {nav}
        <div className="mt-auto pt-4 border-t border-slate-800">
          <div className="px-2 mb-2">
            <p className="text-sm font-medium truncate">{user.name || user.email}</p>
            <p className="text-xs text-slate-500">{ROLE_LABELS[user.role] || user.role}</p>
          </div>
          <button type="button" onClick={logout} className="btn-secondary w-full">Cerrar sesión</button>
        </div>
      </aside>

      {/* Header móvil */}
      <div className="lg:hidden sticky top-0 z-40 flex items-center justify-between border-b border-slate-800 bg-slate-900/90 backdrop-blur px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-sm">C</div>
          <span className="font-bold">ClusterAG</span>
        </div>
        <button type="button" className="btn-secondary px-3 py-1.5" onClick={() => setMenuOpen(!menuOpen)}>☰</button>
      </div>
      {menuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/60" onClick={() => setMenuOpen(false)}>
          <div className="absolute right-0 top-0 h-full w-72 bg-slate-900 p-4 overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 mt-12">
              <p className="text-sm font-medium">{user.name || user.email}</p>
              <p className="text-xs text-slate-500">{ROLE_LABELS[user.role] || user.role}</p>
            </div>
            {nav}
            <button type="button" onClick={logout} className="btn-secondary w-full mt-4">Cerrar sesión</button>
          </div>
        </div>
      )}

      <main className="flex-1 min-w-0 p-4 lg:p-8">{children}</main>
    </div>
  );
}
