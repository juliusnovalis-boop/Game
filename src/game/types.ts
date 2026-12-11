export type ElementType = string;
export type StatKey = "atk" | "def" | "spa" | "spd" | "spe";
export type MoveCategory = "physical" | "special" | "status";
export type StatusId = "poison" | "paralysie" | "sommeil" | "brulure" | "gel";
export type Weather = "soleilIntense" | "pluie" | "orage" | "brume" | "sable" | "neige" | "nuit";
export type BoostKey =
  | "ascendance"
  | "frappe_heritage"
  | "forme_titanesque"
  | "masqueveil"
  | "totem_spirit"
  | "satori_yokai"
  | "benediction_runique";
export type RegionId = "afikala" | "ameritopia" | "ashikawa" | "euroterra";

export interface MoveEffect {
  stat?: { stat: StatKey; stages: number; cible: "soi" | "adversaire" };
  soin?: number;
  statut?: { id: StatusId; chance: number };
  metMeteo?: Weather;
}

export interface Move {
  id: string;
  name: string;
  type: ElementType; // type principal (couleur d'interface)
  types: ElementType[];
  category: MoveCategory;
  power: number;
  accuracy: number;
  pp: number;
  priority: number;
  effect?: MoveEffect;
  signature?: boolean;
}

export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

export type EarKind = "point" | "long" | "round" | "bat" | "leaf" | "ribbon";
export type TailKind = "flame" | "leaf" | "bolt" | "puff" | "fin" | "long";
export type ExtraKind = "shell" | "crystals" | "wings" | "horns" | "crest" | "spikes" | "bulb" | "mane" | "fins" | "tuft" | "ribbon";

export interface CreatureDesign {
  scale: number;
  body: { color: string; belly: string; w: number; h: number; d: number };
  head: { r: number; y: number; z: number; wide?: number; snout?: { color: string; len: number; size: number } };
  eyes: { color: string; size: number; gap: number; glow?: boolean };
  ears?: { kind: EarKind; color: string; inner?: string; size: number; gap: number };
  tail?: { kind: TailKind; color: string; tip?: string; size: number };
  legs: { count: 2 | 4; color: string; len: number; thick: number; foot?: string };
  extras?: ExtraKind[];
  accent: string;
}

export interface SpeciesBoostData {
  ascendance?: { nomForme?: string; mult?: Partial<Record<StatKey, number>> };
  masqueveil?: { typeAjoute?: string };
  totem_spirit?: { stat?: StatKey };
}

export interface Species {
  id: string;
  name: string;
  type: ElementType; // type principal
  types: ElementType[];
  region: string;
  base: BaseStats;
  learnset: Array<[number, string]>;
  catchRate: number;
  expYield: number;
  evolve?: { level: number; to: string };
  desc: string;
  design: CreatureDesign;
  legendary: boolean;
  stage: number;
  boosts: SpeciesBoostData;
}

export interface Creature {
  uid: string;
  speciesId: string;
  nickname?: string;
  level: number;
  exp: number;
  hp: number;
  moves: Array<{ id: string; pp: number }>;
  status?: StatusId;
  sleep?: number;
  held?: string;
}

export type ItemId = string;
export type Inventory = Record<string, number>;

export interface SaveState {
  version: 2;
  name: string;
  hero: "kofi" | "amina";
  region: RegionId;
  party: Creature[];
  box: Creature[];
  inventory: Inventory;
  money: number;
  flags: Record<string, boolean>;
  badges: string[];
  seen: string[];
  caught: string[];
  accessories: string[];
  equipped: Record<string, string>;
  unlocked: RegionId[];
  sandbox: boolean;
  playSeconds: number;
  position: { x: number; z: number };
  /** Lieu courant (ville ou route) ; absent des anciennes sauvegardes. */
  location?: string;
}
