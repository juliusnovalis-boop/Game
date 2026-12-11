"use client";

import { memo, useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Sky, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { BOOSTS, TYPE_INFO, typeInfo, WORLD, type RegionTheme } from "@/game/data";
import { mulberry32 } from "@/game/world";
import { useBattleView, type Shot } from "@/game/battleView";
import { useGame } from "@/game/store";
import { heroStyle } from "@/game/story";
import type { BoostKey, ElementType } from "@/game/types";
import { CreatureModel } from "./CreatureModel";
import { Clouds, Mountains } from "./Landmarks";
import { TrainerModel } from "./TrainerModel";
import { Grass } from "./Vegetation";
import { Part, geo, glow, toon } from "./toon";

const P_POS = new THREE.Vector3(-2.6, 0, 3.0);
const E_POS = new THREE.Vector3(2.8, 0, -3.2);

const SHOTS: Record<Shot, { pos: [number, number, number]; look: [number, number, number] }> = {
  intro: { pos: [11, 8, -13], look: [0, 1.2, 0] },
  idle: { pos: [-7.6, 3.5, 9.6], look: [0.9, 1.0, -0.8] },
  playerAttack: { pos: [-5.4, 2.0, 7.2], look: [1.8, 1.1, -1.8] },
  enemyAttack: { pos: [5.6, 2.5, -8.0], look: [-1.2, 1.0, 1.6] },
  catch: { pos: [-1.2, 2.2, 3.2], look: [2.8, 0.8, -3.2] },
  win: { pos: [-5.0, 2.3, 6.4], look: [-2.6, 1.2, 3.0] },
};

/* -------------------------------------------------------------------------- */
/*  Particles                                                                 */
/* -------------------------------------------------------------------------- */

interface FxApi {
  burst: (pos: THREE.Vector3, element: ElementType, count: number, power: number) => void;
  sparkle: (pos: THREE.Vector3, color: string, count: number, rise: number, radius: number) => void;
  trail: (pos: THREE.Vector3, element: ElementType) => void;
}

const RECIPE_GROUPS: Record<string, { speed: number; grav: number; life: number }> = {
  flame: { speed: 4, grav: -4, life: 0.8 },
  water: { speed: 5, grav: 9, life: 0.8 },
  leaf: { speed: 4, grav: 2, life: 1.0 },
  spark: { speed: 9, grav: 0, life: 0.35 },
  rock: { speed: 5, grav: 12, life: 0.9 },
  smoke: { speed: 3, grav: -1, life: 1.1 },
  magic: { speed: 3, grav: -1.5, life: 1.2 },
  plain: { speed: 5, grav: 6, life: 0.6 },
};
const GROUP_OF: Record<string, string> = {
  feu: "flame", solaire: "flame", eau: "water", marin: "water", glace: "water", boreal: "water", plante: "leaf", savane: "leaf", bois: "leaf", jungle: "leaf",
  electrik: "spark", orage: "spark", neon: "spark", industrie: "spark", roche: "rock", sol: "rock", sable: "rock", acier: "rock", tenebres: "smoke", spectre: "smoke",
  ancetre: "smoke", brume: "smoke", yokai: "smoke", poison: "smoke", fee: "magic", lumiere: "magic", karma: "magic", psy: "magic", rune: "magic", chevalerie: "magic",
};
/** Recette de particules : couleurs du type (types.json), dynamique selon sa famille. */
function recipeOf(type: string) {
  const info = typeInfo(type);
  return { c1: info.color, c2: info.glow, ...RECIPE_GROUPS[GROUP_OF[type] ?? "plain"] };
}

const MAX_P = 420;

function Particles({ apiRef }: { apiRef: MutableRefObject<FxApi | null> }) {
  const { geometry, material, buf } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_P * 3).fill(-999);
    const col = new Float32Array(MAX_P * 3);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.6)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const m = new THREE.PointsMaterial({
      size: 0.42,
      map: new THREE.CanvasTexture(canvas),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      toneMapped: false,
    });
    return {
      geometry: g,
      material: m,
      buf: {
        pos,
        col,
        vel: new Float32Array(MAX_P * 3),
        life: new Float32Array(MAX_P),
        max: new Float32Array(MAX_P),
        base: new Float32Array(MAX_P * 3),
        grav: new Float32Array(MAX_P),
        next: 0,
      },
    };
  }, []);

  useEffect(() => {
    const tmp = new THREE.Color();
    const tmp2 = new THREE.Color();
    const spawn = (o: THREE.Vector3, color: THREE.Color, vx: number, vy: number, vz: number, life: number, grav: number) => {
      const i = buf.next;
      buf.next = (buf.next + 1) % MAX_P;
      buf.pos[i * 3] = o.x;
      buf.pos[i * 3 + 1] = o.y;
      buf.pos[i * 3 + 2] = o.z;
      buf.vel[i * 3] = vx;
      buf.vel[i * 3 + 1] = vy;
      buf.vel[i * 3 + 2] = vz;
      buf.life[i] = life;
      buf.max[i] = life;
      buf.grav[i] = grav;
      buf.base[i * 3] = color.r;
      buf.base[i * 3 + 1] = color.g;
      buf.base[i * 3 + 2] = color.b;
    };
    const dir = () => {
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      return [r * Math.cos(a), u, r * Math.sin(a)] as const;
    };
    apiRef.current = {
      burst: (pos, element, count, power) => {
        const rc = recipeOf(element);
        for (let n = 0; n < count; n++) {
          tmp.set(rc.c1).lerp(tmp2.set(rc.c2), Math.random()).multiplyScalar(1.5);
          const [dx, dy, dz] = dir();
          const sp = rc.speed * power * (0.35 + Math.random() * 0.75);
          spawn(pos, tmp, dx * sp, Math.abs(dy) * sp * 0.8 + 1, dz * sp, rc.life * (0.6 + Math.random() * 0.5), rc.grav);
        }
      },
      sparkle: (pos, color, count, rise, radius) => {
        for (let n = 0; n < count; n++) {
          tmp.set(color).multiplyScalar(1.6);
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * radius;
          const o = new THREE.Vector3(pos.x + Math.cos(a) * r, pos.y + Math.random() * 0.4, pos.z + Math.sin(a) * r);
          spawn(o, tmp, 0, rise * (0.6 + Math.random() * 0.8), 0, 0.7 + Math.random() * 0.5, 0);
        }
      },
      trail: (pos, element) => {
        const rc = recipeOf(element);
        tmp.set(rc.c1).lerp(tmp2.set(rc.c2), Math.random()).multiplyScalar(1.4);
        spawn(pos, tmp, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, 0.35, 0);
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, buf]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    for (let i = 0; i < MAX_P; i++) {
      if (buf.life[i] <= 0) continue;
      buf.life[i] -= dt;
      if (buf.life[i] <= 0) {
        buf.pos[i * 3 + 1] = -999;
        continue;
      }
      buf.vel[i * 3 + 1] -= buf.grav[i] * dt;
      buf.pos[i * 3] += buf.vel[i * 3] * dt;
      buf.pos[i * 3 + 1] += buf.vel[i * 3 + 1] * dt;
      buf.pos[i * 3 + 2] += buf.vel[i * 3 + 2] * dt;
      const f = buf.life[i] / buf.max[i];
      buf.col[i * 3] = buf.base[i * 3] * f;
      buf.col[i * 3 + 1] = buf.base[i * 3 + 1] * f;
      buf.col[i * 3 + 2] = buf.base[i * 3 + 2] * f;
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

/* -------------------------------------------------------------------------- */
/*  Arena                                                                     */
/* -------------------------------------------------------------------------- */

function BackdropTrees() {
  const trees = useMemo(() => {
    const rnd = mulberry32(31);
    return Array.from({ length: 36 }).map(() => {
      const a = rnd() * Math.PI * 2;
      const r = 22 + rnd() * 24;
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.9 + rnd() * 1.1, pine: rnd() < 0.5, rot: rnd() * 6 };
    });
  }, []);
  return (
    <>
      {trees.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]} scale={t.s * 1.5} rotation={[0, t.rot, 0]}>
          <mesh geometry={geo("cyl", [0.14, 0.22, 1.4, 7])} material={toon("#6b4a2f")} position={[0, 0.7, 0]} castShadow />
          {t.pine ? (
            <>
              <mesh geometry={geo("cone", [1.2, 1.6, 9])} material={toon("#2a7a55")} position={[0, 1.8, 0]} castShadow />
              <mesh geometry={geo("cone", [0.9, 1.4, 9])} material={toon("#339062")} position={[0, 2.7, 0]} castShadow />
            </>
          ) : (
            <>
              <mesh geometry={geo("ico", [1.1, 1])} material={toon("#4aa83a")} position={[0, 2.1, 0]} scale={[1, 0.88, 1]} castShadow />
              <mesh geometry={geo("ico", [0.75, 1])} material={toon("#6cc54a")} position={[0.6, 1.7, 0.2]} castShadow />
            </>
          )}
        </group>
      ))}
    </>
  );
}

