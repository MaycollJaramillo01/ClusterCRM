// Store de datos: carga las colecciones que el rol puede leer y hace polling
// (15s). Las mutaciones pasan por aquí para refrescar al instante.
import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { api } from './api.js';
import { useAuth } from './auth.jsx';

const POLL_MS = 15000;

// qué colecciones cargar según permisos (any-of, espejo del servidor)
const COLLECTION_READS = {
  clients: ['view_clients', 'view_account_room', 'view_editions_room', 'view_dashboard'],
  managers: ['view_managers', 'view_dashboard', 'view_account_room'],
  editors: ['view_editors', 'view_editions_room'],
  account_tasks: ['view_account_room', 'view_dashboard', 'view_general_calendar'],
  editing: ['view_editions_room', 'view_general_calendar'],
  management_tasks: ['view_management_room', 'view_general_calendar'],
  events: ['view_calendar', 'view_general_calendar'],
  users: ['view_users'],
  ranking_settings: ['view_dashboard', 'view_editions_room'],
};

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const { user, canAny } = useAuth();
  const [data, setData] = useState({});
  const [loaded, setLoaded] = useState(false);
  const timerRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!user) return;
    const wanted = Object.entries(COLLECTION_READS)
      .filter(([, perms]) => canAny(perms))
      .map(([name]) => name);
    const results = await Promise.allSettled(wanted.map((c) => api.list(c)));
    setData((prev) => {
      const next = { ...prev };
      wanted.forEach((name, i) => {
        if (results[i].status === 'fulfilled') next[name] = results[i].value;
      });
      return next;
    });
    setLoaded(true);
  }, [user, canAny]);

  useEffect(() => {
    if (!user) { setData({}); setLoaded(false); return undefined; }
    refresh();
    timerRef.current = setInterval(refresh, POLL_MS);
    return () => clearInterval(timerRef.current);
  }, [user, refresh]);

  const mutate = useCallback(async (fn) => {
    const result = await fn(api);
    await refresh();
    return result;
  }, [refresh]);

  const value = {
    loaded,
    refresh,
    mutate,
    clients: data.clients || [],
    managers: data.managers || [],
    editors: data.editors || [],
    accountTasks: data.account_tasks || [],
    editingTasks: data.editing || [],
    managementTasks: data.management_tasks || [],
    events: data.events || [],
    users: data.users || [],
    rankingSettings: (data.ranking_settings || [])[0] || null,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  return useContext(StoreContext);
}
