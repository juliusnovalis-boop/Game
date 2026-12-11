// Registre des modèles 3D générés et animés (data/models.json → src/assets/models/*.glb + *.color.jpg).
// Chaîne de production : image originale → Hunyuan3D (hy3d.dev, forme seule, 40K faces) → squelette et animations Mesh2Motion
// → le jeu projette l'image de couleur sur le maillage au chargement (voir src/components/three/riggedMesh.ts).
// Règle du master : un modèle absent, désactivé ou en cours de chargement ne casse jamais le jeu —
// la créature / le dresseur procédural prend le relais. Chaque fichier trace sa source et sa licence.
import { useSyncExternalStore } from "react";
import modelsJson from "../../data/models.json";

export interface GeneratedModel {
  id: string;
  url: string;
  colorUrl: string;
  /** Rotation Y (rad) appliquée au maillage d'origine pour qu'il regarde +Z (sert à retrouver le repère de l'image). */
  rotY: number;
  /** Miroir gauche-droite de l'image (silhouette inversée). */
  flip: boolean;
  faces: number;
}

interface Entry {
  id: string;
  espece?: string;
  dresseur?: string;
  fichier?: string;
  couleurs?: string;
  actif?: boolean;
  faces?: number;
  orientation?: number;
  /** Correction de lacet (rad) mesurée au calage du squelette : s'ajoute à l'orientation. */
  lacet?: number;
  calage?: { miroir?: boolean };
}
const cfg = modelsJson as unknown as { reglages?: { utiliserModelesGeneres?: boolean }; modeles: Entry[] };

const files = import.meta.glob("../assets/models/*.{glb,jpg}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const urlOf = (name: string) => {
  const k = Object.keys(files).find((p) => p.endsWith(`/${name}`));
  return k ? files[k] : undefined;
};

export const GENERATED: Record<string, GeneratedModel> = {};
export const GENERATED_TRAINERS: Record<string, GeneratedModel> = {};
for (const m of cfg.modeles) {
  if (!m.fichier || m.actif === false) continue;
  const url = urlOf(m.fichier);
  const colorUrl = m.couleurs ? urlOf(m.couleurs) : undefined;
  if (!url || !colorUrl) continue; // fichier ou image de couleur manquant : repli procédural
  const entry: GeneratedModel = { id: m.id, url, colorUrl, rotY: (m.orientation ?? 0) + (m.lacet ?? 0), flip: m.calage?.miroir ?? false, faces: m.faces ?? 0 };
  if (m.espece) GENERATED[m.espece] = entry;
  else if (m.dresseur) GENERATED_TRAINERS[m.dresseur] = entry;
}
export const allGenerated = () => [...Object.values(GENERATED), ...Object.values(GENERATED_TRAINERS)];

/* Interrupteur joueur : modèles générés (licence à territoire restreint) activés ou non. */
const KEY = "lyra-generated-models";
const listeners = new Set<() => void>();
let enabled = cfg.reglages?.utiliserModelesGeneres !== false;
try {
  const v = localStorage.getItem(KEY);
  if (v !== null) enabled = v === "1";
} catch {
  /* ignore */
}
export const getGeneratedEnabled = () => enabled;
export function setGeneratedEnabled(v: boolean) {
  enabled = v;
  try {
    localStorage.setItem(KEY, v ? "1" : "0");
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}
export const useGeneratedEnabled = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getGeneratedEnabled,
    () => true,
  );
