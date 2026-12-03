# Rétrospective collaboration

Blameless. Faits datés, pas de faute nommée. Trois actions vérifiables.

## Faits

- **2026-12-02.** Le service Render a démarré avec une `DATABASE_URL` qui n’était pas une URL Postgres complète. `node-pg` résout alors l’hôte `base` (`ENOTFOUND base`). Le site est revenu après collage de l’URL pooled du Neon monolithe. Le projet Forecastro est resté à part.
- **2026-12-02.** La CI de la pull request #54 a échoué sur `format:check`. Le conteneur de dev avait Prettier 3.10.1, le lockfile et la CI ont 3.9.10. Le formatage a été refait avec 3.9.10 (`e9188a0`), puis la CI est passée.
- **2026-12-02.** `feature/46-cache-ia-transparence` suivait `origin/develop`. `git pull` s’est arrêté : un commit local, quatre commits déjà sur `develop`. Le rebase a gardé la recherche Forecastro et le badge de cache. La branche a ensuite été poussée sous son propre nom.
- **2026-12-02.** La pull request #56 (`develop` → `main`) a été fermée pour être rouverte à la main. Le merge commit est #57 (`904ca63`).

## Actions

1. Avant un `git pull`, lire `git status -sb`. Une branche de ticket se pousse avec `git push -u origin HEAD:<nom-de-branche>`, pas vers `develop`.
2. Avant une pull request, `npm run format:check` doit correspondre à Prettier **3.9.10** (celui du lockfile et de l’image CI).
3. L’URL Postgres Forecastro ne va pas dans les variables Render du monolithe. Le contrôle est `docs/data/branchement-front.md`.
