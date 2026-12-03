/** Client pour GET /api/sujets et GET /api/resultat/{mot_cle}. */

export type ResultatSource = 'cache' | 'direct';

export type RegionInteret = {
  region: string;
  iso: string;
  interet: number;
};

export type SujetResume = {
  sujet: string;
  categorie: string;
  label: 'buzz' | 'tendance';
  t0: string;
  detecte_le: string;
  dernier_releve?: string | null;
};

export type Manquant = { champ: string; raison: string };

export type TopVideo = {
  plateforme: string;
  url: string;
  vues: number;
  publiee_le?: string;
  vues_par_jour?: number;
};

/** Corps Resultat Forecastro (champs lus tels quels, pas d’invention). */
export type ForecastroResultat = {
  sujet: string;
  categorie?: string;
  detecte_le?: string;
  ecarte?: boolean;
  raison?: string;
  prediction?: {
    label?: string;
    score?: number;
    t0?: string;
    fenetre?: string;
  };
  veille?: {
    dernier_releve?: string;
    nb_releves?: number;
    kpis?: Record<string, unknown>;
    top_videos?: TopVideo[];
  };
  manquants?: Manquant[];
};

export type ResultatResponse = {
  body: ForecastroResultat;
  source: ResultatSource | null;
};

async function readApiError(res: Response): Promise<string> {
  const body: unknown = await res.json().catch(() => null);
  if (
    body &&
    typeof body === 'object' &&
    'error' in body &&
    typeof (body as { error: unknown }).error === 'string'
  ) {
    return (body as { error: string }).error;
  }
  return `HTTP ${res.status}`;
}

function sourceFrom(res: Response): ResultatSource | null {
  const raw = res.headers.get('X-Resultat-Source');
  return raw === 'cache' || raw === 'direct' ? raw : null;
}

export async function fetchSujets(
  signal?: AbortSignal,
): Promise<{ sujets: SujetResume[]; source: ResultatSource | null }> {
  const res = await fetch('/api/sujets', { signal });
  if (!res.ok) throw new Error(await readApiError(res));
  const body: unknown = await res.json();
  return {
    sujets: Array.isArray(body) ? (body as SujetResume[]) : [],
    source: sourceFrom(res),
  };
}

export async function fetchResultat(
  motCle: string,
  signal?: AbortSignal,
): Promise<ResultatResponse | null> {
  const res = await fetch(`/api/resultat/${encodeURIComponent(motCle)}`, {
    signal,
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(await readApiError(res));
  return {
    body: (await res.json()) as ForecastroResultat,
    source: sourceFrom(res),
  };
}

export function heatOpacity(interet: number, min = 0.14, max = 0.9): number {
  const t = Math.max(0, Math.min(100, interet)) / 100;
  return min + (max - min) * t;
}

export function regionsOf(
  resultat: ForecastroResultat | null | undefined,
): RegionInteret[] {
  const gt = resultat?.veille?.kpis?.google_trends as
    { regions?: RegionInteret[] } | undefined;
  return Array.isArray(gt?.regions) ? gt.regions : [];
}

export function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

export function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

export function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v : null;
}

export function pct(v: number | null, digits = 1): string {
  if (v == null) return '—';
  return `${(100 * v).toLocaleString('fr-FR', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  })} %`;
}

export function fmtInt(v: number | null): string {
  if (v == null) return '—';
  return v.toLocaleString('fr-FR');
}
