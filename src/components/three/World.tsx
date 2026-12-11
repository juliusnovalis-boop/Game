"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Sky } from "@react-three/drei";
import * as THREE from "three";
import { ACCESSORIES, getSpecies, gymsOf, WORLD } from "@/game/data";
import { createCreature, isAlive } from "@/game/engine";
import { heroStyle, interact, npcList, npcPrompt, type NpcDef } from "@/game/story";
import { live, useGame } from "@/game/store";
import { exitAt, getLoc } from "@/game/locations";
import { CAMP, GATE, getScene, heightAt, INTERACT_RANGE, isWalkable, LAB_POS, NPC_POS, levelAt, mulberry32, pickSpecies, randomSpawnPoint, resolveCollisions, slopeAt, zoneAt } from "@/game/world";
import { CreatureModel } from "./CreatureModel";
import { Camp, Clouds, Lab, Mountains, StadiumGate, SunRig } from "./Landmarks";
import { Terrain, Water } from "./Terrain";
import { TrainerModel } from "./TrainerModel";
import { Flowers, Grass, Rocks, Trees } from "./Vegetation";
import { geo, glow } from "./toon";

const TAU = Math.PI * 2;
function lerpAngle(a: number, b: number, t: number) {
  const d = ((((b - a) % TAU) + TAU + Math.PI) % TAU) - Math.PI;
  return a + d * Math.min(1, t);
}

/* -------------------------------------------------------------------------- */
/*  Joueur + caméra                                                           */
/* -------------------------------------------------------------------------- */

