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

export type ForecastroResultat = {
  sujet: string;
  categorie?: string;
  ecarte?: boolean;
  raison?: string;
  prediction?: { label?: string; score?: number; t0?: string };
  veille?: {
    kpis?: {
      google_trends?: {
        region_top?: { region?: string; iso?: string };
        regions?: RegionInteret[];
      };
    };
  };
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

/** Opacité chaleur Forecastro : 0,14 … 0,90 selon interet 1–100. */
export function heatOpacity(interet: number, min = 0.14, max = 0.9): number {
  const t = Math.max(0, Math.min(100, interet)) / 100;
  return min + (max - min) * t;
}

export function regionsOf(
  resultat: ForecastroResultat | null | undefined,
): RegionInteret[] {
  const regions = resultat?.veille?.kpis?.google_trends?.regions;
  return Array.isArray(regions) ? regions : [];
}
