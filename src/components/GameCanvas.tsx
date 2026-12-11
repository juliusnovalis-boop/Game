"use client";

import { useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { BrightnessContrast, Bloom, EffectComposer, HueSaturation, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { useBattleView } from "@/game/battleView";
import { WORLD } from "@/game/data";
import { useGame } from "@/game/store";
import { BattleScene } from "./three/BattleScene";
import { StarterScene } from "./three/StarterScene";
import { World } from "./three/World";

function SceneFog() {
  const phase = useGame((s) => s.phase);
  const stadium = useBattleView((s) => s.stadium);
  const region = useGame((s) => s.region);
  const sky = WORLD.regions[region].theme.sky;
  let color = sky.fog;
  let near = sky.fogNear;
  let far = sky.fogFar;
  if (phase === "battle") {
    color = stadium ? "#7f95c8" : sky.fog;
    near = stadium ? 60 : 38;
    far = stadium ? 200 : 240;
  } else if (phase === "starter") {
    near = 30;
    far = 220;
  }
  return <fog attach="fog" args={[color, near, far]} />;
}

function Effects() {
  const quality = useGame((s) => s.quality);
  if (quality === "low") {
    return (
      <EffectComposer key="low" multisampling={0}>
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette offset={0.3} darkness={0.5} />
      </EffectComposer>
    );
  }
  if (quality === "medium") {
    return (
      <EffectComposer key="medium" multisampling={0}>
        <Bloom intensity={0.75} luminanceThreshold={1.05} luminanceSmoothing={0.25} mipmapBlur />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <HueSaturation saturation={0.12} />
        <BrightnessContrast contrast={0.06} />
        <Vignette offset={0.28} darkness={0.55} />
        <SMAA />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer key="high" multisampling={4}>
      <Bloom intensity={0.9} luminanceThreshold={1.0} luminanceSmoothing={0.3} mipmapBlur radius={0.8} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <HueSaturation saturation={0.14} />
      <BrightnessContrast contrast={0.08} />
      <Vignette offset={0.26} darkness={0.6} />
    </EffectComposer>
  );
}

/** Expose la scène Three.js sous ?debug (audit : comptage des maillages et lecture des matériaux). */
function DebugScene() {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    if (!new URLSearchParams(location.search).has("debug")) return;
    (window as unknown as Record<string, unknown>).__scene = scene;
  }, [scene]);
  return null;
}

export default function GameCanvas() {
  const quality = useGame((s) => s.quality);
  const dpr: [number, number] = quality === "high" ? [1, 2] : quality === "medium" ? [1, 1.5] : [0.75, 1];
  return (
    <Canvas
      className="!absolute inset-0"
      shadows="percentage"
      dpr={dpr}
      flat
      camera={{ fov: 50, near: 0.1, far: 1200, position: [0, 6, 15] }}
      gl={{ antialias: false, powerPreference: "high-performance", toneMapping: THREE.NoToneMapping }}
    >
      <SceneFog />
      <World />
      <BattleScene />
      <StarterScene />
      <Effects />
      <DebugScene />
    </Canvas>
  );
}
