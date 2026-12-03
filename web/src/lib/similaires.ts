import { continentLabel, continentOf } from './continents';
import type { Signal } from './signaux';

const GENERIC_ING =
  /^(Farine|Sucre|Beurre|Lait|Œuf|Oeuf|Crème|Creme|Sel|Eau|Amidon|Fécule|Fecule|Riz|Pâtes|Pates|Chapelure|Levain|Soda)/i;

export type Similaire = {
  signal: Signal;
  score: number;
  from: string;
  why: string;
};

/** Score de proximité (famille, matières, région, profil) — logique maquette v23. */
export function scoreSimilaire(
  a: Signal,
  b: Signal,
): {
  score: number;
  why: string[];
} {
  const shared = b.matieres.filter(
    (m) => a.matieres.includes(m) && !GENERIC_ING.test(m),
  );
  const sameFam = a.famille === b.famille;
  const sameDom = a.domaine === b.domaine;
  const ra = continentOf(a.cc);
  const rb = continentOf(b.cc);
  const sameRegion = ra != null && ra === rb;
  const sameProfil = a.profil === b.profil;
  const score =
    shared.length * 3 +
    (sameFam ? 2 : 0) +
    (sameDom ? 1 : 0) +
    (sameRegion ? 1 : 0) +
    (sameProfil ? 1 : 0);
  const why = [
    sameFam ? `même famille (${a.famille})` : null,
    shared.length
      ? `${shared.length} ingrédient${shared.length > 1 ? 's' : ''} en commun (${shared.slice(0, 2).join(', ')})`
      : null,
    sameRegion && ra ? `même région (${continentLabel(ra)})` : null,
  ].filter((x): x is string => Boolean(x));
  return { score, why };
}

/**
 * Produits proches des suivis : top par score, hors déjà suivis.
 * Une entrée par signal candidat (meilleure proximité retenue).
 */
export function buildSimilaires(
  followed: Signal[],
  pool: Signal[],
  limit = 10,
): Similaire[] {
  if (followed.length === 0) return [];
  const followedIds = new Set(followed.map((s) => s.id));
  const best = new Map<number, Similaire>();

  for (const f of followed) {
    for (const cand of pool) {
      if (cand.id === f.id || followedIds.has(cand.id)) continue;
      const { score, why } = scoreSimilaire(f, cand);
      if (score < 3 || why.length === 0) continue;
      const prev = best.get(cand.id);
      if (
        !prev ||
        score > prev.score ||
        (score === prev.score && cand.confiance_pct > prev.signal.confiance_pct)
      ) {
        best.set(cand.id, {
          signal: cand,
          score,
          from: f.nom,
          why: why[0] ?? '',
        });
      }
    }
  }

  return [...best.values()]
    .sort(
      (a, b) =>
        b.score - a.score || b.signal.confiance_pct - a.signal.confiance_pct,
    )
    .slice(0, limit);
}
