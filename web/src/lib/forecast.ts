export type TacheAcceptee = {
  id: string;
  suivi: string;
};

export type ForecastPrediction = {
  label?: string;
  score?: number;
  t0?: string;
};

export type ForecastResultat = {
  sujet?: string;
  ecarte?: boolean;
  raison?: string;
  prediction?: ForecastPrediction;
};

export type Tache = {
  statut: 'en_cours' | 'termine' | 'erreur';
  mot_cle: string;
  etape?: string;
  erreur?: string;
  resultat?: ForecastResultat;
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

export async function startPrediction(motCle: string): Promise<TacheAcceptee> {
  const res = await fetch('/api/prediction', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mot_cle: motCle }),
  });
  if (!res.ok) throw new Error(await readApiError(res));
  return (await res.json()) as TacheAcceptee;
}

export async function fetchForecast(
  id: string,
  signal?: AbortSignal,
): Promise<Tache> {
  const res = await fetch(`/api/forecast/${encodeURIComponent(id)}`, {
    signal,
  });
  if (!res.ok) throw new Error(await readApiError(res));
  return (await res.json()) as Tache;
}

const POLL_MS = 2000;
const POLL_BUDGET_MS = 180_000;

/** Poll client : le worker Node ne reste pas bloqué pendant le calcul. */
export async function pollPrediction(
  motCle: string,
  onStep: (etape: string) => void,
  signal?: AbortSignal,
): Promise<Tache> {
  const started = await startPrediction(motCle);
  const deadline = Date.now() + POLL_BUDGET_MS;
  while (Date.now() < deadline) {
    const tache = await fetchForecast(started.id, signal);
    if (tache.statut === 'en_cours') {
      onStep(tache.etape ?? 'Calcul en cours');
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      continue;
    }
    return tache;
  }
  throw new Error('Calcul encore en cours');
}

export function formatTache(tache: Tache): string {
  if (tache.statut === 'erreur') {
    return tache.erreur ?? 'Le calcul Forecastro a échoué.';
  }
  const resultat = tache.resultat;
  const sujet = resultat?.sujet ?? tache.mot_cle;
  if (resultat?.ecarte) {
    return `${sujet} est écarté : ${resultat.raison ?? 'raison non précisée'}.`;
  }
  const prediction = resultat?.prediction;
  if (!prediction?.label) {
    return `${sujet} : calcul terminé.`;
  }
  const t0 = prediction.t0 ? ` Décollage ${prediction.t0}.` : '';
  const score =
    typeof prediction.score === 'number'
      ? ` Score Ridge ${prediction.score} (ce n’est pas une confiance).`
      : '';
  return `${sujet} : ${prediction.label}.${t0}${score}`;
}
