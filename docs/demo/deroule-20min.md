# Déroulé 20 min — passage jury

Lien : [https://hackathon-app-o1ly.onrender.com](https://hackathon-app-o1ly.onrender.com)

Réveiller Render **10 minutes avant** (ouvrir le lien, attendre que le globe s’affiche). Plan B : la vidéo enregistrée sur cette même URL, si le cold start ou le réseau bloque.

## Recette du 2026-12-02 (lien public)

Fait depuis ici, après le merge `develop` → `main` (#57, `904ca63`) :

- `GET /api/health` → 200, PostgreSQL 18.7 (Neon).
- `GET /` et `GET /api/signaux` → 200. Le globe reste le seed (45 signaux).
- Question du jeu (« Pourquoi Thekua est classé buzz ? ») → `source: cache`, modèle `qwen2.5:0.5b`.
- Question absente du jeu → message de démo + suggestions, pas un 502.
- `GET /api/sujets` → 503 `DATA_AI_URL` absent. Attendu tant que trend-radar n’est pas hébergé.

Pas fait ici (à faire par l’équipe) : navigation privée, téléphone en 4G, PC éteints, réveil après une heure, lecture des logs Render, enregistrement de la vidéo plan B, notes des questions du jury le 3 décembre.

## 7 min — démo live

1. Accueil : le bandeau indique que le globe est un jeu figé. Ouvrir « À propos » : seed SQL, cache, modèle direct.
2. Globe : un buzz (Thekua, Inde, 99 %) et une tendance (Maritozzo). Montrer qu’un point ne change pas après une question.
3. ASTRA, question du jeu : « Pourquoi Thekua est classé buzz ? ». Le badge est **cache**.
4. Question hors jeu, par exemple « Que se passe-t-il à Singapour demain ? ». Lire le message et cliquer une suggestion.
5. Veille sur Maritozzo (dans le jeu) : la note s’enregistre. Dire qu’une autre matière n’est pas dans les cinq notes figées et n’est pas enregistrée.
6. Nouvelle recherche : le formulaire part sur Forecastro. Sans `DATA_AI_URL`, il répond 503. Le dire avant de cliquer, puis ne pas insister.

## 4 min — arbitrages et coupures

- Le globe n’est pas la base Forecastro. Pas d’adaptation `Resultat` → `Signal` dans ce gel.
- `prediction.score` n’est pas un `confiance_pct`.
- Deux Neon : monolithe (ce site) et Forecastro (trend-radar). L’URL Postgres Forecastro n’est pas sur Render.
- L’API Data sur Render est reportée. La démo ne promet pas `/api/sujets`.

## 4 min — déploiement et cache

- Image Docker, branche `main`, Render Free Francfort, Neon UE. Secret `DATABASE_URL` uniquement dans l’environnement Render.
- En production sans `DATA_AI_URL`, ASTRA et les veilles lisent `api/data/ai-cache.json` (12 textes générés par `qwen2.5:0.5b`, pas rédigés à la main).
- Une absence de cache est un message, pas une erreur brute. `AI_CACHE=off` rappelle le modèle.

## 2 min — semaine tech lead

- #44 image, #45 Render + Neon, #46 cache, #54 proxies. #47 cette recette. #48 ADR, rétrospectives, tag `m3`.
- CI : `lint`, `format:check` (Prettier 3.9.10), `build`.

## 3 min — questions

Noter les questions du jury dans ce fichier, sous la date du passage. Ne pas promettre une feature hors gel pour y répondre.
