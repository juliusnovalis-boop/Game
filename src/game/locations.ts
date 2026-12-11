// Couche MONDE (P4-WORLD) : villes, routes, repaires et sanctuaires reliés par des sorties.
// Source : data/world/<région>.json (généré par scripts/gen-world.mjs). Aucune logique de combat ici.
import afikalaJson from "../../data/world/afikala.json";
import ameritopiaJson from "../../data/world/ameritopia.json";
import ashikawaJson from "../../data/world/ashikawa.json";
import euroterraJson from "../../data/world/euroterra.json";
import { WORLD } from "./data";
import type { RegionId } from "./types";
import { configureWorld, type SceneCfg } from "./world";

/* ------------------------------ Types de données --------------------------- */

export interface MapTown {
  id: string;
  nom: string;
  kind: string;
  pos: { x: number; z: number };
  biome: string;
  gymId?: string;
  nurse?: boolean;
  shop?: boolean;
  depart?: boolean;
  ligue?: boolean;
}
export interface MapRoute {
  id: string;
  nom: string;
  de: string;
  vers: string;
  biome: string;
  niveau: [number, number];
  rencontres: Array<[string, number, number]>;
  dresseurs: number;
  admin?: string;
  grunt?: boolean;
}
export interface RegionMap {
  meta: { region: string; continent: string; depart: string; arrivee: string; trainer: string; bounds: { w: number; h: number }; silhouette: number[][]; islands: number[][][] };
  towns: MapTown[];
  arenas: Array<{ gymId: string; town: string; pos: { x: number; z: number }; batiment: string; sallePuzzle: string; chef: string }>;
  centers: Array<{ townId: string; infirmier: string; assistant: string }>;
  routes: MapRoute[];
  hideouts: Array<{ team: string; loc: string; nom: string; boss: string; attach: string; pos: { x: number; z: number }; admins: string[] }>;
  sanctuary: { loc: string; nom: string; attach: string; pos: { x: number; z: number } };
}

export const MAPS: Record<RegionId, RegionMap> = {
  afikala: afikalaJson as unknown as RegionMap,
  ameritopia: ameritopiaJson as unknown as RegionMap,
  ashikawa: ashikawaJson as unknown as RegionMap,
  euroterra: euroterraJson as unknown as RegionMap,
};

export type LocKind = "town" | "route" | "hideout" | "sanctuary";
export interface Exit {
  to: string;
  label: string;
  pos: { x: number; z: number };
  arrive: { x: number; z: number };
  angle: number;
}
export interface Loc {
  id: string;
  region: RegionId;
  kind: LocKind;
  nom: string;
  biome: string;
  town?: MapTown;
  route?: MapRoute;
  exits: Exit[];
  features: { camp: boolean; lab: boolean; gate: boolean; lake: boolean };
  mapPos: { x: number; z: number };
}

/* --------------------------------- Biomes --------------------------------- */

interface Biome {
  label: string;
  terrain?: Partial<Record<"grassA" | "grassB" | "dry" | "sand" | "rock" | "dirt" | "seabed", string>>;
  trees: number;
  rocks: number;
  lake?: boolean;
}
export const BIOMES: Record<string, Biome> = {
  savane: { label: "Savane", terrain: { grassA: "#bdb04c", grassB: "#98a23e", dry: "#d8c577" }, trees: 0.35, rocks: 1 },
  desert: { label: "Désert", terrain: { grassA: "#dcc47e", grassB: "#c9aa5c", dry: "#ebd79f", sand: "#f2dfa5" }, trees: 0.08, rocks: 1.6 },
  foret: { label: "Forêt", terrain: { grassA: "#4f9a3c", grassB: "#2f7a34" }, trees: 1.5, rocks: 0.8 },
  jungle: { label: "Jungle", terrain: { grassA: "#2f9a4a", grassB: "#1f7a3a" }, trees: 1.9, rocks: 0.6 },
  lac: { label: "Rives du lac", trees: 0.9, rocks: 0.8, lake: true },
  montagne: { label: "Montagne", terrain: { grassA: "#8fa05a", grassB: "#6c8048", rock: "#9a948a" }, trees: 0.6, rocks: 2.2 },
  neige: { label: "Neiges", terrain: { grassA: "#e2f2fb", grassB: "#bcd9ea", dry: "#f4fbff", rock: "#9db4c4", dirt: "#cbd8e0" }, trees: 0.5, rocks: 1.4 },
  canyon: { label: "Canyon", terrain: { grassA: "#c4743a", grassB: "#a4552e", dry: "#d89a5a", rock: "#b06040" }, trees: 0.12, rocks: 2.5 },
  prairie: { label: "Prairie", trees: 0.7, rocks: 0.8 },
  riziere: { label: "Rizières", terrain: { grassA: "#8fd05a", grassB: "#5fb040" }, trees: 0.5, rocks: 0.5 },
  bambou: { label: "Bambouseraie", terrain: { grassA: "#6fb85a", grassB: "#3f8a3c" }, trees: 1.7, rocks: 0.8 },
  volcan: { label: "Volcan", terrain: { grassA: "#5a4a40", grassB: "#3a302a", dry: "#7a5a46", rock: "#6a3a2a", dirt: "#4a3a30" }, trees: 0.1, rocks: 2.4 },
  steppe: { label: "Steppe", terrain: { grassA: "#c4c070", grassB: "#a4a050", dry: "#dcd490" }, trees: 0.1, rocks: 1 },
  cote: { label: "Côte", trees: 0.5, rocks: 1.2, lake: true },
  ville: { label: "Ville", trees: 0.4, rocks: 0.4 },
  brume: { label: "Brumes", terrain: { grassA: "#5a8a70", grassB: "#3a6a55" }, trees: 1.6, rocks: 1 },
  fjord: { label: "Fjords", terrain: { grassA: "#7aa070", grassB: "#587f58", rock: "#8a949c" }, trees: 0.8, rocks: 1.8, lake: true },
  ruines: { label: "Ruines", terrain: { grassA: "#a8a860", grassB: "#848c48", dry: "#cfc88a" }, trees: 0.3, rocks: 2 },
  repaire: { label: "Repaire", terrain: { grassA: "#4a4a52", grassB: "#34343c", dry: "#5a5a62", rock: "#3a3a42", dirt: "#2a2a30" }, trees: 0.3, rocks: 1.8 },
  sanctuaire: { label: "Sanctuaire", terrain: { grassA: "#9fd8a0", grassB: "#7fc38a", dry: "#e0f0b0" }, trees: 0.5, rocks: 0.8 },
};