function PlayerRig() {
  const group = useRef<THREE.Group>(null);
  const walk = useRef(0);
  const s = useRef({ x: live.px, z: live.pz, heading: 0, vx: 0, vz: 0, yaw: 0.5, pitch: 0.4, dist: 9, snap: true, timeAcc: 0 });
  const keys = useRef<Set<string>>(new Set());
  const exitLock = useRef(false);
  const npcs = useRef<NpcDef[]>([]);
  const camTarget = useMemo(() => new THREE.Vector3(), []);
  const camWanted = useMemo(() => new THREE.Vector3(), []);
  const { camera, gl } = useThree();
  const hero = useGame((st) => st.hero);
  const equipped = useGame((st) => st.equipped);
  const style = useMemo(() => heroStyle(hero), [hero]);
  const cape = equipped.dos ? ACCESSORIES.find((a) => a.id === equipped.dos)?.couleur : undefined;
  const bracelet = equipped.poignet ? ACCESSORIES.find((a) => a.id === equipped.poignet)?.couleur : undefined;

  useEffect(() => {
    const update = () => {
      npcs.current = npcList();
    };
    update();
    return useGame.subscribe(update);
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      keys.current.add(k);
      const st = useGame.getState();
      if (st.phase !== "overworld") return;
      if (k === "escape" || k === "m" || k === "tab") {
        e.preventDefault();
        if (st.mapOpen) st.setMapOpen(false);
        else if (st.shopOpen) st.setShopOpen(false);
        else if (!st.dialog && !st.puzzle) st.setMenuOpen(!st.menuOpen);
        return;
      }
      if (k === "y") {
        e.preventDefault();
        if (st.dialog) return;
        if (st.mapOpen) st.setMapOpen(false);
        else if ((st.inventory.carte_continents ?? 0) > 0 || st.sandbox) st.setMapOpen(true);
        else st.toast("Vous n'avez pas encore la Carte des Quatre Continents : voyez la Professeure.");
        return;
      }
      if ((k === "e" || k === "enter" || k === " ") && !st.menuOpen && !st.mapOpen && !st.shopOpen && !st.dialog && !st.puzzle) {
        e.preventDefault();
        live.interact = true;
      }
      if (k.startsWith("arrow") || k === " ") e.preventDefault();
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const blur = () => keys.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);

    const el = gl.domElement;
    let dragging = false;
    let lx = 0;
    let ly = 0;
    const pd = (e: PointerEvent) => {
      dragging = true;
      lx = e.clientX;
      ly = e.clientY;
    };
    const pm = (e: PointerEvent) => {
      if (!dragging) return;
      s.current.yaw -= (e.clientX - lx) * 0.0055;
      s.current.pitch = Math.max(0.12, Math.min(1.15, s.current.pitch + (e.clientY - ly) * 0.0038));
      lx = e.clientX;
      ly = e.clientY;
    };
    const pu = () => {
      dragging = false;
    };
    const wheel = (e: WheelEvent) => {
      s.current.dist = Math.max(5, Math.min(15, s.current.dist + e.deltaY * 0.01));
    };
    el.addEventListener("pointerdown", pd);
    window.addEventListener("pointermove", pm);
    window.addEventListener("pointerup", pu);
    el.addEventListener("wheel", wheel, { passive: true });
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      el.removeEventListener("pointerdown", pd);
      window.removeEventListener("pointermove", pm);
      window.removeEventListener("pointerup", pu);
      el.removeEventListener("wheel", wheel);
    };
  }, [gl]);

  useFrame((state, dtRaw) => {
    const st = useGame.getState();
    const p = s.current;
    const dt = Math.min(dtRaw, 0.05);
    const t = state.clock.elapsedTime;
    const g = group.current;

    if (st.phase === "title" || st.phase === "charselect") {
      const a = t * 0.07 + 0.8;
      camera.position.set(CAMP.x + Math.cos(a) * 15, heightAt(CAMP.x, CAMP.z) + 6.2, CAMP.z + 2 + Math.sin(a) * 15);
      camera.lookAt(CAMP.x, 2.0, CAMP.z + 2);
      live.cam.x = camera.position.x;
      live.cam.y = camera.position.y;
      live.cam.z = camera.position.z;
      live.px = 0;
      live.pz = 2;
      if (g) {
        g.position.set(0, heightAt(0, 2), 2);
        g.rotation.y = 2.4;
      }
      p.snap = true;
      return;
    }
    if (st.phase !== "overworld" && st.phase !== "transition") {
      p.snap = true;
      return;
    }

    if (live.teleport) {
      p.x = live.teleport.x;
      p.z = live.teleport.z;
      p.vx = 0;
      p.vz = 0;
      live.teleport = null;
      p.snap = true;
    }

    const active = st.phase === "overworld" && !st.menuOpen && !st.mapOpen && !st.shopOpen && !st.dialog && !st.puzzle;
    let ix = 0;
    let iy = 0;
    let run = false;
    if (active) {
      const k = keys.current;
      ix = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("q") || k.has("arrowleft") ? 1 : 0) + live.moveX;
      iy = (k.has("w") || k.has("z") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0) + live.moveY;
      if (k.has("x")) p.yaw += dt * 1.8;
      if (k.has("c")) p.yaw -= dt * 1.8;
      run = k.has("shift") || live.run;
    }
    let len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
      len = 1;
    }
    const speed = (run ? 7.8 : 4.4) * len;
    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    const rx = Math.cos(p.yaw);
    const rz = -Math.sin(p.yaw);
    const k2 = 1 - Math.exp(-dt * 12);
    p.vx += ((fx * iy + rx * ix) * speed - p.vx) * k2;
    p.vz += ((fz * iy + rz * ix) * speed - p.vz) * k2;

    let nx = p.x + p.vx * dt;
    let nz = p.z + p.vz * dt;
    if (!isWalkable(nx, nz)) {
      if (isWalkable(nx, p.z)) nz = p.z;
      else if (isWalkable(p.x, nz)) nx = p.x;
      else {
        nx = p.x;
        nz = p.z;
        p.vx = 0;
        p.vz = 0;
      }
    }
    const c = resolveCollisions(nx, nz, 0.38);
    if (isWalkable(c.x, c.z)) {
      nx = c.x;
      nz = c.z;
    } else {
      nx = p.x;
      nz = p.z;
    }
    p.x = nx;
    p.z = nz;

    const spd = Math.hypot(p.vx, p.vz);
    walk.current += ((spd > 0.5 ? Math.min(1.4, spd / 4.4) : 0) - walk.current) * (1 - Math.exp(-dt * 10));
    if (spd > 0.4) p.heading = lerpAngle(p.heading, Math.atan2(p.vx, p.vz), 1 - Math.exp(-dt * 14));

    const y = heightAt(p.x, p.z);
    if (g) {
      g.position.set(p.x, y, p.z);
      g.rotation.y = p.heading;
    }
    live.px = p.x;
    live.pz = p.z;
    live.yaw = p.yaw;

    camTarget.set(p.x, y + 1.5, p.z);
    const cp = Math.cos(p.pitch);
    // Distance libre derrière le joueur : la caméra ne traverse jamais une canopée dense.
    let useDist = p.dist;
    for (let d = p.dist; d >= 5.0; d -= 0.8) {
      useDist = d;
      const cx = p.x + Math.sin(p.yaw) * cp * d;
      const cz = p.z + Math.cos(p.yaw) * cp * d;
      const r = resolveCollisions(cx, cz, 1.3);
      if (Math.abs(r.x - cx) < 0.02 && Math.abs(r.z - cz) < 0.02) break;
    }
    camWanted.set(p.x + Math.sin(p.yaw) * cp * useDist, y + 1.5 + Math.sin(p.pitch) * Math.max(useDist, 8), p.z + Math.cos(p.yaw) * cp * useDist);
    const minY = heightAt(camWanted.x, camWanted.z) + 0.9;
    if (camWanted.y < minY) camWanted.y = minY;
    if (p.snap) {
      camera.position.copy(camWanted);
      p.snap = false;
    } else camera.position.lerp(camWanted, 1 - Math.exp(-dt * 7));
    camera.lookAt(camTarget);
    live.cam.x = camera.position.x;
    live.cam.y = camera.position.y;
    live.cam.z = camera.position.z;

    if (st.phase === "overworld") {
      p.timeAcc += dt;
      if (p.timeAcc >= 1) {
        st.tickPlayTime(1);
        p.timeAcc -= 1;
      }
    }

    // Interactions avec les PNJ du village
    let prompt = "";
    if (active) {
      let near: NpcDef | null = null;
      let best = INTERACT_RANGE;
      for (const n of npcs.current) {
        const d = Math.hypot(p.x - n.pos.x, p.z - n.pos.z);
        if (d < best) {
          best = d;
          near = n;
        }
      }
      if (near) prompt = npcPrompt(near);
      if (live.interact && near) {
        live.interact = false;
        interact(near.id, near.ref);
      }
    }
    live.interact = false;
    live.prompt = prompt;

    // Sorties vers les scènes voisines (villes, routes, repaires, sanctuaires)
    if (active) {
      const hit = exitAt(st.location, p.x, p.z);
      if (hit && !exitLock.current) {
        exitLock.current = true;
        st.goTo(hit.to, st.location);
      } else if (!hit) exitLock.current = false;
    }
  });

  return (
    <group ref={group}>
      <TrainerModel style={style} model={hero} walkRef={walk} cape={cape} bracelet={bracelet} />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  PNJ                                                                       */
/* -------------------------------------------------------------------------- */

/** Étiquette 3D (sprite à texture canvas, sans DOM) : visible seulement à proximité, toujours face caméra. */
function WorldLabel({ text, position, range = 16 }: { text: string; position: [number, number, number]; range?: number }) {
  const ref = useRef<THREE.Sprite>(null);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 110;
    const g = c.getContext("2d")!;
    g.fillStyle = "rgba(8,14,40,0.84)";
    g.beginPath();
    g.roundRect(4, 4, 632, 102, 51);
    g.fill();
    g.strokeStyle = "rgba(255,210,74,0.9)";
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = "#fff4d0";
    g.textAlign = "center";
    g.textBaseline = "middle";
    // on réduit d'abord la police (44 → 26 px) pour garder le texte entier, on ne tronque qu'en dernier recours
    let size = 44;
    g.font = `900 ${size}px sans-serif`;
    while (g.measureText(text).width > 590 && size > 26) {
      size -= 2;
      g.font = `900 ${size}px sans-serif`;
    }
    let t = text;
    while (g.measureText(t).width > 590 && t.length > 6) t = t.slice(0, -2) + "…";
    g.fillText(t, 320, 58);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, [text]);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(() => {
    const s = ref.current;
    if (!s) return;
    const d = Math.hypot(live.px - position[0], live.pz - position[2]);
    s.visible = d < range;
    if (s.visible) (s.material as THREE.SpriteMaterial).opacity = Math.min(1, (range - d) / 4);
  });
  return (
    <sprite ref={ref} position={position} scale={[5.2, 0.9, 1]} visible={false} renderOrder={20}>
      <spriteMaterial map={tex} transparent depthTest={false} toneMapped={false} />
    </sprite>
  );
}

