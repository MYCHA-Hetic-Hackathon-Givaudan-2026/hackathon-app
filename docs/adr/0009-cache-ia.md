# 0009. Servir la démo IA depuis un cache JSON versionné

- **Statut** : Acceptée
- **Date** : 2026-12-02
- **Décideurs** : Tech Lead (Yann N'DA)

## Contexte

En production le monolithe n’a pas de `DATA_AI_URL`, et Ollama n’est pas joignable depuis Render. Le jury doit pourtant voir des réponses, et savoir lesquelles sont figées. Une erreur 502 brute n’est pas une réponse de démo.

Le choix a été tranché dans le lot #46, avant cette rédaction. Le fichier et le contrat sont sur `main` depuis la pull request #55.

## Options

### Option 1 — Fichier JSON versionné (retenue)

`api/data/ai-cache.json` est dans git et copié dans l’image Docker. La clé d’une entrée est `sha256(normalise(kind + ":" + input) + "|" + model + "|" + prompt_version)`. `normalise` applique NFKC, trim, minuscules et espaces repliés, seulement sur `kind:input`.

Le jeu compte 12 entrées, générées par `npm run ai-cache:fill` (le modèle configuré, pas une rédaction à la main) : 7 messages ASTRA et 5 veilles (Maritozzo, Monoï oil, Thekua, Polianthes tuberosa, Halawet el jibn). `prompt_version` vaut `1`. Le modèle du fichier est `qwen2.5:0.5b`.

### Option 2 — Appeler un fournisseur payant depuis Render

Réponses fraîches, clé à poser, quota et latence. Écartée pour le gel : le jury ne doit pas dépendre d’un compte externe.

### Option 3 — Textes écrits à la main dans le JSON

Contrôle du style, mais le lot interdit d’inventer les phrases. Écartée.

## Décision

Nous retenons l’option 1.

Le cache est lu si `AI_CACHE=force`, si `AI_BASE_URL` ou `AI_MODEL` manque, ou si `NODE_ENV=production` et `DATA_AI_URL` est absent. `AI_CACHE=off` garde l’appel direct. Une `AI_API_KEY` vide ne force pas le cache : Ollama local n’a pas de clé.

Chaque réponse d’assistant ou de veille porte `source` (`cache` ou `direct`), `model` et `generated_at`. Une veille absente du jeu répond 200 avec `persisted: false` et n’insère rien. L’interface montre un bandeau, une modale « À propos » et un badge de source.

## Conséquences

- **Positives** : la démo répond sans modèle en ligne ; l’origine du texte est visible.
- **Négatives, à accepter** : les 12 phrases sont celles de `qwen2.5:0.5b`. Elles se relisent en pull request. Changer le prompt sans bumper `prompt_version` sert d’anciennes réponses.
- **À revoir si** : un modèle est configuré sur Render et la démo doit quitter le jeu figé (`AI_CACHE=off`).
