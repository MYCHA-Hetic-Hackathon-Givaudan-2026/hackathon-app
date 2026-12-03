# 0008. Déployer le monolithe sur Render et Neon

- **Statut** : Acceptée
- **Date** : 2026-12-01 (mise en œuvre vérifiée le 2026-12-02)
- **Décideurs** : Tech Lead (Yann N'DA)

## Contexte

La démo jury a besoin d’un lien public HTTPS, sans carte bancaire, jusqu’au 31 décembre 2026. Le monolithe est déjà une image Docker (ADR 0001, lot #44). PostgreSQL 17 reste le moteur (ADR 0007). La base Forecastro est un autre projet Neon : elle ne porte pas le seed du globe.

Le 1er décembre 2026, le choix d’hébergement s’est fait sur des critères ordonnés, pas sur une grille de notes chiffrée. Cette grille n’est pas dans le dépôt. Le tableau ci-dessous reprend les critères réellement utilisés.

| Critère, du plus contraignant au moins | Render Free + Neon Free | Dev container seul | Neon Forecastro pour le monolithe |
| -------------------------------------- | ----------------------- | ------------------ | --------------------------------- |
| 0 € jusqu’au 31 décembre               | oui                     | oui                | oui                               |
| PostgreSQL en UE, TLS                  | oui (`eu-central-1`)    | non                | oui, mais mauvais schéma          |
| Même image Docker que la CI            | oui                     | non                | oui                               |
| Déclenché seulement par `main`         | oui                     | non                | oui                               |
| Secrets hors du dépôt                  | oui                     | oui                | oui                               |

## Options

### Option 1 — Render Free (Francfort) + Neon Free UE (retenue)

Web Service Docker, branche `main`, health check `/api/health`. `DATABASE_URL` pooled et `NODE_ENV=production` vivent dans l’environnement Render.

**Coût accepté** : l’instance Free s’endort. Le premier hit après ~15 minutes attend le réveil.

### Option 2 — Rester dans le dev container

Aucun lien public. Écartée pour le jury.

### Option 3 — Brancher le monolithe sur la base Forecastro

Même région, autre rôle (`forecastro_owner` / `astra_lecture`) et le schéma trend-radar. Le globe lit le seed `signaux`. Écartée pour ne pas mélanger les deux bases.

## Décision

Nous retenons l’option 1.

- **Déclenchement.** Render redéploie à chaque merge sur `main` (`render.yaml`). Pas de push direct : pull request `develop` → `main` en merge commit.
- **Secrets.** `DATABASE_URL` du monolithe uniquement. Les URL Postgres Forecastro ne vont pas sur ce service. Rien de secret dans git.
- **Base.** Neon du monolithe, `sslmode=require`. `npm run db:ensure` applique `db/init/` avec l’URL non poolée. Le seed du globe est celui du monolithe.
- **IA et cache.** Sans `DATA_AI_URL`, la production lit `api/data/ai-cache.json` (ADR 0009). Les routes Data répondent 503. Ce n’est pas un échec du déploiement.
- **Vérification.** `GET /api/health` contient `"status":"ok"`. Le globe s’ouvre. Une question du jeu renvoie `source: cache`, une question inconnue renvoie le message de démo.
- **Rollback.** Une pull request qui annule le merge sur `main`. Pas de force-push. Render reconstruit le commit précédent. Les données Neon restent.

Vérifié le 2026-12-02 sur `https://hackathon-app-o1ly.onrender.com` au commit `904ca63` : health 200 (PostgreSQL 18.7), cache hit et miss conformes, `GET /api/sujets` en 503.

## Conséquences

- **Positives** : un lien public, la même image que la CI, les secrets hors du dépôt.
- **Négatives, à accepter** : cold start Free ; l’API Data n’est pas hébergée dans ce lot.
- **À revoir si** : le jury exige un réveil instantané, ou si trend-radar doit répondre sur le même lien avant la fin décembre.
