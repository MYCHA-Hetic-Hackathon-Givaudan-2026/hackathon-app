# Brancher trend-radar sur le front du monolithe

- Statut : **reporté / hors gel prototype** (2026-12-06) — proxies #42 + caches Resultat/IA livrés ; branchement live trend-radar sur Render non fait
- Date : 2026-12-02 (mise à jour statut 2026-12-06)
- Amont : [trend-radar](https://github.com/MYCHA-Hetic-Hackathon-Givaudan-2026/trend-radar) `main` `5cf6ad9`
- Écarts de champs : [`alignement-contrat-signaux.md`](./alignement-contrat-signaux.md)
- Semaine 2 : ce plan vient **après** le gel Architecture A (voir plus bas)

Le front du monolithe continue d’appeler `/api`. Express relaie vers Forecastro (`DATA_AI_URL`, port local `8001`). Le navigateur n’appelle pas trend-radar directement.

## Ce que chaque côté sait faire

trend-radar (`uvicorn forecastro.api:app --port 8001`) sert les calculs et la base Forecastro. `CORS_ORIGINES` n’autorise par défaut que `http://localhost:5173` et `http://127.0.0.1:5173`. La maquette et `/ui` lisent surtout des JSON copiés. Seul ASTRA appelle vraiment `POST /astra`, et seulement si `VITE_API_URL` est défini au build.

| Besoin du front actuel    | Aujourd’hui                                                            | Route trend-radar                                                                                                                |
| ------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Globe, 45 signaux, suivis | `GET /api/signaux`, PostgreSQL du monolithe                            | `GET /sujets` puis `GET /resultat/{mot_cle}` — pas de latitude, pas d’id numérique                                               |
| Nouvelle recherche        | `POST /api/prediction` + poll, branche `feature/42-proxies-forecastro` | `POST /prediction` puis `GET /forecast/{id}`                                                                                     |
| ASTRA                     | `POST /api/agent/message`, Ollama, table `signaux`                     | `POST /astra` : `{question, sujet_ouvert?}` → `reponse`, `propositions`, `actions`, `verifie`. Lit `ASTRA_DATABASE_URL`          |
| Brief                     | Texte fabriqué dans le navigateur, 5 publics                           | `POST /brief` : `managers`, `commerciaux`, `creatifs`. `laboratoires` et `supply` répondent 501. Le sujet doit déjà être en base |

`prediction.score` est un score Ridge. La maquette trend-radar s’en sert comme taille de point (`abs(score)`). On ne le convertit pas en `confiance_pct`.

## Possibilités

|     | Idée                                                            | Effort                                                                                                   | Pour la démo                                                        |
| --- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 1   | **Proxy Express** (`DATA_AI_URL`) — le front ne voit que `/api` | Déjà commencé (#42). ASTRA et brief = deux ajouts courts                                                 | Choix retenu. Pas de CORS. Le contrat reste dans `openapi.yaml`     |
| 2   | Le navigateur appelle le port 8001 via `VITE_API_URL`           | Court, mais il faut publier trend-radar et élargir `CORS_ORIGINES` à l’URL Render                        | Deux origines, URL Data visible                                     |
| 3   | Remplacer le front par la maquette trend-radar                  | Moyen, et on perd suivis, thème et les 45 signaux                                                        | Le globe de la maquette a 3 JSON figés. Le brief y est encore local |
| 4   | Copier les JSON `GET /resultat` dans le front                   | Très court                                                                                               | Rien n’est en direct. C’est ce que fait la maquette pour le globe   |
| 5   | Afficher `/ui` de trend-radar à côté                            | Très court                                                                                               | Une autre interface                                                 |
| 6   | Peupler le globe avec `/sujets` + `/resultat`                   | Élevé : position = centre du pays `veille.kpis.google_trends.region_top`, suivis plus liés à `signal_id` | Ticket d’adaptateur à part. La base peut être vide                  |

## Plan d’implémentation

**0. Rendre trend-radar joignable.** Lancer l’API avec `DATABASE_URL` et `ASTRA_DATABASE_URL` (projet Neon Forecastro, séparé du monolithe, adresses directes). En local : `DATA_AI_URL=http://127.0.0.1:8001` dans `api/.env`. Sur Render : la même variable vers l’URL publique de trend-radar. Le monolithe ne reçoit pas les URL Postgres Forecastro. Vérifier `GET /api/data/health` → `{status, modele, en_cours}`.

**1. Livrer #42.** « Nouvelle recherche » lance une prédiction et affiche le libellé `buzz` ou `tendance`. Le globe ne bouge pas. Sans `DATA_AI_URL`, la route répond 503 et le seed continue de s’afficher.

**2. ASTRA réel, sans toucher au globe.** Ajouter `POST /api/astra` dans `openapi.yaml` et le proxy. Le panneau ouvert par « Nouvelle recherche » envoie `{question, sujet_ouvert}` et affiche `reponse`, les `propositions` en boutons, et `actions: {type: ouvrir, sujet}` comme ouverture de `GET /api/resultat/{sujet}`. `POST /api/agent/message` reste le chat des signaux du seed.

**3. Brief réel, sur un sujet Forecastro.** Ajouter `POST /api/brief`. Correspondance : Commerciaux → `commerciaux`, Managers → `managers`, Créatifs → `creatifs`. Supply et Laboratoires restent le texte local, ou affichent le 501. On n’appelle `/brief` qu’avec un `mot_cle` déjà prédit.

**4. Globe, plus tard et à part.** Lire `/sujets`, puis chaque `/resultat`. Placer le point sur le pays du `region_top`, taille = valeur absolue du score Ridge. Nouveau modèle de suivi, clé `mot_cle`.

## Accord avec le plan semaine 2

Le plan semaine 2 (issues #44–#48, Architecture A) porte sur le monolithe : image Docker, Render + Neon du monolithe, cache IA de démo (#46), recette (#47), ADR et tag `m3` (#48). L’API Data sur Render y est reportée.

| Étape semaine 2                               | Rapport avec ce branchement                                                                                                                                                            |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #44 Docker, #45 Render + Neon monolithe       | Déjà le socle. Le lien public Render est en place. `DATABASE_URL` Render = Neon **monolithe**, pas Forecastro                                                                          |
| #46 Cache IA, périmètre `minimal_globe_astra` | Le globe et ASTRA de démo restent sur le seed et `/api/agent/message`, y compris sans `DATA_AI_URL`. Les étapes 2 et 3 de ce document (vrai `/astra`, vrai `/brief`) sortent de ce gel |
| #47 Recette, #48 ADR                          | Se font sur l’app telle qu’elle est en ligne. Elles n’attendent pas trend-radar                                                                                                        |
| Data sur Render                               | C’est l’étape 0 ci-dessus, explicitement hors semaine 2                                                                                                                                |

Ce plan ne contredit pas la semaine 2. Les étapes 0 et 1 préparent le branchement sans remplacer la démo gelée. Les étapes 2 à 4 viennent après #46–#48, ou dans un ticket séparé si on décide de les avancer.
