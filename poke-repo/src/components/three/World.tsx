"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Sky } from "@react-three/drei";
import * as THREE from "three";
import { ACCESSORIES, getSpecies, WORLD } from "@/game/data";
import { createCreature, isAlive } from "@/game/engine";
import { heroStyle, interact, npcList, npcPrompt, type NpcDef } from "@/game/story";
import { live, useGame } from "@/game/store";
import { CAMP, heightAt, isWalkable, levelAt, mulberry32, pickSpecies, randomSpawnPoint, resolveCollisions, slopeAt, zoneAt } from "@/game/world";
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
        else if (!st.dialog) st.setMenuOpen(!st.menuOpen);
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
      if ((k === "e" || k === "enter" || k === " ") && !st.menuOpen && !st.mapOpen && !st.shopOpen && !st.dialog) {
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

    const active = st.phase === "overworld" && !st.menuOpen && !st.mapOpen && !st.shopOpen && !st.dialog;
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
      let best = 3.9;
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
        interact(near.id);
      }
    }
    live.interact = false;
    live.prompt = prompt;
  });

  return (
    <group ref={group}>
      <TrainerModel style={style} walkRef={walk} cape={cape} bracelet={bracelet} />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  PNJ                                                                       */
/* -------------------------------------------------------------------------- */

function NpcView({ npc }: { npc: NpcDef }) {
  const group = useRef<THREE.Group>(null);
  const mark = useRef<THREE.Mesh>(null);
  const y = heightAt(npc.pos.x, npc.pos.z);
  useFrame((state, dt) => {
    const g = group.current;
    if (!g) return;
    const dx = live.px - npc.pos.x;
    const dz = live.pz - npc.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 16) g.rotation.y = lerpAngle(g.rotation.y, Math.atan2(dx, dz), dt * 4);
    if (mark.current) {
      mark.current.position.y = 2.65 + Math.sin(state.clock.elapsedTime * 3 + npc.pos.x) * 0.12;
      mark.current.rotation.y = state.clock.elapsedTime * 2;
      mark.current.visible = d < 34;
    }
  });
  return (
    <group position={[npc.pos.x, y, npc.pos.z]}>
      <group ref={group}>
        <TrainerModel style={npc.style} />
      </group>
      {npc.marker && <mesh ref={mark} geometry={geo("octa", [0.18, 0])} material={glow("#ffd24a", 1.7)} scale={[0.8, 1.5, 0.8]} />}
    </group>
  );
}

function Npcs() {
  const region = useGame((s) => s.region);
  const flags = useGame((s) => s.flags);
  const badges = useGame((s) => s.badges);
  const hero = useGame((s) => s.hero);
  const list = useMemo(() => npcList(), [region, flags, badges, hero]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {list.map((n) => (
        <NpcView key={`${region}-${n.id}-${n.name}`} npc={n} />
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
    for (let i = 0; i < 18; i++) arr.push(spawn.current());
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
    const free = st.phase === "overworld" && !st.menuOpen && !st.mapOpen && !st.shopOpen && !st.dialog;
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

export function World() {
  const phase = useGame((s) => s.phase);
  const region = useGame((s) => s.region);
  const version = useGame((s) => s.worldVersion);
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
      <Camp key={`c-${k}`} />
      <Lab key={`l-${k}`} />
      <StadiumGate key={`s-${k}`} />
      <Clouds />
      <Mountains key={`m-${k}`} />
      <PlayerRig />
      <Npcs key={`n-${k}`} />
      <WildCreatures key={`wc-${k}`} />
    </group>
  );
}
