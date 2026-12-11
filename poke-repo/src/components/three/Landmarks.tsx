"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { WORLD } from "@/game/data";
import { CAMP, GATE, heightAt, LAB_POS, mulberry32 } from "@/game/world";
import { live, useGame } from "@/game/store";
import { Part, geo, glow, toon } from "./toon";

export function Camp() {
  const y = heightAt(CAMP.x, CAMP.z);
  const theme = WORLD.regions[useGame((st) => st.region)].theme;
  const flame = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#7df9ff").multiplyScalar(1.6), transparent: true, opacity: 0.6, toneMapped: false, depthWrite: false }), []);
  const discMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#7df9ff"), transparent: true, opacity: 0.1, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (flame.current) {
      const f = 1 + Math.sin(t * 15) * 0.08 + Math.sin(t * 9.1) * 0.06;
      flame.current.scale.set(1 / Math.sqrt(f), f, 1 / Math.sqrt(f));
    }
    if (light.current) light.current.intensity = 16 + Math.sin(t * 13) * 2.5 + Math.sin(t * 7.7) * 2;
    const near = Math.hypot(live.px - CAMP.x, live.pz - CAMP.z) < 3.6;
    ringMat.opacity = near ? 0.9 : 0.45 + Math.sin(t * 2) * 0.12;
    discMat.opacity = near ? 0.22 + Math.sin(t * 4) * 0.05 : 0.07;
  });

  return (
    <group position={[CAMP.x, y, CAMP.z]}>
      {/* fire pit */}
      {Array.from({ length: 9 }).map((_, i) => {
        const a = (i / 9) * Math.PI * 2;
        return <Part key={i} shape="dodeca" args={[0.24]} color="#8f897c" position={[Math.cos(a) * 0.85, 0.12, Math.sin(a) * 0.85]} scale={[1, 0.7, 1]} outlined={0.02} />;
      })}
      {[0, 1, 2].map((i) => (
        <Part key={i} shape="cyl" args={[0.1, 0.1, 1.3, 8]} color="#6b4a2f" position={[0, 0.16, 0]} rotation={[Math.PI / 2 - 0.3, (i / 3) * Math.PI, 0]} outlined={0.02} />
      ))}
      <group ref={flame} position={[0, 0.2, 0]}>
        <mesh geometry={geo("cone", [0.5, 1.4, 9])} material={glow("#ff6a1a", 1.5)} position={[0, 0.7, 0]} />
        <mesh geometry={geo("cone", [0.32, 1.0, 9])} material={glow("#ffc23a", 1.7)} position={[0, 0.5, 0]} />
        <mesh geometry={geo("cone", [0.17, 0.6, 9])} material={glow("#fff4b0", 1.9)} position={[0, 0.3, 0]} />
      </group>
      <pointLight ref={light} position={[0, 1.4, 0]} color="#ff9a4a" intensity={16} distance={20} decay={2} />
      <Sparkles count={24} scale={[1.4, 2.6, 1.4]} position={[0, 1.6, 0]} size={4} speed={0.7} color="#ffb04a" />

      {/* healing ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]} geometry={geo("torus", [3.2, 0.05])} material={ringMat} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} material={discMat}>
        <circleGeometry args={[3.2, 40]} />
      </mesh>

      {/* seats */}
      {[-1, 1].map((s) => (
        <Part key={s} shape="cyl" args={[0.28, 0.28, 2.2, 10]} color="#8a5f3a" position={[s * 2.4, 0.3, 0.3]} rotation={[0, 0, Math.PI / 2]} outlined={0.02} />
      ))}

      <group position={[-5, 0, -3.5]} rotation={[0, 0.5, 0]}>
        <CentreBuilding kind={theme.props.centre} p={theme.palette} />
      </group>

      {/* crates */}
      <Part shape="box" args={[0.9, 0.9, 0.9]} color="#b9854a" position={[3.6, 0.45, -2.8]} rotation={[0, 0.3, 0]} />
      <Part shape="box" args={[0.7, 0.7, 0.7]} color="#c99556" position={[4.1, 1.25, -2.7]} rotation={[0, -0.2, 0]} />
      <Part shape="cyl" args={[0.38, 0.38, 0.9, 12]} color="#4f6fb5" position={[2.7, 0.45, -3.6]} />

      {/* lantern posts */}
      {[
        [3.2, 3.0],
        [-3.4, 3.3],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <Part shape="cyl" args={[0.06, 0.08, 2.4, 6]} color="#4a3a2a" position={[0, 1.2, 0]} outlined={0.015} />
          <mesh geometry={geo("sphere", [0.24, 14, 10])} material={glow("#ffd27a", 1.8)} position={[0, 2.5, 0]} />
        </group>
      ))}

      {/* signpost towards the stadium */}
      <group position={[3.4, 0, 6.2]} rotation={[0, -0.6, 0]}>
        <Part shape="cyl" args={[0.07, 0.09, 2.0, 6]} color="#6b4a2f" position={[0, 1.0, 0]} outlined={0.015} />
        <Part shape="box" args={[1.3, 0.34, 0.08]} color="#d9b074" position={[0.4, 1.7, 0]} outlined={0.015} />
        <Part shape="cone" args={[0.24, 0.4, 3]} color="#d9b074" position={[1.18, 1.7, 0]} rotation={[0, 0, -Math.PI / 2]} outlined={0.015} />
      </group>
    </group>
  );
}

