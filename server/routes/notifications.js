// Notificaciones: el frontend hace polling a /api/notifications para mostrar
// avisos del navegador (próximas a vencer 8h, vencidas, nag 24h) de las
// tareas asignadas al usuario actual. /api/cron envía avisos por email y
// marca overdueSentAt/lastOverdueNagAt.
import express from 'express';
import { db } from '../db/knex.js';
import { listRecords, updateRecord } from '../db/records.js';
import { requireAuth } from '../auth/middleware.js';
import { config } from '../config.js';
import { sendMail, isMailerConfigured } from '../mailer.js';
import { todayHonduras, hondurasNow } from '../../shared/dates.js';

export const notificationsRouter = express.Router();
export const cronRouter = express.Router();

const UPCOMING_HOURS = 8;
const NAG_HOURS = 24;

function taskDeadline(task) {
  if (!task.date) return null;
  const time = /^\d{2}:\d{2}$/.test(task.time || '') ? task.time : '23:59';
  // Fecha/hora en Honduras (UTC-6)
  return new Date(`${task.date}T${time}:00-06:00`);
}

function classifyTask(task, room, now = new Date()) {
  const deadline = taskDeadline(task);
  if (!deadline) return null;
  const doneStatuses = new Set(['publicado', 'aprobado', 'aprobado_internamente', 'cerrado']);
  if (doneStatuses.has(task.status)) return null;
  const diffHours = (deadline.getTime() - now.getTime()) / 3600000;
  if (diffHours < 0) {
    const lastNag = task.lastOverdueNagAt ? new Date(task.lastOverdueNagAt) : null;
    const needsNag = !lastNag || (now.getTime() - lastNag.getTime()) / 3600000 >= NAG_HOURS;
    return { kind: task.overdueSentAt && !needsNag ? null : (task.overdueSentAt ? 'nag' : 'overdue'), room, task, deadline };
  }
  if (diffHours <= UPCOMING_HOURS) return { kind: 'upcoming', room, task, deadline };
  return null;
}

async function collectNotifications(userId) {
  const [accountTasks, managementTasks, editingTasks] = await Promise.all([
    listRecords('account_tasks', { where: { assigneeUserId: userId } }),
    listRecords('management_tasks', { where: { assigneeUserId: userId } }),
    listRecords('editing', { where: { assigneeUserId: userId } }),
  ]);
  const now = new Date();
  const items = [];
  for (const t of accountTasks) {
    const c = classifyTask(t, 'account', now);
    if (c && c.kind) items.push(c);
  }
  for (const t of managementTasks) {
    if (t.notificationsEnabled === false) continue;
    const c = classifyTask(t, 'management', now);
    if (c && c.kind) items.push(c);
  }
  for (const t of editingTasks) {
    const c = classifyTask(t, 'editing', now);
    if (c && c.kind) items.push(c);
  }
  return items;
}

// Solo tareas asignadas al perfil actual.
notificationsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const items = await collectNotifications(req.user.id);
    res.json({
      notifications: items.map(({ kind, room, task, deadline }) => ({
        kind, // upcoming | overdue | nag
        room,
        taskId: task.id,
        title: task.title,
        date: task.date,
        time: task.time || '',
        deadline: deadline.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Cron de avisos por email (Vercel Cron u otro scheduler). Protegido por
// CRON_SECRET (header Authorization: Bearer <secret>).
cronRouter.get('/', async (req, res, next) => {
  try {
    const auth = req.get('authorization') || '';
    if (!config.cronSecret || auth !== `Bearer ${config.cronSecret}`) {
      return res.status(401).json({ error: 'No autorizado' });
    }
    const users = await listRecords('users', { where: { } });
    const activeUsers = users.filter((u) => u.isActive !== false);
    const now = new Date();
    let sent = 0;

    for (const user of activeUsers) {
      const items = await collectNotifications(user.id);
      const overdue = items.filter((i) => i.kind === 'overdue' || i.kind === 'nag');
      if (!overdue.length) continue;
      if (isMailerConfigured()) {
        const lines = overdue.map((i) => `• [${i.room}] ${i.title} — vencía ${i.date} ${i.time}`.trim());
        await sendMail({
          to: user.email,
          subject: `ClusterAG: ${overdue.length} tarea(s) vencida(s)`,
          text: `Hola ${user.name || ''},\n\nTienes tareas vencidas:\n\n${lines.join('\n')}\n\n${config.appBaseUrl}`,
        });
        sent += 1;
      }
      // Marcar para no repetir hasta el próximo nag de 24h.
      const tableByRoom = { account: 'account_tasks', management: 'management_tasks', editing: 'editing' };
      for (const item of overdue) {
        const table = tableByRoom[item.room];
        const patch = item.kind === 'overdue'
          ? { overdueSentAt: now.toISOString(), lastOverdueNagAt: now.toISOString() }
          : { lastOverdueNagAt: now.toISOString() };
        try {
          await updateRecord(table, item.taskId, patch);
        } catch { /* la tarea pudo borrarse entre lectura y marca */ }
      }
    }

    // Limpieza de sesiones/links expirados (housekeeping)
    await db('auth_sessions').where('expiresAt', '<', new Date()).del();
    await db('auth_magic_links').where('expiresAt', '<', new Date()).del();
    await db('auth_oauth_states').where('expiresAt', '<', new Date()).del();

    res.json({ ok: true, emailsSent: sent, today: todayHonduras(), now: hondurasNow().toISOString() });
  } catch (err) {
    next(err);
  }
});
