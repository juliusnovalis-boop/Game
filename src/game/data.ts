import accessoriesJson from "../../data/accessories.json";
import boostsJson from "../../data/boosts.json";
import gymsJson from "../../data/gyms.json";
import itemsJson from "../../data/items.json";
import movesJson from "../../data/moves.json";
import pokemonJson from "../../data/pokemon.json";
import chartJson from "../../data/typechart.generated.json";
import typesJson from "../../data/types.json";
import worldJson from "../../data/world.json";
import { buildDesign, type DesignSpec } from "./designs";
import type { BoostKey, Inventory, Move, MoveEffect, RegionId, Species, StatKey } from "./types";

/* -------------------------------------------------------------------------- */
/*  Types & matrice (data/types.json, data/typechart.generated.json)          */
/* -------------------------------------------------------------------------- */

interface RawType {
  id: string;
  nom: string;
  couleur: string;
  region: string;
  origineCulturelle: string;
  mecanique: Record<string, unknown>;
}

function lighten(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => mix(c).toString(16).padStart(2, "0")).join("")}`;
}

export const TYPE_LIST = typesJson as unknown as RawType[];
export const TYPE_INFO: Record<string, { label: string; color: string; glow: string; region: string; origin: string; mechanic: Record<string, unknown> }> = Object.fromEntries(
  TYPE_LIST.map((t) => [t.id, { label: t.nom, color: t.couleur, glow: lighten(t.couleur, 0.5), region: t.region, origin: t.origineCulturelle, mechanic: t.mecanique }]),
);
export const typeInfo = (id: string) => TYPE_INFO[id] ?? TYPE_INFO.normal;
const MATRIX = (chartJson as unknown as { matrix: Record<string, Record<string, number>> }).matrix;

/** Multiplicateur d'un type attaquant contre un ou deux types défenseurs. */
export function typeMultiplier(attack: string, defend: string | string[]): number {
  const defs = Array.isArray(defend) ? defend : [defend];
  return defs.reduce((m, d) => m * (MATRIX[attack]?.[d] ?? 1), 1);
}

/** Capacité multi-types : on retient le meilleur multiplicateur parmi ses types. */
export function moveEffectiveness(moveTypes: string[], defend: string[]): number {
  return Math.max(...moveTypes.map((t) => typeMultiplier(t, defend)));
}

/* -------------------------------------------------------------------------- */
/*  Capacités                                                                 */
/* -------------------------------------------------------------------------- */

interface RawMove {
  id: string;
  nom: string;
  types: string[];
  categorie: "physique" | "special" | "statut";
  puissance: number;
  precision: number;
  pp: number;
  priorite: number;
  effet?: MoveEffect;
  signature?: boolean;
}

export const MOVES: Record<string, Move> = Object.fromEntries(
  (movesJson as unknown as RawMove[]).map((m) => [
    m.id,
    {
      id: m.id,
      name: m.nom,
      type: m.types[0],
      types: m.types,
      category: m.categorie === "physique" ? "physical" : m.categorie === "special" ? "special" : "status",
      power: m.puissance,
      accuracy: m.precision,
      pp: m.pp,
      priority: m.priorite,
      effect: m.effet,
      signature: m.signature,
    } satisfies Move,
  ]),
);
export const getMove = (id: string): Move => MOVES[id] ?? MOVES.normal_1;

/* -------------------------------------------------------------------------- */
/*  Espèces (data/pokemon.json)                                               */
/* -------------------------------------------------------------------------- */

interface RawSpecies {
  id: string;
  nom: string;
  region: string;
  types: string[];
  stats: { pv: number; attaque: number; defense: number; attaqueSpeciale: number; defenseSpeciale: number; vitesse: number };
  arch: string;
  pal: string[];
  scale: number;
  tail: string | null;
  extras: string[];
  glow: boolean;
  evolutions: Array<{ vers: string; niveau: number }>;
  legendaire: boolean;
  stade: number;
  tauxCapture: number;
  expBase: number;
  description: string;
  boosts: Species["boosts"] & Record<string, unknown>;
}

const SIGNATURE: Record<string, string> = {
  soleonix: "rugissement_aurore",
  lunafrika: "eclipse_nocturne",
  gaiatitan: "seisme_originel",
  thundereagal: "foudre_ailee",
  quetzacoatl: "souffle_plumes",
  wendimoth: "hurlement_polaire",
  shinryujin: "dragon_vitrail",
  byakkomara: "eclair_blanc",
  genbushin: "carapace_zen",
  cervanctus: "bramement_sacre",
  fenrixion: "morsure_ragnarok",
  arthurion: "excalibrade_royale",
};
const STATUS_BY_TYPE: Record<string, string> = { feu: "concentration", eau: "voile", plante: "soin", electrik: "survolt", roche: "carapace", fee: "danse_etoilee", tenebres: "regard_sinistre" };
const AILMENT_BY_TYPE: Record<string, string> = { poison: "poudre_toxik", electrik: "cage_eclair", feu: "flamme_follet", sonore: "berceuse" };

function learnsetFor(id: string, types: string[]): Array<[number, string]> {
  const [t1, t2] = types;
  const list: Array<[number, string]> = [[1, "normal_1"]];
  if (t1 !== "normal") list.push([1, `${t1}_1`]);
  list.push([5, t2 && t2 !== "normal" ? `${t2}_1` : (STATUS_BY_TYPE[t1] ?? "rugissement")]);
  list.push([9, "rugissement"]);
  list.push([12, `${t1}_2`]);
  list.push([16, t2 ? `${t2}_2` : "normal_2"]);
  list.push([22, AILMENT_BY_TYPE[t1] ?? (t2 ? AILMENT_BY_TYPE[t2] : undefined) ?? "sieste"]);
  list.push([28, `${t1}_3`]);
  list.push([34, t2 ? `${t2}_3` : "normal_3"]);
  if (SIGNATURE[id]) list.push([30, SIGNATURE[id]]);
  return list;
}

const display = (nom: string) => nom.charAt(0) + nom.slice(1).toLowerCase();

export const SPECIES: Record<string, Species> = Object.fromEntries(
  (pokemonJson as unknown as RawSpecies[]).map((r) => {
    const spec: DesignSpec = { arch: r.arch, pal: r.pal, scale: r.scale, tail: r.tail, extras: r.extras, glow: r.glow };
    const s: Species = {
      id: r.id,
      name: display(r.nom),
      type: r.types[0],
      types: r.types,
      region: r.region,
      base: { hp: r.stats.pv, atk: r.stats.attaque, def: r.stats.defense, spa: r.stats.attaqueSpeciale, spd: r.stats.defenseSpeciale, spe: r.stats.vitesse },
      learnset: learnsetFor(r.id, r.types),
      catchRate: r.tauxCapture,
      expYield: r.expBase,
      evolve: r.evolutions[0] ? { level: r.evolutions[0].niveau, to: r.evolutions[0].vers } : undefined,
      desc: r.description,
      design: buildDesign(spec),
      legendary: r.legendaire,
      stage: r.stade,
      boosts: r.boosts as Species["boosts"],
    };
    return [r.id, s];
  }),
);
export const getSpecies = (id: string): Species => SPECIES[id] ?? SPECIES.zebrillon;
export const SPECIES_ORDER = Object.keys(SPECIES);

/* -------------------------------------------------------------------------- */
/*  Monde (data/world.json)                                                   */
/* -------------------------------------------------------------------------- */

export interface RegionTheme {
  seed: number;
  musique: string;
  ciel: string;
  palette: string[];
  terrain: { grassA: string; grassB: string; dry: string; sand: string; rock: string; dirt: string; seabed: string };
  sky: { sun: number[]; turbidity: number; rayleigh: number; mie: number; fog: string; hemiSky: string; hemiGround: string; sunColor: string; fogNear: number; fogFar: number };
  water: { deep: string; shallow: string };
  props: { arbres: string; rochers: string; centre: string; porte: string; banniereA: string; banniereB: string };
}
export interface RegionData {
  nom: string;
  continent: string;
  villeDepart: string;
  ligue: string;
  professeur: { id: string; nom: string; specialite: string };
  rivaux: string[];
  infirmiere: { nom: string; assistant: string };
  team: { nom: string; chef: string; admins: string[]; flagChef: string };
  boostSignature: BoostKey;
  typesDominants: string[];
  starters: string[];
  legendaires: string[];
  niveauBase: number;
  theme: RegionTheme;
  rencontres: Record<string, Array<[string, number, number]>>;
  traversee: null | { point: string; arrivee: string; vers: RegionId; condition: { badges: number; flag: string; texte: string } };
}
export const WORLD = worldJson as unknown as {
  travel: { openFromStart: boolean; showLockedRegions: boolean };
  ordre: RegionId[];
  regions: Record<RegionId, RegionData>;
};
export const REGION_IDS = WORLD.ordre;

/* -------------------------------------------------------------------------- */
/*  Objets, boosts, accessoires                                               */
/* -------------------------------------------------------------------------- */

interface RawItem {
  id: string;
  nom: string;
  categorie: string;
  region?: string;
  prix?: number;
  description: string;
  bonus?: { zones?: string[]; types?: string[]; multiplicateur: number; partout?: boolean };
  soin?: number;
  ranime?: boolean;
  soinStatut?: boolean;
  typeBoost?: BoostKey;
  typeRelique?: string;
}
export const ITEM_LIST = itemsJson as unknown as RawItem[];
export const ITEMS: Record<string, RawItem> = Object.fromEntries(ITEM_LIST.map((i) => [i.id, i]));
export const isBall = (id: string) => ITEMS[id]?.categorie === "ball" || ITEMS[id]?.categorie === "sphere";
export const itemName = (id: string) => ITEMS[id]?.nom ?? id;

export interface BoostRule {
  nom: string;
  region?: string;
  objet: string;
  duree: number;
  limite: string;
  couleur: string;
  description: string;
  affinite?: string[];
  defaut?: { mult: Partial<Record<StatKey, number>> };
  mult?: number | Partial<Record<StatKey, number>>;
  puissance?: { faible: number; moyen: number; fort: number };
  pvMult?: number;
  puissanceMult?: number;
  typeAjoute?: string;
  immunStatuts?: string[];
  soinEntree?: number;
  statParDefaut?: StatKey;
  signatureMult?: number;
  meteo?: { id: string; tours: number };
  priorite?: number;
  coupDeGrace?: { seuil: number; mult: number };
  auraMult?: number;
  absorption?: number;
  superEfficaceReduit?: number;
  riposte?: number;
}
export const BOOSTS = boostsJson as unknown as Record<BoostKey, BoostRule>;

export interface Accessory {
  id: string;
  nom: string;
  emplacement: string;
  categorie: string;
  prix?: number;
  deblocage?: string;
  activeMecanique?: string;
  visibleSur?: string[];
  couleur?: string;
}
export const ACCESSORIES = accessoriesJson as unknown as Accessory[];

export const START_INVENTORY: Inventory = { sphere: 5, potion: 3 };
export const START_MONEY = 600;
export const MAX_LEVEL = 100;

/* -------------------------------------------------------------------------- */
/*  Arènes (data/gyms.json)                                                   */
/* -------------------------------------------------------------------------- */

export interface Gym {
  id: string;
  region: RegionId;
  numero: number;
  champion: string;
  typeSpecialise: string[];
  badge: string;
  nomBadge: string;
  lieu: string;
  salle: string;
  phrase: string;
  equipe: Array<{ espece: string; niveau: number }>;
  boost: string | null;
}
export const GYMS = gymsJson as unknown as Gym[];
export const gymsOf = (region: RegionId) => GYMS.filter((g) => g.region === region).sort((a, b) => a.numero - b.numero);
export const getGym = (id: string) => GYMS.find((g) => g.id === id);

/** Résout les équipes "auto:<type>" : une espèce non légendaire portant ce type, de préférence de la région. */
export function resolveTeam(entries: Array<{ espece: string; niveau: number }>, region: string, seed = 0): Array<[string, number]> {
  const all = Object.values(SPECIES).filter((s) => !s.legendary);
  return entries.map((e, i) => {
    if (!e.espece.startsWith("auto:")) return [e.espece, e.niveau] as [string, number];
    const type = e.espece.slice(5);
    let pool = all.filter((s) => s.types.includes(type) && s.stage >= 2);
    if (pool.length === 0) pool = all.filter((s) => s.types.includes(type));
    if (pool.length === 0) pool = all.filter((s) => s.region === region && s.stage >= 2);
    const regional = pool.filter((s) => s.region === region);
    const pick = (regional.length ? regional : pool)[(i + seed) % (regional.length ? regional.length : pool.length)];
    return [pick.id, e.niveau] as [string, number];
  });
}