/** Panneau de rive d'une traversée : poteau, écriteau et socle de pierre posés au sol, étiquette lisible de loin. */
function CrossingSign({ label }: { label: string }) {
  return (
    <group>
      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.34, 0.4, 0.18, 8]} />
        <meshToonMaterial color="#9a948a" />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 2.2, 6]} />
        <meshToonMaterial color="#6b4a2a" />
      </mesh>
      <mesh position={[0, 2.05, 0.04]}>
        <boxGeometry args={[1.6, 0.5, 0.08]} />
        <meshToonMaterial color="#d9c08a" />
      </mesh>
      <mesh position={[0.55, 1.62, 0.04]} rotation={[0, 0, -0.18]}>
        <boxGeometry args={[1.0, 0.32, 0.07]} />
        <meshToonMaterial color="#c8b078" />
      </mesh>
      <WorldLabel text={label} position={[0, 3.05, 0]} range={26} />
    </group>
  );
}

/** Nom des bâtiments affiché à l'approche : infirmerie, boutique, laboratoire, arène du champion, ligue, repaire. */
function BuildingLabels() {
  const location = useGame((s) => s.location);
  const region = useGame((s) => s.region);
  const loc = getLoc(location);
  const items = useMemo(() => {
    if (!loc) return [];
    const F = loc.features;
    const t = loc.town;
    const out: Array<{ text: string; x: number; z: number; h: number }> = [];
    if (F.camp && t?.nurse) out.push({ text: "Infirmerie", x: NPC_POS.nurse.x, z: NPC_POS.nurse.z, h: 3.4 });
    if (F.camp && t?.shop) out.push({ text: "Boutique", x: NPC_POS.vendor.x, z: NPC_POS.vendor.z, h: 3.4 });
    if (F.lab) out.push({ text: `Laboratoire — ${WORLD.regions[region].professeur.nom}`, x: LAB_POS.x, z: LAB_POS.z, h: 7.2 });
    if (F.gate) {
      const gym = t?.gymId ? gymsOf(region).find((g) => g.id === t.gymId) : undefined;
      const text = gym ? `Arène de ${gym.champion}` : t?.ligue ? "Ligue" : loc.kind === "hideout" ? "Repaire" : "Portail";
      out.push({ text, x: GATE.x, z: GATE.z, h: 6.2 });
    }
    return out;
  }, [loc, region]);
  return (
    <>
      {items.map((i) => (
        <WorldLabel key={i.text} text={i.text} position={[i.x, heightAt(i.x, i.z) + i.h, i.z]} range={18} />
      ))}
    </>
  );
}

