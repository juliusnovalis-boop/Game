/* Procedural world: terrain height, colours, placements and spawn zones.
   Pure TypeScript (no three.js) so it can be shared by terrain, minimap and gameplay. */

export const WATER_LEVEL = -0.8;
export const CAMP = { x: 0, z: -6 };
export const GATE = { x: 26, z: -24 };
export const LAKE = { x: -28, z: 18 };
export const PLAYER_START = { x: 0, z: 2 };
export const RIVAL_POS = { x: GATE.x + 2.4, z: GATE.z + 5.6 };
/** Sanctuaire des légendaires, à l'écart du village (zone dégagée de végétation). */
export const LEGEND_POS = { x: 18, z: 9 };
export const TERRAIN_SIZE = 220;
export const WORLD_EDGE = 74;

/** Description d'une scène (ville, route, repaire, sanctuaire) : ce qui change d'un lieu à l'autre. */
export interface SceneCfg {
  features: { camp: boolean; lab: boolean; gate: boolean; lake: boolean };
  /** Points de contrôle (p0, p1, p2) du chemin ; null = chemin par défaut du village (camp → portail). */
  path: Array<[number, number]> | null;
  /** Zones aplanies (sorties, sanctuaire) : le sol y est toujours praticable. */
  flats: Array<{ x: number; z: number; r: number }>;
  /** Zones sans végétation. */
  clear: Array<{ x: number; z: number; r: number }>;
  density: { trees: number; rocks: number };
  /** Multiplicateur de créatures sauvages (0 = aucune, en ville). */
  wild: number;
  levelRange: [number, number] | null;
  sanctuary: boolean;
  /** Scène qui porte le panneau de rive d'une traversée entre continents. */
  crossing: boolean;
}
export const DEFAULT_SCENE: SceneCfg = {
  features: { camp: true, lab: true, gate: true, lake: true },
  path: null,
  flats: [],
  clear: [],
  density: { trees: 1, rocks: 1 },
  wild: 1,
  levelRange: null,
  sanctuary: false,
  crossing: false,
};
let SCENE: SceneCfg = DEFAULT_SCENE;
export const getScene = () => SCENE;

/* --------------------------------- noise ---------------------------------- */

function hash2(x: number, y: number, s: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, s: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, s);
  const b = hash2(ix + 1, iy, s);
  const c = hash2(ix, iy + 1, s);
  const d = hash2(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, y: number, seed: number, octaves: number): number {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + i * 17);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* -------------------------------- terrain --------------------------------- */

export function heightAt(x: number, z: number): number {
  const d = Math.hypot(x, z);
  const n = fbm(x * 0.024, z * 0.024, 1 + SEED, 4);
  const ridge = fbm(x * 0.06 + 40, z * 0.06 - 17, 2 + SEED, 3);
  let h = (n - 0.5) * 17 + (ridge - 0.5) * 3;
  h = h * 0.8 + 1.6;
  const island = 1 - smooth(48, WORLD_EDGE + 4, d);
  h = h * island + (island - 1) * 8;
  const F = SCENE.features;
  if (F.camp) h = lerp(h, 0.55, 1 - smooth(7, 16, Math.hypot(x - CAMP.x, z - CAMP.z)));
  if (F.gate) h = lerp(h, 0.9, 1 - smooth(6, 14, Math.hypot(x - GATE.x, z - GATE.z)));
  if (F.lake) h -= (1 - smooth(5, 13, Math.hypot(x - LAKE.x, z - LAKE.z))) * 5.5;
  // Sorties, sanctuaire : toujours sur la terre ferme
  for (const f of SCENE.flats) {
    const k = 1 - smooth(f.r, f.r * 2, Math.hypot(x - f.x, z - f.z));
    if (k > 0) h = lerp(h, Math.max(h, 0.9), k);
  }
  // Une route rehausse le sol bas : on ne traverse jamais l'eau sur le chemin
  if (PATH_POINTS.length) h = lerp(h, Math.max(h, 0.7), 1 - smooth(1.8, 5.5, pathDistance(x, z)));
  return h;
}

export function slopeAt(x: number, z: number): number {
  const e = 0.6;
  const dx = heightAt(x + e, z) - heightAt(x - e, z);
  const dz = heightAt(x, z + e) - heightAt(x, z - e);
  return Math.hypot(dx, dz) / (2 * e);
}

