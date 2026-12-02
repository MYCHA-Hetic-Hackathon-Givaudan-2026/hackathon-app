import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Bump when the agent or veille prompt changes. Part of the cache key. */
export const PROMPT_VERSION = '1';

export const AGENT_SYSTEM = `Tu es ASTRA (TrendRadar), assistant CMI Givaudan.
Réponds en français naturel en 2 à 3 phrases complètes, sans liste à puces ni markdown.
Commence par le nom exact du ou des signaux retenus dans le contexte et cite leur pourcentage de confiance exact, sans rien inventer.`;

export const VEILLE_SYSTEM = `Analyste veille CMI TrendRadar. Note courte en français (3-5 phrases), sans markdown.`;

export function veilleUserPrompt(sig: {
  nom: string;
  famille: string;
  pays: string;
  profil: string;
  confiance_pct: number;
  ce_qui_plait: string;
  matieres?: string[] | null;
}): string {
  const matieres = Array.isArray(sig.matieres)
    ? sig.matieres.slice(0, 4).join(', ')
    : '';
  return `Veille du jour sur « ${sig.nom} » (${sig.famille}, ${sig.pays}, profil ${sig.profil}, confiance ${sig.confiance_pct}%). Angle : ${sig.ce_qui_plait}. Matières : ${matieres}.`;
}

export const DEMO_SUGGESTIONS = [
  'Quelle est la tendance la plus sûre ?',
  'Une tendance liée à l’huile de coco',
  'Une confiserie sûre à 80 % minimum',
  'Quels buzz faut-il éviter ?',
] as const;

export const DEMO_AGENT_INPUTS = [
  ...DEMO_SUGGESTIONS,
  'Explique pourquoi Maritozzo est une tendance durable',
  'Pourquoi Thekua est classé buzz ?',
  'Compare Monoï oil et Polianthes tuberosa',
] as const;

export const DEMO_VEILLE_NOMS = [
  'Maritozzo',
  'Monoï oil',
  'Thekua',
  'Polianthes tuberosa',
  'Halawet el jibn',
] as const;

export type AiSource = 'cache' | 'direct';

export type CacheEntry = {
  kind: 'agent' | 'veille';
  input: string;
  text: string;
  generated_at: string;
};

type CacheFile = {
  prompt_version: string;
  model: string;
  entries: Record<string, CacheEntry>;
};

const cachePath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../data/ai-cache.json',
);

/** `sha256(normalise(kind + ":" + input) + "|" + model + "|" + prompt_version)`. */
export function cacheKey(
  kind: string,
  input: string,
  model: string,
  promptVersion: string,
): string {
  const material = `${normalise(`${kind}:${input}`)}|${model}|${promptVersion}`;
  return createHash('sha256').update(material).digest('hex');
}

export function normalise(value: string): string {
  return value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
}

let loaded: CacheFile | null = null;

export function loadCache(): CacheFile {
  if (loaded) return loaded;
  try {
    loaded = JSON.parse(readFileSync(cachePath, 'utf8')) as CacheFile;
  } catch {
    loaded = { prompt_version: PROMPT_VERSION, model: '', entries: {} };
  }
  return loaded;
}

export function lookupCache(
  kind: 'agent' | 'veille',
  input: string,
): CacheEntry | undefined {
  const file = loadCache();
  if (!file.model) return undefined;
  const key = cacheKey(kind, input, file.model, file.prompt_version);
  const entry = file.entries[key];
  if (!entry || entry.kind !== kind) return undefined;
  return entry;
}

/**
 * Prod sans modèle, ou `AI_CACHE=force`.
 * `AI_CACHE=off` garde l'appel direct même sans DATA_AI_URL.
 * DATA_AI_URL absent en production bascule aussi sur le cache (démo Render).
 */
export function useAiCache(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.AI_CACHE === 'off') return false;
  if (env.AI_CACHE === 'force') return true;
  if (!env.AI_BASE_URL || !env.AI_MODEL) return true;
  if (env.NODE_ENV === 'production' && !env.DATA_AI_URL) return true;
  return false;
}

export function cacheMissText(kind: 'agent' | 'veille'): string {
  if (kind === 'veille') {
    return 'Cette veille n’est pas dans le jeu de démo. Les cinq notes figées sont Maritozzo, Monoï oil, Thekua, Polianthes tuberosa et Halawet el jibn.';
  }
  return 'Cette question n’est pas dans le jeu de démo. Choisis une suggestion, ou configure un modèle pour une réponse directe.';
}
