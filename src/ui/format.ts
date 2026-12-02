import type { Level } from '../engine/generator';

export const LEVEL_LABEL: Record<Level, string> = {
  basico: 'Básico',
  intermedio: 'Intermedio',
  pro: 'Pro',
};

/** Seconds as MM:SS (or H:MM:SS past an hour). */
export function formatTime(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '--:--';
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

/** "hoy", "ayer", "hace 3 días", "hace 2 semanas"... with a capital first letter. */
export function relativeDay(timestamp: number, now = Date.now()): string {
  const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((startOfDay(now) - startOfDay(timestamp)) / 86_400_000);
  const text = days < 7 ? rtf.format(-days, 'day') : days < 30 ? rtf.format(-Math.floor(days / 7), 'week') : rtf.format(-Math.floor(days / 30), 'month');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