/* ----------------------------- Graphe des lieux ----------------------------- */

export const EXIT_R = 54;
export const ARRIVE_R = 44;
const MIN_SEP = 0.62;
const TAU = Math.PI * 2;

const hashStr = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

interface Link {
  to: string;
  label: string;
  far: { x: number; z: number };
}

export const LOCS = new Map<string, Loc>();

function featuresOf(kind: LocKind, town: MapTown | undefined, biome: string): Loc["features"] {
  const lake = !!BIOMES[biome]?.lake;
  if (kind === "town" && town) return { camp: !!(town.nurse || town.shop), lab: !!town.depart, gate: !!(town.gymId || town.ligue), lake };
  if (kind === "hideout") return { camp: false, lab: false, gate: true, lake: false };
  return { camp: false, lab: false, gate: false, lake: kind === "route" ? lake : false };
}

function placeExits(links: Link[], from: { x: number; z: number }): Exit[] {
  const items = links.map((l) => ({ l, a: Math.atan2(l.far.z - from.z, l.far.x - from.x) })).sort((p, q) => p.a - q.a);
  for (let i = 1; i < items.length; i++) if (items[i].a - items[i - 1].a < MIN_SEP) items[i].a = items[i - 1].a + MIN_SEP;
  return items.map(({ l, a }) => ({
    to: l.to,
    label: l.label,
    angle: a,
    pos: { x: Math.cos(a) * EXIT_R, z: Math.sin(a) * EXIT_R },
    arrive: { x: Math.cos(a) * ARRIVE_R, z: Math.sin(a) * ARRIVE_R },
  }));
}

for (const region of Object.keys(MAPS) as RegionId[]) {
  const m = MAPS[region];
  const town = new Map(m.towns.map((t) => [t.id, t]));
  const links = new Map<string, Link[]>();
  const add = (id: string, l: Link) => links.set(id, [...(links.get(id) ?? []), l]);

  for (const r of m.routes) {
    const a = town.get(r.de)!;
    const b = town.get(r.vers)!;
    add(a.id, { to: r.id, label: `${r.nom} → ${b.nom}`, far: b.pos });
    add(b.id, { to: r.id, label: `${r.nom} → ${a.nom}`, far: a.pos });
    const mid = { x: (a.pos.x + b.pos.x) / 2, z: (a.pos.z + b.pos.z) / 2 };
    add(r.id, { to: a.id, label: a.nom, far: a.pos });
    add(r.id, { to: b.id, label: b.nom, far: b.pos });
    LOCS.set(r.id, { id: r.id, region, kind: "route", nom: `${r.nom} · ${BIOMES[r.biome]?.label ?? r.biome}`, biome: r.biome, route: r, exits: [], features: featuresOf("route", undefined, r.biome), mapPos: mid });
  }
  const hide = m.hideouts[0];
  const sanct = m.sanctuary;
  for (const [special, kind, biome] of [[hide, "hideout", "repaire"], [sanct, "sanctuary", "sanctuaire"]] as const) {
    const id = special.loc;
    const at = town.get(special.attach)!;
    add(at.id, { to: id, label: special.nom, far: special.pos });
    add(id, { to: at.id, label: at.nom, far: at.pos });
    LOCS.set(id, { id, region, kind, nom: special.nom, biome, exits: [], features: featuresOf(kind, undefined, biome), mapPos: special.pos });
  }
  for (const t of m.towns) {
    LOCS.set(t.id, { id: t.id, region, kind: "town", nom: t.nom, biome: t.biome, town: t, exits: [], features: featuresOf("town", t, t.biome), mapPos: t.pos });
  }
  for (const [id, ls] of links) {
    const loc = LOCS.get(id)!;
    loc.exits = placeExits(ls, loc.mapPos);
  }
}