export function StadiumGate() {
  const y = heightAt(GATE.x, GATE.z);
  const gp = WORLD.regions[useGame((st) => st.region)].theme.props;
  const emblem = useRef<THREE.Group>(null);
  const banners = useRef<Array<THREE.Mesh | null>>([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (emblem.current) {
      emblem.current.rotation.y = t * 0.8;
      emblem.current.position.y = 10 + Math.sin(t * 1.5) * 0.25;
    }
    banners.current.forEach((b, i) => {
      if (b) b.rotation.x = Math.sin(t * 1.6 + i) * 0.06;
    });
  });
  const stone = "#d8d2c4";
  return (
    <group position={[GATE.x, y, GATE.z]} rotation={[0, -0.55, 0]}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 4.6, 0, 0]}>
          <Part shape="box" args={[2.0, 0.7, 2.0]} color="#b7b0a0" position={[0, 0.35, 0]} />
          <Part shape="box" args={[1.4, 7, 1.4]} color={stone} position={[0, 4.0, 0]} />
          <Part shape="box" args={[1.9, 0.6, 1.9]} color="#b7b0a0" position={[0, 7.7, 0]} />
          <mesh geometry={geo("sphere", [0.4, 16, 12])} material={glow("#7df9ff", 1.7)} position={[0, 8.45, 0]} />
        </group>
      ))}
      <Part shape="box" args={[11.8, 1.3, 1.6]} color={stone} position={[0, 8.0, 0]} />
      <Part shape="box" args={[6.4, 0.5, 1.7]} color="#e8e2d4" position={[0, 9.05, 0]} />
      {[-2.4, 2.4].map((x, i) => (
        <mesh
          key={x}
          ref={(el) => {
            banners.current[i] = el;
          }}
          position={[x, 5.6, 0.85]}
          geometry={geo("plane", [1.6, 4.4])}
          material={toon(i === 0 ? gp.banniereA : gp.banniereB)}
        />
      ))}
      <group ref={emblem} position={[0, 10, 0]}>
        <mesh geometry={geo("octa", [0.9, 0])} material={glow("#7df9ff", 1.5)} scale={[1, 1.4, 1]} />
        <mesh geometry={geo("torus", [1.4, 0.05])} material={glow("#ffe9a0", 1.5)} rotation={[Math.PI / 2.4, 0, 0]} />
      </group>
      <Sparkles count={30} scale={[10, 5, 3]} position={[0, 8, 0]} size={5} speed={0.5} color="#bffcff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <circleGeometry args={[5.2, 40]} />
        <meshStandardMaterial color="#c9c1ac" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]} geometry={geo("torus", [4.2, 0.07])} material={glow("#7df9ff", 1.3)} />
    </group>
  );
}

export function Clouds() {
  const groups = useRef<Array<THREE.Group | null>>([]);
  const clouds = useMemo(() => {
    const rnd = mulberry32(77);
    return Array.from({ length: 16 }).map(() => ({
      x: (rnd() - 0.5) * 520,
      y: 55 + rnd() * 30,
      z: (rnd() - 0.5) * 520,
      s: 0.8 + rnd() * 1.1,
      speed: 1.2 + rnd() * 1.8,
      puffs: Array.from({ length: 5 + Math.floor(rnd() * 3) }).map((_, i) => ({
        x: (i - 3) * 7 + rnd() * 4,
        y: rnd() * 3,
        z: (rnd() - 0.5) * 8,
        r: 6 + rnd() * 5,
      })),
    }));
  }, []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false, transparent: true, opacity: 0.96 }), []);
  useFrame((_, dt) => {
    groups.current.forEach((g, i) => {
      if (!g) return;
      g.position.x += clouds[i].speed * Math.min(dt, 0.1);
      if (g.position.x > 280) g.position.x = -280;
    });
  });
  return (
    <>
      {clouds.map((c, i) => (
        <group
          key={i}
          position={[c.x, c.y, c.z]}
          scale={c.s}
          ref={(el) => {
            groups.current[i] = el;
          }}
        >
          {c.puffs.map((p, j) => (
            <mesh key={j} geometry={geo("sphere", [p.r, 14, 10])} material={material} position={[p.x, p.y, p.z]} scale={[1, 0.55, 1]} />
          ))}
        </group>
      ))}
    </>
  );
}

