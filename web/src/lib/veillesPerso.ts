import type { Signal, SignalProfil } from './signaux';

const STORAGE_KEY = 'forecastro.veilles-perso';

export type VeilleCanal =
  'all' | 'tiktok' | 'instagram' | 'youtube' | 'reddit' | 'pinterest' | 'news';

export type VeilleForm = {
  kw: string;
  /** all | T (tendance) | B (buzz) */
  v: 'all' | 'T' | 'B';
  /** all | TW | FB */
  div: 'all' | 'TW' | 'FB';
  minConf: number;
  ch: VeilleCanal;
};

export type VeillePerso = VeilleForm & {
  id: string;
  name: string;
  matchIds: number[];
  createdAt: string;
};

export const VEILLE_CANAUX: { id: VeilleCanal; label: string }[] = [
  { id: 'all', label: 'Tous les canaux' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'reddit', label: 'Reddit' },
  { id: 'pinterest', label: 'Pinterest' },
  { id: 'news', label: 'News' },
];

export const EMPTY_VEILLE_FORM: VeilleForm = {
  kw: '',
  v: 'all',
  div: 'all',
  minConf: 50,
  ch: 'all',
};

export const VEILLE_EXAMPLES: { label: string; form: VeilleForm }[] = [
  {
    label: 'Vanille · tendances ≥ 80 %',
    form: { kw: 'vanille', v: 'T', div: 'all', minConf: 80, ch: 'all' },
  },
  {
    label: 'Fleur d’oranger',
    form: {
      kw: 'fleur d’oranger',
      v: 'all',
      div: 'all',
      minConf: 50,
      ch: 'all',
    },
  },
  {
    label: 'Buzz nés sur TikTok',
    form: { kw: '', v: 'B', div: 'all', minConf: 50, ch: 'tiktok' },
  },
  {
    label: 'Parfums nés sur Instagram',
    form: { kw: '', v: 'all', div: 'FB', minConf: 50, ch: 'instagram' },
  },
];

function hashName(t: string): number {
  let h = 7;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 9973;
  return h;
}

function fold(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Canal d’origine déterministe (démo UI, pas un champ API). */
export function primaryCanal(s: Signal): Exclude<VeilleCanal, 'all'> {
  const h = hashName(s.nom);
  const order: Exclude<VeilleCanal, 'all'>[] =
    s.domaine === 'Parfum'
      ? ['instagram', 'youtube', 'reddit', 'news', 'tiktok', 'pinterest']
      : s.profil === 'buzz'
        ? ['tiktok', 'instagram', 'youtube', 'news', 'pinterest', 'reddit']
        : ['instagram', 'tiktok', 'pinterest', 'news', 'youtube', 'reddit'];
  return order[h % 4] ?? 'instagram';
}

export function matchVeille(form: VeilleForm, s: Signal): boolean {
  const profil: SignalProfil | null =
    form.v === 'T' ? 'durable' : form.v === 'B' ? 'buzz' : null;
  if (profil && s.profil !== profil) return false;
  if (form.div === 'TW' && s.domaine === 'Parfum') return false;
  if (form.div === 'FB' && s.domaine !== 'Parfum') return false;
  if (s.confiance_pct < form.minConf) return false;
  if (form.ch !== 'all' && primaryCanal(s) !== form.ch) return false;
  const kw = fold(form.kw).trim();
  if (!kw) return true;
  const hay = fold(
    [
      s.nom,
      s.ce_qui_plait,
      s.veille_resume,
      s.matieres.join(' '),
      s.famille,
      s.pays,
    ].join(' '),
  );
  return hay.includes(kw);
}

export function nameVeille(form: VeilleForm): string {
  return [
    form.kw.trim() ? `« ${form.kw.trim()} »` : 'Tous les signaux',
    form.v !== 'all' ? (form.v === 'T' ? 'tendances' : 'buzz') : null,
    form.minConf > 50 ? `≥ ${form.minConf} %` : null,
    form.ch !== 'all'
      ? VEILLE_CANAUX.find((c) => c.id === form.ch)?.label
      : null,
    form.div !== 'all' ? (form.div === 'FB' ? 'F&B' : 'T&W') : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function matchingSignals(form: VeilleForm, pool: Signal[]): Signal[] {
  return pool
    .filter((s) => matchVeille(form, s))
    .sort((a, b) => b.confiance_pct - a.confiance_pct);
}

export function loadVeillesPerso(): VeillePerso[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (v): v is VeillePerso =>
        Boolean(v) &&
        typeof v === 'object' &&
        typeof (v as VeillePerso).id === 'string' &&
        typeof (v as VeillePerso).name === 'string',
    );
  } catch {
    return [];
  }
}

export function saveVeillesPerso(list: VeillePerso[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function createVeillePerso(
  form: VeilleForm,
  pool: Signal[],
): VeillePerso {
  const matches = matchingSignals(form, pool);
  return {
    ...form,
    kw: form.kw.trim(),
    id: `${Date.now()}-${Math.round(Math.random() * 1e6)}`,
    name: nameVeille(form),
    matchIds: matches.map((s) => s.id),
    createdAt: new Date().toISOString(),
  };
}