export const isWalkable = (x: number, z: number) => heightAt(x, z) > WATER_LEVEL + 0.08 && Math.hypot(x, z) < WORLD_EDGE;

/* Dirt path from the camp to the stadium gate (quadratic bezier). */
const DEFAULT_PATH: Array<[number, number]> = [
  [CAMP.x, CAMP.z + 3],
  [8, 6],
  [GATE.x - 2, GATE.z + 4],
];
function buildPath(ctrl: Array<[number, number]>): Array<[number, number]> {
  const [p0, p1, p2] = ctrl;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    const c = t * t;
    pts.push([a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1]]);
  }
  return pts;
}
let PATH_POINTS: Array<[number, number]> = buildPath(DEFAULT_PATH);

export function pathPoint(t: number): { x: number; z: number } {
  if (PATH_POINTS.length === 0) return { x: 0, z: 0 };
  const i = Math.max(0, Math.min(PATH_POINTS.length - 1, Math.round(t * (PATH_POINTS.length - 1))));
  return { x: PATH_POINTS[i][0], z: PATH_POINTS[i][1] };
}

export function pathDistance(x: number, z: number): number {
  let best = Infinity;
  for (const [px, pz] of PATH_POINTS) {
    const d = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

type RGB = [number, number, number];
const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
];
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

let C_GRASS_A = hex("#6fbf45");
let C_GRASS_B = hex("#3f9a3c");
let C_GRASS_DRY = hex("#a6c455");
let C_SAND = hex("#ecd9a0");
let C_SEABED = hex("#2f7c78");
let C_ROCK = hex("#8f8a80");
let C_DIRT = hex("#b99a63");

export interface WorldConfig {
  seed: number;
  terrain: { grassA: string; grassB: string; dry: string; sand: string; rock: string; dirt: string; seabed: string };
  niveauBase: number;
  rencontres: Record<string, Array<[string, number, number]>>;
  scene?: SceneCfg;
}
let SEED = 0;
let CFG: WorldConfig | null = null;
/** Configure le monde pour une région : graine de bruit, palette, tables de rencontres. */
export function configureWorld(c: WorldConfig) {
  CFG = c;
  SEED = c.seed;
  SCENE = c.scene ?? DEFAULT_SCENE;
  PATH_POINTS = buildPath(SCENE.path ?? DEFAULT_PATH);
  C_GRASS_A = hex(c.terrain.grassA);
  C_GRASS_B = hex(c.terrain.grassB);
  C_GRASS_DRY = hex(c.terrain.dry);
  C_SAND = hex(c.terrain.sand);
  C_SEABED = hex(c.terrain.seabed);
  C_ROCK = hex(c.terrain.rock);
  C_DIRT = hex(c.terrain.dirt);
  cached = null;
  colliderGrid = null;
}

export function terrainColor(x: number, z: number, h: number, slope: number): RGB {
  const patch = fbm(x * 0.07, z * 0.07, 5 + SEED, 3);
  let c = mix(C_GRASS_B, C_GRASS_A, patch);
  c = mix(c, C_GRASS_DRY, smooth(0.6, 0.85, fbm(x * 0.03 + 7, z * 0.03 + 2, 8 + SEED, 2)) * 0.6);
  c = mix(c, C_GRASS_DRY, smooth(3.5, 6.5, h) * 0.5);
  c = mix(c, C_ROCK, Math.max(smooth(0.55, 1.1, slope), smooth(6.5, 9, h)));
  const pd = pathDistance(x, z);
  c = mix(c, C_DIRT, (1 - smooth(1.1, 2.1, pd)) * 0.9);
  const fCamp = 1 - smooth(5, 9.5, Math.hypot(x - CAMP.x, z - CAMP.z));
  c = mix(c, C_DIRT, (SCENE.features.camp ? fCamp : 0) * 0.55);
  c = mix(c, C_SAND, 1 - smooth(WATER_LEVEL + 0.1, WATER_LEVEL + 0.85, h));
  c = mix(c, C_SEABED, smooth(WATER_LEVEL - 0.2, WATER_LEVEL - 2.2, h));
  return c;
}

/* ------------------------------- zones ------------------------------------ */

export type Zone = "plains" | "forest" | "hills" | "shore" | "far";

export const forestMask = (x: number, z: number) => fbm(x * 0.045 + 100, z * 0.045 + 55, 3 + SEED, 3);

export function zoneAt(x: number, z: number): Zone {
  const h = heightAt(x, z);
  const d = Math.hypot(x, z);
  if (d > 56) return "far";
  if (h > 3.4) return "hills";
  if (h < WATER_LEVEL + 1.4 || (SCENE.features.lake && Math.hypot(x - LAKE.x, z - LAKE.z) < 17)) return "shore";
  if (forestMask(x, z) > 0.55) return "forest";
  return "plains";
}

export function pickSpecies(zone: Zone, level: number, rnd: () => number): string {
  const raw = CFG?.rencontres[zone] ?? CFG?.rencontres.plains ?? [["zebrillon", 1, 1]];
  const table = raw.filter(([, , min]) => level >= min);
  const use = table.length ? table : raw;
  const total = use.reduce((sum, [, w]) => sum + w, 0);
  let r = rnd() * total;
  for (const [id, w] of use) {
    r -= w;
    if (r <= 0) return id;
  }
  return use[0][0];
}

export function levelAt(x: number, z: number, rnd: () => number): number {
  if (SCENE.levelRange) {
    const [lo, hi] = SCENE.levelRange;
    return Math.max(2, Math.min(99, lo + Math.floor(rnd() * (hi - lo + 1))));
  }
  const d = Math.hypot(x - CAMP.x, z - CAMP.z);
  const base = (CFG?.niveauBase ?? 3) + Math.floor(d / 6.5);
  return Math.max(2, Math.min(99, base + Math.floor(rnd() * 3) - 1));
}

export function randomSpawnPoint(rnd: () => number, around?: { x: number; z: number; minDist: number; maxDist: number }) {
  for (let i = 0; i < 80; i++) {
    let x: number;
    let z: number;
    if (around) {
      const a = rnd() * Math.PI * 2;
      const r = around.minDist + rnd() * (around.maxDist - around.minDist);
      x = around.x + Math.cos(a) * r;
      z = around.z + Math.sin(a) * r;
    } else {
      const a = rnd() * Math.PI * 2;
      const r = 12 + Math.sqrt(rnd()) * (WORLD_EDGE - 20);
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
    }
    const h = heightAt(x, z);
    if (h < WATER_LEVEL + 0.7 && rnd() > 0.35) continue;
    if (!isWalkable(x, z)) continue;
    if (Math.hypot(x - CAMP.x, z - CAMP.z) < 12) continue;
    if (Math.hypot(x - GATE.x, z - GATE.z) < 10) continue;
    if (slopeAt(x, z) > 0.8) continue;
    return { x, z };
  }
  return { x: 14, z: 10 };
}

/* ------------------------------ placements -------------------------------- */

export interface WorldData {
  trees: Float32Array; // x,y,z,scale,rot,kind,tint  (7)
  treeCount: number;
  rocks: Float32Array; // x,y,z,scale,rotY,rotX,tint (7)
  rockCount: number;
  grass: Float32Array; // x,y,z,scale,rot,tint (6)
  grassCount: number;
  flowers: Float32Array; // x,y,z,scale,colorIndex (5)
  flowerCount: number;
  colliders: Collider[];
}

export interface Collider {
  x: number;
  z: number;
  r: number;
}

let cached: WorldData | null = null;

/** Positions des PNJ de chaque village (identiques dans les quatre régions). */
export const NPC_POS = {
  nurse: { x: -2.3, z: -3.9 },
  vendor: { x: 3.4, z: -3.2 },
  prof: { x: 7.4, z: -8.0 },
  champion: RIVAL_POS,
  get rival() {
    return pathPoint(0.2);
  },
  get grunt() {
    return pathPoint(0.58);
  },
  get admin() {
    return pathPoint(0.4);
  },
  league: { x: GATE.x - 3.4, z: GATE.z + 7.4 },
  legend: LEGEND_POS,
  /** Panneau de rive (traversée), près du camp : sol toujours aplani et dégagé. */
  crossing: { x: -6.0, z: -1.0 },
};
/** Dresseurs de route : répartis le long du chemin. */
export const trainerPos = (i: number) => pathPoint(Math.min(0.9, 0.28 + 0.2 * i));
export const LAB_POS = { x: 8.2, z: -13.2 };
/** Portée d'interaction (touche E), mesurée depuis le centre du PNJ : elle doit rester supérieure à son rayon de collision
 *  + celui du joueur, sinon on ne pourrait jamais l'atteindre (on s'arrête devant, puis on agit). */
export const INTERACT_RANGE = 3.9;

export function getWorldData(): WorldData {
  if (cached) return cached;
  const rnd = mulberry32(20260720 + SEED * 7919);
  const colliders: Collider[] = [];

  // Éléments présents dans cette scène
  const F = SCENE.features;
  if (F.camp) {
    colliders.push({ x: -5, z: -9.5, r: 2.6 }); // tente
    colliders.push({ x: CAMP.x, z: CAMP.z, r: 0.9 }); // feu de camp
  }
  if (F.gate) {
    colliders.push({ x: GATE.x - 4.6, z: GATE.z, r: 0.9 }); // pilier gauche
    colliders.push({ x: GATE.x + 4.6, z: GATE.z, r: 0.9 }); // pilier droit
    colliders.push({ x: RIVAL_POS.x, z: RIVAL_POS.z, r: 0.55 }); // champion
  }
  if (F.lab) colliders.push({ x: LAB_POS.x, z: LAB_POS.z, r: 3.6 }); // laboratoire
  const anchors: Array<{ x: number; z: number }> = [NPC_POS.rival, NPC_POS.grunt, NPC_POS.admin, trainerPos(0), trainerPos(1), trainerPos(2)];
  if (F.camp) anchors.push(NPC_POS.nurse, NPC_POS.vendor);
  if (F.lab) anchors.push(NPC_POS.prof);
  if (F.gate) anchors.push(NPC_POS.league);
  if (SCENE.sanctuary) anchors.push(NPC_POS.legend);
  if (SCENE.crossing) anchors.push(NPC_POS.crossing);
  for (const a of anchors) colliders.push({ x: a.x, z: a.z, r: 0.5 });

  const tooClose = (x: number, z: number) =>
    (F.camp && Math.hypot(x - CAMP.x, z - CAMP.z) < 11) ||
    (F.gate && Math.hypot(x - GATE.x, z - GATE.z) < 11) ||
    pathDistance(x, z) < 2.6 ||
    (F.camp && Math.hypot(x - PLAYER_START.x, z - PLAYER_START.z) < 6) ||
    (SCENE.sanctuary && Math.hypot(x - LEGEND_POS.x, z - LEGEND_POS.z) < 9) ||
    (F.lab && Math.hypot(x - LAB_POS.x, z - LAB_POS.z) < 6.4) ||
    (SCENE.crossing && Math.hypot(x - NPC_POS.crossing.x, z - NPC_POS.crossing.z) < 4) ||
    (F.gate && Math.hypot(x - NPC_POS.league.x, z - NPC_POS.league.z) < 4) ||
    SCENE.clear.some((c) => Math.hypot(x - c.x, z - c.z) < c.r);

  /** Herbes et fleurs restent traversables, mais ne poussent ni sur les sentiers ni dans l'emprise des bâtiments. */
  const vegBlocked = (x: number, z: number) =>
    pathDistance(x, z) < 1.5 ||
    (F.camp && Math.hypot(x - CAMP.x, z - CAMP.z) < 6.5) ||
    (F.camp && Math.hypot(x + 5, z + 9.5) < 3.6) || // emprise de la tente (r 2,6) : pas d'herbe sous la toile
    (F.gate && Math.hypot(x - GATE.x, z - GATE.z) < 6) ||
    (F.lab && Math.hypot(x - LAB_POS.x, z - LAB_POS.z) < 5.5) ||
    (SCENE.crossing && Math.hypot(x - NPC_POS.crossing.x, z - NPC_POS.crossing.z) < 2.5);

  // Trees
  const treeList: number[] = [];
  const grid = new Map<string, number>();
  const cell = 2.4;
  for (let i = 0; i < 9000 && treeList.length < 7 * 520; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * (WORLD_EDGE - 4);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = heightAt(x, z);
    if (h < WATER_LEVEL + 0.9 || h > 7.5) continue;
    if (tooClose(x, z)) continue;
    const f = smooth(0.5, 0.64, forestMask(x, z));
    if (rnd() > (0.04 + 0.95 * f) * SCENE.density.trees) continue;
    if (slopeAt(x, z) > 0.75) continue;
    const key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
    let crowded = false;
    for (let dx = -1; dx <= 1 && !crowded; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const other = grid.get(`${Math.floor(x / cell) + dx},${Math.floor(z / cell) + dz}`);
        if (other !== undefined) {
          const ox = treeList[other];
          const oz = treeList[other + 2];
          if ((ox - x) ** 2 + (oz - z) ** 2 < cell * cell) {
            crowded = true;
            break;
          }
        }
      }
    }
    if (crowded) continue;
    grid.set(key, treeList.length);
    const scale = 0.8 + rnd() * 0.9;
    const kind = h > 3.2 || rnd() < 0.35 ? 1 : 0;
    treeList.push(x, h - 0.1, z, scale, rnd() * Math.PI * 2, kind, rnd());
    colliders.push({ x, z, r: 0.42 * scale });
  }

  // Rocks
  const rockList: number[] = [];
  for (let i = 0; i < 2500 && rockList.length < 7 * 110; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * (WORLD_EDGE - 6);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = heightAt(x, z);
    if (h < WATER_LEVEL + 0.3) continue;
    if (tooClose(x, z)) continue;
    const prob = (0.12 + smooth(2, 7, h) * 0.6 + smooth(0.3, 0.9, slopeAt(x, z)) * 0.5) * SCENE.density.rocks;
    if (rnd() > prob) continue;
    const scale = 0.5 + rnd() * rnd() * 2.2;
    rockList.push(x, h + scale * 0.12, z, scale, rnd() * Math.PI * 2, rnd() * 0.6, rnd());
    colliders.push({ x, z, r: 0.75 * scale });
  }

  // Grass tufts
  const grassList: number[] = [];
  for (let i = 0; i < 90000 && grassList.length < 6 * 24000; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 62;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = heightAt(x, z);
    if (h < WATER_LEVEL + 0.75 || h > 6.2) continue;
    if (vegBlocked(x, z)) continue;
    const mask = smooth(0.38, 0.56, fbm(x * 0.05 + 9, z * 0.05 - 3, 3 + SEED, 3));
    if (rnd() > 0.1 + mask * 0.9) continue;
    if (slopeAt(x, z) > 0.8) continue;
    grassList.push(x, h - 0.05, z, 0.7 + rnd() * 0.9 + mask * 0.4, rnd() * Math.PI * 2, rnd());
  }

  // Flowers
  const flowerList: number[] = [];
  for (let i = 0; i < 12000 && flowerList.length < 5 * 1300; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 58;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = heightAt(x, z);
    if (h < WATER_LEVEL + 0.9 || h > 5) continue;
    if (vegBlocked(x, z)) continue;
    if (fbm(x * 0.09 + 31, z * 0.09 + 12, 9 + SEED, 2) < 0.58) continue;
    if (rnd() > 0.5) continue;
    flowerList.push(x, h, z, 0.6 + rnd() * 0.7, Math.floor(rnd() * 5));
  }

  cached = {
    trees: new Float32Array(treeList),
    treeCount: treeList.length / 7,
    rocks: new Float32Array(rockList),
    rockCount: rockList.length / 7,
    grass: new Float32Array(grassList),
    grassCount: grassList.length / 6,
    flowers: new Float32Array(flowerList),
    flowerCount: flowerList.length / 5,
    colliders,
  };
  return cached;
}

