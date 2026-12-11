# PROGRESS.md

| Phase | État | Preuve |
|---|---|---|
| P0 — Socle (types, matrice, schémas, sauvegarde) | ✅ | `node tests/p0_types.mjs` → `P0 OK` |
| P1 — Combat + 7 boosts | ✅ | `tests/p1_battle.ts` → `BATTLE OK` ; `tests/p1_boosts.ts` → `BOOSTS OK` |
| P1.5 — Monde 3D (toon, caméra, régions) | ✅ | `tests/p15_world.ts` → `WORLD OK` (4 régions, accessibilité de tous les PNJ) |
| P2 — Overworld (soin, boutique, sac, équipe, Lyrodex, carte, sauvegarde) | ✅ | `tests/p2_overworld.ts` → `OVERWORLD OK` |
| P3 — Tranche Afikala jusqu'au badge Rythme + Masqu'Éveil | ✅ | `tests/p3_slice.ts` → `AFIKALA_SLICE OK` |
| P4 — Afikala complet | 🟡 | 8 arènes + chef Sekhmet jouables dans l'ordre au portail du Stade, traversée déblocable ; **Ligue du Kilimanjaro non implémentée**, légendaires non obtenables en scénario |
| P5 — Régions 2 à 4 | 🟡 | données complètes (espèces, 24 balls, arènes, boosts, thèmes visuels propres), village + arène 1…8 + chef jouables ; **pas de scénario dédié** (rival, team, cinématiques) |
| P6 — Polish | ⏳ | audio par carte, énigmes d'arène, équilibrage fin, build desktop : à faire |

## Écarts assumés vs le master
- Godot 4 / GDScript → Next.js / Three.js (contrainte de la plateforme Arena) ; JSON de données réutilisables tels quels.
- Créatures : modèles 3D procéduraux au lieu de billboards 2D (aucun sprite n'est requis ; remplaçables plus tard).
- Mécaniques de type : 8 des 21 sont câblées dans le moteur (`implemente: true` dans `types.json` : Solaire, Sable, Boréal, Industrie, Brume, Chevalerie, Marin, Lumière) ; les autres sont déclarées en données.
- Contradiction du master corrigée : Solaire « résiste à Roche » et « faible à Roche » → résistance retirée.
- Niveaux : Afikala 9→47, Ameritopia 46→67, Ashikawa 68→82, Euroterra 83→97. Le mode bac à sable règle le niveau de l'équipe.
- Audio : non implémenté (aucun asset). Boutique : stock fixe (potions, sphères, balls régionales, cosmétiques).
