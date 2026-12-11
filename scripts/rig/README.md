# Pipeline des modèles 3D animés (image → Hunyuan3D → Mesh2Motion → jeu)

Sert à ajouter une créature ou un dresseur animé. Tout est tracé dans `data/models.json` ; le test `tests/p8_models.ts` l'audite.

1. **Image originale** sur fond blanc (créature de profil, regard à gauche ; dresseur de trois-quarts) → `assets_src/<id>.png`.
2. **Maillage 40K faces** : l'envoyer sur https://hy3d.dev (réglage « 40K ») et télécharger le GLB → `assets_src/hunyuan/<id>.glb`.
   Une génération à la fois (les conditions du site interdisent le traitement en masse).
3. Déclarer l'entrée dans `data/models.json` (`id`, `espece` ou `dresseur`, `fichier`, `image`, `source`, `licence`, `auteur`, `date`).
4. `node scripts/rig/bake-colors.mjs <id>` : orientation (silhouette IoU) + champ de couleur `src/assets/models/<id>.color.jpg`.
5. **Mesh2Motion en local** (code MIT, animations CC0) : `git clone https://github.com/Mesh2Motion/mesh2motion-app`, `npm install`, puis y exposer le moteur
   (`(window as any).__m2m = app.mesh2motion_engine` dans `src/CustomModelUploadBootstrap.ts`) et lancer `npx vite --port 5174`.
   Les gabarits d'os (`template-human.json`, `template-fox.json`) se lisent avec le sonde fournie (positions monde des os après « Edit Skeleton »).
6. `node scripts/rig/fit.mjs <id> <human|quad>` : mesure le lacet, les pieds, le dos, la tête, les mains…, met le maillage à l'échelle pour que
   **son bassin tombe sur celui du gabarit** (Mesh2Motion ne garde que cette position animée), écrit `<id>.prepped.glb` + `<id>.bones.json`.
7. `node scripts/rig/drive-mesh2motion.mjs <id> <Human|Fox> export` : charge le maillage, place chaque os, lie la peau, coche les animations, exporte `<id>.rigged.glb`.
   (chemins de travail `/tmp/gen/work`, serveur `127.0.0.1:5174`, Playwright à installer hors du projet).
8. `node scripts/rig/optimize.mjs <id>.rigged.glb src/assets/models/<id>.glb` : compression meshopt (≈ 1,4 Mo → 0,3 Mo).
9. `npx tsx tests/p8_models.ts`.

Limites connues : le calage est heuristique (voir les artefacts d'étirement près des bras) ; le squelette « renard » sert à tous les quadrupèdes.