function NpcView({ npc }: { npc: NpcDef }) {
  const group = useRef<THREE.Group>(null);
  const mark = useRef<THREE.Mesh>(null);
  const walk = useRef(0);
  const y = heightAt(npc.pos.x, npc.pos.z);
  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const dx = live.px - npc.pos.x;
    const dz = live.pz - npc.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 16 && !npc.sign) g.rotation.y = lerpAngle(g.rotation.y, Math.atan2(dx, dz), dt * 4);
    if (mark.current) {
      mark.current.position.y = (npc.creature ? 2.4 * getSpecies(npc.creature).design.scale + 0.5 : 2.65) + Math.sin(state.clock.elapsedTime * 3 + npc.pos.x) * 0.12;
      mark.current.rotation.y = state.clock.elapsedTime * 2;
      mark.current.visible = d < 34;
    }
  });
  return (
    <group position={[npc.pos.x, y, npc.pos.z]}>
      <group ref={group}>
        {npc.sign ? <CrossingSign label={npc.sign} /> : npc.creature ? <CreatureModel speciesId={npc.creature} walkRef={walk} phase={npc.pos.x} /> : <TrainerModel style={npc.style} model={npc.model} />}
      </group>
      {npc.creature && <pointLight position={[0, 3.2, 0]} color="#ffe2b0" intensity={3.5} distance={12} />}
      {npc.marker && <mesh ref={mark} geometry={geo("octa", [0.18, 0])} material={glow("#ffd24a", 1.7)} scale={[0.8, 1.5, 0.8]} />}
    </group>
  );
}

