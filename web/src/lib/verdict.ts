/** Affichage UI dérivé du score Ridge Forecastro (pas un champ API). */

export const SERRE = 0.2;

export function nettete(
  score: number | null | undefined,
): 'serré' | 'net' | null {
  if (score == null || Number.isNaN(score)) return null;
  return Math.abs(score) < SERRE ? 'serré' : 'net';
}

/** Phrase courte, comme la maquette trend-radar — rien d’inventé hors score/label. */
export function predictionPhrase(
  label: 'buzz' | 'tendance' | null,
  score: number | null | undefined,
): string | null {
  if (!label || score == null) return null;
  const serre = Math.abs(score) < SERRE;
  if (label === 'buzz') {
    return serre
      ? 'Le modèle prévoit que l’intérêt va retomber. Le score est proche de la limite : les deux issues restent possibles.'
      : 'Le modèle prévoit que l’intérêt va retomber après le pic.';
  }
  return serre
    ? 'Le modèle prévoit une tendance durable. Le score est proche de la limite : les deux issues restent possibles.'
    : 'Le modèle prévoit une tendance durable.';
}

/**
 * Position du curseur sur la jauge Buzz (gauche) → Tendance (droite).
 * Score Ridge : négatif = tendance, positif = buzz.
 * On inverse l’axe maquette pour coller aux labels demandés.
 */
export function gaugePercent(score: number): number {
  const t = Math.max(-1, Math.min(1, score / 1.5));
  // buzz (score > 0) à gauche → % bas ; tendance (score < 0) à droite → % haut
  return 50 - 50 * t;
}
