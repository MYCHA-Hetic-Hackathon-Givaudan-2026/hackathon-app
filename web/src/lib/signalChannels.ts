import type { Signal } from './signaux';

/** Canaux d’origine démo (maquette Forecastro v23) — pas un champ API. */
export const SIGNAL_CHANNELS = [
  { id: 'tiktok', label: 'TikTok' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'reddit', label: 'Reddit' },
  { id: 'pinterest', label: 'Pinterest' },
  { id: 'news', label: 'Presse & actualités' },
] as const;

export type SignalChannelId = (typeof SIGNAL_CHANNELS)[number]['id'];

function hsh(x: string): number {
  let h = 7;
  for (const ch of x) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return h;
}

/**
 * Canal principal simulé (même logique que la maquette) :
 * Parfum → Instagram d’abord ; Buzz → TikTok d’abord ; sinon Instagram.
 */
export function primaryChannelOf(s: Signal): SignalChannelId {
  const h = hsh(s.nom);
  const pool: SignalChannelId[] =
    s.domaine === 'Parfum'
      ? ['instagram', 'youtube', 'reddit', 'news', 'tiktok', 'pinterest']
      : s.profil === 'buzz'
        ? ['tiktok', 'instagram', 'youtube', 'news', 'pinterest', 'reddit']
        : ['instagram', 'tiktok', 'pinterest', 'news', 'youtube', 'reddit'];
  return pool[h % 4] ?? 'instagram';
}

/** Mois de référence démo (veille Forecastro seed). */
export const DEMO_NOW_YM = '202612';

export type DatePresetId = 'all' | '3m' | '6m' | '12m' | 'custom';

export function monthsAgoYm(baseYm: string, months: number): string {
  const y = Number(baseYm.slice(0, 4));
  const m = Number(baseYm.slice(4, 6));
  const total = y * 12 + (m - 1) - months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}${String(nm).padStart(2, '0')}`;
}

export function normalizeYm(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length >= 6) return digits.slice(0, 6);
  if (/^\d{4}-\d{2}/.test(raw)) return raw.slice(0, 4) + raw.slice(5, 7);
  return digits;
}

export function ymToMonthInput(ym: string): string {
  const n = normalizeYm(ym);
  if (n.length < 6) return '';
  return `${n.slice(0, 4)}-${n.slice(4, 6)}`;
}

export function monthInputToYm(value: string): string {
  return value ? value.replace('-', '') : '';
}

export function passesDecollage(
  decollage: string,
  fromYm: string,
  toYm: string,
): boolean {
  const d = normalizeYm(decollage);
  if (d.length < 6) return true;
  if (fromYm && d < fromYm) return false;
  if (toYm && d > toYm) return false;
  return true;
}
