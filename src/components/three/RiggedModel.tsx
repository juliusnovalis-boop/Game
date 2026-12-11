"use client";

import { Component, useEffect, useMemo, useRef, type MutableRefObject, type ReactNode } from "react";
import { createPortal, useFrame, useLoader } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { ACCESSORIES, getSpecies } from "@/game/data";
import { GENERATED, GENERATED_TRAINERS, allGenerated, type GeneratedModel } from "@/game/models";
import type { CreatureModelProps } from "./CreatureModel";
import { buildRigged, colorFieldOf, pickClip, type Gait } from "./riggedMesh";
import { BlobShadow, Part } from "./toon";

/** Hauteur de jeu d'un dresseur (identique au dresseur procédural : tête à ~1,8). */
export const TRAINER_HEIGHT = 1.8;

// Préchargement différé : n'alourdit pas le démarrage, mais évite l'apparition tardive en jeu.
if (typeof window !== "undefined") {
  setTimeout(() => {
    for (const m of allGenerated()) useGLTF.preload(m.url);
  }, 3000);
}

/** Repli : le modèle procédural coloré, affiché si le GLB ou son image de couleur échoue au chargement. */
class ModelFallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

interface BodyProps {
  model: GeneratedModel;
  height: number;
  walkRef?: MutableRefObject<number>;
  phase?: number;
  shadow?: boolean;
  shadowSize: number;
  cape?: string;
  bracelet?: string;
  boneForAttach?: boolean;
}

function RiggedBody({ model, height, walkRef, phase = 0, shadow = true, shadowSize, cape, bracelet }: BodyProps) {
  const gltf = useGLTF(model.url);
  const img = useLoader(THREE.ImageLoader, model.colorUrl);
  const inst = useMemo(() => {
    const field = colorFieldOf(model.colorUrl, img);
    return buildRigged(model, gltf.scene, gltf.animations, field, img.width, height);
  }, [model, gltf.scene, gltf.animations, img, height]);

  const mixer = useMemo(() => new THREE.AnimationMixer(inst.root), [inst]);
  const actions = useRef<Partial<Record<Gait, THREE.AnimationAction>>>({});
  const current = useRef<Gait | null>(null);

  useEffect(() => {
    const a: Partial<Record<Gait, THREE.AnimationAction>> = {};
    for (const gait of ["idle", "walk", "run"] as Gait[]) {
      const clip = pickClip(inst.clips, gait);
      if (clip) a[gait] = mixer.clipAction(clip);
    }
    actions.current = a;
    a.idle?.reset().play();
    if (a.idle) a.idle.time = (phase * 0.37) % a.idle.getClip().duration;
    current.current = "idle";
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer, inst, phase]);

  useFrame((_, dt) => {
    const walk = walkRef?.current ?? 0;
    const want: Gait = walk > 0.85 && actions.current.run ? "run" : walk > 0.15 ? "walk" : "idle";
    const a = actions.current;
    if (want !== current.current && a[want]) {
      const next = a[want]!;
      const prev = current.current ? a[current.current] : undefined;
      next.reset().play();
      if (prev) prev.crossFadeTo(next, 0.25, false);
      current.current = want;
    }
    const act = current.current ? a[current.current] : undefined;
    if (act) act.timeScale = want === "idle" ? 1 : 0.7 + Math.min(1.2, walk) * 0.6;
    mixer.update(Math.min(dt, 0.05));
  });

  // Cape et bracelet suivent le squelette (attachés aux os), pour ne pas rester figés pendant l'animation
  const spine = inst.bones.get("spine_03") ?? inst.bones.get("spine_2");
  const hand = inst.bones.get("hand_l");
  const k = inst.scale;
  const capeLocal = useMemo(() => {
    if (!spine || !cape) return null;
    inst.root.updateMatrixWorld(true);
    const w = new THREE.Vector3();
    spine.getWorldPosition(w);
    w.z -= 0.26 / k; // un peu derrière le dos
    return spine.worldToLocal(w);
  }, [spine, cape, inst, k]);

  // Pieds : on mesure le pied le plus bas du squelette animé et on relève le modèle s'il passe sous le sol.
  // (Pas l'inverse : pendant la phase de vol de la course, les deux pieds sont en l'air — redescendre les ferait s'enfoncer.)
  const snap = useRef<THREE.Group>(null);
  const feet = useMemo(() => {
    const list: THREE.Bone[] = [];
    for (const [name, bone] of inst.bones) if (/^(ball|.*_foot)(_[lr])?$/.test(name)) list.push(bone);
    if (!list.length) for (const [name, bone] of inst.bones) if (/_foot|ball/.test(name)) list.push(bone);
    return list;
  }, [inst]);
  const restFoot = useRef(0);
  useFrame(() => {
    const g = snap.current;
    if (!g || !feet.length) return;
    inst.root.updateMatrixWorld(true);
    g.updateMatrixWorld(true);
    let min = Infinity;
    const v = new THREE.Vector3();
    for (const bone of feet) {
      bone.getWorldPosition(v);
      g.worldToLocal(v);
      if (v.y < min) min = v.y;
    }
    if (restFoot.current === 0 && Number.isFinite(min)) restFoot.current = min;
    const delta = restFoot.current - min;
    g.position.y = delta > 0.002 ? Math.min(delta, 0.25) : g.position.y * 0.85;
  });

  return (
    <>
      {shadow && <BlobShadow size={shadowSize} />}
      <group scale={k} position={inst.offset}>
        <group ref={snap}>
          <primitive object={inst.root} />
          {cape && spine && capeLocal && createPortal(<Part shape="box" args={[0.4 / k, 0.62 / k, 0.04 / k]} color={cape} position={[capeLocal.x, capeLocal.y, capeLocal.z]} rotation={[0.08, 0, 0]} outlined={0.02} />, spine)}
          {bracelet && hand && createPortal(<Part shape="torus" args={[0.075 / k, 0.025 / k]} color={bracelet} outlined={false} />, hand)}
        </group>
      </group>
    </>
  );
}

/** Créature : mêmes dimensions de jeu que le modèle procédural de l'espèce. */
export function RiggedCreature({ speciesId, walkRef, phase = 0, shadow = true, fallback }: CreatureModelProps & { fallback: ReactNode }) {
  const model = GENERATED[speciesId];
  const d = getSpecies(speciesId).design;
  const baseH = d.legs.len + d.body.h * 0.85 + d.head.y + d.head.r * 1.3;
  return (
    <ModelFallback fallback={fallback}>
      <group scale={d.scale}>
        <RiggedBody model={model} height={baseH} walkRef={walkRef} phase={phase} shadow={shadow} shadowSize={d.body.d * 2.6 + 0.7} />
      </group>
    </ModelFallback>
  );
}

/** Dresseur (kofi / amina). */
export function RiggedTrainer({ id, walkRef, shadow = true, cape, bracelet, fallback }: { id: string; walkRef?: MutableRefObject<number>; shadow?: boolean; cape?: string; bracelet?: string; fallback: ReactNode }) {
  const model = GENERATED_TRAINERS[id];
  // Le bracelet doré d'Amina est déjà dans son modèle (illustration d'origine) : pas de doublon en surcouche.
  const showBracelet = !!bracelet && !(id === "amina" && bracelet === ACCESSORIES.find((a) => a.id === "bracelet_dore")?.couleur);
  return (
    <ModelFallback fallback={fallback}>
      <RiggedBody model={model} height={TRAINER_HEIGHT} walkRef={walkRef} shadow={shadow} shadowSize={1.5} cape={cape} bracelet={showBracelet ? bracelet : undefined} />
    </ModelFallback>
  );
}