function ArenaRocks() {
  const rocks = useMemo(() => {
    const rnd = mulberry32(12);
    return Array.from({ length: 14 }).map(() => {
      const a = rnd() * Math.PI * 2;
      const r = 12 + rnd() * 16;
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.5 + rnd() * 1.2, rot: rnd() * 6 };
    });
  }, []);
  return (
    <>
      {rocks.map((r, i) => (
        <mesh key={i} geometry={geo("dodeca", [1, 0])} material={toon("#9d978c")} position={[r.x, r.s * 0.3, r.z]} scale={[r.s, r.s * 0.7, r.s]} rotation={[0, r.rot, 0]} castShadow />
      ))}
    </>
  );
}

const Arena = memo(function Arena({ stadium, theme }: { stadium: boolean; theme: RegionTheme }) {
  const grassData = useMemo(() => {
    const rnd = mulberry32(99);
    const arr: number[] = [];
    for (let i = 0; i < 1700; i++) {
      const a = rnd() * Math.PI * 2;
      const r = (stadium ? 0 : 9.4) + rnd() * (stadium ? 0 : 26);
      if (stadium) break;
      arr.push(Math.cos(a) * r, 0, Math.sin(a) * r, 1.0 + rnd() * 0.9, rnd() * 6.28, rnd());
    }
    return { data: new Float32Array(arr), count: arr.length / 6 };
  }, [stadium]);

  return (
    <group>
      {/* wide ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.01, 0]}>
        <circleGeometry args={[120, 64]} />
        <meshStandardMaterial color={theme.terrain.grassB} roughness={1} />
      </mesh>
      {/* platform */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0.02, 0]}>
        <circleGeometry args={[stadium ? 13 : 9, 64]} />
        <meshStandardMaterial color={stadium ? theme.terrain.sand : theme.terrain.grassA} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} geometry={geo("torus", [stadium ? 12.6 : 8.7, 0.09])} material={toon("#f6f1dc")} />
      {stadium && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} geometry={geo("torus", [2.6, 0.05])} material={toon("#ffffff")} />
          <mesh position={[0, 0.045, 0]} geometry={geo("box", [25, 0.02, 0.1])} material={toon("#ffffff")} rotation={[0, -0.45, 0]} />
        </>
      )}
      {/* starting rings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[P_POS.x, 0.07, P_POS.z]} geometry={geo("torus", [1.7, 0.06])} material={glow("#7df9ff", 1.4)} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[E_POS.x, 0.07, E_POS.z]} geometry={geo("torus", [1.7, 0.06])} material={glow("#ff6f8a", 1.4)} />
      {!stadium && (
        <>
          <Grass custom={grassData} />
          <BackdropTrees />
          <ArenaRocks />
          <Mountains />
        </>
      )}
    </group>
  );
});

const Stadium = memo(function Stadium({ theme }: { theme: RegionTheme }) {
  const crowd = useRef<THREE.InstancedMesh>(null);
  const beams = useRef<THREE.Group>(null);
  const spectators = useMemo(() => {
    const rnd = mulberry32(2026);
    const list: Array<{ x: number; y: number; z: number; phase: number; c: THREE.Color }> = [];
    const palette = [...theme.palette, ...theme.palette, "#ffffff", "#ff4466", "#ffd23f", "#7df9ff"].map((c) => new THREE.Color(c));
    for (let k = 0; k < 6; k++) {
      const r = 16.5 + k * 2.4;
      const y = 1.5 + k * 1.5;
      const n = 80 + k * 16;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd() * 0.04;
        list.push({ x: Math.cos(a) * r, y: y + 0.4, z: Math.sin(a) * r, phase: rnd() * 6.28, c: palette[Math.floor(rnd() * palette.length)] });
      }
    }
    return list;
  }, [theme]);

  useEffect(() => {
    const m = crowd.current;
    if (!m) return;
    const d = new THREE.Object3D();
    spectators.forEach((s, i) => {
      d.position.set(s.x, s.y, s.z);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      m.setColorAt(i, s.c);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [spectators]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const m = crowd.current;
    if (m) {
      const d = new THREE.Object3D();
      for (let i = 0; i < spectators.length; i++) {
        const s = spectators[i];
        const hop = Math.max(0, Math.sin(t * 5 + s.phase)) * 0.28;
        d.position.set(s.x, s.y + hop, s.z);
        d.lookAt(0, s.y + hop, 0);
        d.updateMatrix();
        m.setMatrixAt(i, d.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }
    if (beams.current) beams.current.rotation.y = Math.sin(t * 0.35) * 0.35;
  });

  const { tierMeshes, wallGeo, wallMat } = useMemo(
    () => ({
      tierMeshes: Array.from({ length: 6 }).map((_, k) => {
        const r = 15.6 + k * 2.4;
        return {
          riser: new THREE.CylinderGeometry(r + 0.05, r, 1.5, 56, 1, true),
          floor: new THREE.RingGeometry(r, r + 2.4, 56),
        };
      }),
      wallGeo: new THREE.CylinderGeometry(31, 31, 18, 64, 1, true),
      wallMat: new THREE.MeshStandardMaterial({ color: "#26233f", side: THREE.BackSide, roughness: 0.9 }),
    }),
    [],
  );

  const beamList = useMemo(() => {
    const colors = [theme.palette[0], "#7df9ff", theme.palette[1], "#ffe066", theme.palette[3], "#ff6fd8", theme.palette[2], "#8fa8ff"];
    return colors.map((c, i) => {
      const a = (i / colors.length) * Math.PI * 2;
      const S = new THREE.Vector3(Math.cos(a) * 24, 27, Math.sin(a) * 24);
      const T = new THREE.Vector3(Math.cos(a + 2.6) * 4, 0, Math.sin(a + 2.6) * 4);
      return { S, T, len: S.distanceTo(T), c };
    });
  }, [theme]);

  return (
    <group>
      {tierMeshes.map((t, k) => (
        <group key={k}>
          <mesh geometry={t.riser} material={toon(k % 2 ? "#4a3f8a" : "#3a4a9a")} position={[0, 0.65 + k * 1.5, 0]} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.4 + k * 1.5, 0]} geometry={t.floor} material={toon("#2c2750")} />
        </group>
      ))}
      <instancedMesh ref={crowd} args={[geo("capsule", [0.22, 0.5]), toon("#ffffff"), spectators.length]} frustumCulled={false} />
      <mesh geometry={wallGeo} position={[0, 9, 0]} material={wallMat} />
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 17.8, 0]} geometry={geo("torus", [30.5, 0.25])} material={glow("#7df9ff", 1.5)} />
      <group ref={beams}>
        {beamList.map((b, i) => (
          <group
            key={i}
            position={b.S.toArray()}
            ref={(g) => {
              if (g) g.lookAt(b.T);
            }}
          >
            <mesh position={[0, 0, b.len / 2]} rotation={[-Math.PI / 2, 0, 0]}>
              <coneGeometry args={[3.2, b.len, 24, 1, true]} />
              <meshBasicMaterial color={b.c} transparent opacity={0.055} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
      <Sparkles count={50} scale={[26, 12, 26]} position={[0, 8, 0]} size={3} speed={0.35} color="#bffcff" />
    </group>
  );
});

/* -------------------------------------------------------------------------- */
/*  Battle scene                                                              */
/* -------------------------------------------------------------------------- */

interface SideAnim {
  ox: number;
  oy: number;
  oz: number;
  sx: number;
  rot: number;
  blink: boolean;
}
const mkSide = (): SideAnim => ({ ox: 0, oy: 0, oz: 0, sx: 0, rot: 0, blink: false });

interface Tween {
  t0: number;
  dur: number;
  update: (u: number) => void;
  done?: () => void;
}

const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const easeIn = (u: number) => u * u * u;
const elastic = (u: number) => (u === 0 ? 0 : u === 1 ? 1 : Math.pow(2, -9 * u) * Math.sin((u * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1);
const nowSec = () => performance.now() / 1000;

function BoostAura({ boost }: { boost: BoostKey }) {
  const color = BOOSTS[boost].couleur;
  const big = boost === "forme_titanesque";
  return (
    <>
      <mesh position={[0, 0.7, 0]}>
        <sphereGeometry args={[1.25, 24, 18]} />
        <meshBasicMaterial color={new THREE.Color(color).multiplyScalar(1.3)} transparent opacity={big ? 0.22 : 0.14} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <Sparkles count={big ? 36 : 22} scale={[2.4, 2.4, 2.4]} position={[0, 0.8, 0]} size={big ? 7 : 5} speed={1.2} color={color} />
      {big && <pointLight color={color} intensity={18} distance={9} position={[0, 1, 0]} />}
    </>
  );
}

export function BattleScene() {
  const cue = useBattleView((s) => s.cue);
  const stadium = useBattleView((s) => s.stadium);
  const battleKind = useBattleView((s) => s.kind);
  const showPlayer = useBattleView((s) => s.player);
  const showEnemy = useBattleView((s) => s.enemy);
  const playerBoost = useBattleView((s) => s.playerBoost);
  const enemyBoost = useBattleView((s) => s.enemyBoost);
  const region = useGame((s) => s.region);
  const hero = useGame((s) => s.hero);
  const theme = WORLD.regions[region].theme;
  const phase = useGame((s) => s.phase);
  const active = phase === "battle";
  const { camera } = useThree();

  const fx = useRef<FxApi | null>(null);
  const anim = useRef({ player: mkSide(), enemy: mkSide() });
  const tweens = useRef<Tween[]>([]);
  const playerGroup = useRef<THREE.Group>(null);
  const enemyGroup = useRef<THREE.Group>(null);
  const dm = useRef(1);
  const dmE = useRef(1);
  const shake = useRef(0);
  const look = useRef(new THREE.Vector3(0, 1, 0));
  const snap = useRef(true);
  const proj = useRef({ on: false, from: new THREE.Vector3(), to: new THREE.Vector3(), t0: 0, dur: 0.35, element: "normal" as ElementType });
  const projMesh = useRef<THREE.Mesh>(null);
  const ball = useRef({ mode: "none" as "none" | "fly" | "rest", pos: new THREE.Vector3(), rot: 0, from: new THREE.Vector3(), t0: 0, glow: 0 });
  const ballGroup = useRef<THREE.Group>(null);
  const ballColor = useRef("#e8404a");
  const sideInit = useRef(false);

  // Reset when a battle starts
  useEffect(() => {
    if (active) {
      anim.current.player = mkSide();
      anim.current.enemy = mkSide();
      tweens.current = [];
      dm.current = 1;
      dmE.current = 1;
      snap.current = true;
      ball.current.mode = "none";
      sideInit.current = true;
    }
  }, [active]);

  const addTween = (dur: number, update: (u: number) => void, done?: () => void) => {
    tweens.current.push({ t0: nowSec(), dur, update, done });
  };

  useEffect(() => {
    if (!cue || !active) return;
    const A = anim.current;
    const posOf = (side: "player" | "enemy") => (side === "player" ? P_POS : E_POS);
    const mid = (side: "player" | "enemy", y = 0.9) => posOf(side).clone().setY(y * (side === "player" && dm.current > 1.2 ? 2 : 1));

    switch (cue.type) {
      case "intro": {
        addTween(
          2.4,
          (u) => {
            const eu = Math.min(1, Math.max(0, (u - 0.1) / 0.3));
            const pu = Math.min(1, Math.max(0, (u - 0.55) / 0.3));
            A.enemy.sx = elastic(eu);
            A.player.sx = elastic(pu);
          },
          () => {
            A.enemy.sx = 1;
            A.player.sx = 1;
          },
        );
        setTimeout(() => fx.current?.burst(mid("enemy", 0.7), "normal", 40, 1), 280);
        setTimeout(() => fx.current?.burst(mid("player", 0.7), "normal", 40, 1), 1350);
        break;
      }
      case "attack": {
        const s = A[cue.side];
        const from = posOf(cue.side);
        const to = posOf(cue.side === "player" ? "enemy" : "player");
        const dir = to.clone().sub(from).setY(0);
        const dist = dir.length();
        dir.normalize();
        const D = dist - 1.9;
        const physical = cue.category === "physical";
        const element = cue.element;
        let impacted = false;
        const impact = () => {
          if (impacted || cue.category === "status") return;
          impacted = true;
          const p = to.clone().setY(1.0);
          fx.current?.burst(p, element, cue.dmax ? 90 : 46, cue.dmax ? 1.6 : 1.1);
          shake.current = Math.max(shake.current, cue.dmax ? 0.55 : 0.22);
        };
        if (cue.category === "status") {
          addTween(0.7, (u) => {
            s.oy = Math.abs(Math.sin(u * Math.PI * 2)) * 0.35;
            fx.current?.sparkle(mid(cue.side, 0.2), TYPE_INFO[element].glow, 2, 1.8, 0.9);
          }, () => (s.oy = 0));
        } else if (physical) {
          addTween(0.9, (u) => {
            let off = 0;
            if (u < 0.3) off = -0.6 * easeOut(u / 0.3);
            else if (u < 0.48) off = -0.6 + (D + 0.6) * easeIn((u - 0.3) / 0.18);
            else off = D * (1 - easeOut((u - 0.48) / 0.52));
            s.ox = dir.x * off;
            s.oz = dir.z * off;
            s.oy = u > 0.3 && u < 0.5 ? 0.25 : 0;
            if (u >= 0.48) impact();
          }, () => {
            s.ox = s.oz = s.oy = 0;
          });
        } else {
          addTween(0.9, (u) => {
            const wind = u < 0.3 ? easeOut(u / 0.3) : 1 - easeOut((u - 0.3) / 0.7);
            s.ox = -dir.x * 0.35 * wind;
            s.oz = -dir.z * 0.35 * wind;
            s.oy = Math.sin(Math.min(1, u / 0.3) * Math.PI) * 0.15;
            if (u > 0.28 && !proj.current.on && !impacted) {
              proj.current.on = true;
              proj.current.from.copy(mid(cue.side, 1.0));
              proj.current.to.copy(mid(cue.side === "player" ? "enemy" : "player", 1.0));
              proj.current.t0 = nowSec();
              proj.current.dur = 0.3;
              proj.current.element = element;
            }
            if (!proj.current.on && impacted === false && u > 0.55) impact();
          }, () => {
            s.ox = s.oz = s.oy = 0;
          });
          // projectile impact callback handled in frame loop via timeout
          setTimeout(() => impact(), 560);
        }
        if (cue.dmax) shake.current = Math.max(shake.current, 0.3);
        break;
      }
      case "hit": {
        const s = A[cue.side];
        addTween(0.55, (u) => {
          s.ox = Math.sin(u * 42) * 0.2 * (1 - u);
          s.blink = Math.floor(u * 16) % 2 === 1;
        }, () => {
          s.ox = 0;
          s.blink = false;
        });
        if (cue.strong) shake.current = Math.max(shake.current, 0.35);
        break;
      }
      case "faint": {
        const s = A[cue.side];
        const p = mid(cue.side, 0.6);
        addTween(1.0, (u) => {
          s.sx = 1 - easeIn(u);
          s.oy = -0.5 * u;
          s.rot = u * 0.6;
        }, () => {
          s.sx = 0;
          s.oy = 0;
          s.rot = 0;
        });
        setTimeout(() => fx.current?.burst(p, "shadow", 36, 0.8), 650);
        break;
      }
      case "sendOut": {
        const s = A[cue.side];
        s.sx = 0;
        s.oy = 0;
        s.rot = 0;
        addTween(0.8, (u) => (s.sx = elastic(u)), () => (s.sx = 1));
        fx.current?.burst(mid(cue.side, 0.7), "normal", 40, 1);
        break;
      }
      case "heal": {
        const p = mid(cue.side, 0.1);
        addTween(0.75, () => fx.current?.sparkle(p, "#7dff9a", 3, 2.4, 0.9));
        break;
      }
      case "stat": {
        const p = mid(cue.side, cue.up ? 0.1 : 2.4);
        const col = cue.up ? "#ffd23f" : "#7a8aff";
        addTween(0.75, () => fx.current?.sparkle(p, col, 3, cue.up ? 2.6 : -2.6, 0.9));
        break;
      }
      case "boost": {
        const p = mid(cue.side, 0.5);
        fx.current?.burst(p, "lumiere", 80, 1.6);
        fx.current?.burst(p, cue.key === "forme_titanesque" ? "feu" : "fee", 50, 1.3);
        shake.current = cue.key === "forme_titanesque" ? 0.5 : 0.25;
        break;
      }
      case "throw": {
        const b = ball.current;
        b.mode = "fly";
        b.t0 = nowSec();
        b.from.set(P_POS.x - 1.6, 1.7, P_POS.z + 1.4);
        b.glow = 0;
        b.rot = 0;
        const target = E_POS.clone().setY(1.0);
        const e = A.enemy;
        addTween(
          1.4,
          (u) => {
            if (u < 0.5) {
              const k = u / 0.5;
              b.pos.lerpVectors(b.from, target, k);
              b.pos.y += Math.sin(k * Math.PI) * 1.8;
              b.rot = k * 12;
            } else if (u < 0.62) {
              const k = (u - 0.5) / 0.12;
              b.pos.copy(target);
              e.sx = 1 - easeOut(k);
            } else {
              const k = Math.min(1, (u - 0.62) / 0.38);
              e.sx = 0;
              b.pos.set(E_POS.x, 1.0 * (1 - easeIn(k)) + 0.25 * easeIn(k) + Math.abs(Math.sin(k * Math.PI * 2)) * 0.25 * (1 - k), E_POS.z);
            }
          },
          () => {
            b.mode = "rest";
            b.pos.set(E_POS.x, 0.25, E_POS.z);
            e.sx = 0;
          },
        );
        setTimeout(() => fx.current?.burst(target, "normal", 40, 1), 700);
        break;
      }
      case "shake": {
        const b = ball.current;
        addTween(0.75, (u) => (b.rot = Math.sin(u * Math.PI * 2) * 0.55), () => (b.rot = 0));
        break;
      }
      case "caught": {
        const b = ball.current;
        const p = E_POS.clone().setY(0.6);
        addTween(1.3, (u) => {
          b.glow = Math.min(1, u * 3);
          fx.current?.sparkle(p, "#ffe066", 2, 2.2, 0.8);
        });
        fx.current?.burst(p, "fairy", 60, 1.2);
        break;
      }
      case "escaped": {
        const b = ball.current;
        const e = A.enemy;
        b.mode = "none";
        fx.current?.burst(E_POS.clone().setY(0.8), "normal", 50, 1.3);
        addTween(0.5, (u) => (e.sx = elastic(u)), () => (e.sx = 1));
        break;
      }
    }
  }, [cue, active]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((state, dtRaw) => {
    if (!active) return;
    const dt = Math.min(dtRaw, 0.05);
    const t = state.clock.elapsedTime;
    const store = useBattleView.getState();

    // Tweens
    const now = nowSec();
    const list = tweens.current;
    for (let i = list.length - 1; i >= 0; i--) {
      const tw = list[i];
      const u = Math.min(1, (now - tw.t0) / tw.dur);
      tw.update(u);
      if (u >= 1) {
        tw.done?.();
        list.splice(i, 1);
      }
    }

    // Taille selon le boost actif
    const sizeOf = (b: BoostKey | null) => (b === "forme_titanesque" ? 2.1 : b === "ascendance" ? 1.18 : b ? 1.08 : 1);
    dm.current += (sizeOf(store.playerBoost) - dm.current) * (1 - Math.exp(-dt * 4));
    dmE.current += (sizeOf(store.enemyBoost) - dmE.current) * (1 - Math.exp(-dt * 4));

    // Combatants
    const A = anim.current;
    const place = (g: THREE.Group | null, base: THREE.Vector3, s: SideAnim, extra: number, faceTo: THREE.Vector3) => {
      if (!g) return;
      const sc = Math.max(0.0001, s.sx) * extra;
      g.visible = s.sx > 0.01 && !s.blink;
      g.position.set(base.x + s.ox, base.y + s.oy, base.z + s.oz);
      g.scale.setScalar(sc);
      g.rotation.set(0, Math.atan2(faceTo.x - base.x, faceTo.z - base.z), s.rot);
    };
    place(playerGroup.current, P_POS, A.player, dm.current, E_POS);
    place(enemyGroup.current, E_POS, A.enemy, dmE.current, P_POS);

    // Projectile
    const pr = proj.current;
    if (pr.on && projMesh.current) {
      const u = Math.min(1, (now - pr.t0) / pr.dur);
      projMesh.current.visible = true;
      projMesh.current.position.lerpVectors(pr.from, pr.to, u);
      projMesh.current.position.y += Math.sin(u * Math.PI) * 0.3;
      projMesh.current.scale.setScalar(0.5 + Math.sin(t * 30) * 0.08);
      (projMesh.current.material as THREE.MeshBasicMaterial).color.set(TYPE_INFO[pr.element].glow).multiplyScalar(1.8);
      fx.current?.trail(projMesh.current.position, pr.element);
      fx.current?.trail(projMesh.current.position, pr.element);
      if (u >= 1) {
        pr.on = false;
        projMesh.current.visible = false;
      }
    } else if (projMesh.current) projMesh.current.visible = false;

    // Ball
    const b = ball.current;
    if (ballGroup.current) {
      ballGroup.current.visible = b.mode !== "none";
      ballGroup.current.position.copy(b.pos);
      ballGroup.current.rotation.set(0, 0, b.mode === "fly" ? b.rot : b.rot);
    }

    // Camera
    const shot = SHOTS[store.shot];
    const mult = 1 + (dm.current - 1) * 0.5;
    const lookV = new THREE.Vector3(...shot.look);
    const posV = new THREE.Vector3(...shot.pos);
    posV.sub(lookV).multiplyScalar(mult).add(lookV);
    posV.x += Math.sin(t * 0.5) * 0.25;
    posV.y += Math.sin(t * 0.7) * 0.12;
    if (snap.current) {
      camera.position.set(...SHOTS.intro.pos);
      look.current.set(...SHOTS.intro.look);
      snap.current = false;
    }
    const k = 1 - Math.exp(-dt * (store.shot === "intro" ? 1.2 : 2.8));
    camera.position.lerp(posV, k);
    look.current.lerp(lookV, k);
    shake.current = Math.max(0, shake.current - dt * 1.4);
    const sh = shake.current;
    camera.position.x += (Math.random() - 0.5) * sh * 0.5;
    camera.position.y += (Math.random() - 0.5) * sh * 0.4;
    camera.lookAt(look.current);
  });


  return (
    <group visible={active}>
      <Sky distance={4000} sunPosition={stadium ? [40, 70, -30] : [-60, 38, 50]} turbidity={stadium ? 6 : 4.2} rayleigh={stadium ? 0.6 : 1.1} mieCoefficient={0.005} mieDirectionalG={0.85} />
      <hemisphereLight args={[stadium ? "#a8c0ff" : "#bfe0ff", stadium ? "#4a5a7a" : "#6f8f55", stadium ? 0.9 : 1.15]} />
      <directionalLight
        position={[10, 22, 14]}
        intensity={stadium ? 2.4 : 2.7}
        color={stadium ? "#fff6e8" : "#fff1d6"}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      <Arena stadium={stadium} theme={theme} />
      {stadium && <Stadium theme={theme} />}
      {!stadium && <Clouds />}
      <Particles apiRef={fx} />

      {/* Combatants */}
      <group ref={playerGroup}>
        {showPlayer && <CreatureModel key={showPlayer.speciesId} speciesId={showPlayer.speciesId} />}
        {playerBoost && <BoostAura boost={playerBoost} />}
      </group>
      <group ref={enemyGroup}>
        {showEnemy && <CreatureModel key={showEnemy.speciesId + showEnemy.uid} speciesId={showEnemy.speciesId} phase={1.7} />}
        {enemyBoost && <BoostAura boost={enemyBoost} />}
      </group>

      {/* Trainers */}
      <group position={[P_POS.x - 3.4, 0, P_POS.z - 1.9]} rotation={[0, Math.atan2(E_POS.x - P_POS.x, E_POS.z - P_POS.z) + 0.2, 0]}>
        <TrainerModel style={heroStyle(hero)} model={hero} />
      </group>
      {battleKind === "trainer" && (
        <group position={[E_POS.x + 2.2, 0, E_POS.z - 2.4]} rotation={[0, Math.atan2(P_POS.x - E_POS.x, P_POS.z - E_POS.z) + 0.2, 0]}>
          <TrainerModel style={{ jacket: theme.palette[1], pants: "#2a2438", cap: theme.palette[3], skin: "#7a4a2e", hair: "#1a1410", pack: theme.palette[0], trim: "#f0d070" }} />
        </group>
      )}

      {/* Projectile & ball */}
      <mesh ref={projMesh} visible={false} geometry={geo("sphere", [0.35, 14, 10])}>
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <group ref={ballGroup} visible={false}>
        <Part shape="dome" args={[0.3]} color="#e8404a" rotation={[0, 0, 0]} outlined={0.02} />
        <Part shape="dome" args={[0.3]} color="#f4f4f4" rotation={[Math.PI, 0, 0]} outlined={0.02} />
        <Part shape="torus" args={[0.3, 0.025]} color="#222222" rotation={[Math.PI / 2, 0, 0]} outlined={false} />
        <mesh geometry={geo("sphere", [0.07, 12, 8])} material={glow("#ffffff", 1.4)} position={[0, 0, 0.3]} />
      </group>
      <Sparkles count={26} scale={[8, 3, 8]} position={[1, 2.5, -2]} size={1.4} speed={0.3} color="#ffffff" />
    </group>
  );
}