function Npcs() {
  const region = useGame((s) => s.region);
  const flags = useGame((s) => s.flags);
  const badges = useGame((s) => s.badges);
  const hero = useGame((s) => s.hero);
  const location = useGame((s) => s.location);
  const list = useMemo(() => npcList(), [region, flags, badges, hero, location]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {list.map((n) => (
        <NpcView key={`${location}-${n.id}-${n.name}`} npc={n} />
      ))}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Créatures sauvages                                                        */
/* -------------------------------------------------------------------------- */

interface Wild {
  id: string;
  speciesId: string;
  level: number;
  zone: string;
  x: number;
  z: number;
  hx: number;
  hz: number;
  heading: number;
  aggressive: boolean;
  tx: number | null;
  tz: number | null;
  wait: number;
  cool: number;
  walk: { current: number };
  group: THREE.Group | null;
}

function WildView({ wild }: { wild: Wild }) {
  const mark = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (mark.current) {
      mark.current.position.y = 2.2 * getSpecies(wild.speciesId).design.scale + Math.sin(state.clock.elapsedTime * 4 + wild.x) * 0.1;
      mark.current.rotation.y = state.clock.elapsedTime * 3;
    }
  });
  return (
    <group
      ref={(g) => {
        wild.group = g;
      }}
      position={[wild.x, heightAt(wild.x, wild.z), wild.z]}
    >
      <CreatureModel speciesId={wild.speciesId} walkRef={wild.walk} phase={wild.x} />
      {wild.aggressive && <mesh ref={mark} geometry={geo("octa", [0.14, 0])} material={glow("#ff3355", 1.7)} scale={[0.8, 1.6, 0.8]} />}
    </group>
  );
}

