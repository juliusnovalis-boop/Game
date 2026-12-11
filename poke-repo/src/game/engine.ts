import { BOOSTS, getMove, getSpecies, isBall, ITEMS, itemName, MAX_LEVEL, moveEffectiveness } from "./data";
import type { BoostKey, Creature, Inventory, Move, StatKey, StatusId, Weather } from "./types";

/* -------------------------------------------------------------------------- */
/*  Créatures                                                                 */
/* -------------------------------------------------------------------------- */

let uidCounter = 0;
export const makeUid = () => `c${Date.now().toString(36)}${(uidCounter++).toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;

export interface Stats {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

export function computeStats(c: Pick<Creature, "speciesId" | "level">): Stats {
  const b = getSpecies(c.speciesId).base;
  const L = c.level;
  const core = (v: number) => Math.floor((2 * v * L) / 100) + 5;
  return { hp: Math.floor((2 * b.hp * L) / 100) + L + 10, atk: core(b.atk), def: core(b.def), spa: core(b.spa), spd: core(b.spd), spe: core(b.spe) };
}

export const maxHpOf = (c: Pick<Creature, "speciesId" | "level">) => computeStats(c).hp;
export const expForLevel = (level: number) => level * level * level;
export const nameOf = (c: Pick<Creature, "speciesId" | "nickname">) => c.nickname ?? getSpecies(c.speciesId).name;
export const isAlive = (c: Creature) => c.hp > 0;

export function expFraction(c: Creature): number {
  if (c.level >= MAX_LEVEL) return 1;
  const lo = expForLevel(c.level);
  const hi = expForLevel(c.level + 1);
  return Math.max(0, Math.min(1, (c.exp - lo) / (hi - lo)));
}

export function movesAtLevel(speciesId: string, level: number): string[] {
  const unique: string[] = [];
  for (const [lv, id] of getSpecies(speciesId).learnset.slice().sort((a, b) => a[0] - b[0])) {
    if (lv > level) continue;
    const idx = unique.indexOf(id);
    if (idx >= 0) unique.splice(idx, 1);
    unique.push(id);
  }
  return unique.slice(-4);
}

export function createCreature(speciesId: string, level: number, held?: string): Creature {
  return {
    uid: makeUid(),
    speciesId,
    level,
    exp: expForLevel(level),
    hp: maxHpOf({ speciesId, level }),
    moves: movesAtLevel(speciesId, level).map((id) => ({ id, pp: getMove(id).pp })),
    ...(held ? { held } : {}),
  };
}

export function healFully(c: Creature) {
  c.hp = maxHpOf(c);
  c.status = undefined;
  c.sleep = 0;
  c.moves.forEach((mv) => (mv.pp = getMove(mv.id).pp));
}

/* -------------------------------------------------------------------------- */
/*  Structures de combat                                                      */
/* -------------------------------------------------------------------------- */

export type Side = "player" | "enemy";
const other = (s: Side): Side => (s === "player" ? "enemy" : "player");

export interface Stages {
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}
const freshStages = (): Stages => ({ atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });

export interface ActiveBoost {
  key: BoostKey;
  turns: number; // -1 : jusqu'à la fin du combat
  uid: string;
  stat?: StatKey;
}

export interface BattleSideState {
  party: Creature[];
  active: number;
  stages: Stages;
  boost: ActiveBoost | null;
  used: string[];
  bracelet: boolean;
  plan: { key: BoostKey; turn: number } | null;
}

export interface BattleCore {
  kind: "wild" | "trainer";
  trainerName?: string;
  player: BattleSideState;
  enemy: BattleSideState;
  inventory: Inventory;
  participants: Set<string>;
  over: boolean;
  result?: "win" | "lose" | "fled" | "caught";
  caught?: Creature;
  fleeAttempts: number;
  awaitingSwitch: boolean;
  weather: { id: Weather; turns: number } | null;
  turn: number;
  zone: string;
  region: string;
}

export interface MonView {
  uid: string;
  speciesId: string;
  level: number;
  hp: number;
  maxHp: number;
  nickname?: string;
  status?: StatusId;
}

export const activeOf = (core: BattleCore, side: Side) => core[side].party[core[side].active];

export function effMaxHp(core: BattleCore, side: Side): number {
  const c = activeOf(core, side);
  const b = core[side].boost;
  return Math.round(maxHpOf(c) * (b?.key === "forme_titanesque" ? (BOOSTS.forme_titanesque.pvMult ?? 2.5) : 1));
}

export const viewOf = (c: Creature, maxHp?: number): MonView => ({
  uid: c.uid,
  speciesId: c.speciesId,
  level: c.level,
  hp: c.hp,
  maxHp: maxHp ?? maxHpOf(c),
  nickname: c.nickname,
  status: c.status,
});

export type BattleEvent =
  | { k: "msg"; text: string }
  | { k: "attack"; side: Side; type: string; category: "physical" | "special" | "status"; dmax: boolean }
  | { k: "hp"; side: Side; hp: number; maxHp: number; eff: number; crit: boolean }
  | { k: "stat"; side: Side; stat: StatKey; stages: number }
  | { k: "heal"; side: Side; hp: number; maxHp: number }
  | { k: "faint"; side: Side }
  | { k: "sendOut"; side: Side; mon: MonView }
  | { k: "xp"; mon: MonView; exp: number; frac: number; leveled: boolean }
  | { k: "boost"; side: Side; key: BoostKey; on: boolean; hp?: number; maxHp?: number }
  | { k: "weather"; weather: Weather | null }
  | { k: "status"; side: Side; status: StatusId | null }
  | { k: "throw"; item: string }
  | { k: "shake"; n: number }
  | { k: "caught" }
  | { k: "escaped" }
  | { k: "needSwitch" }
  | { k: "end"; result: "win" | "lose" | "fled" | "caught" };

export type PlayerAction =
  | { k: "move"; index: number; boost?: BoostKey }
  | { k: "item"; item: string }
  | { k: "switch"; index: number }
  | { k: "forced"; index: number }
  | { k: "run" };

export interface BattleSetup {
  kind: "wild" | "trainer";
  trainerName?: string;
  playerParty: Creature[];
  enemyParty: Creature[];
  inventory: Inventory;
  zone?: string;
  region?: string;
  bracelet?: boolean;
  enemyBoost?: { key: BoostKey; turn: number } | null;
}

export function createBattle(setup: BattleSetup): BattleCore {
  const clone = (list: Creature[]) => JSON.parse(JSON.stringify(list)) as Creature[];
  const party = clone(setup.playerParty);
  let first = party.findIndex(isAlive);
  if (first < 0) first = 0;
  const mkSide = (p: Creature[], active: number, bracelet: boolean, plan: BattleSideState["plan"]): BattleSideState => ({ party: p, active, stages: freshStages(), boost: null, used: [], bracelet, plan });
  return {
    kind: setup.kind,
    trainerName: setup.trainerName,
    player: mkSide(party, first, !!setup.bracelet, null),
    enemy: mkSide(clone(setup.enemyParty), 0, false, setup.enemyBoost ?? null),
    inventory: { ...setup.inventory },
    participants: new Set([party[first].uid]),
    over: false,
    fleeAttempts: 0,
    awaitingSwitch: false,
    weather: null,
    turn: 1,
    zone: setup.zone ?? "plains",
    region: setup.region ?? "afikala",
  };
}

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

const STAT_LABEL: Record<StatKey, string> = { atk: "L'Attaque", def: "La Défense", spa: "L'Atq. Spé.", spd: "La Déf. Spé.", spe: "La Vitesse" };
const STATUS_TEXT: Record<StatusId, string> = { poison: "est empoisonné", paralysie: "est paralysé", sommeil: "s'endort", brulure: "est brûlé", gel: "est gelé" };
const stageMult = (s: number) => (s >= 0 ? (2 + s) / 2 : 2 / (2 - s));

function displayName(core: BattleCore, side: Side): string {
  const n = nameOf(activeOf(core, side));
  if (side === "player") return n;
  return core.kind === "wild" ? `${n} sauvage` : `${n} de ${core.trainerName ?? "l'adversaire"}`;
}

/** Types effectifs de la créature active (le Masqu'Éveil ajoute un type). */
export function typesOf(core: BattleCore, side: Side): string[] {
  const c = activeOf(core, side);
  const sp = getSpecies(c.speciesId);
  const t = [...sp.types];
  if (core[side].boost?.key === "masqueveil") {
    const add = sp.boosts.masqueveil?.typeAjoute ?? BOOSTS.masqueveil.typeAjoute;
    if (add && !t.includes(add)) t.push(add);
  }
  return t;
}

function boostStatMult(core: BattleCore, side: Side, stat: StatKey): number {
  const b = core[side].boost;
  if (!b) return 1;
  const sp = getSpecies(activeOf(core, side).speciesId);
  switch (b.key) {
    case "ascendance":
      return (sp.boosts.ascendance?.mult ?? BOOSTS.ascendance.defaut?.mult ?? {})[stat] ?? 1;
    case "masqueveil":
      return (BOOSTS.masqueveil.mult as Partial<Record<StatKey, number>>)[stat] ?? 1;
    case "totem_spirit":
      return b.stat === stat ? (BOOSTS.totem_spirit.mult as number) : 1;
    case "benediction_runique":
      return (BOOSTS.benediction_runique.mult as Partial<Record<StatKey, number>>)[stat] ?? 1;
    default:
      return 1;
  }
}

function effectiveSpeed(core: BattleCore, side: Side): number {
  const c = activeOf(core, side);
  let s = computeStats(c).spe * stageMult(core[side].stages.spe) * boostStatMult(core, side, "spe");
  if (c.status === "paralysie") s *= 0.5;
  return s;
}

function weatherMult(core: BattleCore, moveTypes: string[]): number {
  const w = core.weather?.id;
  if (!w) return 1;
  const has = (...t: string[]) => moveTypes.some((x) => t.includes(x));
  let m = 1;
  if (w === "soleilIntense") {
    if (has("feu", "solaire")) m *= 1.5;
    if (has("eau")) m *= 0.5;
  } else if (w === "pluie") {
    if (has("eau", "marin")) m *= 1.5;
    if (has("feu")) m *= 0.5;
  } else if (w === "orage") {
    if (has("electrik", "orage")) m *= 1.3;
  } else if (w === "nuit") {
    if (has("tenebres", "ancetre")) m *= 1.2;
  }
  return m;
}

function isSignature(user: Creature, move: Move): boolean {
  if (move.signature) return true;
  const main = getSpecies(user.speciesId).types[0];
  if (move.types[0] !== main) return false;
  return user.moves.every((m) => {
    const o = getMove(m.id);
    return o.types[0] !== main || o.power <= move.power;
  });
}

export interface DamageOpts {
  crit?: boolean;
  roll?: number;
  power?: number;
}

/** Calcul de dégâts complet : stats, étages, boosts, météo, mécaniques de type, matrice générée. */
export function calcDamage(core: BattleCore, atkSide: Side, move: Move, opts: DamageOpts = {}): { damage: number; eff: number; riposte: number } {
  const defSide = other(atkSide);
  const user = activeOf(core, atkSide);
  const target = activeOf(core, defSide);
  const physical = move.category === "physical";
  const A = computeStats(user);
  const D = computeStats(target);
  const atkKey: StatKey = physical ? "atk" : "spa";
  const defKey: StatKey = physical ? "def" : "spd";
  let atk = (physical ? A.atk : A.spa) * stageMult(core[atkSide].stages[atkKey]) * boostStatMult(core, atkSide, atkKey);
  if (physical && user.status === "brulure") atk *= 0.5;
  const def = (physical ? D.def : D.spd) * stageMult(core[defSide].stages[defKey]) * boostStatMult(core, defSide, defKey);
  const defTypes = typesOf(core, defSide);
  const userTypes = typesOf(core, atkSide);
  const eff = moveEffectiveness(move.types, defTypes);
  if (eff === 0) return { damage: 0, eff, riposte: 0 };
  const power = opts.power ?? move.power;
  const base = Math.floor(Math.floor(((Math.floor((2 * user.level) / 5) + 2) * power * atk) / Math.max(1, def)) / 50) + 2;
  const stab = move.types.some((t) => userTypes.includes(t)) ? 1.5 : 1;
  let mult = stab * eff * (opts.crit ? 1.5 : 1) * (opts.roll ?? 0.85 + Math.random() * 0.15) * weatherMult(core, move.types);
  if (move.types.includes("tenebres") && (userTypes.includes("lumiere") || defTypes.includes("lumiere"))) mult *= 0.8;
  if (userTypes.includes("industrie") && core.weather?.id === "pluie") mult *= 1.2;
  if (defTypes.includes("marin") && core.weather?.id === "pluie") mult /= 1.5;
  const ab = core[atkSide].boost;
  if (ab) {
    const rule = BOOSTS[ab.key];
    if (rule.affinite?.some((t) => userTypes.includes(t))) mult *= 1.2;
    if (ab.key === "totem_spirit" && isSignature(user, move)) mult *= rule.signatureMult ?? 1.5;
    if (ab.key === "satori_yokai") {
      if (target.hp / effMaxHp(core, defSide) < (rule.coupDeGrace?.seuil ?? 0.33)) mult *= rule.coupDeGrace?.mult ?? 1.3;
      if (stab > 1) mult *= rule.auraMult ?? 1.2;
    }
  }
  let riposte = 0;
  if (core[defSide].boost?.key === "benediction_runique") {
    const r = BOOSTS.benediction_runique;
    mult *= 1 - (r.absorption ?? 0.3);
    if (eff > 1) mult *= 1 - (r.superEfficaceReduit ?? 0.25);
    if (physical) riposte = r.riposte ?? 0.15;
  }
  return { damage: Math.max(1, Math.floor(base * mult)), eff, riposte };
}

function accuracyOf(core: BattleCore, atkSide: Side, move: Move): number {
  let acc = move.accuracy;
  if (core.weather?.id === "brume") acc *= 0.9;
  const defTypes = typesOf(core, other(atkSide));
  if (defTypes.includes("sable")) acc *= 0.95;
  if (defTypes.includes("brume") && core.weather?.id === "brume") acc *= 0.9;
  return acc;
}

function statusImmune(core: BattleCore, side: Side, id: StatusId): boolean {
  const t = typesOf(core, side);
  if (id === "brulure" && t.includes("feu")) return true;
  if (id === "poison" && (t.includes("poison") || t.includes("acier"))) return true;
  if (id === "paralysie" && t.includes("electrik")) return true;
  if (id === "gel" && (t.includes("glace") || t.includes("boreal"))) return true;
  const b = core[side].boost;
  return !!(b && BOOSTS[b.key].immunStatuts?.includes(id));
}

/** Boosts proposés pour la créature active (objet tenu, bracelet, limites par combat). */
export function availableBoosts(core: BattleCore, side: Side): BoostKey[] {
  const s = core[side];
  if (s.boost) return [];
  const c = activeOf(core, side);
  const out: BoostKey[] = [];
  const held = c.held ? ITEMS[c.held] : undefined;
  if (held?.typeBoost) {
    const key = held.typeBoost;
    if (key === "ascendance") {
      if (!s.used.includes(`ascendance:${c.uid}`)) out.push(key);
    } else if (key === "frappe_heritage") {
      const relic = held.typeRelique ?? "";
      if (!s.used.includes(key) && c.moves.some((m) => getMove(m.id).types.includes(relic) && getMove(m.id).category !== "status")) out.push(key);
    } else if (!s.used.includes(key)) out.push(key);
  }
  if (s.bracelet && !s.used.includes("forme_titanesque") && !s.used.includes(`ascendance:${c.uid}`)) out.push("forme_titanesque");
  return out;
}

export function movePower(core: BattleCore, side: Side, move: Move): number {
  if (core[side].boost?.key === "forme_titanesque" && move.category !== "status") return Math.max(70, Math.round(move.power * (BOOSTS.forme_titanesque.puissanceMult ?? 1.7)));
  return move.power;
}

/* -------------------------------------------------------------------------- */
/*  IA adverse                                                                */
/* -------------------------------------------------------------------------- */

function aiPickMove(core: BattleCore): number {
  const e = activeOf(core, "enemy");
  const p = activeOf(core, "player");
  const esp = getSpecies(e.speciesId);
  const ptypes = typesOf(core, "player");
  const maxHp = effMaxHp(core, "enemy");
  const scores = e.moves.map((slot) => {
    const mv = getMove(slot.id);
    if (mv.category === "status") {
      if (mv.effect?.soin) return e.hp / maxHp < 0.4 ? 110 : 0;
      if (mv.effect?.statut) return p.status ? 0 : 35;
      return 18;
    }
    return mv.power * moveEffectiveness(mv.types, ptypes) * (mv.types.some((t) => esp.types.includes(t)) ? 1.5 : 1) * (mv.accuracy / 100);
  });
  if (Math.random() < 0.22) return Math.floor(Math.random() * e.moves.length);
  let best = 0;
  scores.forEach((s, i) => {
    if (s > scores[best]) best = i;
  });
  return best;
}

/* -------------------------------------------------------------------------- */
/*  Tour de jeu                                                               */
/* -------------------------------------------------------------------------- */

export function playTurn(core: BattleCore, action: PlayerAction): BattleEvent[] {
  const ev: BattleEvent[] = [];
  const say = (text: string) => ev.push({ k: "msg", text });
  const hpEvent = (side: Side, eff = 1, crit = false) => ev.push({ k: "hp", side, hp: activeOf(core, side).hp, maxHp: effMaxHp(core, side), eff, crit });

  const grantExp = () => {
    const foe = activeOf(core, "enemy");
    const fsp = getSpecies(foe.speciesId);
    const total = Math.floor(((fsp.expYield * foe.level) / 7) * (core.kind === "trainer" ? 1.5 : 1));
    const eligible = core.player.party.filter((c) => core.participants.has(c.uid) && isAlive(c));
    if (eligible.length === 0) return;
    const share = Math.max(1, Math.floor(total / eligible.length));
    for (const c of eligible) {
      const before = c.level;
      c.exp += share;
      say(`${nameOf(c)} gagne ${share} points d'expérience.`);
      while (c.level < MAX_LEVEL && c.exp >= expForLevel(c.level + 1)) {
        const oldMax = maxHpOf(c);
        c.level += 1;
        c.hp += maxHpOf(c) - oldMax;
        say(`${nameOf(c)} passe au niveau ${c.level} !`);
        for (const [lv, id] of getSpecies(c.speciesId).learnset) {
          if (lv === c.level && !c.moves.some((mv) => mv.id === id)) {
            const mv = getMove(id);
            if (c.moves.length < 4) c.moves.push({ id, pp: mv.pp });
            else c.moves[0] = { id, pp: mv.pp };
            say(`${nameOf(c)} apprend ${mv.name} !`);
          }
        }
      }
      ev.push({ k: "xp", mon: viewOf(c, c === activeOf(core, "player") ? effMaxHp(core, "player") : undefined), exp: c.exp, frac: expFraction(c), leveled: c.level > before });
    }
  };

  const endBoost = (side: Side) => {
    const s = core[side];
    const b = s.boost;
    if (!b) return;
    const c = activeOf(core, side);
    if (b.key === "forme_titanesque" && c.hp > 0) c.hp = Math.min(maxHpOf(c), Math.max(1, Math.ceil(c.hp / (BOOSTS.forme_titanesque.pvMult ?? 2.5))));
    s.boost = null;
    ev.push({ k: "boost", side, key: b.key, on: false, hp: c.hp, maxHp: maxHpOf(c) });
    if (c.hp > 0) say(`${BOOSTS[b.key].nom} prend fin pour ${nameOf(c)}.`);
  };

  const checkPlayerFaint = (): boolean => {
    const c = activeOf(core, "player");
    if (c.hp > 0) return false;
    ev.push({ k: "faint", side: "player" });
    say(`${nameOf(c)} est K.O. !`);
    c.status = undefined;
    endBoost("player");
    if (core.player.party.some(isAlive)) {
      core.awaitingSwitch = true;
      ev.push({ k: "needSwitch" });
    } else {
      core.over = true;
      core.result = "lose";
      say("Vous n'avez plus de créature en état de combattre…");
      ev.push({ k: "end", result: "lose" });
    }
    return true;
  };

  const handleEnemyFaint = (): boolean => {
    const foe = activeOf(core, "enemy");
    if (foe.hp > 0) return false;
    ev.push({ k: "faint", side: "enemy" });
    say(`${displayName(core, "enemy")} est K.O. !`);
    endBoost("enemy");
    grantExp();
    const nextIdx = core.enemy.party.findIndex(isAlive);
    if (core.kind === "trainer" && nextIdx >= 0) {
      core.enemy.active = nextIdx;
      core.enemy.stages = freshStages();
      const next = core.enemy.party[nextIdx];
      say(`${core.trainerName} envoie ${nameOf(next)} !`);
      ev.push({ k: "sendOut", side: "enemy", mon: viewOf(next) });
    } else {
      core.over = true;
      core.result = "win";
      say(core.kind === "trainer" ? `Vous avez battu ${core.trainerName} !` : "Victoire !");
      ev.push({ k: "end", result: "win" });
    }
    return true;
  };

  const faintCheck = (side: Side) => (side === "enemy" ? handleEnemyFaint() : checkPlayerFaint());

  const applyStage = (side: Side, stat: StatKey, stages: number) => {
    const st = core[side].stages;
    const after = Math.max(-6, Math.min(6, st[stat] + stages));
    if (after === st[stat]) {
      say(`${STAT_LABEL[stat]} de ${displayName(core, side)} ne peut plus ${stages > 0 ? "augmenter" : "baisser"} !`);
      return;
    }
    st[stat] = after;
    ev.push({ k: "stat", side, stat, stages });
    say(`${STAT_LABEL[stat]} de ${displayName(core, side)} ${stages > 0 ? "augmente" : "baisse"}${Math.abs(stages) > 1 ? " beaucoup" : ""} !`);
  };

  const setStatus = (side: Side, id: StatusId): boolean => {
    const c = activeOf(core, side);
    if (c.status || statusImmune(core, side, id)) return false;
    c.status = id;
    c.sleep = id === "sommeil" ? 1 + Math.floor(Math.random() * 3) : 0;
    ev.push({ k: "status", side, status: id });
    say(`${displayName(core, side)} ${STATUS_TEXT[id]} !`);
    return true;
  };

  const setWeather = (id: Weather, turns: number) => {
    core.weather = { id, turns };
    ev.push({ k: "weather", weather: id });
    const label: Record<Weather, string> = { soleilIntense: "Le soleil devient intense !", pluie: "Il se met à pleuvoir !", orage: "Un orage gronde !", brume: "Une brume épaisse se lève !", sable: "Une tempête de sable se lève !", neige: "Il se met à neiger !", nuit: "La nuit tombe sur le terrain !" };
    say(label[id]);
  };

  const activateBoost = (side: Side, key: BoostKey) => {
    const s = core[side];
    const c = activeOf(core, side);
    const sp = getSpecies(c.speciesId);
    const rule = BOOSTS[key];
    if (key === "frappe_heritage") {
      s.used.push(key);
      ev.push({ k: "boost", side, key, on: true });
      say(`${nameOf(c)} canalise la Frappe Héritage !`);
      return;
    }
    s.boost = { key, turns: rule.duree === 0 ? -1 : rule.duree, uid: c.uid, stat: key === "totem_spirit" ? (sp.boosts.totem_spirit?.stat ?? rule.statParDefaut) : undefined };
    s.used.push(key === "ascendance" ? `ascendance:${c.uid}` : key);
    const texts: Record<string, string> = {
      ascendance: `${nameOf(c)} s'élève dans une forme éveillée !`,
      forme_titanesque: `${nameOf(c)} grandit dans une Forme Titanesque !`,
      masqueveil: `Le Masque Ancestral se pose sur ${nameOf(c)} : Masqu'Éveil !`,
      totem_spirit: `L'esprit gardien de ${nameOf(c)} se manifeste : Totem-Spirit !`,
      satori_yokai: `${nameOf(c)} atteint le Satori-Yōkai !`,
      benediction_runique: `Un cercle de runes bénit ${nameOf(c)} !`,
    };
    say(texts[key] ?? `${nameOf(c)} active ${rule.nom} !`);
    if (key === "forme_titanesque") c.hp = Math.round(c.hp * (rule.pvMult ?? 2.5));
    ev.push({ k: "boost", side, key, on: true, hp: c.hp, maxHp: effMaxHp(core, side) });
    if (key === "masqueveil" && rule.soinEntree) {
      const max = effMaxHp(core, side);
      c.hp = Math.min(max, c.hp + Math.floor(max * rule.soinEntree));
      ev.push({ k: "heal", side, hp: c.hp, maxHp: max });
      say(`${nameOf(c)} récupère de l'énergie ancestrale !`);
    }
    if (key === "totem_spirit" && rule.meteo) setWeather(rule.meteo.id as Weather, rule.meteo.tours);
  };

  /** Renvoie false si la créature ne peut pas agir ce tour (sommeil, gel, paralysie). */
  const canAct = (side: Side): boolean => {
    const c = activeOf(core, side);
    const who = displayName(core, side);
    if (c.status === "sommeil") {
      c.sleep = (c.sleep ?? 1) - 1;
      if (c.sleep > 0) {
        say(`${who} dort profondément.`);
        return false;
      }
      c.status = undefined;
      ev.push({ k: "status", side, status: null });
      say(`${who} se réveille !`);
    } else if (c.status === "gel") {
      if (Math.random() < 0.2) {
        c.status = undefined;
        ev.push({ k: "status", side, status: null });
        say(`${who} dégèle !`);
      } else {
        say(`${who} est gelé : il ne peut pas bouger !`);
        return false;
      }
    } else if (c.status === "paralysie" && Math.random() < 0.25) {
      say(`${who} est paralysé : il ne peut pas bouger !`);
      return false;
    }
    return true;
  };

  /** Exécute une capacité. Renvoie true si le tour doit s'arrêter (K.O. / fin). */
  const performMove = (side: Side, moveIndex: number, heritage = false): boolean => {
    const foeSide = other(side);
    const user = activeOf(core, side);
    const target = activeOf(core, foeSide);
    if (!canAct(side)) return false;
    const slot = user.moves[moveIndex];
    let move = getMove(slot?.id ?? "normal_1");
    if (side === "player") {
      if (!slot || slot.pp <= 0) move = getMove("normal_2");
      else slot.pp -= 1;
    }
    const titan = core[side].boost?.key === "forme_titanesque" && move.category !== "status";
    let power = movePower(core, side, move);
    let name = titan ? `Titan-${move.name}` : move.name;
    if (heritage && move.category !== "status") {
      const rule = BOOSTS.frappe_heritage.puissance!;
      const factor = move.power < 60 ? rule.faible : move.power < 100 ? rule.moyen : rule.fort;
      power = Math.round(move.power * factor);
      name = `Frappe Héritage : ${move.name}`;
    }
    say(`${displayName(core, side)} utilise ${name} !`);
    ev.push({ k: "attack", side, type: move.type, category: move.category, dmax: titan || heritage });

    const sure = titan || heritage;
    if (!sure && Math.random() * 100 >= accuracyOf(core, side, move)) {
      say("Mais l'attaque échoue !");
      return false;
    }

    if (move.category === "status") {
      const e = move.effect;
      if (e?.soin) {
        const max = effMaxHp(core, side);
        if (user.hp >= max) say("Mais rien ne se passe…");
        else {
          user.hp = Math.min(max, user.hp + Math.floor(max * e.soin));
          ev.push({ k: "heal", side, hp: user.hp, maxHp: max });
          say(`${displayName(core, side)} récupère des PV !`);
        }
      }
      if (e?.stat) applyStage(e.stat.cible === "soi" ? side : foeSide, e.stat.stat, e.stat.stages);
      if (e?.statut && !setStatus(foeSide, e.statut.id)) say("Cela n'a aucun effet.");
      if (e?.metMeteo) setWeather(e.metMeteo, 5);
      return false;
    }

    const crit = Math.random() < (1 / 16) * (typesOf(core, foeSide).includes("chevalerie") ? 0.8 : 1);
    const { damage, eff, riposte } = calcDamage(core, side, move, { crit, power });
    target.hp = Math.max(0, target.hp - damage);
    hpEvent(foeSide, eff, crit);
    if (eff === 0) say("Ça n'affecte pas la cible…");
    else {
      if (crit) say("Coup critique !");
      if (eff > 1) say("C'est super efficace !");
      else if (eff < 1) say("Ce n'est pas très efficace…");
    }
    if (target.hp > 0) {
      const st = move.effect?.statut;
      if (st && Math.random() < (heritage ? 1 : st.chance)) setStatus(foeSide, st.id);
      else if (heritage && move.effect?.stat) applyStage(move.effect.stat.cible === "soi" ? side : foeSide, move.effect.stat.stat, move.effect.stat.stages);
      if (move.effect?.metMeteo) setWeather(move.effect.metMeteo, 5);
      if (riposte > 0 && user.hp > 0) {
        user.hp = Math.max(0, user.hp - Math.max(1, Math.floor(damage * riposte)));
        hpEvent(side);
        say("Une riposte runique frappe l'assaillant !");
        if (user.hp <= 0) return faintCheck(side);
      }
    }
    return faintCheck(foeSide);
  };

  const maybeEnemyBoost = () => {
    const plan = core.enemy.plan;
    if (!plan || core.enemy.boost || core.enemy.used.includes(plan.key) || core.over) return;
    if (core.turn >= plan.turn || activeOf(core, "enemy").hp / effMaxHp(core, "enemy") < 0.5) activateBoost("enemy", plan.key);
  };

  const enemyTurn = (): boolean => {
    if (core.over) return true;
    maybeEnemyBoost();
    return performMove("enemy", aiPickMove(core));
  };

  const endOfTurn = () => {
    if (core.over || core.awaitingSwitch) return;
    for (const side of ["player", "enemy"] as Side[]) {
      const c = activeOf(core, side);
      if (c.hp <= 0) continue;
      const max = effMaxHp(core, side);
      let hit = false;
      if (c.status === "poison" || c.status === "brulure") {
        c.hp = Math.max(0, c.hp - Math.max(1, Math.floor(max / (c.status === "poison" ? 8 : 16))));
        say(`${displayName(core, side)} souffre de ${c.status === "poison" ? "l'empoisonnement" : "sa brûlure"}.`);
        hit = true;
      }
      if (core.weather?.id === "sable" && !typesOf(core, side).some((t) => ["sol", "roche", "acier", "sable"].includes(t))) {
        c.hp = Math.max(0, c.hp - Math.max(1, Math.floor(max / 16)));
        say(`La tempête de sable blesse ${displayName(core, side)}.`);
        hit = true;
      }
      if (hit) hpEvent(side);
      if (c.hp > 0 && core.weather?.id === "soleilIntense" && typesOf(core, side).includes("solaire")) {
        const heal = Math.max(1, Math.floor(max * 0.06));
        if (c.hp < max) {
          c.hp = Math.min(max, c.hp + heal);
          ev.push({ k: "heal", side, hp: c.hp, maxHp: max });
        }
      }
      if (c.hp <= 0 && faintCheck(side)) return;
    }
    if (core.weather && --core.weather.turns <= 0) {
      core.weather = null;
      ev.push({ k: "weather", weather: null });
      say("La météo se calme.");
    }
    for (const side of ["player", "enemy"] as Side[]) {
      const b = core[side].boost;
      if (b && b.turns > 0 && --b.turns === 0) endBoost(side);
    }
    core.turn += 1;
  };

  const switchTo = (index: number) => {
    const mon = core.player.party[index];
    core.player.active = index;
    core.player.stages = freshStages();
    core.participants.add(mon.uid);
    say(`Go ! ${nameOf(mon)} !`);
    ev.push({ k: "sendOut", side: "player", mon: viewOf(mon) });
  };

  /* ------------------------------ Résolution --------------------------- */
  if (core.over) return ev;

  if (action.k === "forced") {
    core.awaitingSwitch = false;
    switchTo(action.index);
    return ev;
  }

  if (action.k === "switch") {
    say(`Reviens, ${nameOf(activeOf(core, "player"))} !`);
    endBoost("player");
    switchTo(action.index);
    enemyTurn();
    endOfTurn();
    return ev;
  }

  if (action.k === "item") {
    const info = ITEMS[action.item];
    if (!info || (core.inventory[action.item] ?? 0) <= 0) {
      say("Vous n'en avez plus !");
      return ev;
    }
    if (info.soin !== undefined || info.soinStatut) {
      const c = activeOf(core, "player");
      core.inventory[action.item] -= 1;
      say(`Vous utilisez ${info.nom} sur ${nameOf(c)}.`);
      if (info.soinStatut) {
        c.status = undefined;
        ev.push({ k: "status", side: "player", status: null });
      }
      if (info.soin && info.soin > 1) {
        const max = effMaxHp(core, "player");
        c.hp = Math.min(max, c.hp + info.soin);
        ev.push({ k: "heal", side: "player", hp: c.hp, maxHp: max });
      }
      enemyTurn();
      endOfTurn();
      return ev;
    }
    if (!isBall(action.item)) {
      say("Cela n'aurait aucun effet.");
      return ev;
    }
    if (core.kind === "trainer") {
      say("On ne vole pas les créatures des autres dresseurs !");
      return ev;
    }
    core.inventory[action.item] -= 1;
    const foe = activeOf(core, "enemy");
    const fsp = getSpecies(foe.speciesId);
    const max = maxHpOf(foe);
    const b = info.bonus;
    const ballMult = !b ? 1 : b.partout || b.zones?.includes(core.zone) || b.types?.some((t) => fsp.types.includes(t)) ? b.multiplicateur : 1;
    const statusBonus = foe.status === "sommeil" || foe.status === "gel" ? 2 : foe.status ? 1.5 : 1;
    const a = (((3 * max - 2 * foe.hp) * fsp.catchRate * ballMult) / (3 * max)) * statusBonus;
    const p = Math.max(0.03, Math.min(1, a / 255));
    const shakeP = Math.pow(p, 0.3);
    say(`Vous lancez une ${itemName(action.item)} !`);
    ev.push({ k: "throw", item: action.item });
    let shakes = 0;
    for (let i = 0; i < 3; i++) {
      if (p >= 1 || Math.random() < shakeP) {
        shakes += 1;
        ev.push({ k: "shake", n: shakes });
      } else break;
    }
    if (shakes === 3) {
      core.over = true;
      core.result = "caught";
      core.caught = { ...foe, moves: foe.moves.map((mv) => ({ ...mv })) };
      ev.push({ k: "caught" });
      say(`${nameOf(foe)} est capturé !`);
      ev.push({ k: "end", result: "caught" });
      return ev;
    }
    ev.push({ k: "escaped" });
    say("Oh non ! La créature s'est libérée !");
    enemyTurn();
    endOfTurn();
    return ev;
  }

  if (action.k === "run") {
    if (core.kind === "trainer") {
      say("Impossible de fuir un combat de dresseur !");
      return ev;
    }
    core.fleeAttempts += 1;
    const odds = Math.floor((effectiveSpeed(core, "player") * 128) / Math.max(1, effectiveSpeed(core, "enemy"))) + 30 * core.fleeAttempts;
    if (odds > 255 || Math.random() * 256 < odds) {
      core.over = true;
      core.result = "fled";
      say("Vous prenez la fuite !");
      ev.push({ k: "end", result: "fled" });
      return ev;
    }
    say("Impossible de fuir !");
    enemyTurn();
    endOfTurn();
    return ev;
  }

  // Capacité
  let heritage = false;
  if (action.boost) {
    if (!availableBoosts(core, "player").includes(action.boost)) {
      say("Ce boost n'est pas disponible !");
      return ev;
    }
    if (action.boost === "frappe_heritage") {
      const relic = ITEMS[activeOf(core, "player").held ?? ""]?.typeRelique ?? "";
      const mv = getMove(activeOf(core, "player").moves[action.index]?.id ?? "");
      if (!mv.types.includes(relic) || mv.category === "status") {
        say("La Relique ne répond qu'à une capacité offensive de son type !");
        return ev;
      }
      heritage = true;
    }
    activateBoost("player", action.boost);
  }
  maybeEnemyBoost();

  const playerMove = getMove(activeOf(core, "player").moves[action.index]?.id ?? "normal_2");
  const enemyIdx = aiPickMove(core);
  const enemyMove = getMove(activeOf(core, "enemy").moves[enemyIdx]?.id ?? "normal_2");
  const prio = (side: Side, mv: Move) => mv.priority + (core[side].boost?.key === "satori_yokai" ? 1 : 0);
  const pp = prio("player", playerMove);
  const ep = prio("enemy", enemyMove);
  let playerFirst: boolean;
  if (pp !== ep) playerFirst = pp > ep;
  else {
    const ps = effectiveSpeed(core, "player");
    const es = effectiveSpeed(core, "enemy");
    playerFirst = ps === es ? Math.random() < 0.5 : ps > es;
  }

  if (playerFirst) {
    const stop = performMove("player", action.index, heritage);
    if (!stop && !core.over && !core.awaitingSwitch) performMove("enemy", enemyIdx);
  } else {
    const stop = performMove("enemy", enemyIdx);
    if (!stop && !core.over && !core.awaitingSwitch) performMove("player", action.index, heritage);
  }
  endOfTurn();
  return ev;
}

/** Évolutions par niveau en fin de combat. */
export function finalizeEvolutions(party: Creature[]): string[] {
  const messages: string[] = [];
  for (const c of party) {
    const sp = getSpecies(c.speciesId);
    if (sp.evolve && c.level >= sp.evolve.level) {
      const next = getSpecies(sp.evolve.to);
      const oldName = nameOf(c);
      const oldMax = maxHpOf(c);
      c.speciesId = next.id;
      if (c.nickname === sp.name) c.nickname = undefined;
      c.hp = Math.max(1, c.hp + (maxHpOf(c) - oldMax));
      for (const [lv, id] of next.learnset) {
        if (lv <= c.level && !c.moves.some((mv) => mv.id === id) && c.moves.length < 4) c.moves.push({ id, pp: getMove(id).pp });
      }
      messages.push(`${oldName} a évolué en ${next.name} !`);
    }
  }
  return messages;
}
