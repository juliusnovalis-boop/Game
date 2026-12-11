# ARCHITECTURE.md

Correspondance entre l'arborescence du master (§2.1, Godot) et cette implémentation web.

| Master (Godot) | Ici (Next.js / Three.js) |
|---|---|
| `data/types.json`, `typechart.generated.json`, `moves.json`, `pokemon.json`, `gyms.json` | idem, **générés** par `scripts/gen-data.mjs` |
| `data/world.json`, `items.json`, `accessories.json`, `boosts.json`, `trainers.json`, `dialogues.json`, `models.json` | idem, écrits à la main dans `data/` |
| `scripts/core/*` (save, party, inventory, pokedex, flags) | `src/game/store.ts` (zustand) + `src/app/api/save` (PostgreSQL via Drizzle) |
| `scripts/battle/*` (engine, types, boosts, capture, ai) | `src/game/engine.ts` (+ `data.ts` pour la matrice) |
| `scripts/world/*` (player, camera, map_loader, encounters) | `src/game/world.ts` (terrain, zones, collisions) + `src/components/three/World.tsx` |
| scènes `world/`, `battle/`, `ui/` | `src/components/three/*` (World, BattleScene, StarterScene) et `src/components/ui/*` |
| flags de scénario / dialogues | `src/game/story.ts` + `data/dialogues.json` |
| `tests/*.gd` | `tests/*.ts|mjs` (lancés avec `npx tsx` / `node`) |
| shader toon + contour | `src/components/three/toon.tsx` (MeshToonMaterial + coque inversée) |
| billboards 2D de créatures | créatures **3D procédurales** (`designs.ts`, `CreatureModel.tsx`) : aucun sprite requis |

## Flux de données
1. `scripts/gen-data.mjs` → JSON (types, matrice, capacités, espèces, arènes), validés par `tests/p0_types.mjs`.
2. `src/game/data.ts` charge les JSON et construit `Species` (design procédural par archétype + palette), `MOVES`, `ITEMS`, `BOOSTS`, `WORLD`.
3. `src/game/world.ts` : `configureWorld(region)` règle graine de bruit, palette, tables de rencontres ; `store.travel()` rebâtit le monde (`worldVersion`).
4. `src/game/engine.ts` : combat pur (sans React), rejoué par l'UI événement par événement (`BattleUI.tsx`) ; `battleView.ts` pilote les animations 3D.
5. `src/game/story.ts` : PNJ, scénario Afikala, arènes dans l'ordre, chef de team, déblocage des traversées.
6. Persistance : table `trainers` (`state` JSONB, version 2) et `hall_of_fame`.

## Équipes « auto »
`gyms.json` référence `auto:<type>` pour les arènes des régions 2 à 4 ; `resolveTeam()` choisit une espèce du bon type (de préférence de la région).

## Tests
`bash tests/run_all.sh` : régénération des données → `P0 OK` → `LEGAL OK` → `WORLD OK` → `BATTLE OK` → `BOOSTS OK` → `OVERWORLD OK` → `AFIKALA_SLICE OK`.

## Version « jeu complet » (racine du projet)
Le jeu vit à la racine (`src/`, `data/`, `scripts/`, `tests/`) ; `poke-repo/` conserve l'implémentation d'origine inchangée et `spec/` les documents de conception.

| Ajout | Fichiers |
|---|---|
| Scénario des 4 régions (rivaux, sbires, admins, chefs, Ligues, légendaires) | `data/campaign.json` + `src/game/story.ts` (moteur générique) |
| Mécaniques des 21 types | `src/game/engine.ts` (effets d'entrée, priorités, fin de tour) ; `data/types.json` (`implemente: true`) |
| Énigmes d'arène | `src/game/puzzles.ts` (logique pure) + `src/components/ui/PuzzleOverlay.tsx` |
| Audio synthétisé (musique, effets, cris) | `src/game/audio.ts` + `src/components/AudioManager.tsx` + `src/components/ui/Options.tsx` |
| Manette et navigation de menus | `src/game/input.ts` |
| Sauvegarde / Panthéon locaux | `src/game/persistence.ts` (localStorage, aucun serveur) |
| Tests | `tests/p4_campaign.ts` (`CAMPAIGN OK`), `tests/p5_mechanics.ts` (`MECHANICS OK`) |

| Modèles 3D générés et animés (créatures, dresseurs) | `data/models.json` + `src/game/models.ts` (registre) + `src/components/three/riggedMesh.ts` / `RiggedModel.tsx` (clone du squelette, couleurs projetées, animations) ; pipeline : `scripts/rig/` ; test : `tests/p8_models.ts` |
