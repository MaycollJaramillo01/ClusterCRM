// Notificaciones del navegador para tareas del usuario actual:
// próximas a vencer (8h), vencidas y nag de 24h, por sala.
import { api } from './api.js';

const POLL_MS = 60000;
const shown = new Set(); // dedupe por taskId+kind en esta sesión

const ROOM_LABELS = { account: 'Sala Account', editing: 'Sala de Edición', management: 'Sala de Gestión' };
const KIND_LABELS = {
  upcoming: 'vence pronto',
  overdue: 'está vencida',
  nag: 'sigue vencida (recordatorio)',
};

async function poll() {
  if (Notification.permission !== 'granted') return;
  let items = [];
  try {
    items = await api.notifications();
  } catch {
    return; // sin sesión o sin red
  }
  for (const item of items) {
    const key = `${item.taskId}:${item.kind}`;
    if (shown.has(key)) continue;
    shown.add(key);
    new Notification(`${ROOM_LABELS[item.room] || item.room}: ${item.title}`, {
      body: `La tarea ${KIND_LABELS[item.kind]} (${item.date}${item.time ? ` ${item.time}` : ''}).`,
      tag: key,
    });
  }
}

let timer = null;

export function startNotifications() {
  if (typeof Notification === 'undefined' || timer) return;
  if (Notification.permission === 'default') {
    Notification.requestPermission();
  }
  poll();
  timer = setInterval(poll, POLL_MS);
}

export function stopNotifications() {
  if (timer) clearInterval(timer);
  timer = null;
}
