import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreManagerMonth, buildManagerRanking } from '../shared/managerRanking.js';
import { scoreEditingTask, buildEditingQueue } from '../shared/editingRanking.js';
import { DEFAULT_RANKING_SETTINGS } from '../shared/rankingDefaults.js';

// ---- Ranking mensual de Account Managers ----

test('umbral mínimo de tareas configurable (minTasks)', () => {
  const tasks = Array.from({ length: 4 }, (_, i) => ({
    id: `t${i}`, hierarchy: 'p2', status: 'publicado', date: '2026-05-10',
    createdAt: '2026-05-10T08:00:00Z', updatedAt: '2026-05-10T09:00:00Z', assigneeUserId: 'u1',
  }));
  const managers = [{ id: 'm1', name: 'Ana', userId: 'u1' }];
  const ranking = buildManagerRanking({
    managers, clients: [], tasks, monthKey: '2026-05', settings: { minTasks: 5 },
  });
  assert.equal(ranking[0].qualifies, false, '4 tareas < umbral de 5 → no clasifica');

  const ranking2 = buildManagerRanking({
    managers, clients: [], tasks, monthKey: '2026-05', settings: { minTasks: 3 },
  });
  assert.equal(ranking2[0].qualifies, true, 'con umbral 3, 4 tareas sí clasifican');
});

test('solo cuenta tareas del mes seleccionado', () => {
  const managers = [{ id: 'm1', name: 'Ana', userId: 'u1' }];
  const tasks = [
    { id: 'a', hierarchy: 'p1', status: 'publicado', date: '2026-05-01', createdAt: '2026-05-01T08:00:00Z', updatedAt: '2026-05-01T09:00:00Z', assigneeUserId: 'u1' },
    { id: 'b', hierarchy: 'p1', status: 'publicado', date: '2026-04-01', createdAt: '2026-04-01T08:00:00Z', updatedAt: '2026-04-01T09:00:00Z', assigneeUserId: 'u1' },
  ];
  const ranking = buildManagerRanking({ managers, clients: [], tasks, monthKey: '2026-05' });
  assert.equal(ranking[0].taskCount, 1, 'solo la tarea de mayo cuenta');
});

test('puntos de ejecución por jerarquía + bonus publicado', () => {
  const settings = DEFAULT_RANKING_SETTINGS.manager;
  // una tarea p1 publicada, completada a tiempo y temprano
  const score = scoreManagerMonth([{
    id: 't', hierarchy: 'p1', status: 'publicado', date: '2026-05-10',
    createdAt: '2026-05-09T08:00:00Z', updatedAt: '2026-05-10T10:00:00Z', // entregada 10am Honduras = temprano
  }], settings);
  // p1=12 + publicado=4 + cumplimiento=2 + a tiempo=8 + temprano=8 + planificación(1 día)=3
  assert.ok(score.obtained > 0);
  assert.ok(score.scorePct > 0 && score.scorePct <= 100);
});

test('penalización por atraso', () => {
  const settings = DEFAULT_RANKING_SETTINGS.manager;
  const onTime = scoreManagerMonth([{
    id: 't', hierarchy: 'p2', status: 'aprobado_internamente', date: '2026-05-20',
    createdAt: '2026-05-19T08:00:00Z', updatedAt: '2026-05-20T08:00:00Z',
  }], settings);
  const late = scoreManagerMonth([{
    id: 't', hierarchy: 'p2', status: 'aprobado_internamente', date: '2026-05-20',
    createdAt: '2026-05-19T08:00:00Z', updatedAt: '2026-05-25T08:00:00Z', // 5 días tarde
  }], settings);
  assert.ok(late.obtained < onTime.obtained, 'entrega tardía puntúa menos');
});

test('creatividad: keyword en notas suma (con tope)', () => {
  const settings = DEFAULT_RANKING_SETTINGS.manager;
  const base = { hierarchy: 'p4', status: 'publicado', date: '2026-05-10', createdAt: '2026-05-10T08:00:00Z', updatedAt: '2026-05-10T09:00:00Z' };
  const withKeyword = scoreManagerMonth([{ id: 't', ...base, notes: 'Nuevo concepto creativo y guion' }], settings);
  const without = scoreManagerMonth([{ id: 't', ...base, notes: 'tarea normal' }], settings);
  assert.ok(withKeyword.obtained > without.obtained, 'keyword creativa suma puntos');
});

test('desempate: score% → puntos → eficiencia → alfabético', () => {
  const managers = [
    { id: 'm1', name: 'Zoe', userId: 'u1' },
    { id: 'm2', name: 'Ana', userId: 'u2' },
  ];
  // ambos mismos resultados → desempata alfabético (Ana antes que Zoe)
  const mk = (uid) => Array.from({ length: 5 }, (_, i) => ({
    id: `${uid}-${i}`, hierarchy: 'p2', status: 'publicado', date: '2026-05-10',
    createdAt: '2026-05-09T08:00:00Z', updatedAt: '2026-05-10T08:00:00Z', assigneeUserId: uid,
  }));
  const tasks = [...mk('u1'), ...mk('u2')];
  const ranking = buildManagerRanking({ managers, clients: [], tasks, monthKey: '2026-05' });
  assert.equal(ranking[0].manager.name, 'Ana', 'empate → alfabético');
});

// ---- Ranking de cola de edición ----

test('cola de edición: urgente overdue sale antes que baja futura', () => {
  const today = '2026-05-15';
  const urgent = scoreEditingTask({ hierarchy: 'p1', priority: 'urgente', status: 'editar', date: '2026-05-10' }, {}, today);
  const low = scoreEditingTask({ hierarchy: 'p4', priority: 'baja', status: 'editar', date: '2026-05-30' }, {}, today);
  assert.ok(urgent > low);
});

test('cola de edición: penalización por aprobado/publicado', () => {
  const today = '2026-05-15';
  const editar = scoreEditingTask({ hierarchy: 'p2', priority: 'normal', status: 'editar', date: '2026-05-15' }, {}, today);
  const aprobado = scoreEditingTask({ hierarchy: 'p2', priority: 'normal', status: 'aprobado', date: '2026-05-15' }, {}, today);
  assert.ok(aprobado < editar, 'aprobado baja en la cola');
});

test('buildEditingQueue asigna posiciones #1..#n descendente por score', () => {
  const today = '2026-05-15';
  const tasks = [
    { id: 'low', hierarchy: 'p4', priority: 'baja', status: 'editar', date: '2026-06-01', title: 'B' },
    { id: 'high', hierarchy: 'p1', priority: 'urgente', status: 'editar', date: '2026-05-10', title: 'A' },
  ];
  const queue = buildEditingQueue(tasks, {}, today);
  assert.equal(queue[0].position, 1);
  assert.equal(queue[0].task.id, 'high', 'el más prioritario es #1');
  assert.equal(queue[1].position, 2);
});
