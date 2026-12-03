/**
 * Délai client pour une réponse `source: cache` : 400–700 ms.
 * Aucun appel réseau supplémentaire — pure attente locale.
 */
export function simulateCacheLatency(
  source: 'cache' | 'direct' | undefined | null,
): Promise<void> {
  if (source !== 'cache') return Promise.resolve();
  const ms = 400 + Math.floor(Math.random() * 301);
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
