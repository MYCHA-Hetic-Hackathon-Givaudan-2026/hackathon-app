# Rétrospective IA

Blameless. Faits datés. Trois actions vérifiables.

## Faits

- **2026-12-02.** Le site public n’appelait pas trend-radar. `GET /api/scan/latest` répondait 503 (`DATA_AI_URL` absent). Les proxies Forecastro 0.2 sont arrivés avec la pull request #54, puis sur `main` avec #57. Sans URL Data, `GET /api/sujets` reste 503. Mesuré le 2026-12-02 sur `https://hackathon-app-o1ly.onrender.com`.
- **2026-12-02.** Le score Ridge de `/prediction` n’a pas été converti en `confiance_pct`. Le globe lit toujours le seed (45 signaux).
- **2026-12-02.** `npm run ai-cache:fill` a appelé `qwen2.5:0.5b` et écrit 12 entrées dans `api/data/ai-cache.json` (pull request #55). Les phrases sont approximatives. En production, « Pourquoi Thekua est classé buzz ? » renvoie `source: cache` et le texte du fichier. Une question inconnue renvoie le message de démo et des suggestions.
- **2026-12-02.** Une clé vide ne force pas le cache. Ollama local fonctionne sans `AI_API_KEY`.

## Actions

1. Relire `api/data/ai-cache.json` dans la pull request à chaque `npm run ai-cache:fill`. Ne pas éditer les phrases à la main.
2. Ne pas ajouter de champ qui copierait `prediction.score` vers `confiance_pct`. Le rappel est dans `AGENTS.md` et `docs/data/alignement-contrat-signaux.md`.
3. Ne pas présenter `/api/sujets` comme disponible tant que `DATA_AI_URL` n’est pas défini sur Render. Le contrôle est un `curl` du lien public : aujourd’hui il répond 503.
