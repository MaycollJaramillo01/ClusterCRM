import React, { useEffect, useState } from 'react';
import { useAuth } from './lib/auth.jsx';
import { useStore, StoreProvider } from './lib/store.jsx';
import { startNotifications, stopNotifications } from './lib/notifications.js';
import { Layout, NAV_ITEMS } from './components/Layout.jsx';
import { Spinner } from './components/ui.jsx';
import { LoginView } from './features/auth/LoginView.jsx';
import { FirstTimeView } from './features/onboarding/FirstTimeView.jsx';
import { DashboardView } from './features/dashboard/DashboardView.jsx';
import { ClientsView, ClientDetailView } from './features/clients/ClientsView.jsx';
import { TeamListView, TeamDetailView } from './features/team/TeamViews.jsx';
import { RoomView } from './features/rooms/RoomView.jsx';
import { GeneralCalendarView, EventsCalendarView } from './features/calendar/CalendarViews.jsx';
import { ControlCenterView } from './features/users/ControlCenterView.jsx';
import { ReportsView } from './features/reports/ReportsView.jsx';

function defaultViewFor(can) {
  const first = NAV_ITEMS.find((item) => can(item.permission));
  return first ? first.id : 'dashboard';
}

function Router({ view, onNavigate }) {
  const { can } = useAuth();
  const [base, param] = view.split('/');

  const guard = (permission, node) => (can(permission) ? node : (
    <p className="text-sm text-slate-500">No tienes permiso para ver esta sección.</p>
  ));

  switch (base) {
    case 'dashboard': return guard('view_dashboard', <DashboardView onNavigate={onNavigate} />);
    case 'clients':
      return guard('view_clients', param
        ? <ClientDetailView clientId={param} onNavigate={onNavigate} />
        : <ClientsView onNavigate={onNavigate} />);
    case 'managers':
      return guard('view_managers', param
        ? <TeamDetailView kind="managers" memberId={param} onNavigate={onNavigate} />
        : <TeamListView kind="managers" onNavigate={onNavigate} />);
    case 'editors':
      return guard('view_editors', param
        ? <TeamDetailView kind="editors" memberId={param} onNavigate={onNavigate} />
        : <TeamListView kind="editors" onNavigate={onNavigate} />);
    case 'account-room': return guard('view_account_room', <RoomView roomId="account" />);
    case 'editions': return guard('view_editions_room', <RoomView roomId="editing" />);
    case 'management-room': return guard('view_management_room', <RoomView roomId="management" />);
    case 'general-calendar': return guard('view_general_calendar', <GeneralCalendarView />);
    case 'calendar': return guard('view_calendar', <EventsCalendarView />);
    case 'control-center': return guard('view_users', <ControlCenterView />);
    case 'reports': return guard('view_dashboard', <ReportsView />);
    default: return <p className="text-sm text-slate-500">Vista no encontrada.</p>;
  }
}

function AppShell() {
  const { user, can } = useAuth();
  const { loaded } = useStore();
  const [view, setView] = useState(() => window.location.hash.replace(/^#\/?/, '') || '');
  const [firstTime, setFirstTime] = useState(() => !localStorage.getItem(`clusterag-onboarded-${user.id}`));

  const activeView = view || defaultViewFor(can);

  function navigate(next) {
    setView(next);
    window.location.hash = `#/${next}`;
    window.scrollTo(0, 0);
  }

  useEffect(() => {
    function onHashChange() {
      setView(window.location.hash.replace(/^#\/?/, ''));
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    startNotifications();
    return stopNotifications;
  }, []);

  function dismissOnboarding() {
    localStorage.setItem(`clusterag-onboarded-${user.id}`, '1');
    setFirstTime(false);
  }

  return (
    <Layout view={activeView} onNavigate={navigate}>
      {loaded ? <Router view={activeView} onNavigate={navigate} /> : <Spinner />}
      {firstTime && <FirstTimeView onDismiss={dismissOnboarding} />}
    </Layout>
  );
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <LoginView />;
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
