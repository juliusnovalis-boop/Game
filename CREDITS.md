# CREDITS — ressources et licences

Projet **Les Monstres des Quatre Continents** : jeu gratuit, non commercial, sans publicité ni achat intégré.
Tous les noms, créatures, régions, mécaniques et textes sont **originaux** ; aucun asset issu des jeux Pokémon / Nintendo / Game Freak / The Pokémon Company.

## Modèles 3D générés (créatures et dresseurs)

| Élément | Source | Licence |
|---|---|---|
| Maillages des 9 modèles (Flambaobab, Caméléolia, Hippotide, Infernobaobab, Junglémorphe, Tsunamphibe, Soleonix, Kofi, Amina) | **Hunyuan3D** (Tencent), généré image → 3D via https://hy3d.dev/ à partir d'illustrations originales créées pour ce projet (`assets_src/`) | **Tencent Hunyuan 3D Community License** — ne s'applique **pas** dans l'Union européenne, le Royaume-Uni et la Corée du Sud ; sortie hors territoire couvert interdite. Ne pas utiliser dans un produit commercial ; autorisation de Tencent au-delà de 1 M d'utilisateurs actifs/mois. Voir `LEGAL.md`. |
| Squelette, poids de peau et clips d'animation (Idle, Walk, Trot, Run, Bite, Death, Jump / Idle_A, Walk_Happy, Jog, Victory, Greeting, Jump_air) | **Mesh2Motion** (https://github.com/Mesh2Motion/mesh2motion-app), exécuté en copie locale | Code **MIT** ; modèles, rigs et animations **CC0** (attribution non requise, citée par courtoisie) |
| Compression des fichiers | gltf-transform (meshopt) | MIT |

Les couleurs affichées ne viennent pas du GLB (Hunyuan ne produit que la forme) : le jeu projette l'illustration d'origine sur le maillage au chargement (`src/assets/models/<id>.color.jpg`, `src/components/three/riggedMesh.ts`).

**Option de remplacement sans restriction territoriale** (prévue, pas encore appliquée) : packs CC0 **KayKit Adventurers** (https://kaylousberg.itch.io/kaykit-adventurers) et **Quaternius**, animations **Mixamo** (https://www.mixamo.com/, royalty-free pour jeu, intégrées au jeu et non redistribuées à l'état brut). Toute pièce issue de ces sources devra être listée ici.

## Reste du jeu

- Code moteur, monde procédural, créatures procédurales, interface, audio synthétisé : écrits pour ce projet (voir `ARCHITECTURE.md`).
- Dépendances : React, Three.js, react-three-fiber, drei, postprocessing, zustand (licences MIT / Apache-2.0 / ISC — voir `package-lock.json`).
- Données de jeu : `data/*.json`, générées par `scripts/gen-data.mjs` et `scripts/gen-world.mjs` (œuvres originales du projet).

## Règles de diffusion

1. Ne pas diffuser la version qui embarque les modèles Hunyuan vers l'Union européenne, le Royaume-Uni ou la Corée du Sud ; utiliser pour cela l'option « Modèles 3D générés » désactivée (`data/models.json → reglages.utiliserModelesGeneres: false`, ou le menu Système) qui retombe sur les modèles procéduraux.
2. `LEGAL.md` liste les termes interdits et les restrictions ; `tests/legal_scan.mjs` et `tests/p8_models.ts` les vérifient à chaque build.