/* ------------------------------ collisions -------------------------------- */

let colliderGrid: Map<string, Collider[]> | null = null;
const CELL = 6;

function buildGrid() {
  colliderGrid = new Map();
  for (const c of getWorldData().colliders) {
    const key = `${Math.floor(c.x / CELL)},${Math.floor(c.z / CELL)}`;
    const arr = colliderGrid.get(key);
    if (arr) arr.push(c);
    else colliderGrid.set(key, [c]);
  }
}

/** Pushes a circle (x,z,r) out of every collider. Returns the corrected position. */
export function resolveCollisions(x: number, z: number, r: number): { x: number; z: number } {
  if (!colliderGrid) buildGrid();
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  let px = x;
  let pz = z;
  for (let ix = cx - 1; ix <= cx + 1; ix++) {
    for (let iz = cz - 1; iz <= cz + 1; iz++) {
      const list = colliderGrid!.get(`${ix},${iz}`);
      if (!list) continue;
      for (const c of list) {
        const dx = px - c.x;
        const dz = pz - c.z;
        const min = r + c.r;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min) {
          const d = Math.sqrt(d2) || 0.0001;
          px = c.x + (dx / d) * min;
          pz = c.z + (dz / d) * min;
        }
      }
    }
  }
  return { x: px, z: pz };
}
