# Origine des séries Google

`google-series.json` reprend les tableaux `serie` des 3 sujets APX embarqués dans
`Forecastro_v23.html` (export trend-radar). Pas d’édition des valeurs.

Absent du contrat `Resultat` (`additionalProperties: false`) : servi côté front
uniquement pour les sparklines galerie. Les signaux seed sans série utilisent
`demoSerie()` (courbe déterministe, comme la maquette v23).
