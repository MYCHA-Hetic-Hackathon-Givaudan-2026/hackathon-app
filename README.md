# hackathon-app

**Statut :** prototype **gelé** (Architecture A, démo jury 2026-12) — monolithe TrendRadar / Forecastro.

**Lien public :** [https://hackathon-app-o1ly.onrender.com](https://hackathon-app-o1ly.onrender.com)  
Procédure : [`docs/deploy-render-neon.md`](docs/deploy-render-neon.md). Déroulé démo : [`docs/demo/deroule-20min.md`](docs/demo/deroule-20min.md).

Monolithe du hackathon HETIC × Givaudan 2026, dépôt [`MYCHA-Hetic-Hackathon-Givaudan-2026/hackathon-app`](https://github.com/MYCHA-Hetic-Hackathon-Givaudan-2026/hackathon-app).  
Même poste de travail pour l’orga : API, front, PostgreSQL et modèle local (Ollama).

## Ce que fait la démo

- **Explorer** : carte 2D (chaleur) + globe 3D, galerie, fiche produit, ASTRA.
- **Globe / signaux** : seed SQL monolithe (**45** signaux) — ce n’est **pas** la base Forecastro.
- **Resultat Forecastro** : sans `DATA_AI_URL`, lecture du cache versionné [`api/data/resultats/`](api/data/resultats/) (en-tête `X-Resultat-Source: cache`) — 3 sujets de démo.
- **ASTRA / veilles** : sans modèle en prod, cache [`api/data/ai-cache.json`](api/data/ai-cache.json) (**12** textes, `source: cache|direct`, ADR [0009](docs/adr/0009-cache-ia.md)).

## Documentation

| Doc                                                        | Rôle                                                        |
| ---------------------------------------------------------- | ----------------------------------------------------------- |
| [`docs/adr/`](docs/adr/)                                   | Décisions (stack, OpenAPI, Postgres, Render/Neon, cache IA) |
| [`docs/data/openapi.yaml`](docs/data/openapi.yaml)         | Contrat API Data Forecastro **0.2**                         |
| [`openapi.yaml`](openapi.yaml)                             | Contrat monolithe (contract-first, ADR 0006)                |
| [`docs/PROJET.md`](docs/PROJET.md)                         | Vision, lexique, écarts                                     |
| [`docs/TODO.md`](docs/TODO.md)                             | Backlog **figé** (hors gel)                                 |
| [`docs/deploy-render-neon.md`](docs/deploy-render-neon.md) | Déploiement 0 €                                             |

## Équipes

Organisation GitHub : `MYCHA-Hetic-Hackathon-Givaudan-2026`. Tech Lead : Yann N'DA. Droits Project : [`docs/github-project-visibilite.md`](docs/github-project-visibilite.md).

| Équipe       | Accès Project | Rôle                                                  |
| ------------ | ------------- | ----------------------------------------------------- |
| `tech-leads` | Admin         | API, front, conteneur, CI, chemins sensibles          |
| `data`       | Write         | API radar (trend-radar FastAPI), contrat `docs/data/` |
| `product`    | Write         | Tickets, priorités, recette                           |
| `evaluation` | Read          | Jalons (`m0`–`m2` ; tag `m3` optionnel post-gel)      |

## Prise en main

Prérequis : Docker, VS Code, extension Dev Containers.

1. Cloner et ouvrir dans VS Code.
2. **Reopen in Container.** Compose démarre `dev`, PostgreSQL 17 et Ollama, puis le modèle. Au premier lancement : `npm ci` et copie `api/.env.example` → `api/.env`.
3. Dans le conteneur :

```bash
npm run dev
```

4. Front : [http://localhost:5173](http://localhost:5173) — API : port 3000 (`/api` proxifié).

```bash
curl -s localhost:3000/api/health
```

Attendu : `"status":"ok"`.

Sans `DATA_AI_URL` : `GET /api/signaux` et le seed fonctionnent ; `GET /api/sujets` et `GET /api/resultat/{mot_cle}` servent le **cache Resultat** (ou 404 si sujet absent) ; les autres proxies Data (`/api/prediction`, …) répondent **503**. Avec `DATA_AI_URL`, Express relaie vers Forecastro 0.2. Secrets uniquement dans `api/.env`.

Contrôles CI :

```bash
npm run lint && npm run format:check && npm run build
```

## Travailler sur le dépôt

Branche depuis `develop` : `<type>/<n°issue>-<slug>`. PR → `develop` (squash), titre Conventional Commits, [`docs/PULL_REQUEST_TEMPLATE.md`](docs/PULL_REQUEST_TEMPLATE.md), `Closes #N`. `develop` → `main` : merge commit. Pas de push direct sur `main` / `develop`.

| Dossier     | Contenu                                                 |
| ----------- | ------------------------------------------------------- |
| `api/`      | Express (3000), caches `api/data/`                      |
| `web/`      | Vite + React (5173)                                     |
| `db/init/`  | Schéma / seeds ; `npm run db:ensure` si script manquant |
| `docs/adr/` | ADR                                                     |

## Stack (rappel)

React 19 · Vite 8 · TypeScript · d3-geo / TopoJSON · Node 24 · Express 5 · OpenAPI 3.1 · PostgreSQL 17 / Neon · caches JSON · Forecastro 0.2 (FastAPI, dépôt trend-radar) · Ollama / qwen2.5 (dev + jeu cache) · Docker · Render Free · GitHub Actions.
