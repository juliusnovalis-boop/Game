// Prépare un modèle animé (GLB rigué par Mesh2Motion) pour le rendu toon du jeu :
//  - clone du squelette (SkeletonUtils) pour que chaque instance s'anime indépendamment ;
//  - facettes plates, une couleur par triangle projetée depuis l'illustration d'origine (champ de couleur *.color.jpg) ;
//  - mise à l'échelle à la taille de jeu, pieds au sol, centré.
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { GeneratedModel } from "@/game/models";
import { getGradientMap } from "./toon";

export interface RiggedInstance {
  root: THREE.Object3D;
  /** Échelle à appliquer au conteneur (le squelette et le maillage se mettent à l'échelle ensemble). */
  scale: number;
  offset: THREE.Vector3;
  bones: Map<string, THREE.Bone>;
  clips: THREE.AnimationClip[];
}

// sRGB → linéaire : les couleurs de sommet sont lues comme linéaires par le shader.
const LIN = Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
});

const fieldCache = new Map<string, Uint8ClampedArray>();
export function colorFieldOf(url: string, img: HTMLImageElement): Uint8ClampedArray {
  let f = fieldCache.get(url);
  if (!f) {
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    f = g.getImageData(0, 0, img.width, img.height).data;
    fieldCache.set(url, f);
  }
  return f;
}

const material = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: null });

export function buildRigged(model: GeneratedModel, scene: THREE.Object3D, clips: THREE.AnimationClip[], field: Uint8ClampedArray, fieldSize: number, height: number): RiggedInstance {
  const root = cloneSkinned(scene);
  let skinned: THREE.SkinnedMesh | null = null;
  const bones = new Map<string, THREE.Bone>();
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && !skinned) skinned = o as THREE.SkinnedMesh;
    if ((o as THREE.Bone).isBone) bones.set(o.name, o as THREE.Bone);
  });
  if (!skinned) throw new Error(`Modèle ${model.id} sans maillage animé`);
  const sk = skinned as THREE.SkinnedMesh;
  root.updateMatrixWorld(true);

  const src = sk.geometry;
  const geometry = src.index ? src.toNonIndexed() : src.clone();
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const n = pos.count;

  // Repère de l'image : on annule la rotation appliquée au maillage d'origine, puis on normalise sur la boîte englobante.
  const c = Math.cos(-model.rotY);
  const s = Math.sin(-model.rotY);
  const ox = new Float32Array(n);
  const oy = new Float32Array(n);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const xo = x * c + z * s;
    ox[i] = xo;
    oy[i] = y;
    if (xo < minX) minX = xo;
    if (xo > maxX) maxX = xo;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x < bx0) bx0 = x;
    if (x > bx1) bx1 = x;
    if (z < bz0) bz0 = z;
    if (z > bz1) bz1 = z;
  }
  const colors = new Float32Array(n * 3);
  const last = fieldSize - 1;
  for (let t = 0; t < n; t += 3) {
    const xo = (ox[t] + ox[t + 1] + ox[t + 2]) / 3;
    const yo = (oy[t] + oy[t + 1] + oy[t + 2]) / 3;
    let u = (xo - minX) / (maxX - minX || 1);
    if (model.flip) u = 1 - u;
    const v = 1 - (yo - minY) / (maxY - minY || 1);
    const px = Math.max(0, Math.min(last, Math.round(u * last)));
    const py = Math.max(0, Math.min(last, Math.round(v * last)));
    const o = (py * fieldSize + px) * 4;
    const r = LIN[field[o]], g = LIN[field[o + 1]], b = LIN[field[o + 2]];
    for (let k = 0; k < 3; k++) {
      colors[(t + k) * 3] = r;
      colors[(t + k) * 3 + 1] = g;
      colors[(t + k) * 3 + 2] = b;
    }
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  sk.geometry = geometry;
  const mat = material.clone();
  mat.gradientMap = getGradientMap();
  sk.material = mat;
  sk.name = model.id; // étiquette pour l'audit (comptage et mesure par modèle)
  sk.frustumCulled = false; // l'animation déplace le maillage hors de sa boîte au repos
  sk.castShadow = false;

  const h = maxY - minY || 1;
  const k = height / h;
  return { root, scale: k, offset: new THREE.Vector3(-((bx0 + bx1) / 2) * k, -minY * k, -((bz0 + bz1) / 2) * k), bones, clips };
}

export type Gait = "idle" | "walk" | "run";
/** Repère un clip par son nom (Idle_A, Walk_Happy, Jog, Trot…). */
export function pickClip(clips: THREE.AnimationClip[], gait: Gait): THREE.AnimationClip | undefined {
  const by = (re: RegExp) => clips.find((c) => re.test(c.name));
  if (gait === "idle") return by(/^idle/i) ?? clips[0];
  if (gait === "walk") return by(/^walk/i) ?? by(/^trot/i) ?? by(/^(run|jog)/i) ?? by(/^idle/i);
  return by(/^(run|jog)/i) ?? by(/^trot/i) ?? by(/^walk/i) ?? by(/^idle/i);
}
