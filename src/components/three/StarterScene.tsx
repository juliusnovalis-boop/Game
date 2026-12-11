"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Sky, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { getSpecies, TYPE_INFO, WORLD } from "@/game/data";
import { useGame } from "@/game/store";
import { CreatureModel } from "./CreatureModel";
import { Clouds, Mountains } from "./Landmarks";
import { geo, glow, Part } from "./toon";

const X = [-3.6, 0, 3.6];

export function StarterScene() {
  const phase = useGame((s) => s.phase);
  const pick = useGame((s) => s.starterPick);
  const setPick = useGame((s) => s.setStarterPick);
  const visible = phase === "starter";
  const region = useGame((s) => s.region);
  const starters = WORLD.regions[region].starters;
  const groups = useRef<Array<THREE.Group | null>>([]);
  const { camera } = useThree();
  const camTarget = useMemo(() => new THREE.Vector3(0, 2.9, 8.6), []);

  useFrame((state, dtRaw) => {
    if (!visible) return;
    const dt = Math.min(dtRaw, 0.05);
    const t = state.clock.elapsedTime;
    camera.position.lerp(camTarget, 1 - Math.exp(-dt * 1.6));
    camera.lookAt(0, 1.2, 0);
    starters.forEach((id, i) => {
      const g = groups.current[i];
      if (!g) return;
      const sel = pick === id;
      const s = g.scale.x + ((sel ? 1.3 : 1) - g.scale.x) * (1 - Math.exp(-dt * 6));
      g.scale.setScalar(s);
      g.position.y = 0.45 + (sel ? Math.abs(Math.sin(t * 3)) * 0.18 : 0);
      g.rotation.y = sel ? Math.sin(t * 0.9) * 0.55 : lerpTo(g.rotation.y, 0, dt * 4);
    });
  });

  return (
    <group visible={visible}>
      <Sky distance={4000} sunPosition={WORLD.regions[region].theme.sky.sun as [number, number, number]} turbidity={WORLD.regions[region].theme.sky.turbidity} rayleigh={WORLD.regions[region].theme.sky.rayleigh} mieCoefficient={WORLD.regions[region].theme.sky.mie} mieDirectionalG={0.85} />
      <hemisphereLight args={["#cfe6ff", "#7aa05a", 1.2]} />
      <directionalLight position={[8, 14, 10]} intensity={2.6} color="#fff1d6" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-bias={-0.0005} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[90, 48]} />
        <meshStandardMaterial color={WORLD.regions[region].theme.terrain.grassA} roughness={1} />
      </mesh>
      <Clouds />
      <Mountains />
      {starters.map((id, i) => {
        const sp = getSpecies(id);
        const sel = pick === id;
        return (
          <group key={id} position={[X[i], 0, 0]}>
            <Part shape="cyl" args={[1.5, 1.7, 0.45, 32]} color="#e3edf7" position={[0, 0.22, 0]} outlined={0.03} />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.47, 0]} geometry={geo("torus", [1.28, 0.05])} material={glow(TYPE_INFO[sp.type].color, sel ? 1.9 : 0.55)} />
            <group
              ref={(el) => {
                groups.current[i] = el;
              }}
              position={[0, 0.45, 0]}
              rotation={[0, 0, 0]}
              onPointerDown={(e) => {
                e.stopPropagation();
                setPick(id);
              }}
              onPointerOver={() => (document.body.style.cursor = "pointer")}
              onPointerOut={() => (document.body.style.cursor = "default")}
            >
              <CreatureModel speciesId={id} phase={i * 2} />
            </group>
            {sel && <Sparkles count={26} scale={[2.6, 2.8, 2.6]} position={[0, 1.5, 0]} size={5} speed={0.6} color={TYPE_INFO[sp.type].glow} />}
          </group>
        );
      })}
    </group>
  );
}

function lerpTo(a: number, b: number, t: number) {
  return a + (b - a) * Math.min(1, t);
}
