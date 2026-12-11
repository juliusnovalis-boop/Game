# Intégrer des décors générés par Lyra dans Lyra Quest

[Lyra](https://github.com/nv-tlabs/lyra) (NVIDIA, ICLR 2026) génère une scène 3D en **Gaussian Splatting (3DGS)** à partir d'une
image ou d'une vidéo (Lyra 1.0), et des mondes 3D explorables (Lyra 2.0). C'est un **outil de création de contenu hors-ligne** :
il nécessite un GPU A100/H100 (~43 Go de VRAM avec offloading) et ne peut pas tourner dans le navigateur ni dans ce projet.

Le jeu lui-même (terrain procédural, cel-shading, ombres, bloom, herbe animée, eau, créatures procédurales) est un moteur
Three.js / React Three Fiber indépendant. Voici comment brancher des scènes Lyra comme décors :

## 1. Générer une scène

```bash
# Dans le dépôt nv-tlabs/lyra (Lyra-1) — voir INSTALL.md pour l'environnement conda et les poids
CUDA_HOME=$CONDA_PREFIX PYTHONPATH=$(pwd) torchrun --nproc_per_node=1 \
  cosmos_predict1/diffusion/inference/gen3c_single_image_sdg.py \
  --checkpoint_dir checkpoints --num_gpus 1 \
  --input_image_path ma_prairie.png \
  --video_save_folder out/prairie --foreground_masking --multi_trajectory
accelerate launch sample.py --config configs/demo/lyra_static.yaml   # produit des 3D Gaussians (.ply)
```

Astuce : générez l'image d'entrée dans le style du jeu (prairie stylisée, falaise, stade…) avec un modèle d'image.

## 2. Convertir et placer le fichier

Copiez le `.ply` (ou `.spz` / `.splat` après conversion) dans `public/lyra/` du projet, par exemple `public/lyra/prairie.ply`.

## 3. L'afficher dans la scène Three.js

Installez un moteur de splats compatible three.js, par exemple [`@sparkjsdev/spark`](https://github.com/sparkjsdev/spark) :

```bash
npm i @sparkjsdev/spark
```

Puis ajoutez un composant dans `src/components/three/` qui charge le splat et l'insère dans `BattleScene` (à la place de `Arena`
pour un combat) ou dans `World` (arrière-plan lointain) :

```tsx
import { SplatMesh } from "@sparkjsdev/spark";
// <primitive object={new SplatMesh({ url: "/lyra/prairie.ply" })} position={[0, 0, -30]} scale={8} />
```

Conseils :
- Garder les splats en **décor d'arrière-plan** (non interactif) : le gameplay, les collisions et les créatures restent
  gérés par le moteur du jeu (`src/game/world.ts`, `CreatureModel.tsx`).
- Les 3DGS ne projettent/reçoivent pas d'ombres : conservez la plateforme de combat du jeu au premier plan.
- Pensez à la licence des poids Lyra (NVIDIA Open Model License) pour toute distribution.
