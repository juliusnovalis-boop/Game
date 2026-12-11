# P4-WORLD — couche géographique (complément au MASTER §2.2 et §8)

Ajoutée après les phases de données, avant l'équilibrage. Source de vérité : `data/world/<région>.json` (généré par `scripts/gen-world.mjs`), vérifié par `tests/p7_world.ts` → `WORLDLAYOUT OK`.

## Schéma `data/world/<région>.json`

- `meta` : région, continent, `depart`, `arrivee` (port de traversée), `bounds`, `silhouette` (≥ 30 points normalisés, tracés depuis de vraies coordonnées lon/lat) et `islands`
- `towns[]` : id, nom, kind (depart/ville/port/oasis/cap/nature/cite/village/ligue), pos {x,z}, biome, gymId?, nurse?, shop?
- `arenas[]` : gymId, town, pos, batiment, sallePuzzle, chef
- `centers[]` : townId, infirmier, assistant
- `routes[]` : id, de, vers, biome, niveau, rencontres, dresseurs, admin?, grunt?
- `hideouts[]` : team, loc, nom, boss, attach, pos, admins
- `sanctuary` : loc, nom, attach, pos

## Table de conformité des 32 lieux d'arènes (document source ↔ jeu)

| Région | N° | Lieu du document | Lieu dans le jeu | Champion | Bâtiment | Position carte (x, z) |
|---|---|---|---|---|---|---|
| afikala | 1 | CITÉ DJEMBÉ | Cité Djembé | BAYO | Hutte-tambour géante | 0.153, 0.323 |
| afikala | 2 | BOURGADE TERMITIA | Bourgade Termitia | NALA | Termitière-cathédrale | 0.285, 0.337 |
| afikala | 3 | VILLE FLUVIANA | Ville Fluviana | MARIAME | Arène flottante sur radeaux | 0.702, 0.538 |
| afikala | 4 | FORÊT DE BAOBABIA | Forêt de Baobabia | KWAME | Plates-formes des canopées | 0.521, 0.510 |
| afikala | 5 | PLATEAU MASAKARA | Plateau Masakara | ZUBERI | Cratère aux plateformes de lave | 0.633, 0.768 |
| afikala | 6 | VILLAGE ESPRITVA | Village Espritva | SANAA | Village des masques mouvants | 0.772, 0.420 |
| afikala | 7 | OASIS MIRAJIN | Oasis Mirajin | TARIQ | Temple de sable | 0.410, 0.170 |
| afikala | 8 | CAP ESPÉRANCE | Cap Espérance | MANDÉLA | Colisée antique | 0.507, 0.983 |
| ameritopia | 1 | VILLAGE MAÏZENA | Village Maïzena | PEPE | Silo-ferme coloré | 0.503, 0.394 |
| ameritopia | 2 | CITÉ AZTÉKIA | Cité Aztékia | IXCHEL | Pyramide à degrés | 0.510, 0.359 |
| ameritopia | 3 | CANYON ROUGE | Canyon Rouge | CLAY | Gorge aux éboulis | 0.424, 0.268 |
| ameritopia | 4 | JUNGLE AMAZONIA | Jungle Amazonia | FLORA | Pont de lianes | 0.796, 0.571 |
| ameritopia | 5 | MÉGAPOLE LIBERTA | Mégapole Liberta | STONE | Usine électrifiée | 0.608, 0.222 |
| ameritopia | 6 | FORÊT D'ÉRABLE | Forêt d'Érable | AUTUMN | Clairière de feuilles rousses | 0.706, 0.188 |
| ameritopia | 7 | MONTAGNES ROCHEUSES | Montagnes Rocheuses | GRIZZWALD | Forge de mine géante | 0.398, 0.154 |
| ameritopia | 8 | GLACIERS DU NORD | Glaciers du Nord | AURORA | Palais de glace | 0.525, 0.040 |
| ashikawa | 1 | ÎLE AUX ÉPICES | Île aux Épices | RAJAN | Marché de braises et d'épices | 0.517, 0.557 |
| ashikawa | 2 | MER INTÉRIEURE | Mer Intérieure | CORALIA | Bassin de koï et plongeoirs | 0.698, 0.355 |
| ashikawa | 3 | PALAIS IMPÉRIAL RYŪGŪ | Palais Impérial Ryūgū | TETSUO | Dojo de forgerons | 0.618, 0.383 |
| ashikawa | 4 | VOLCAN SACRÉ KASAI | Volcan Sacré Kasai | HINATA | Temple de lave et d'horloges | 0.683, 0.371 |
| ashikawa | 5 | MÉGAPOLE NÉOTOKYA | Mégapole Néotokya | CYBER | Rues de néon et hologrammes | 0.740, 0.341 |
| ashikawa | 6 | FORÊT DE BAMBOU PANDAIA | Forêt de Bambou Pandaia | MEI LIN | Dojo de bambous mouvants | 0.507, 0.386 |
| ashikawa | 7 | PAGODE DES SEPT CIEUX | Pagode des Sept Cieux | BODHI | Jardin zen aux illusions | 0.423, 0.392 |
| ashikawa | 8 | STEPPE DU VENT ÉTERNEL | Steppe du Vent Éternel | KHAN | Plateau de cavalerie céleste | 0.501, 0.252 |
| euroterra | 1 | VILLAGE PROVENCIA | Village Provencia | OLIVIA | Oliveraie fortifiée | 0.220, 0.651 |
| euroterra | 2 | PORT MARÍTIMO | Port Marítimo | MARCO | Pont de drakkar amarré | 0.169, 0.699 |
| euroterra | 3 | VILLA TOSCANA | Villa Toscana | BELLA | Atelier de peintres | 0.303, 0.663 |
| euroterra | 4 | COLISÉE ÉTERNEL | Colisée Éternel | GLADIUS | Colisée de chevaliers | 0.323, 0.692 |
| euroterra | 5 | CITÉ INDUSTRIELLE FORGERON | Cité Industrielle Forgeron | VULCAIN | Usine d'horloges géantes | 0.246, 0.475 |
| euroterra | 6 | CATHÉDRALE LUMINIS | Cathédrale Luminis | CÉLESTIA | Nef de vitraux | 0.169, 0.538 |
| euroterra | 7 | FORÊT NOIRE MYSTICA | Forêt Noire Mystica | GRIMM | Sentier de brume et de contes | 0.260, 0.550 |
| euroterra | 8 | FJORDS DU GRAND NORD | Fjords du Grand Nord | BJORN | Drakkar gelé et runes | 0.254, 0.228 |

## Écarts connus entre le document et le master

- **Port Marítimo** : le master (§1.4) en fait le point d'arrivée en Ameritopia ; le document en fait l'arène 2 d'Euroterra. Les deux existent, chacun dans sa région (`ame_port_maritimo` et `eur_port_maritimo`).
- **Fjords du Nord** (arrivée en Euroterra, master §1.4) et **Fjords du Grand Nord** (arène 8, document) sont deux lieux distincts.

## Limites assumées

- Les scènes partagent un gabarit de village (même disposition de camp, laboratoire et portail) ; ce qui change est la graine du terrain, le biome (palette, densité), les bâtiments présents, les sorties (orientées vers la vraie direction des villes voisines) et les PNJ.
- Le bâtiment d'arène est le même modèle 3D par région ; `batiment` et `sallePuzzle` sont décrits en données, l'énigme reste une fenêtre (pas de salle 3D).
- Les silhouettes sont des côtes simplifiées, pas un dessin d'artiste.
