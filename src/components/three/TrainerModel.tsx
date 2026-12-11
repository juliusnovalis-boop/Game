"use client";

import { Suspense, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GENERATED_TRAINERS, useGeneratedEnabled } from "@/game/models";
import { RiggedTrainer } from "./RiggedModel";
import { BlobShadow, Part } from "./toon";

export interface TrainerStyle {
  jacket: string;
  pants: string;
  cap: string;
  skin: string;
  hair: string;
  pack: string;
  trim: string;
}

export const PLAYER_STYLE: TrainerStyle = {
  jacket: "#2f7df0",
  pants: "#2b3350",
  cap: "#f4f0e6",
  skin: "#f2c9a0",
  hair: "#3a2418",
  pack: "#ff9d2e",
  trim: "#ffffff",
};

export const RIVAL_STYLE: TrainerStyle = {
  jacket: "#d6334a",
  pants: "#241f2e",
  cap: "#241f2e",
  skin: "#d9a678",
  hair: "#e8e0d0",
  pack: "#3a3350",
  trim: "#ffd23f",
};

interface TrainerProps {
  style: TrainerStyle;
  walkRef?: MutableRefObject<number>;
  shadow?: boolean;
  cape?: string;
  bracelet?: string;
}

function ProceduralTrainer({ style, walkRef, shadow = true, cape, bracelet }: TrainerProps) {
  const bob = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const walk = walkRef?.current ?? 0;
    const swing = Math.sin(t * 11) * 0.85 * walk;
    if (legL.current) legL.current.rotation.x = swing;
    if (legR.current) legR.current.rotation.x = -swing;
    if (armL.current) armL.current.rotation.x = -swing * 0.9 + Math.sin(t * 1.6) * 0.03;
    if (armR.current) armR.current.rotation.x = swing * 0.9 - Math.sin(t * 1.6) * 0.03;
    if (bob.current) {
      bob.current.position.y = Math.abs(Math.sin(t * 11)) * 0.05 * walk + Math.sin(t * 2) * 0.006;
      bob.current.rotation.z = Math.sin(t * 5.5) * 0.03 * walk;
    }
    if (head.current) head.current.rotation.y = Math.sin(t * 0.7) * 0.15 * (1 - walk);
  });

  return (
    <group>
      {shadow && <BlobShadow size={1.5} />}
      <group ref={bob}>
        {/* legs */}
        <group ref={legL} position={[-0.1, 0.82, 0]}>
          <Part shape="capsule" args={[0.085, 0.45]} color={style.pants} position={[0, -0.38, 0]} />
          <Part shape="sphere" args={[1]} color="#f5f5f5" position={[0, -0.74, 0.04]} scale={[0.1, 0.07, 0.15]} />
        </group>
        <group ref={legR} position={[0.1, 0.82, 0]}>
          <Part shape="capsule" args={[0.085, 0.45]} color={style.pants} position={[0, -0.38, 0]} />
          <Part shape="sphere" args={[1]} color="#f5f5f5" position={[0, -0.74, 0.04]} scale={[0.1, 0.07, 0.15]} />
        </group>

        {/* torso */}
        <Part shape="capsule" args={[0.2, 0.34]} color={style.jacket} position={[0, 1.08, 0]} scale={[1, 1, 0.78]} />
        <Part shape="cyl" args={[0.215, 0.215, 0.06, 16]} color={style.trim} position={[0, 0.9, 0]} scale={[1, 1, 0.8]} outlined={0.015} />
        <Part shape="box" args={[0.34, 0.42, 0.17]} color={style.pack} position={[0, 1.1, -0.25]} />
        {cape && <Part shape="box" args={[0.4, 0.62, 0.04]} color={cape} position={[0, 0.98, -0.37]} rotation={[0.08, 0, 0]} outlined={0.02} />}

        {/* arms */}
        <group ref={armL} position={[-0.27, 1.3, 0]}>
          <Part shape="capsule" args={[0.065, 0.36]} color={style.jacket} position={[0, -0.24, 0]} />
          <Part shape="sphere" args={[0.07]} color={style.skin} position={[0, -0.5, 0]} />
          {bracelet && <Part shape="torus" args={[0.075, 0.025]} color={bracelet} position={[0, -0.44, 0]} rotation={[Math.PI / 2, 0, 0]} outlined={false} />}
        </group>
        <group ref={armR} position={[0.27, 1.3, 0]}>
          <Part shape="capsule" args={[0.065, 0.36]} color={style.jacket} position={[0, -0.24, 0]} />
          <Part shape="sphere" args={[0.07]} color={style.skin} position={[0, -0.5, 0]} />
        </group>

        {/* head */}
        <group ref={head} position={[0, 1.58, 0]}>
          <Part shape="sphere" args={[0.22]} color={style.skin} />
          <Part shape="sphere" args={[1]} color={style.hair} position={[0, 0.0, -0.06]} scale={[0.235, 0.23, 0.22]} />
          {[-1, 1].map((s) => (
            <group key={s}>
              <Part shape="sphere" args={[1]} color="#1c1420" position={[s * 0.075, 0.0, 0.2]} scale={[0.028, 0.04, 0.02]} outlined={false} />
            </group>
          ))}
          <Part shape="dome" args={[0.245]} color={style.cap} position={[0, 0.03, 0]} rotation={[-0.15, 0, 0]} />
          <Part shape="cyl" args={[0.2, 0.2, 0.03, 18]} color={style.cap} position={[0, 0.06, 0.2]} rotation={[0.2, 0, 0]} scale={[1, 1, 0.75]} outlined={0.018} />
          <Part shape="sphere" args={[0.04]} color={style.trim} position={[0, 0.17, 0.16]} outlined={false} />
        </group>
      </group>
    </group>
  );
}

/** Dresseur : modèle 3D généré s'il existe pour ce personnage (model = kofi / amina), sinon dresseur procédural. */
export function TrainerModel({ model, ...props }: TrainerProps & { model?: string }) {
  const enabled = useGeneratedEnabled();
  if (!enabled || !model || !GENERATED_TRAINERS[model]) return <ProceduralTrainer {...props} />;
  return (
    <Suspense fallback={<ProceduralTrainer {...props} />}>
      <RiggedTrainer id={model} walkRef={props.walkRef} shadow={props.shadow} cape={props.cape} bracelet={props.bracelet} fallback={<ProceduralTrainer {...props} />} />
    </Suspense>
  );
}