export function Mountains() {
  const mountains = useMemo(() => {
    const rnd = mulberry32(5);
    return Array.from({ length: 34 }).map((_, i) => {
      const a = (i / 34) * Math.PI * 2 + rnd() * 0.1;
      const r = 185 + rnd() * 40;
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.8 + rnd() * 1.1, h: 34 + rnd() * 40, w: 26 + rnd() * 20 };
    });
  }, []);
  const fog = WORLD.regions[useGame((st) => st.region)].theme.sky.fog;
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: new THREE.Color(fog).multiplyScalar(0.62), flatShading: true, roughness: 1 }), [fog]);
  const snow = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f2f7ff", flatShading: true, roughness: 1 }), []);
  return (
    <>
      {mountains.map((m, i) => (
        <group key={i} position={[m.x, -6, m.z]}>
          <mesh geometry={geo("cone", [m.w, m.h, 6])} material={material} position={[0, m.h / 2, 0]} />
          <mesh geometry={geo("cone", [m.w * 0.32, m.h * 0.28, 6])} material={snow} position={[0, m.h * 0.88, 0]} />
        </group>
      ))}
    </>
  );
}

export function SunRig({ follow = true }: { follow?: boolean }) {
  const quality = useGame((s) => s.quality);
  const region = useGame((s) => s.region);
  const sky = WORLD.regions[region].theme.sky;
  const sunDir = useMemo(() => new THREE.Vector3(...sky.sun).normalize().multiplyScalar(64), [sky]);
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    const fx = follow ? live.px : CAMP.x;
    const fz = follow ? live.pz : CAMP.z;
    l.position.set(fx + sunDir.x, Math.max(18, sunDir.y), fz + sunDir.z);
    target.position.set(fx, 0, fz);
    target.updateMatrixWorld();
    l.target = target;
  });
  const size = quality === "high" ? 2048 : 1024;
  return (
    <>
      <directionalLight
        ref={light}
        castShadow={quality !== "low"}
        intensity={2.6}
        color={sky.sunColor}
        shadow-mapSize={[size, size]}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-camera-near={1}
        shadow-camera-far={140}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
      />
      <primitive object={target} />
      <hemisphereLight args={[sky.hemiSky, sky.hemiGround, 1.15]} />
    </>
  );
}


/* ------------------------- Bâtiments par région ------------------------- */

