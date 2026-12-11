# LEGAL.md — cadre juridique et audit (fan-made, gratuit, non affilié)

> Informations générales, pas un avis d'avocat. Projet gratuit, non commercial, sans publicité ni achat intégré.
> Mention : « fan-made, non affilié ». Distribution privée par défaut ; toute diffusion publique exige un audit complet, une
> marque entièrement originale et une relecture par une personne compétente.

## 1. Mécaniques : règles libres, noms originaux
| Terme officiel (interdit dans le build) | Équivalent original du jeu |
|---|---|
| Méga-Évolution | **Ascendance** (`gemme_ascendance`) |
| Capacité Z | **Frappe Héritage** (`relique_heritage_<type>`) |
| Dynamax | **Forme Titanesque** (`bracelet_titan`) |
| Poké Ball / Super Ball … | **Sphère / Super Sphère** + 24 balls à noms régionaux (Savane Ball, Zen Ball, Rune Ball…) |
| Pokédex | **Lyrodex** |
| Pokémon | « créatures » / « monstres » (le nom de fichier `data/pokemon.json` est un nom interne imposé par la spec, jamais affiché) |
| Carte de région | **Carte des Quatre Continents** |

Aucun nom d'espèce, sprite, modèle, cri, musique, animation ou texte officiel n'est utilisé. Les 89 espèces, 142 capacités,
39 types et 32 arènes sont issus de `Cartes_regions_Pokemon_modifiees.txt` (texte de l'auteur) ou inventés ; les noms
« à consonance officielle » du document (Rattatac, Girafarig…) ont été remplacés par des noms originaux (Rattamba, Girafonie…).

## 2. Audit automatique
`node tests/legal_scan.mjs` (inclus dans `tests/run_all.sh`) parcourt `src/`, `data/` et `public/` et échoue si un terme déposé
ou un nom officiel apparaît (regex : marques, Méga-Évolution, Dynamax, Capacité Z, noms d'espèces connus, éditeurs).

## 3. Assets et licences (registre)
- Tous les modèles 3D sont **procéduraux et originaux** (code, `src/components/three/*`) — voir `data/models.json`.
- Aucune texture ni audio externe n'est embarqué. Si des GLB CC0 (Kenney, Quaternius, KayKit) sont ajoutés dans `public/models/`,
  chaque fichier doit être déclaré dans `data/models.json` avec source, auteur et licence.
- Dépendances logicielles : Next.js, React, Three.js, react-three-fiber, drei, postprocessing, zustand, drizzle-orm (licences MIT).
- Lyra (NVIDIA) : code Apache-2.0, poids sous NVIDIA Open Model License — voir `LYRA_INTEGRATION.md`.

## 4. Checklist avant toute diffusion publique
- [ ] `bash tests/run_all.sh` passe (dont `LEGAL OK`).
- [ ] Nom du jeu, logo et titre définitifs entièrement originaux.
- [ ] Registre `data/models.json` à jour (source + licence par asset tiers).
- [ ] Relecture par une personne compétente en propriété intellectuelle.