/** Traversées entre continents (master §1.4) : [région, ville du panneau de rive, région d'arrivée, ville d'arrivée]. */
export const CROSSINGS: Array<[RegionId, string, RegionId, string]> = [
  ["afikala", "afi_cap_esperance", "ameritopia", "ame_port_maritimo"],
  ["ameritopia", "ame_port_maritimo", "ashikawa", "ash_ile_epices"],
  ["ashikawa", "ash_steppe_vent", "euroterra", "eur_fjords_debarcadere"],
];
/** La traversée qui part de cette ville (panneau de rive), s'il y en a une. */
export const crossingAt = (townId: string) => {
  const c = CROSSINGS.find((x) => x[1] === townId);
  return c ? { from: c[0], to: c[2] } : undefined;
};

export const getLoc = (id: string) => LOCS.get(id);
export const locationsOf = (region: RegionId) => [...LOCS.values()].filter((l) => l.region === region);
export const departOf = (region: RegionId) => MAPS[region].meta.depart;
export const arrivalOf = (region: RegionId) => MAPS[region].meta.arrivee;
export const townOfGym = (gymId: string) => {
  for (const r of Object.keys(MAPS) as RegionId[]) {
    const a = MAPS[r].arenas.find((x) => x.gymId === gymId);
    if (a) return a.town;
  }
  return undefined;
};

/** Point d'arrivée dans `locId` lorsqu'on vient de `fromId` (juste à l'intérieur de la sortie correspondante). */
export function arrivalSpot(locId: string, fromId?: string): { x: number; z: number } | null {
  const loc = LOCS.get(locId);
  if (!loc) return null;
  const ex = loc.exits.find((e) => e.to === fromId);
  return ex ? ex.arrive : null;
}

/** Sortie touchée par le joueur (rayon 3,4), si elle existe. */
export function exitAt(locId: string, x: number, z: number): Exit | undefined {
  return LOCS.get(locId)?.exits.find((e) => Math.hypot(e.pos.x - x, e.pos.z - z) < 3.4);
}

/* ----------------------------- Configuration 3D ------------------------------ */

export function sceneOf(loc: Loc): SceneCfg {
  const b = BIOMES[loc.biome] ?? BIOMES.prairie;
  const flats = loc.exits.flatMap((e) => [
    { x: e.pos.x, z: e.pos.z, r: 6 },
    { x: e.arrive.x, z: e.arrive.z, r: 6 },
  ]);
  const clear = loc.exits.flatMap((e) => [
    { x: e.pos.x, z: e.pos.z, r: 6 },
    { x: e.arrive.x, z: e.arrive.z, r: 5 },
  ]);
  let path: SceneCfg["path"] = null;
  if (loc.kind === "route") {
    const ex = loc.exits;
    const a = ex[0].arrive;
    const z = ex[1].arrive;
    const dx = z.x - a.x;
    const dz = z.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const off = (hashStr(loc.id) % 2 === 0 ? 1 : -1) * (14 + (hashStr(loc.id) % 9));
    path = [
      [a.x, a.z],
      [(a.x + z.x) / 2 + (-dz / len) * off, (a.z + z.z) / 2 + (dx / len) * off],
      [z.x, z.z],
    ];
  }
  const sanctuary = loc.kind === "sanctuary";
  if (sanctuary) {
    flats.push({ x: 18, z: 9, r: 9 });
    clear.push({ x: 18, z: 9, r: 9 });
  }
  return {
    features: loc.features,
    path,
    flats,
    clear,
    density: { trees: b.trees, rocks: b.rocks },
    wild: loc.kind === "route" ? 1.4 : 0,
    levelRange: loc.route ? loc.route.niveau : null,
    sanctuary,
    crossing: !!(loc.town && crossingAt(loc.town.id)),
  };
}

/** Applique le terrain, la palette et les rencontres de la scène (appelé à chaque changement de lieu). */
export function applyLocation(id: string) {
  const loc = LOCS.get(id);
  if (!loc) return;
  const reg = WORLD.regions[loc.region];
  const b = BIOMES[loc.biome] ?? BIOMES.prairie;
  const table = loc.route?.rencontres;
  const rencontres = table ? { plains: table, forest: table, hills: table, shore: table, far: table } : reg.rencontres;
  configureWorld({
    seed: reg.theme.seed + (hashStr(id) % 997) + 1,
    terrain: { ...reg.theme.terrain, ...(b.terrain ?? {}) },
    niveauBase: reg.niveauBase,
    rencontres,
    scene: sceneOf(loc),
  });
}

export const applyRegion = (region: RegionId) => applyLocation(departOf(region));

export { TAU };
