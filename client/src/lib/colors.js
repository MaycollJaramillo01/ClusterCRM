// Mapa estático de clases Tailwind (nada de `bg-${color}-500` dinámico,
// que el compilador no genera).
export const COLOR_CLASSES = {
  indigo: { bg: 'bg-indigo-500', soft: 'bg-indigo-500/15 text-indigo-300', dot: 'bg-indigo-400' },
  cyan: { bg: 'bg-cyan-500', soft: 'bg-cyan-500/15 text-cyan-300', dot: 'bg-cyan-400' },
  emerald: { bg: 'bg-emerald-500', soft: 'bg-emerald-500/15 text-emerald-300', dot: 'bg-emerald-400' },
  rose: { bg: 'bg-rose-500', soft: 'bg-rose-500/15 text-rose-300', dot: 'bg-rose-400' },
  amber: { bg: 'bg-amber-500', soft: 'bg-amber-500/15 text-amber-300', dot: 'bg-amber-400' },
  violet: { bg: 'bg-violet-500', soft: 'bg-violet-500/15 text-violet-300', dot: 'bg-violet-400' },
  sky: { bg: 'bg-sky-500', soft: 'bg-sky-500/15 text-sky-300', dot: 'bg-sky-400' },
  pink: { bg: 'bg-pink-500', soft: 'bg-pink-500/15 text-pink-300', dot: 'bg-pink-400' },
  lime: { bg: 'bg-lime-500', soft: 'bg-lime-500/15 text-lime-300', dot: 'bg-lime-400' },
  orange: { bg: 'bg-orange-500', soft: 'bg-orange-500/15 text-orange-300', dot: 'bg-orange-400' },
};

const FALLBACK_ORDER = Object.keys(COLOR_CLASSES);

export function colorClasses(color, seed = '') {
  if (COLOR_CLASSES[color]) return COLOR_CLASSES[color];
  // colores legacy tipo 'c23' → asignación estable por hash
  let h = 0;
  for (const ch of String(color || seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLOR_CLASSES[FALLBACK_ORDER[h % FALLBACK_ORDER.length]];
}

export const MOOD_BADGES = {
  Contento: 'bg-emerald-500/15 text-emerald-300',
  Neutral: 'bg-slate-500/15 text-slate-300',
  'En Riesgo': 'bg-rose-500/15 text-rose-300',
};

export const STATUS_BADGES = {
  // clientes
  Activo: 'bg-emerald-500/15 text-emerald-300',
  Pausado: 'bg-amber-500/15 text-amber-300',
  Inactivo: 'bg-slate-500/15 text-slate-400',
  // account tasks
  por_disenar: 'bg-sky-500/15 text-sky-300',
  aprobacion_interna: 'bg-amber-500/15 text-amber-300',
  aprobado_internamente: 'bg-violet-500/15 text-violet-300',
  publicado: 'bg-emerald-500/15 text-emerald-300',
  // editing
  editar: 'bg-sky-500/15 text-sky-300',
  correccion: 'bg-amber-500/15 text-amber-300',
  aprobado: 'bg-violet-500/15 text-violet-300',
  // management
  pendiente: 'bg-sky-500/15 text-sky-300',
  en_progreso: 'bg-amber-500/15 text-amber-300',
  cerrado: 'bg-emerald-500/15 text-emerald-300',
};

export const PRIORITY_BADGES = {
  urgente: 'bg-rose-500/15 text-rose-300',
  alta: 'bg-orange-500/15 text-orange-300',
  normal: 'bg-sky-500/15 text-sky-300',
  baja: 'bg-slate-500/15 text-slate-400',
  recurrente: 'bg-violet-500/15 text-violet-300',
};

export const STATUS_LABELS = {
  por_disenar: 'Por diseñar',
  aprobacion_interna: 'Aprobación interna',
  aprobado_internamente: 'Aprobado internamente',
  publicado: 'Publicado',
  editar: 'Editar',
  correccion: 'Corrección',
  aprobado: 'Aprobado',
  pendiente: 'Pendiente',
  en_progreso: 'En progreso',
  cerrado: 'Cerrado',
};

export function statusBadge(status) {
  return STATUS_BADGES[status] || 'bg-slate-500/15 text-slate-300';
}

export function statusLabel(status) {
  return STATUS_LABELS[status] || status || '—';
}