export function CentreBuilding({ kind, p }: { kind: string; p: string[] }) {
  const [c0, c1, c2, c3] = p;
  const door = <Part shape="box" args={[0.9, 1.45, 0.1]} color="#241616" position={[0, 0.72, 0]} outlined={false} cast={false} />;
  const lamp = (x: number, y: number, z: number) => <mesh geometry={geo("sphere", [0.22, 12, 8])} material={glow(c3, 1.8)} position={[x, y, z]} />;
  switch (kind) {
    case "ranch":
      return (
        <group>
          <Part shape="box" args={[4.4, 2.2, 3.2]} color={c3} position={[0, 1.1, 0]} />
          <Part shape="cone" args={[3.5, 1.7, 4]} color={c0} position={[0, 3.05, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.78]} />
          <group position={[0, 0, 1.62]}>{door}</group>
          {[0, 1, 2].map((i) => (
            <Part key={i} shape="box" args={[2.4 - i * 0.7, 0.5, 2.4 - i * 0.7]} color={[c0, c3, c1][i]} position={[3.6, 0.25 + i * 0.5, -0.4]} outlined={0.02} />
          ))}
          {lamp(0, 2.55, 1.75)}
        </group>
      );
    case "pagode":
      return (
        <group>
          <Part shape="box" args={[3.2, 1.5, 3.2]} color={c3} position={[0, 0.75, 0]} />
          {[0, 1, 2].map((i) => (
            <group key={i}>
              <Part shape="cone" args={[3.0 - i * 0.7, 0.95, 4]} color={c1} position={[0, 1.7 + i * 1.05, 0]} rotation={[0, Math.PI / 4, 0]} />
              {i < 2 && <Part shape="box" args={[1.7 - i * 0.4, 0.6, 1.7 - i * 0.4]} color={c3} position={[0, 2.15 + i * 1.05, 0]} outlined={0.02} />}
            </group>
          ))}
          <group position={[0, 0, 1.65]}>{door}</group>
          <Part shape="cyl" args={[1.4, 1.4, 0.15, 24]} color={c2} position={[3.3, 0.08, 0.6]} outlined={0.02} />
          {lamp(0, 3.0, 1.7)}
        </group>
      );
    case "auberge":
      return (
        <group>
          <Part shape="box" args={[4.2, 2.2, 3.1]} color={c0} position={[0, 1.1, 0]} />
          <Part shape="cone" args={[3.5, 1.6, 4]} color={c3} position={[0, 3.0, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 0.78]} />
          <Part shape="box" args={[0.5, 1.4, 0.5]} color={c0} position={[1.3, 3.4, -0.6]} />
          <Part shape="cyl" args={[1.0, 1.1, 4.4, 14]} color={c0} position={[-3.1, 2.2, -0.2]} />
          <Part shape="cone" args={[1.35, 1.4, 12]} color={c1} position={[-3.1, 5.1, -0.2]} />
          <group position={[0, 0, 1.58]}>{door}</group>
          {lamp(0.9, 1.9, 1.7)}
        </group>
      );
    default:
      return (
        <group>
          <Part shape="cyl" args={[2.0, 2.1, 1.9, 18]} color={c0} position={[0, 0.95, 0]} />
          <Part shape="cone" args={[2.75, 1.8, 18]} color={c3} position={[0, 2.8, 0]} />
          <Part shape="cyl" args={[0.07, 0.07, 1.6, 6]} color="#6b4a2f" position={[0, 4.5, 0]} outlined={0.015} />
          <mesh geometry={geo("sphere", [0.3, 14, 10])} material={glow(c3, 1.9)} position={[0, 5.4, 0]} />
          {[0, 1, 2, 3, 4].map((i) => (
            <Part key={i} shape="box" args={[0.28, 1.5, 0.05]} color={[c1, c2, c3][i % 3]} position={[-1.2 + i * 0.6, 1.0, 2.07]} outlined={false} cast={false} />
          ))}
          <group position={[0, 0, 2.03]}>{door}</group>
        </group>
      );
  }
}

export function Lab() {
  const region = useGame((s) => s.region);
  const th = WORLD.regions[region].theme;
  const y = heightAt(LAB_POS.x, LAB_POS.z);
  const [c0, c1, c2, c3] = th.palette;
  const door = <Part shape="box" args={[1.1, 1.8, 0.12]} color="#1e1210" position={[0, 0.9, 0]} outlined={false} cast={false} />;
  return (
    <group position={[LAB_POS.x, y, LAB_POS.z]} rotation={[0, -0.2, 0]}>
      {region === "afikala" ? (
        <>
          <Part shape="cyl" args={[1.7, 2.3, 5.2, 14]} color="#8a7258" position={[0, 2.6, 0]} />
          <Part shape="sphere" args={[1]} color="#6a7a30" position={[0, 6.0, 0]} scale={[3.8, 0.95, 3.8]} />
          <Part shape="sphere" args={[1]} color="#7e8e38" position={[1.8, 5.5, 0.8]} scale={[1.8, 0.6, 1.8]} />
          <group position={[0, 0, 2.25]}>{door}</group>
          <mesh geometry={geo("sphere", [0.3, 12, 8])} material={glow("#7df9ff", 1.7)} position={[1.5, 2.6, 2.0]} />
        </>
      ) : (
        <>
          <Part shape="cyl" args={[2.3, 2.5, 4.4, 16]} color={c0} position={[0, 2.2, 0]} />
          <Part shape="cone" args={[2.9, 1.8, 16]} color={c1} position={[0, 5.3, 0]} />
          <Part shape="sphere" args={[0.35]} color={c3} position={[0, 6.4, 0]} outlined={0.02} />
          <group position={[0, 0, 2.45]}>{door}</group>
          <mesh geometry={geo("sphere", [0.3, 12, 8])} material={glow(c2, 1.7)} position={[1.5, 2.8, 2.2]} />
        </>
      )}
    </group>
  );
}
