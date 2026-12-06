# Backlog — features futures

**Statut (2026-12-06) : figé avec le prototype.** Ne pas rouvrir de tickets depuis ce fichier tant que le gel Architecture A tient. Les cases restantes sont des idées hors périmètre démo, pas un plan engagé.

Fichier libre pour noter ce qui n’est **pas** dans l’app actuelle.  
Pour un travail engagé après dégel : ouvrir une GitHub Issue et lier le numéro ici.

Légende : `[ ]` idée hors gel · `[~]` était en cours · `[x]` fait sur `develop` / `main`

---

## Produit / UX

- [ ] Brancher le **brief métier** sur l’IA (`ask()`) ou un endpoint Data (aujourd’hui générateur client démo — PR #31)
- [ ] Remplacer les dates / sections « démo » du panneau rapport par les champs Data réels quand `DEMO_MODE=0`
- [ ] Parcours **région d’abord** (filtre geo explicite) en plus du globe
- [ ] Export brief PDF / Markdown
- [ ] Onboarding court (3 étapes) pour un manager CMI qui découvre FORECASTRO
- [ ] Accessibilité : focus trap modales, contrastes thème sombre, labels aria globe
- [ ] i18n FR / EN

## Data / API

- [x] Proxies Forecastro 0.2 (`/api/prediction`, `/api/forecast` + poll client, retrait scan/predict) — #42
- [x] Décision confirmée : globe = seed ; pas d’adaptateur `Resultat` → `Signal` sans ticket explicite
- [ ] Adaptateur **`Resultat` → `Signal`** (si un jour le globe quitte le seed ; pas de faux `confiance_pct`)
- [ ] Filtrer `exclu_raison !== null` avant affichage globe
- [ ] Endpoint monolithe « signaux enrichis » (seed ∪ scan) avec politique de merge claire
- [ ] Proxifier `POST /scan/run` / `POST /predict_features` si l’UI ops le demande
- [ ] Health agrégé : monolithe + Data + IA dans `GET /api/health`

## Suivis & veille

- [x] Veille append-only + agent conversationnel — #25 / cache IA #46
- [ ] Suivis **par utilisateur** (auth) au lieu d’une liste globale
- [ ] Notifications (digest mail / in-app) quand un suivi change de profil ou de confiance
- [ ] Historique de confiance dans le temps (sparkline dans le rapport)

## Technique / qualité

- [x] Confirmer ADR **0001 / 0006 / 0007** (statut acceptée) — 2026-11-12
- [x] Proxies Forecastro à jour dans `openapi.yaml` (retrait scan/tendances legacy) — #42
- [ ] Tests API (health, signaux, suivis) + smoke Playwright landing → explorer → rapport
- [ ] Storybook ou page `/lab` pour tokens / composants shell
- [ ] Budget perf canvas (FPS zoom ×8, machines faibles)
- [ ] CI : lint OpenAPI (Redocly) sur `openapi.yaml` + `docs/data/openapi.yaml`
- [x] Documentation déploiement Render + Neon — `docs/deploy-render-neon.md`, ADR 0008

## Hors produit (ne pas glisser dans le monolithe sans ADR)

- [ ] CRM / catalogue SKU Givaudan
- [ ] Outil de formulation pour créateurs
- [ ] App mobile native
- [ ] Scraping / social listening (appartient à Data)

---

## Idées libres

_Ajoute ici ce qui émerge en démo ou en atelier :_

-
-
-
