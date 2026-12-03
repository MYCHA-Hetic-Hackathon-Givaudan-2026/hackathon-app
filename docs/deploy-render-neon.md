# Déploiement Render + Neon (Architecture A)

Checklist opérationnelle du lot [#45](https://github.com/MYCHA-Hetic-Hackathon-Givaudan-2026/hackathon-app/issues/45).  
Décision formalisée ensuite dans `docs/adr/0008-deploiement.md` (#48).

Prérequis : image Docker sur `main` (PR [#50](https://github.com/MYCHA-Hetic-Hackathon-Givaudan-2026/hackathon-app/pull/50) / #44 fusionnée dans `develop`, puis `develop` → `main`).

## 1. Neon (PostgreSQL Free, UE)

Projet déjà lié via le CLI (`neon init` / `neon.ts` / `.neon`, ignoré par git) :

- Org / projet : voir `.neon` local (ne pas committer).
- Branche : `production`
- Secrets locaux : `.env.local` (`DATABASE_URL` pooled pour l’API, `DATABASE_URL_UNPOOLED` pour `npm run db:ensure`)

```bash
neon deploy          # applique neon.ts et rafraîchit .env.local
npm run db:ensure    # utilise DATABASE_URL_UNPOOLED (direct, pas -pooler)
```

Attendu : application de `db/init/001` → `005` (ou « schéma et données à jour » si déjà fait).

Vérifier (sans coller le secret dans un ticket) :

```bash
# L'API lit .env.local (DATABASE_URL pooled)
npm run build
# puis démarrer l'API et :
curl -s localhost:3000/api/health
curl -s 'localhost:3000/api/signaux?limit=1' | head -c 200
```

## 2. Render (Web Service Free, Docker)

1. [dashboard.render.com](https://dashboard.render.com) → New → Web Service → brancher le dépôt `hackathon-app`.
2. Réglages :
   - **Branch :** `main`
   - **Runtime :** Docker
   - **Dockerfile path :** `./Dockerfile`
   - **Region :** Frankfurt (alignée Neon si possible)
   - **Instance :** Free
3. Environment :
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = la même URL Neon (secret, jamais dans git)
4. Health check path : `/api/health` (déjà dans `render.yaml` si Blueprint).
5. Deploy. Premier build ~ quelques minutes ; Free se met en veille après ~15 min.

Alternative Blueprint : New → Blueprint → `render.yaml` à la racine, puis renseigner `DATABASE_URL` dans la console.

## 3. Git : ce qui tourne = `main`

```bash
# Après CI verte sur develop (Docker #50 + ce lot #45)
# Ouvrir une PR develop → main (merge commit), pas de push direct.
```

Render redéploie à chaque push sur `main`.

## 4. Vérifications

```bash
curl -s https://<app>.onrender.com/api/health
# → {"status":"ok","db":"PostgreSQL …"}
```

Puis ouvrir `https://<app>.onrender.com/` (globe). Cold start Free ≈ 1 minute.

## 5. Lien public

1. Coller l’URL `https://` dans la **feuille des groupes**.
2. Mettre la même URL en tête du `README.md` (section Lien public).

## 6. Rappel jusqu’au 31 décembre 2026

Ouvrir le lien public une fois par semaine, pour limiter la surprise du cold start le jour J. Dates restantes après la recette du 2 décembre : 9, 16, 23 et 30 décembre. Le 30 décembre est le dernier contrôle avant l’échéance. Liste à cocher : issue [#58](https://github.com/MYCHA-Hetic-Hackathon-Givaudan-2026/hackathon-app/issues/58).

## Hors périmètre de ce lot

Cache IA / bandeau démo (#46). ADR 0008 rédaction finale (#48).
