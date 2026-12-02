# Origine des Resultat en cache

Copie octet pour octet (aucune édition) des fichiers de `exemples/` du dépôt
trend-radar, commit `69f8801735823447137fe4a4117788ca05829d8b` (branche `main`).

| Fichier                   | SHA-256                                                            |
| ------------------------- | ------------------------------------------------------------------ |
| `banana_bread_latte.json` | `0256e880ea952a851cc809ab53315725af5d1eed827a489eb27a8f6a428726b5` |
| `blanket_dumplings.json`  | `82545e0f743ebdbcdb907ff88d6b6f375c31cc3a5ac80b018dd56524e4b91bc5` |
| `dot_cake.json`           | `4322c4259e702a662a6c2fa8485cca60049247a321ca98bbaf97035e28bcffa0` |

Chaque fichier a été validé contre `components.schemas.Resultat` de
`docs/data/openapi.yaml` avant d'être embarqué. Le dossier est exclu de
Prettier (`.prettierignore`) pour que la copie reste fidèle.

Pour ajouter un sujet : copier le JSON tel quel, le valider, mettre à jour ce
tableau. La clé de cache est `normalise(sujet)` (voir `api/src/resultat-cache.ts`).
