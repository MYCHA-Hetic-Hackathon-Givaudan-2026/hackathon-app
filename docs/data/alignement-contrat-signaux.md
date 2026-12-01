# Alignement contrat Data ↔ signaux Forecastro

- Statut : **contrat Data 0.2 documenté** ; proxies monolithe encore sur l’ancienne API
- Date : 2026-12-01
- Sources : [MYCHA trend-radar](https://github.com/MYCHA-Hetic-Hackathon-Givaudan-2026/trend-radar) (`docs/API.md`, `forecastro/api.py`), [`openapi.yaml`](./openapi.yaml), monolithe [`../../openapi.yaml`](../../openapi.yaml)

## Contexte

L’API Data **Forecastro 0.2** (repo `trend-radar`) a remplacé l’ancienne surface `/scan/latest` + `/predict` (Wikipédia / `ScanRow`). Le contrat amont vit dans [`openapi.yaml`](./openapi.yaml) (ex-`openapi.json` obsolète, retiré).

| Rôle                          | Contrat / route                                                                                                                                                 |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Data (amont)                  | [`openapi.yaml`](./openapi.yaml) — `/health`, `/prediction`, `/veille`, `/forecast`, `/forecast/{id}`, `/resultat/{mot_cle}`, `/sujets`, `/ecartes`, `/cycle/*` |
| Proxy monolithe (code actuel) | `GET /api/data/health`, `GET /api/scan/latest`, `POST /api/predict`, `GET /api/scan/status` → **cassés** contre Forecastro 0.2                                  |
| Globe (schéma monolithe)      | `GET /api/signaux` → schéma `Signal` (seed SQL démo)                                                                                                            |

**Règle** : pas de faux scores. On ne mappe pas `prediction.score` (Ridge, signe = classe) vers `confiance_pct` (0–100). On ne renomme pas `tendance` en `durable` sans table d’équivalence explicite. Les KPI de veille Data ne sont pas inventés côté monolithe.

## Routes Data 0.2

| Data (Forecastro)          | Payant | Proxy monolithe aujourd’hui             | Cible proxy (ticket suite)                    |
| -------------------------- | ------ | --------------------------------------- | --------------------------------------------- |
| `GET /health`              | non    | `GET /api/data/health` (schéma partiel) | Garder ; valider `{status, modele, en_cours}` |
| `POST /prediction`         | non    | —                                       | `POST /api/prediction` + poll                 |
| `POST /veille`             | oui    | —                                       | `POST /api/veille` + poll (ou hors démo)      |
| `POST /forecast`           | oui    | —                                       | `POST /api/forecast` + poll                   |
| `GET /forecast/{id}`       | non    | —                                       | `GET /api/forecast/{id}`                      |
| `GET /resultat/{mot_cle}`  | non    | —                                       | `GET /api/resultat/{mot_cle}`                 |
| `GET /sujets`              | non    | —                                       | `GET /api/sujets`                             |
| `GET /ecartes`             | non    | —                                       | optionnel                                     |
| `POST /cycle/lundi\|jeudi` | oui    | —                                       | hors UI démo (ops)                            |
| `GET /scan/latest`         | —      | `GET /api/scan/latest`                  | **retirer** (n’existe plus amont)             |
| `POST /predict`            | —      | `POST /api/predict`                     | **retirer** ou remplacer par `/prediction`    |
| `GET /scan/status`         | —      | `GET /api/scan/status`                  | **retirer**                                   |

`DATA_AI_URL` pointe vers la base Forecastro (ex. `http://127.0.0.1:8001`). Un seul calcul à la fois côté Data (`409`). Les `POST` répondent `202` + `{id, suivi}` ; il faut poller `GET /forecast/{id}`.

## Décision globe : seed vs Data (provisoire)

**Pour la démo gelée : le globe reste sur le seed** (`GET /api/signaux`, 45 lignes SQL, IDs stables pour `suivis`).

Raisons :

1. Forecastro part d’un clone **vide** (`GET /sujets` = []) ; pas de liste géolocalisée prête pour le canvas.
2. `Resultat` n’a pas `lat` / `lon` / `matieres` / `pays` — le marqueur globe et le panneau seed en dépendent.
3. Les suivis monolithe sont des FK `signal_id` ; Data clé sur `mot_cle`.

Data sert le parcours « nouvelle recherche / prédiction » et la veille KPI **à côté** du globe, via de futurs proxies, pas en remplacement immédiat du seed.

## Écarts de schéma : `Signal` ↔ `Resultat`

| `Signal` (monolithe / seed)   | Forecastro `Resultat`                     | Mapping ?                                  |
| ----------------------------- | ----------------------------------------- | ------------------------------------------ |
| `nom`                         | `sujet`                                   | Oui (rename)                               |
| `domaine` / `famille`         | `categorie` (`food` \| `beverage`)        | Partiel — taxonomie différente             |
| `profil` `durable` \| `buzz`  | `prediction.label` `tendance` \| `buzz`   | Oui si on fixe `durable` ↔ `tendance`      |
| `confiance_pct` 50–100        | `prediction.score` (Ridge)                | **Non** — pas une proba ; ne pas convertir |
| `croissance_pct`              | —                                         | Absent                                     |
| `statut_data`                 | —                                         | Absent (écarts → ressource `/ecartes`)     |
| `cc` / `pays` / `lat` / `lon` | — (sauf KPI régions Trends dans `veille`) | Geo seed uniquement                        |
| `ce_qui_plait`                | —                                         | Absent                                     |
| `veille_resume`               | résumé KPI dans `veille.kpis`             | Autre modèle (pas un texte unique)         |
| `matieres[]`                  | —                                         | Absent                                     |
| `decollage` (`YYYYMM`)        | `prediction.t0` (`YYYY-MM`)               | Oui (format)                               |
| `predit_en` / `verifiable_en` | `detecte_le` (+ pas d’équivalent direct)  | Partiel                                    |
| `sources[]`                   | `veille.top_videos` / liens dans KPI      | Autre forme                                |
| id numérique                  | `mot_cle` (+ fichier disque)              | **Pas d’id stable Data**                   |

## Décisions

1. **Contrat Data** = [`docs/data/openapi.yaml`](./openapi.yaml) (Forecastro 0.2). L’ancien `openapi.json` (scan/predict) est retiré.
2. **`openapi.yaml` racine** = contrat monolithe uniquement (ADR 0006). Les routes proxy `/api/scan/*` et `/api/predict` y restent tant que le code Express les expose ; elles sont marquées transitoires.
3. **Globe** = seed jusqu’à ticket d’adaptateur explicite (hors gel si non indispensable à la démo).
4. **Suite** : ticket d’implémentation « proxies Forecastro 0.2 + retrait scan/predict » (pas dans cette PR docs).

## Vérification

```bash
# Contrat Data
# → paths Forecastro 0.2
grep -E '^  /' docs/data/openapi.yaml

# Amont (uvicorn forecastro.api:app --port 8001)
curl -s localhost:8001/health
# → {"status":"ok","modele":true|false,"en_cours":false}

# Proxies monolithe actuels : attendus en échec contre Forecastro 0.2
curl -s localhost:3000/api/scan/latest
```