function WildCreatures() {
  const wilds = useRef<Wild[]>([]);
  const [list, setList] = useState<Wild[]>([]);
  const nextId = useRef(0);
  const cooldown = useRef(0);
  const rnd = useMemo(() => mulberry32((Date.now() & 0xffffff) | 1), []);
  const outcome = useGame((s) => s.lastOutcome);
  const frame = useRef(0);
  // Une scène remplacée ne doit plus déclencher de combat (course entre démontage et changement de lieu)
  const mountVersion = useRef(useGame.getState().worldVersion);

  const spawn = useRef((near?: { x: number; z: number }): Wild => {
    const p = near ? randomSpawnPoint(rnd, { x: near.x, z: near.z, minDist: 26, maxDist: 62 }) : randomSpawnPoint(rnd);
    const level = levelAt(p.x, p.z, rnd);
    const zone = zoneAt(p.x, p.z);
    return {
      id: `w${nextId.current++}`,
      speciesId: pickSpecies(zone, level, rnd),
      level,
      zone,
      x: p.x,
      z: p.z,
      hx: p.x,
      hz: p.z,
      heading: rnd() * TAU,
      aggressive: rnd() < 0.3,
      tx: null,
      tz: null,
      wait: rnd() * 3,
      cool: 0,
      walk: { current: 0 },
      group: null,
    };
  });

  useEffect(() => {
    const arr: Wild[] = [];
    const count = Math.round(18 * getScene().wild);
    for (let i = 0; i < count; i++) arr.push(spawn.current());
    wilds.current = arr;
    setList(arr);
  }, []);

  useEffect(() => {
    if (!outcome) return;
    cooldown.current = 2.5;
    const w = wilds.current.find((x) => x.id === outcome.wildId);
    if (!w) return;
    if (outcome.result === "win" || outcome.result === "caught") {
      const fresh = spawn.current({ x: live.px, z: live.pz });
      wilds.current = wilds.current.map((x) => (x === w ? fresh : x));
      setList(wilds.current);
    } else w.cool = 12;
  }, [outcome]);

  useFrame((_, dtRaw) => {
    const st = useGame.getState();
    const dt = Math.min(dtRaw, 0.05);
    const free = st.worldVersion === mountVersion.current && st.phase === "overworld" && !st.menuOpen && !st.mapOpen && !st.shopOpen && !st.dialog && !st.puzzle;
    const idle = st.phase === "title" || st.phase === "charselect";
    const hunting = free && st.party.length > 0;
    if (cooldown.current > 0) cooldown.current -= dt;
    frame.current++;

    for (const w of wilds.current) {
      if (w.cool > 0) w.cool -= dt;
      const dx = live.px - w.x;
      const dz = live.pz - w.z;
      const d = Math.hypot(dx, dz);
      let speed = 0;

      if (free || idle) {
        if (hunting && w.aggressive && w.cool <= 0 && d < 12) {
          w.heading = lerpAngle(w.heading, Math.atan2(dx, dz), dt * 8);
          speed = 3.8;
          w.tx = null;
          w.wait = 0;
        } else if (w.wait > 0) w.wait -= dt;
        else {
          if (w.tx === null) {
            const a = rnd() * TAU;
            const r = 2 + rnd() * 7;
            const tx = w.hx + Math.cos(a) * r;
            const tz = w.hz + Math.sin(a) * r;
            if (isWalkable(tx, tz) && slopeAt(tx, tz) < 0.9) {
              w.tx = tx;
              w.tz = tz;
            } else w.wait = 0.6;
          }
          if (w.tx !== null && w.tz !== null) {
            const ddx = w.tx - w.x;
            const ddz = w.tz - w.z;
            if (Math.hypot(ddx, ddz) < 0.45) {
              w.tx = null;
              w.wait = 1.5 + rnd() * 3.5;
            } else {
              w.heading = lerpAngle(w.heading, Math.atan2(ddx, ddz), dt * 6);
              speed = 1.5;
            }
          }
        }
        if (speed > 0) {
          const nx = w.x + Math.sin(w.heading) * speed * dt;
          const nz = w.z + Math.cos(w.heading) * speed * dt;
          if (isWalkable(nx, nz) && slopeAt(nx, nz) < 1.1) {
            const c = resolveCollisions(nx, nz, 0.4);
            w.x = c.x;
            w.z = c.z;
          } else {
            w.tx = null;
            w.wait = 0.6;
          }
        }
      }

      w.walk.current += (Math.min(1, speed / 1.6) - w.walk.current) * Math.min(1, dt * 8);
      if (w.group) {
        w.group.position.set(w.x, heightAt(w.x, w.z), w.z);
        w.group.rotation.y = w.heading;
      }

      const reach = 1.3 + 0.55 * getSpecies(w.speciesId).design.scale;
      if (hunting && cooldown.current <= 0 && w.cool <= 0 && d < reach) {
        cooldown.current = 4;
        if (!st.party.some(isAlive)) {
          st.toast("Vos créatures sont K.O. ! Faites-vous soigner au Centre.");
          continue;
        }
        st.startBattle({ kind: "wild", enemyParty: [createCreature(w.speciesId, w.level)], stadium: false, wildId: w.id, zone: w.zone });
      }
    }
    if (frame.current % 5 === 0) live.wilds = wilds.current.map((w) => ({ x: w.x, z: w.z, aggressive: w.aggressive }));
  });

  return (
    <>
      {list.map((w) => (
        <WildView key={w.id} wild={w} />
      ))}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Assemblage du monde                                                       */
/* -------------------------------------------------------------------------- */

/** Étiquette de sortie : sprite 3D (texture canvas), sans DOM, donc sûr au remontage de scène. */
function ExitLabel({ text }: { text: string }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 110;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(8,14,40,0.82)';
    g.beginPath();
    g.roundRect(4, 4, 632, 102, 51);
    g.fill();
    g.strokeStyle = 'rgba(125,249,255,0.8)';
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#e6fdff';
    g.font = '900 44px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let t = '➜ ' + text;
    while (g.measureText(t).width > 590 && t.length > 6) t = t.slice(0, -2);
    g.fillText(t, 320, 58);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, [text]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <sprite position={[0, 5.6, 0]} scale={[6.4, 1.1, 1]}>
      <spriteMaterial map={tex} transparent depthTest={false} toneMapped={false} />
    </sprite>
  );
}

/** Portail lumineux vers une scène voisine : le nom de la destination flotte au-dessus. */
function ExitGate({ x, z, label }: { x: number; z: number; label: string }) {
  const y = heightAt(x, z);
  const rot = Math.atan2(-x, -z);
  const glowRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const m = glowRef.current?.material as THREE.MeshBasicMaterial | undefined;
    if (m) m.opacity = 0.22 + Math.sin(state.clock.elapsedTime * 2.2) * 0.08;
  });
  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]}>
      {[-2.3, 2.3].map((px) => (
        <mesh key={px} position={[px, 1.9, 0]}>
          <boxGeometry args={[0.55, 3.8, 0.55]} />
          <meshToonMaterial color="#e8e0c8" />
        </mesh>
      ))}
      <mesh position={[0, 3.9, 0]}>
        <boxGeometry args={[5.6, 0.5, 0.6]} />
        <meshToonMaterial color="#7df9ff" />
      </mesh>
      <mesh ref={glowRef} position={[0, 1.8, 0]}>
        <planeGeometry args={[4.1, 3.5]} />
        <meshBasicMaterial color="#7df9ff" transparent opacity={0.25} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <ExitLabel text={label} />
    </group>
  );
}

