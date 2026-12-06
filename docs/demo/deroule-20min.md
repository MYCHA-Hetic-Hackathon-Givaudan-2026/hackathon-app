# Déroulé — passage jury (état live)

Lien : [https://hackathon-app-o1ly.onrender.com](https://hackathon-app-o1ly.onrender.com)

Réveiller Render **10 minutes avant** (ouvrir le lien, attendre la carte). Plan B : vidéo enregistrée sur cette même URL si cold start ou réseau.

Commit de référence live (2026-12-03) : release Explorer polish `#76` / `#75` sur `main`.

---

## Recette live (2026-12-03)

Vérifié sur le lien public :

- `GET /api/health` → 200, PostgreSQL 18.7 (Neon).
- `GET /api/signaux` → 200, **45** signaux (seed SQL du monolithe).
- `GET /api/sujets` → 200, **3** sujets, en-tête `X-Resultat-Source: cache`  
  (`banana bread latte`, `blanket dumplings`, `dot cake`).
- `GET /api/resultat/{mot_cle}` (ex. `dot cake`) → 200, `X-Resultat-Source: cache`.
- ASTRA « Pourquoi Thekua est classé buzz ? » → `source: cache`, modèle `qwen2.5:0.5b`.
- Question hors jeu → message de démo + suggestions cliquables, pas de 502.

Sans `DATA_AI_URL` : pas d’appel live à trend-radar ; Resultat et ASTRA/veilles viennent des caches versionnés.

---

## Script oral 5–7 min (phrases exactes)

*Tempo cible : ~6 min. Ne pas lire les titres à voix haute. Cliquer pendant que tu parles.*

### 0:00 — Ouverture (30 s)

« Bonjour. On présente **Forecastro**, le monolithe TrendRadar du groupe MYCHA.  
Le lien public tourne maintenant : Docker sur Render, base Neon.  
En trente secondes : une carte de signaux alimentaires, une fiche produit alimentée par Forecastro, et un assistant — **ASTRA** — qui répond même sans modèle branché en production. »

*Action : page d’accueil → Explorer.*

### 0:30 — Produit / Explorer (1 min 30)

« L’Explorer ouvre en **carte 2D** par défaut, avec la chaleur Forecastro quand on a un Resultat. On peut basculer vers le globe 3D, mais la lecture jury se fait surtout ici.  

Sous la carte : la **galerie**. Trois sujets portent de vraies données Resultat en cache — banana bread latte, blanket dumplings, dot cake. Le reste du jeu vient du **seed SQL** : quarante-cinq signaux figés, ce n’est pas la base Forecastro.  

Je clique **dot cake**. La fiche montre le label, le score, les régions, la veille agrégée. Le badge indique que la source est le **cache** : on n’invente pas de champs, on sert le JSON versionné. »

*Action : filtres région / buzz-tendance une fois si besoin ; ouvrir une fiche Resultat ; refermer ou laisser ouverte.*

### 2:00 — ASTRA + transparence (2 min)

« ASTRA est en bas à droite. Je pose une question du jeu de démo : *Pourquoi Thekua est classé buzz ?*  

La réponse arrive avec le badge **cache**. Ce n’est pas un modèle appelé depuis Render : c’est `api/data/ai-cache.json`, douze textes générés une fois par `qwen2.5:0.5b`, puis figés dans git.  

Maintenant une question hors jeu : *Que se passe-t-il à Singapour demain ?*  
On n’a pas de 502. On a un message clair et des **suggestions cliquables** du jeu.  

Si on ouvre **À propos** : on dit explicitement ce qui est réel, ce qui est seed, et ce qui est cache versus direct. C’est l’ADR 0009 — honnêteté de démo avant la magie. »

*Action : FAB ASTRA → question Thekua → hors jeu → suggestion → « À propos » → fermer.*

### 4:00 — Arbitrages (1 min)

« Trois coupures qu’on assume.  

Un : le **globe n’est pas Forecastro**. Pas de conversion `Resultat` vers `Signal` dans ce gel ; `prediction.score` n’est pas un `confiance_pct`.  

Deux : **deux Neon** — monolithe sur ce site, Forecastro / trend-radar à part. L’API Data n’est pas hébergée sur Render ; sans `DATA_AI_URL`, `/api/sujets` et `/api/resultat` lisent le cache Resultat, pas un 503.  

Trois : en prod sans modèle, ASTRA et les veilles lisent le cache IA. Une absence de cache, c’est un message, pas une erreur brute. »

### 5:00 — Déploiement & semaine (1 min)

« Packaging : image Docker multi-stage, Express sert le front. Déploiement : merge sur `main`, Render Free Francfort, secret `DATABASE_URL` uniquement dans l’environnement.  

Lots livrés : empaquetage, Render + Neon, cache IA et transparence UI, cache Resultat, Explorer v23 — carte, galerie, fiche, ASTRA. Contrat dans `openapi.yaml`, décisions dans les ADR 0008 et 0009. CI : lint, format, build. »

### 6:00 — Clôture (30–45 s)

« En résumé : un lien public stable pour le jury, une UI Explorer alignée maquette, et une démo IA **lisible** — cache versionné, source affichée, pas de dépendance à une clé le jour J.  
Merci — on prend vos questions. »

*Si question hors gel :* « Ce n’est pas dans le périmètre figé de cette démo ; on le note et on ne promet pas pour aujourd’hui. »

---

## Déroulé clic-à-clic (même ordre que le script)

1. Réveiller l’URL ; attendre carte 2D + galerie.
2. Montrer switch 2D / 3D une fois (revenir en 2D).
3. Galerie : désigner les 3 sujets Resultat (badge / pastille données réelles).
4. Ouvrir **dot cake** (ou banana bread latte) → fiche aside, chaleur, source cache.
5. FAB **ASTRA** → « Pourquoi Thekua est classé buzz ? » → badge **cache**.
6. Hors jeu → « Que se passe-t-il à Singapour demain ? » → suggestions → en cliquer une.
7. **À propos** → seed / cache / direct → fermer.
8. *(Optionnel, 20 s)* Veille sur un suivi **Maritozzo** si le panneau est sous la main : note du jeu enregistrée ; dire qu’une matière hors des 5 veilles figées ne persiste pas.
9. Ne **pas** promettre une recherche Forecastro live (`POST /api/prediction`) sans `DATA_AI_URL`.

### Questions du jeu ASTRA (cache hit)

- Quelle est la tendance la plus sûre ?
- Une tendance liée à l’huile de coco
- Une confiserie sûre à 80 % minimum
- Quels buzz faut-il éviter ?
- Explique pourquoi Maritozzo est une tendance durable
- Pourquoi Thekua est classé buzz ?
- Compare Monoï oil et Polianthes tuberosa

### Veilles figées (cache)

Maritozzo · Monoï oil · Thekua · Polianthes tuberosa · Halawet el jibn

---

## Checklist J−10 min

- [ ] Ouvrir https://hackathon-app-o1ly.onrender.com jusqu’à affichage carte
- [ ] `curl -s localhost` N/A — depuis le laptop : health + un sujet Resultat OK
- [ ] Plan B vidéo prête
- [ ] Onglet GitHub dépôt prêt si on montre le contrat / ADR
- [ ] Ne pas dépendre d’Ollama ni de `DATA_AI_URL` sur Render

---

## Notes jury (à remplir le jour J)

### 2026-12-03

_(questions + réponses données)_
