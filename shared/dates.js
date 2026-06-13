// Helpers de fecha en zona horaria de Honduras (America/Tegucigalpa, UTC-6 fijo).

export const HONDURAS_OFFSET_MS = -6 * 60 * 60 * 1000;

export function hondurasNow() {
  return new Date(Date.now() + HONDURAS_OFFSET_MS);
}

// 'YYYY-MM-DD' de hoy en Honduras
export function todayHonduras() {
  return hondurasNow().toISOString().slice(0, 10);
}

// Convierte un ISO timestamp a 'YYYY-MM-DD' en Honduras
export function isoToHondurasDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return new Date(d.getTime() + HONDURAS_OFFSET_MS).toISOString().slice(0, 10);
}

// Hora (0-23) de un ISO timestamp en Honduras
export function isoToHondurasHour(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() + HONDURAS_OFFSET_MS).getUTCHours();
}

// 'YYYY-MM' del mes actual en Honduras
export function currentMonthKey() {
  return todayHonduras().slice(0, 7);
}

export function monthKeyOf(dateStr) {
  return String(dateStr || '').slice(0, 7);
}

export function addMonths(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

export function daysBetween(dateA, dateB) {
  const a = new Date(`${dateA}T00:00:00Z`);
  const b = new Date(`${dateB}T00:00:00Z`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function formatDateEs(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString('es-HN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
}

export function monthLabelEs(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, 1));
  const label = date.toLocaleDateString('es-HN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}
