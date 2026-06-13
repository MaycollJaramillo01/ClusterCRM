import React from 'react';
import { useAuth } from '../../lib/auth.jsx';
import { Modal } from '../../components/ui.jsx';

const ROLE_GUIDES = {
  super_admin: ['Tienes acceso total al sistema.', 'Gestiona usuarios y accesos en el Centro de Control.', 'Configura las reglas de ranking cuando lo necesites.'],
  operations: ['Gestionas clientes, equipos y las tres salas de trabajo.', 'Puedes administrar usuarios y revisar el audit log.', 'El dashboard muestra el ranking mensual del equipo.'],
  management: ['Puedes crear tareas en las tres salas de trabajo.', 'Consulta clientes y calendarios para coordinar la producción.'],
  manager: ['Gestiona tus clientes desde la vista Clientes (workflow semanal).', 'Tus tareas viven en la Sala Account; el dashboard muestra tu ranking mensual.', 'Activa las notificaciones del navegador para no perder vencimientos.'],
  editor: ['Tu trabajo vive en la Sala de Edición.', 'La cola está ordenada por prioridad: trabaja de arriba hacia abajo (#1 primero).', 'Mueve cada video por los estados: editar → corrección → aprobado → publicado.'],
  viewer: ['Tienes acceso de lectura a las salas de trabajo.', 'Puedes crear tareas básicas donde se te permita.'],
};

export function FirstTimeView({ onDismiss }) {
  const { user } = useAuth();
  const guide = ROLE_GUIDES[user.role] || ROLE_GUIDES.viewer;

  return (
    <Modal title={`¡Bienvenido/a, ${user.name || user.email}!`} onClose={onDismiss}>
      <p className="text-sm text-slate-300 mb-4">
        Este es tu primer acceso a ClusterAG. Según tu rol, esto es lo más importante:
      </p>
      <ul className="space-y-2 mb-6">
        {guide.map((line) => (
          <li key={line} className="flex gap-2 text-sm text-slate-300">
            <span className="text-indigo-400">✓</span>
            {line}
          </li>
        ))}
      </ul>
      <button type="button" className="btn-primary w-full" onClick={onDismiss}>Comenzar</button>
    </Modal>
  );
}
