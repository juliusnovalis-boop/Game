# SPEC.md — Les Monstres des Quatre Continents (résumé de la spécification)

Source : `MASTER_IMPLEMENTATION_ARENA.md` et ses annexes. Adaptation : la plateforme Arena produit une application web ;
le moteur Godot 4 du master est remplacé par **Next.js + Three.js (react-three-fiber)**, en conservant le design data-driven.

- **Boucle** : exploration 3D → rencontres → combats au tour par tour → captures/évolutions → badges → arènes → chef de team → traversée.
- **Régions** : Afikala (Afrique), Ameritopia (Amériques), Ashikawa (Asie), Euroterra (Europe) — palette, props, ciel, types
  dominants, boost signature, professeur, rival, team, légendaires et arènes propres (`data/world.json`).
- **Types** : 18 génériques + 20 culturels + Lumière = 39, matrice générée et validée (`data/typechart.generated.json`).
- **Boosts** (7) : Ascendance, Frappe Héritage, Forme Titanesque, Masqu'Éveil, Totem-Spirit, Satori-Yōkai, Bénédiction Runique (`data/boosts.json`).
- **Carte mondiale** : remise à la première interaction au laboratoire, consultable dès l'intro (touche Y) ; traversées ouvertes par
  8 badges + vaincre le chef de team (`travel.openFromStart` ou mode bac à sable pour tout ouvrir).
- **Placeholder** : tout asset manquant devient une primitive ; aucun crash pour un asset absent.
- **Tests headless** : `P0 OK`, `BATTLE OK`, `BOOSTS OK`, `WORLD OK`, `OVERWORLD OK`, `AFIKALA_SLICE OK`, `LEGAL OK`.
