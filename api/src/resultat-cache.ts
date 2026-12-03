import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalise } from './ai-cache.js';

/** Resultat Forecastro réel, copié de trend-radar sans modification. */
export type CachedResultat = { sujet: string } & Record<string, unknown>;

const dir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../data/resultats',
);

let loaded: Map<string, CachedResultat> | null = null;

/**
 * Clé = `normalise(sujet)`, même normalisation que le cache IA.
 * Le sujet est lu dans le fichier lui-même : aucun index écrit à la main.
 */
export function loadResultats(): Map<string, CachedResultat> {
  if (loaded) return loaded;
  const map = new Map<string, CachedResultat>();
  let names: string[];
  try {
    names = readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .sort();
  } catch {
    names = [];
  }
  for (const name of names) {
    try {
      const body = JSON.parse(readFileSync(path.join(dir, name), 'utf8'));
      if (body && typeof body.sujet === 'string' && body.sujet.trim()) {
        map.set(normalise(body.sujet), body as CachedResultat);
      }
    } catch {
      // fichier illisible : ignoré, la route répondra 404
    }
  }
  loaded = map;
  return map;
}

export function lookupResultat(motCle: string): CachedResultat | undefined {
  return loadResultats().get(normalise(motCle));
}

/** Ligne de GET /sujets (SujetResume), lue dans chaque Resultat du cache. */
export function listSujets(): Record<string, unknown>[] {
  return [...loadResultats().values()].flatMap((r) => {
    const prediction = r.prediction as
      { label?: unknown; t0?: unknown } | undefined;
    const veille = r.veille as { dernier_releve?: unknown } | undefined;
    if (
      !prediction ||
      typeof prediction.label !== 'string' ||
      typeof prediction.t0 !== 'string' ||
      typeof r.categorie !== 'string' ||
      typeof r.detecte_le !== 'string'
    ) {
      return [];
    }
    return [
      {
        sujet: r.sujet,
        categorie: r.categorie,
        label: prediction.label,
        t0: prediction.t0,
        detecte_le: r.detecte_le,
        ...(typeof veille?.dernier_releve === 'string'
          ? { dernier_releve: veille.dernier_releve }
          : {}),
      },
    ];
  });
}

export function resultatCacheMissText(): string {
  return 'Ce sujet n’est pas dans le cache de démo. Le service Data n’est pas branché sur cette instance.';
}