function ExitGates() {
  const location = useGame((s) => s.location);
  const loc = getLoc(location);
  if (!loc) return null;
  return (
    <>
      {loc.exits.map((e) => (
        <ExitGate key={e.to} x={e.pos.x} z={e.pos.z} label={e.label} />
      ))}
    </>
  );
}

export function World() {
  const phase = useGame((s) => s.phase);
  const region = useGame((s) => s.region);
  const version = useGame((s) => s.worldVersion);
  const location = useGame((s) => s.location);
  const feat = getLoc(location)?.features ?? { camp: true, lab: true, gate: true, lake: true };
  const sky = WORLD.regions[region].theme.sky;
  const visible = phase === "title" || phase === "charselect" || phase === "overworld" || phase === "transition";
  const k = `${region}-${version}`;
  return (
    <group visible={visible}>
      <Sky distance={4000} sunPosition={sky.sun as [number, number, number]} turbidity={sky.turbidity} rayleigh={sky.rayleigh} mieCoefficient={sky.mie} mieDirectionalG={0.85} />
      <SunRig />
      <Terrain key={`t-${k}`} />
      <Water key={`w-${k}`} />
      <Trees key={`tr-${k}`} />
      <Rocks key={`r-${k}`} />
      <Flowers key={`f-${k}`} />
      <Grass key={`g-${k}`} />
      {feat.camp && <Camp key={`c-${k}`} />}
      {feat.lab && <Lab key={`l-${k}`} />}
      {feat.gate && <StadiumGate key={`s-${k}`} />}
      <ExitGates key={`x-${k}`} />
      <BuildingLabels key={`b-${k}`} />
      <Clouds />
      <Mountains key={`m-${k}`} />
      <PlayerRig />
      <Npcs key={`n-${k}`} />
      <WildCreatures key={`wc-${k}`} />
    </group>
  );
}
