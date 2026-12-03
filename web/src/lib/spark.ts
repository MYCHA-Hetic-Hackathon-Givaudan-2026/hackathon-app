import googleSeries from '../data/google-series.json';

/** Point mensuel [YYYY-MM, volume relatif]. */
export type SparkPoint = readonly [string, number];

type SeriesEntry = {
  t0: string;
  serie: SparkPoint[];
};

const SERIES = googleSeries as Record<string, SeriesEntry>;

const MON: string[] = [];
for (let y = 2022; y <= 2026; y++) {
  for (let m = 1; m <= 12; m++) {
    if (y === 2026 && m > 11) break;
    MON.push(`${y}-${String(m).padStart(2, '0')}`);
  }
}

function hashName(t: string): number {
  let h = 7;
  for (let i = 0; i < t.length; i++) {
    h = (h * 31 + t.charCodeAt(i)) % 9973;
  }
  return h;
}

/**
 * Courbe de démo (maquette v23) pour les signaux seed sans série Google.
 * Déterministe à partir du nom + mois de décollage.
 */
export function demoSerie(
  name: string,
  decollageYm: string,
  tendance: boolean,
): SparkPoint[] {
  const h = hashName(name);
  const t0key =
    decollageYm.length === 6
      ? `${decollageYm.slice(0, 4)}-${decollageYm.slice(4)}`
      : decollageYm.slice(0, 7);
  const found = MON.indexOf(t0key);
  const k0 = Math.max(6, Math.min(MON.length - 3, found < 0 ? 24 : found));
  const seas = /chestnut|Thekua|Chirote|Crisp|Brown Betty/i.test(name);

  return MON.map((m, k) => {
    const r = ((h * (k + 3)) % 17) / 17;
    const base = 6 + r * 5;
    let v = base;
    if (seas) {
      const season = Math.abs((((k - k0) % 12) + 12) % 12);
      v += Math.max(0, 28 - season * 9) * (k >= k0 - 12 ? 1 : 0.6);
    } else if (tendance) {
      if (k >= k0) {
        v =
          base +
          Math.min(1, (k - k0 + 1) / 4) * (55 + (h % 30)) +
          (k - k0) * 0.4 +
          r * 6;
      }
    } else if (k >= k0) {
      const d = k - k0;
      v = base + (90 + (h % 10)) * Math.exp(-d / 1.6) + 6;
    }
    return [m, Math.max(1, Math.round(v))] as const;
  });
}

/** Série Google réelle (APX / trend-radar), si présente pour ce sujet. */
export function realSerie(sujet: string): SeriesEntry | null {
  const hit = SERIES[sujet];
  return hit ?? null;
}

export function resolveSpark(args: {
  sujet: string;
  real: boolean;
  label: 'buzz' | 'tendance';
  decollage?: string | null;
}): { serie: SparkPoint[]; t0: string; fromCache: boolean } {
  if (args.real) {
    const entry = realSerie(args.sujet);
    if (entry) {
      return { serie: entry.serie, t0: entry.t0, fromCache: true };
    }
  }
  const decollage = args.decollage ?? '202601';
  const t0 =
    decollage.length === 6
      ? `${decollage.slice(0, 4)}-${decollage.slice(4)}-01`
      : decollage;
  return {
    serie: demoSerie(args.sujet, decollage, args.label === 'tendance'),
    t0,
    fromCache: false,
  };
}
