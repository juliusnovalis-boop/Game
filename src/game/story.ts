import campaignJson from "../../data/campaign.json";
import dialoguesJson from "../../data/dialogues.json";
import trainersJson from "../../data/trainers.json";
import { BOOSTS, getSpecies, gymsOf, MAX_LEVEL, resolveTeam, SPECIES, TYPE_INFO, WORLD, type Gym } from "./data";
import { createCreature, evolveToLevel, isAlive } from "./engine";
import { pushSave, registerHall } from "./persistence";
import { puzzleKind } from "./puzzles";
import { useGame, type BattleRequest, type FightResult } from "./store";
import type { BoostKey, Creature, RegionId } from "./types";
import { crossingAt, getLoc, MAPS } from "./locations";
import { NPC_POS, trainerPos } from "./world";

type Dialogue = { speaker: string; lines: string[] };
const D = dialoguesJson as unknown as Record<string, Dialogue>;
const T = trainersJson as unknown as {
  heros: Record<string, { nom: string; rival: string; peau: string; cheveux: string; veste: string; pantalon: string; casquette: string; sac: string; intro: string }>;
  rivalIntro: { equipeSelonStarter: Record<string, Array<[string, number]>>; defaut: Array<[string, number]> };
  sbiresPoussiere: { nom: string; equipe: Array<[string, number]> };
  chefs: Record<string, { nom: string; equipe: Array<[string, number]>; boost: { cle: BoostKey; tour: number } }>;
};

/* -------------------------------------------------------------------------- */
/*  Données de campagne (data/campaign.json)                                  */
/* -------------------------------------------------------------------------- */

interface Rep {
  avant: string[];
  apres: string[];
}
interface AdminDef {
  id: string;
  nom: string;
  apresBadges: number;
  types: string[];
  recompense: number;
  avant: string[];
  apres: string[];
}
interface LeagueMember {
  id?: string;
  nom: string;
  titre: string;
  types: string[];
  avant: string[];
  apres: string[];
  boost?: BoostKey;
}
export interface LegendDef {
  id: string;
  condition: "chef" | "ligue" | "trio";
  bonus: number;
  texte: string[];
  apres: string[];
}
interface RivalDef {
  id: string;
  nom: string;
  style: { veste: string; pantalon: string; casquette: string; peau: string; cheveux: string; sac: string };
}
interface CampRegion {
  rivaux?: RivalDef[];
  rivalLignes: Record<string, Rep>;
  grunt: null | { nom: string; types: string[]; avant: string[]; apres: string[] };
  admins: AdminDef[];
  chef: { types: string[]; avant: string[]; apres: string[] };
  ligue: { nom: string; intro: string[]; membres: LeagueMember[]; champion: LeagueMember };
  legendaires: LegendDef[];
  prof: { cadeau: string[] };
  fin?: string[];
}
export const CAMPAIGN = campaignJson as unknown as { niveauxRival: Record<string, number>; regions: Record<RegionId, CampRegion> };
const C = CAMPAIGN;

export interface NpcStyle {
  jacket: string;
  pants: string;
  cap: string;
  skin: string;
  hair: string;
  pack: string;
  trim: string;
}
export type NpcKind = "nurse" | "vendor" | "prof" | "rival" | "grunt" | "champion" | "admin" | "league" | "legend" | "trainer" | "crossing";
export interface NpcDef {
  id: NpcKind;
  name: string;
  pos: { x: number; z: number };
  style: NpcStyle;
  marker: boolean;
  /** Espèce affichée à la place d'un dresseur (légendaires du sanctuaire). */
  creature?: string;
  /** Référence libre (index du dresseur de route). */
  ref?: string;
  /** Personnage ayant un modèle 3D généré (kofi / amina). */
  model?: string;
  /** Panneau (et non personnage) : texte de l'écriteau. */
  sign?: string;
}

export const heroStyle = (hero: string): NpcStyle => {
  const h = T.heros[hero] ?? T.heros.kofi;
  return { jacket: h.veste, pants: h.pantalon, cap: h.casquette, skin: h.peau, hair: h.cheveux, pack: h.sac, trim: "#ffffff" };
};

/** Remonte jusqu'au stade 1 d'une lignée (pour choisir le rival contre-type). */
export function baseSpecies(id: string): string {
  let cur = id;
  for (let i = 0; i < 4; i++) {
    const parent = Object.values(SPECIES).find((s) => s.evolve?.to === cur);
    if (!parent) break;
    cur = parent.id;
  }
  return cur;
}

export const regionBadgeCount = (region: RegionId, badges: string[]) => gymsOf(region).filter((g) => badges.includes(g.badge)).length;
export const nextGym = (region: RegionId, badges: string[]): Gym | undefined => gymsOf(region).find((g) => !badges.includes(g.badge));

/** Niveau maximal de l'équipe du champion de l'arène n (référence d'échelle de toute la campagne). */
export const gymLevel = (region: RegionId, n: number) => {
  const g = gymsOf(region)[Math.max(1, Math.min(8, n)) - 1];
  return g ? Math.max(...g.equipe.map((e) => e.niveau)) : 10;
};

/** Équipe générée par types (« auto:<type> ») à partir d'un niveau de départ. */
export function teamFromTypes(types: string[], region: RegionId, level: number, step = 1, seed = 0): Array<[string, number]> {
  return resolveTeam(
    types.map((t, i) => ({ espece: `auto:${t}`, niveau: level + i * step })),
    region,
    seed,
  );
}

/** Une traversée est ouverte si elle est débloquée par badges + chef de team, ou en bac à sable. */
export function travelStatus(to: RegionId): { open: boolean; reason: string } {
  const st = useGame.getState();
  const order = WORLD.ordre;
  const i = order.indexOf(to);
  if (st.sandbox || WORLD.travel.openFromStart) return { open: true, reason: "Mode bac à sable" };
  if (st.unlocked.includes(to)) return { open: true, reason: "Déjà visitée" };
  if (i <= 0) return { open: true, reason: "" };
  const prev = order[i - 1];
  const cond = WORLD.regions[prev].traversee?.condition;
  if (!cond) return { open: false, reason: "Indisponible" };
  const okBadges = regionBadgeCount(prev, st.badges) >= cond.badges;
  const okFlag = !!st.flags[cond.flag];
  return { open: okBadges && okFlag, reason: cond.texte };
}

export function travelTo(region: RegionId) {
  const st = useGame.getState();
  if (st.region === region) return;
  if (!travelStatus(region).open) {
    st.toast("Cette traversée est encore verrouillée.");
    return;
  }
  crossTo(region);
}

/** Traversée avec fondu au noir (0,4 s) puis arrivée au marqueur de la région voisine : aucun téléport instantané. */
export function crossTo(region: RegionId) {
  const st = useGame.getState();
  if (st.fade || st.region === region) return;
  st.setFade(true);
  setTimeout(() => {
    useGame.getState().travel(region);
    setTimeout(() => useGame.getState().setFade(false), 150);
  }, 420);
}

/* -------------------------------------------------------------------------- */
/*  État de campagne : rival, admins, Ligue, légendaires                      */
/* -------------------------------------------------------------------------- */

export interface RivalInfo {
  id: string;
  nom: string;
  style: NpcStyle;
}

/** Le rival est toujours « l'autre » personnage : Kofi ↔ Amina, Diego ↔ Maple, Ren ↔ Hana, Arthur ↔ Elara. */
export function rivalOf(): RivalInfo {
  const st = useGame.getState();
  if (st.region === "afikala") {
    const id = T.heros[st.hero].rival;
    return { id, nom: T.heros[id].nom, style: heroStyle(id) };
  }
  const list = C.regions[st.region].rivaux ?? [];
  const r = st.hero === "kofi" ? list[1] : list[0];
  const s = r.style;
  return { id: r.id, nom: r.nom, style: { jacket: s.veste, pants: s.pantalon, cap: s.casquette, skin: s.peau, hair: s.cheveux, pack: s.sac, trim: "#ffffff" } };
}

const rivalDone = (region: RegionId, k: number) => {
  const f = useGame.getState().flags;
  return region === "afikala" && k === 1 ? !!f.rivalIntro : !!f[`riv_${region}_${k}`];
};

/** Prochain duel de rival disponible dans la région (0 = aucun) : à l'arrivée, après 4 badges, après 8 badges. */
export function rivalNext(): number {
  const st = useGame.getState();
  const need = [0, 0, 4, 8];
  for (const k of [1, 2, 3]) {
    if (rivalDone(st.region, k)) continue;
    return regionBadgeCount(st.region, st.badges) >= need[k] ? k : 0;
  }
  return 0;
}

function rivalTeam(region: RegionId, k: number): Array<[string, number]> {
  const reg = WORLD.regions[region];
  const st = useGame.getState();
  const level = gymLevel(region, C.niveauxRival[String(k)] ?? 1) - (k === 3 ? 0 : 1);
  const starter = evolveToLevel(reg.starters[st.hero === "kofi" ? 1 : 0], level);
  return [[starter, level], ...teamFromTypes(reg.typesDominants.slice(0, 1 + k), region, level - 1, 1, k)];
}

export function nextAdmin(): AdminDef | undefined {
  const st = useGame.getState();
  return C.regions[st.region].admins.find((a) => !st.flags[`admin_${a.id}`] && regionBadgeCount(st.region, st.badges) >= a.apresBadges);
}

const introDone = (region: RegionId) => {
  const f = useGame.getState().flags;
  if (region === "afikala") return !!(f.starterChoisi && f.rivalIntro && f.poussiereVue);
  return !!f[`riv_${region}_1`] && (!C.regions[region].grunt || !!f[`grunt_${region}`]);
};

export const ligueReady = (region = useGame.getState().region) => {
  const st = useGame.getState();
  return st.sandbox || (regionBadgeCount(region, st.badges) >= 8 && !!st.flags[WORLD.regions[region].team.flagChef]);
};

function legendReady(lg: LegendDef, region: RegionId): boolean {
  const st = useGame.getState();
  if (st.sandbox) return true;
  const reg = WORLD.regions[region];
  if (lg.condition === "chef") return !!st.flags[reg.team.flagChef];
  if (lg.condition === "ligue") return !!st.flags[`ligue_${region}`];
  return C.regions[region].legendaires.filter((o) => o.id !== lg.id && o.condition !== "trio").every((o) => st.flags[`leg_${o.id}_vu`]);
}

/** Légendaire actuellement présent au sanctuaire (le premier disponible non capturé). */
export function currentLegend(): LegendDef | undefined {
  const st = useGame.getState();
  if (!st.flags.starterChoisi) return undefined;
  return C.regions[st.region].legendaires.find((lg) => !st.flags[`leg_${lg.id}_pris`] && legendReady(lg, st.region));
}

/* -------------------------------------------------------------------------- */
/*  PNJ                                                                       */
/* -------------------------------------------------------------------------- */

const SKIN = ["#7a4a2e", "#6a4228", "#8a5a3a", "#d9a678", "#f2c9a0"];

const TRAINER_NAMES = ["Léo", "Maya", "Noor"];
export const routeTrainerName = (region: RegionId, i: number) => `${MAPS[region].meta.trainer} ${TRAINER_NAMES[(i + WORLD.ordre.indexOf(region)) % TRAINER_NAMES.length]}`;

/** Les PNJ dépendent du lieu : centre/boutique en ville, arène dans la ville de son champion, admins et dresseurs sur les routes. */
export function npcList(): NpcDef[] {
  const st = useGame.getState();
  const loc = getLoc(st.location);
  const list: NpcDef[] = [];
  if (!loc) return list;
  const reg = WORLD.regions[st.region];
  const camp = C.regions[st.region];
  const [c0, c1, c2] = reg.theme.palette;
  const town = loc.town;
  const route = loc.route;
  if (town?.nurse) {
    list.push({ id: "nurse", name: `Infirmière ${reg.infirmiere.nom}`, pos: NPC_POS.nurse, marker: false, style: { jacket: "#ffffff", pants: "#f4f4f4", cap: c0, skin: SKIN[0], hair: "#1a120c", pack: c2, trim: c1 } });
  }
  if (town?.shop) {
    list.push({ id: "vendor", name: "Marchand", pos: NPC_POS.vendor, marker: false, style: { jacket: c2, pants: "#4a3a2a", cap: c0, skin: SKIN[1], hair: "#12100e", pack: c1, trim: "#ffffff" } });
  }
  if (town?.depart) {
    const profMarker = st.region === "afikala" ? !st.flags.starterChoisi || (st.badges.includes("badge_rythme") && !st.flags.masqueRecu) : !st.flags[`starter_${st.region}`];
    list.push({ id: "prof", name: reg.professeur.nom, pos: NPC_POS.prof, marker: profMarker, style: { jacket: c2, pants: "#e8e0d0", cap: "#f2f2f2", skin: SKIN[2], hair: "#f2f2f2", pack: c0, trim: "#f0d070" } });
    if (st.region !== "afikala" || st.flags.starterChoisi) {
      const rv = rivalOf();
      list.push({ id: "rival", name: rv.nom, pos: NPC_POS.rival, marker: rivalNext() > 0, style: rv.style, model: st.region === "afikala" ? rv.id : undefined });
    }
  }
  if (route?.grunt) {
    if (st.region === "afikala" && st.flags.rivalIntro && !st.flags.poussiereVue) {
      list.push({ id: "grunt", name: "Sbire de la Team Poussière", pos: NPC_POS.grunt, marker: true, style: { jacket: "#d8c08a", pants: "#a89060", cap: "#c8a860", skin: SKIN[2], hair: "#2a2018", pack: "#6a5030", trim: "#2a2a2a" } });
    } else if (st.region !== "afikala" && camp.grunt && st.flags[`riv_${st.region}_1`] && !st.flags[`grunt_${st.region}`]) {
      list.push({ id: "grunt", name: camp.grunt.nom, pos: NPC_POS.grunt, marker: true, style: { jacket: "#3a3f4a", pants: "#262a32", cap: c1, skin: SKIN[2], hair: "#1a1410", pack: c0, trim: c1 } });
    }
  }
  if (route?.admin) {
    const adm = nextAdmin();
    if (adm && adm.id === route.admin) {
      list.push({ id: "admin", name: adm.nom, pos: NPC_POS.admin, marker: true, style: { jacket: TYPE_INFO[adm.types[0]]?.color ?? "#555555", pants: "#2a2438", cap: "#1a1a1a", skin: SKIN[adm.nom.length % SKIN.length], hair: "#0e0e12", pack: c2, trim: "#ffffff" } });
    }
  }
  if (route) {
    for (let i = 0; i < route.dresseurs; i++) {
      if (st.flags[`rt_${route.id}_${i}`]) continue;
      list.push({ id: "trainer", ref: String(i), name: routeTrainerName(st.region, i), pos: trainerPos(i), marker: true, style: { jacket: c1, pants: "#3a3a46", cap: c0, skin: SKIN[(i + 2) % SKIN.length], hair: "#1a1410", pack: c2, trim: "#ffffff" } });
    }
  }
  const cross = town ? crossingAt(town.id) : undefined;
  if (cross) {
    const tv = WORLD.regions[cross.from].traversee!;
    list.push({ id: "crossing", name: `Traversée — ${tv.point}`, pos: NPC_POS.crossing, marker: travelStatus(cross.to).open, sign: `⛵ ${tv.point} → ${tv.arrivee}`, style: heroStyle("kofi") });
  }
  const gym = town?.gymId ? gymsOf(st.region).find((g) => g.id === town.gymId) : undefined;
  if (gym) {
    const type = gym.typeSpecialise[0] ?? "normal";
    list.push({
      id: "champion",
      name: gym.champion,
      pos: NPC_POS.champion,
      marker: !st.badges.includes(gym.badge),
      style: { jacket: TYPE_INFO[type].color, pants: "#2a2438", cap: "#ffffff", skin: SKIN[gym.numero % SKIN.length], hair: "#1a1410", pack: reg.theme.props.banniereA, trim: "#f0d070" },
    });
  }
  if (loc.kind === "hideout") {
    list.push({ id: "champion", name: reg.team.chef, pos: NPC_POS.champion, marker: !st.flags[reg.team.flagChef], style: { jacket: "#3a2a3a", pants: "#2a2438", cap: "#1a1a1a", skin: SKIN[3], hair: "#1a1410", pack: reg.theme.props.banniereA, trim: "#f0d070" } });
  }
  if (town?.ligue) {
    list.push({ id: "league", name: "Conseil de la Ligue", pos: NPC_POS.league, marker: ligueReady() && !st.flags[`ligue_${st.region}`], style: { jacket: "#f5e6b0", pants: "#3a2a5a", cap: "#f0d070", skin: SKIN[3], hair: "#e8e8e8", pack: c2, trim: "#f0d070" } });
  }
  if (loc.kind === "sanctuary") {
    const lg = currentLegend();
    if (lg) list.push({ id: "legend", name: getSpecies(lg.id).name, pos: NPC_POS.legend, marker: true, creature: lg.id, style: heroStyle("kofi") });
  }
  return list;
}

export function npcPrompt(npc: NpcDef): string {
  const st = useGame.getState();
  const reg = WORLD.regions[st.region];
  switch (npc.id) {
    case "nurse":
      return `E · Se faire soigner (${npc.name})`;
    case "vendor":
      return "E · Ouvrir la boutique";
    case "prof":
      return `E · Parler à ${npc.name}`;
    case "rival":
      return rivalNext() > 0 ? `E · Défier ${npc.name}` : `E · Parler à ${npc.name}`;
    case "grunt":
      return "E · Affronter le sbire";
    case "admin":
      return `E · Affronter ${npc.name} (${reg.team.nom})`;
    case "trainer":
      return `E · Défier ${npc.name}`;
    case "crossing":
      return `E · Lire le panneau : ${npc.name}`;
    case "league":
      return `E · ${C.regions[st.region].ligue.nom}`;
    case "legend":
      return `E · Approcher ${npc.name}`;
    default: {
      const here = getLoc(st.location);
      const gym = here?.town?.gymId ? gymsOf(st.region).find((g) => g.id === here.town!.gymId) : undefined;
      return gym ? `E · Défier ${gym.champion} — ${gym.lieu}` : `E · Défier ${reg.team.chef} (${reg.team.nom})`;
    }
  }
}

/* -------------------------------------------------------------------------- */
/*  Interactions                                                              */
/* -------------------------------------------------------------------------- */

const talk = (d: Dialogue | { speaker: string; lines: string[] }, onDone?: () => void) => useGame.getState().openDialog({ speaker: d.speaker, lines: d.lines, onDone });

function saveNow() {
  const st = useGame.getState();
  if (st.party.length === 0) return Promise.resolve(false);
  return pushSave(st.snapshot());
}

type FightReq = Omit<BattleRequest, "enemyParty" | "stadium" | "kind"> & { team: Array<[string, number]>; stadium?: boolean };

function fight(req: FightReq) {
  const st = useGame.getState();
  if (!st.party.some(isAlive)) {
    st.toast(st.party.length === 0 ? "Il vous faut d'abord un compagnon !" : "Vos créatures sont K.O. ! Faites-vous soigner au Centre.");
    return;
  }
  const enemyParty: Creature[] = req.team.map(([id, lv]) => createCreature(id, lv));
  st.startBattle({ kind: "trainer", enemyParty, stadium: req.stadium ?? true, trainerName: req.trainerName, enemyBoost: req.enemyBoost, reward: req.reward, onFinish: req.onFinish, zone: "plains" });
}

/** Ouvre la fenêtre de dialogue puis lance le combat. */
function duel(dialogue: Dialogue | { speaker: string; lines: string[] }, req: FightReq) {
  const st = useGame.getState();
  if (!st.party.some(isAlive)) {
    fight(req);
    return;
  }
  talk(dialogue, () => fight(req));
}

function afterBadge(gym: Gym) {
  const st = useGame.getState();
  st.addBadge(gym.badge);
  st.toast(`Badge ${gym.nomBadge} obtenu !`);
  const count = useGame.getState().badges.length;
  void saveNow().then(() => {
    if (count === 1 || count === 8) void registerHall();
  });
}

function challengeGate() {
  const st = useGame.getState();
  const reg = WORLD.regions[st.region];
  const camp = C.regions[st.region];
  const here = getLoc(st.location);
  const gym = here?.town?.gymId ? gymsOf(st.region).find((g) => g.id === here.town!.gymId) : undefined;
  if (!gym && here?.kind !== "hideout") return talk({ speaker: "Voyageur", lines: ["Il n'y a ni arène ni repaire ici."] });
  if (gym) {
    if (st.badges.includes(gym.badge)) {
      return talk({ speaker: gym.champion, lines: [`${gym.champion} : Tu as déjà mon Badge ${gym.nomBadge}. Continue ta route !`] });
    }
    const prev = gym.numero > 1 ? gymsOf(st.region)[gym.numero - 2] : undefined;
    if (prev && !st.badges.includes(prev.badge) && !st.sandbox) {
      return talk({ speaker: gym.champion, lines: [`${gym.champion} : Je n'affronte que les dresseurs qui ont battu ${prev.champion} (${prev.lieu}).`, `Reviens avec le Badge ${prev.nomBadge} !`] });
    }
    const ready = gym.numero > 1 || st.sandbox || introDone(st.region);
    if (!ready) {
      if (st.region === "afikala") return talk(D.bayo_non);
      return talk({ speaker: gym.champion, lines: [`${gym.champion} : Pas si vite ! Croise d'abord ton rival et chasse les sbires de ${reg.team.nom} sur la route.`, `${gym.champion} : Reviens quand ce sera fait, et je te mettrai à l'épreuve !`] });
    }
    const dialogue = st.region === "afikala" && gym.numero === 1 ? D.bayo_avant : { speaker: gym.champion, lines: [`${gym.champion} : ${gym.phrase}`, `(${gym.salle})`] };
    const launch = () =>
      duel(dialogue, {
        team: resolveTeam(gym.equipe, st.region, gym.numero),
        trainerName: gym.champion,
        reward: 250 * gym.numero,
        enemyBoost: gym.numero >= 6 ? { key: reg.boostSignature, turn: 2 } : null,
        onFinish: (r: FightResult) => {
          if (r !== "win") return;
          afterBadge(gym);
          if (st.region === "afikala" && gym.numero === 1) talk(D.bayo_apres);
          else talk({ speaker: gym.champion, lines: [`${gym.champion} : Bravo ! Voici le Badge ${gym.nomBadge}.`] });
        },
      });
    // Énigme de la salle d'arène (interface uniquement : les tests headless la considèrent résolue)
    if (typeof document !== "undefined" && !st.flags[`puz_${gym.id}`]) {
      st.openPuzzle({
        gymId: gym.id,
        region: st.region,
        numero: gym.numero,
        champion: gym.champion,
        salle: gym.salle,
        kind: puzzleKind(gym.salle, st.region, gym.numero),
        onSolved: () => {
          useGame.getState().setFlag(`puz_${gym.id}`);
          launch();
        },
      });
      return;
    }
    launch();
    return;
  }
  // Repaire de la team : il faut les 8 badges de la région
  if (regionBadgeCount(st.region, st.badges) < 8 && !st.sandbox) {
    return talk({ speaker: reg.team.chef, lines: [`${reg.team.chef} : Reviens avec tes 8 badges, petit. Je ne perds pas mon temps avec les débutants.`] });
  }
  if (st.flags[reg.team.flagChef]) {
    const to = reg.traversee?.vers;
    return talk({ speaker: reg.team.chef, lines: [`${reg.team.chef} : Tu as brisé ${reg.team.nom}…`, to ? `La traversée vers ${WORLD.regions[to].nom} est ouverte : ouvre la carte (Y) ! La ${camp.ligue.nom} t'attend aussi, près du portail.` : `Il ne te reste que la Ligue : ${reg.ligue}.`] });
  }
  const pending = camp.admins.find((a) => !st.flags[`admin_${a.id}`]);
  if (pending && !st.sandbox) {
    return talk({ speaker: reg.team.chef, lines: [`${reg.team.chef} : Mes lieutenants ne t'ont pas encore éprouvé…`, `Retrouve ${pending.nom} sur la route, puis reviens me voir !`] });
  }
  const sek = reg.team.chef === "SEKHMET" ? T.chefs.sekhmet : null;
  const gyms = gymsOf(st.region);
  const lvl = gyms[7].equipe[gyms[7].equipe.length - 1].niveau + 3;
  const team: Array<[string, number]> = sek ? sek.equipe : teamFromTypes(camp.chef.types, st.region, lvl, 2);
  duel(
    { speaker: reg.team.chef, lines: camp.chef.avant.map((l, i) => (i === 0 ? l : l)) },
    {
      team,
      trainerName: reg.team.chef,
      reward: 3000,
      enemyBoost: { key: reg.boostSignature, turn: 2 },
      onFinish: (r: FightResult) => {
        if (r !== "win") return;
        useGame.getState().setFlag(reg.team.flagChef);
        useGame.getState().toast(reg.traversee ? `Traversée vers ${WORLD.regions[reg.traversee.vers].nom} débloquée !` : `${reg.team.nom} est défaite !`);
        talk({ speaker: reg.team.chef, lines: camp.chef.apres });
        void saveNow();
      },
    },
  );
}

/** Conseil de 4 puis champion de la Ligue ; la défaite remet la Ligue à zéro. */
function interactLeague() {
  const st = useGame.getState();
  const region = st.region;
  const reg = WORLD.regions[region];
  const L = C.regions[region].ligue;
  if (st.flags[`ligue_${region}`]) {
    return talk({ speaker: L.nom, lines: [`Champion de la ${L.nom}, ton nom est gravé ici pour toujours.`, region === "euroterra" ? "Quatre continents sont à tes pieds." : `Une nouvelle route s'ouvre : la traversée vers ${reg.traversee ? WORLD.regions[reg.traversee.vers].nom : "l'inconnu"}.`] });
  }
  if (!ligueReady(region)) return talk({ speaker: L.nom, lines: ["L'entrée de la Ligue est réservée à ceux qui ont 8 badges et brisé la team locale."] });
  const total = L.membres.length;
  let k = 0;
  while (k <= total && st.flags[`lg_${region}_${k + 1}`]) k++;
  const champion = k >= total;
  const m = champion ? L.champion : L.membres[k];
  const start = Math.min(MAX_LEVEL, gymLevel(region, 8) + (champion ? 7 : Math.round(1 + k * 1.5)));
  const team = teamFromTypes(m.types, region, start, 1, k);
  const enemyBoost = champion ? { key: (L.champion.boost ?? reg.boostSignature) as BoostKey, turn: 2 } : k >= 2 ? { key: reg.boostSignature, turn: 3 } : null;
  const lines = [...(k === 0 ? L.intro : []), ...m.avant];
  duel(
    { speaker: `${m.nom} — ${m.titre}`, lines },
    {
      team,
      trainerName: m.nom,
      reward: 1500 + k * 800 + (champion ? 3000 : 0),
      enemyBoost,
      onFinish: (r: FightResult) => {
        const s = useGame.getState();
        if (r === "lose") {
          for (let i = 1; i <= total + 1; i++) s.setFlag(`lg_${region}_${i}`, false);
          return;
        }
        if (r !== "win") return;
        s.setFlag(`lg_${region}_${k + 1}`);
        s.healAll();
        if (!champion) {
          s.toast(`Conseil de la Ligue : ${k + 1}/${total} vaincus. Votre équipe est soignée !`);
          talk({ speaker: m.nom, lines: m.apres });
          return;
        }
        s.setFlag(`ligue_${region}`);
        s.toast(`${L.nom} remportée !`);
        talk({ speaker: m.nom, lines: m.apres }, () => {
          if (region === "euroterra" && C.regions.euroterra.fin) {
            useGame.getState().setFlag("jeuTermine");
            talk({ speaker: "Épilogue", lines: C.regions.euroterra.fin });
          }
        });
        void registerHall();
        void saveNow();
      },
    },
  );
}

/** Rencontre d'un légendaire au sanctuaire : combat sauvage avec Sphères Sanctuaire offertes. */
function interactLegend() {
  const st = useGame.getState();
  const lg = currentLegend();
  if (!lg) return;
  if (!st.party.some(isAlive)) {
    st.toast(st.party.length === 0 ? "Il vous faut d'abord un compagnon !" : "Vos créatures sont K.O. ! Faites-vous soigner au Centre.");
    return;
  }
  const sp = getSpecies(lg.id);
  const level = gymLevel(st.region, 8) + lg.bonus;
  talk({ speaker: sp.name, lines: lg.texte }, () => {
    const s = useGame.getState();
    s.setFlag(`leg_${lg.id}_vu`);
    const have = s.inventory.sphere_sanctuaire ?? 0;
    if (have < 6) {
      s.giveItem("sphere_sanctuaire", 6 - have);
      s.toast(`Le sanctuaire vous offre ${6 - have} Sphère(s) Sanctuaire !`);
    }
    s.startBattle({
      kind: "wild",
      enemyParty: [createCreature(lg.id, level)],
      stadium: false,
      wildId: lg.id,
      zone: "plains",
      onFinish: (r: FightResult) => {
        const g = useGame.getState();
        if (r === "caught") {
          g.setFlag(`leg_${lg.id}_pris`);
          g.toast(`${sp.name} est à vous !`);
          talk({ speaker: sp.name, lines: lg.apres });
          void saveNow();
        } else if (r === "win") g.toast(`${sp.name} s'évanouit dans la lumière… mais il reviendra au sanctuaire.`);
      },
    });
  });
}

export function confirmStarter(id: string) {
  const st = useGame.getState();
  const regional = !!st.flags.starterChoisi;
  st.chooseStarter(id);
  if (regional) talk({ speaker: WORLD.regions[st.region].professeur.nom, lines: ["Excellent choix ! Il grandira vite à tes côtés.", "Veille bien sur lui : il t'accompagnera jusqu'à la Ligue."] });
  else talk(D.baobara_apres_starter);
}

export function interact(id: NpcKind, ref?: string) {
  const st = useGame.getState();
  const reg = WORLD.regions[st.region];
  const flags = st.flags;
  switch (id) {
    case "nurse":
      talk(
        { speaker: `Infirmière ${reg.infirmiere.nom}`, lines: [`${reg.infirmiere.nom} : Bienvenue au Centre ! Posez vos créatures près du totem lumineux…`, `${reg.infirmiere.nom} : Voilà, elles sont en pleine forme. (${getSpecies(reg.infirmiere.assistant).name} vous salue !)`] },
        () => {
          useGame.getState().healAll();
          useGame.getState().toast("Votre équipe est en pleine forme !");
          void saveNow().then((ok) => ok && useGame.getState().toast("Partie sauvegardée."));
        },
      );
      return;
    case "vendor":
      talk(D.boutique, () => useGame.getState().setShopOpen(true));
      return;
    case "prof":
      if (st.region !== "afikala") {
        if (!flags[`starter_${st.region}`]) {
          talk({ speaker: reg.professeur.nom, lines: C.regions[st.region].prof.cadeau }, () => {
            const s = useGame.getState();
            s.setStarterPick(reg.starters[0]);
            s.setPhase("starter");
          });
          return;
        }
        talk({ speaker: reg.professeur.nom, lines: [`${reg.professeur.nom} : Bienvenue à ${reg.villeDepart} ! Ma spécialité : ${reg.professeur.specialite.toLowerCase()}.`, `Les arènes de ${reg.nom} t'attendent : cherche le portail du Stade, à l'est.`, `Le phénomène régional ici s'appelle ${BOOSTS[WORLD.regions[st.region].boostSignature].nom} : trouve l'objet qui l'éveille !`] });
        return;
      }
      if (!flags.starterChoisi) {
        talk(D.baobara_intro, () => {
          const s = useGame.getState();
          if (!s.inventory.carte_continents) s.giveItem("carte_continents");
          s.setStarterPick(reg.starters[0]);
          s.setPhase("starter");
        });
      } else if (st.badges.includes("badge_rythme") && !flags.masqueRecu) {
        talk(D.baobara_masque, () => {
          const s = useGame.getState();
          s.giveItem("masque_ancestral");
          s.setFlag("masqueRecu");
          if (s.party[0]) s.setHeld(s.party[0].uid, "masque_ancestral");
          s.toast("Masque Ancestral obtenu ! Il est tenu par votre premier compagnon.");
        });
      } else talk(D.baobara_conseil);
      return;
    case "rival": {
      if (st.region === "afikala" && !flags.starterChoisi) return;
      const rv = rivalOf();
      const k = rivalNext();
      if (k === 0) {
        const hint = regionBadgeCount(st.region, st.badges) < 4 ? "On se recroisera après quelques badges de plus !" : "Je m'entraîne encore : retrouve-moi plus tard !";
        return talk({ speaker: rv.nom, lines: [`${rv.nom} : ${hint}`] });
      }
      const lines = C.regions[st.region].rivalLignes[String(k)];
      // Afikala, premier duel : scénario d'origine (équipe selon le starter choisi)
      if (st.region === "afikala" && k === 1) {
        const starter = baseSpecies(st.party[0]?.speciesId ?? "flambaobab");
        const team = T.rivalIntro.equipeSelonStarter[starter] ?? T.rivalIntro.defaut;
        duel(D[`rival_${rv.id}`], {
          team,
          trainerName: rv.nom,
          reward: 150,
          onFinish: () => {
            useGame.getState().setFlag("rivalIntro");
            talk({ speaker: rv.nom, lines: D.rival_apres.lines });
          },
        });
        return;
      }
      duel(
        { speaker: rv.nom, lines: lines.avant },
        {
          team: rivalTeam(st.region, k),
          trainerName: rv.nom,
          reward: 200 + 400 * k * (WORLD.ordre.indexOf(st.region) + 1),
          onFinish: (r: FightResult) => {
            if (r !== "win") return;
            useGame.getState().setFlag(`riv_${st.region}_${k}`);
            talk({ speaker: rv.nom, lines: lines.apres });
            void saveNow();
          },
        },
      );
      return;
    }
    case "grunt": {
      if (st.region === "afikala") {
        duel(D.grunt_avant, {
          team: T.sbiresPoussiere.equipe,
          trainerName: T.sbiresPoussiere.nom,
          reward: 200,
          onFinish: (r) => {
            if (r !== "win") return;
            useGame.getState().setFlag("poussiereVue");
            talk(D.grunt_apres);
          },
        });
        return;
      }
      const g = C.regions[st.region].grunt;
      if (!g) return;
      duel(
        { speaker: g.nom, lines: g.avant },
        {
          team: teamFromTypes(g.types, st.region, gymLevel(st.region, 1) - 1, 2),
          trainerName: g.nom,
          reward: 400 * (WORLD.ordre.indexOf(st.region) + 1),
          onFinish: (r: FightResult) => {
            if (r !== "win") return;
            useGame.getState().setFlag(`grunt_${st.region}`);
            talk({ speaker: g.nom, lines: g.apres });
          },
        },
      );
      return;
    }
    case "admin": {
      const a = nextAdmin();
      if (!a) return;
      duel(
        { speaker: a.nom, lines: a.avant },
        {
          team: teamFromTypes(a.types, st.region, gymLevel(st.region, a.apresBadges) + 1, 1, a.apresBadges),
          trainerName: a.nom,
          reward: a.recompense,
          enemyBoost: a.apresBadges >= 6 ? { key: reg.boostSignature, turn: 3 } : null,
          onFinish: (r: FightResult) => {
            if (r !== "win") return;
            useGame.getState().setFlag(`admin_${a.id}`);
            talk({ speaker: a.nom, lines: a.apres });
            void saveNow();
          },
        },
      );
      return;
    }
    case "crossing": {
      const town = getLoc(st.location)?.town;
      const cross = town ? crossingAt(town.id) : undefined;
      if (!cross) return;
      const tv = WORLD.regions[cross.from].traversee!;
      const status = travelStatus(cross.to);
      const speaker = `Panneau — ${tv.point}`;
      if (!status.open) {
        talk({ speaker, lines: [`${tv.point} → ${tv.arrivee} (${WORLD.regions[cross.to].nom}).`, `Traversée verrouillée : ${status.reason}.`, `Vos badges de ${WORLD.regions[cross.from].nom} : ${regionBadgeCount(cross.from, st.badges)}/8.`] });
        return;
      }
      talk({ speaker, lines: [`${tv.point} → ${tv.arrivee} : la voie est ouverte !`, `Embarquement pour ${WORLD.regions[cross.to].nom}…`] }, () => crossTo(cross.to));
      return;
    }
    case "trainer": {
      const route = getLoc(st.location)?.route;
      if (!route) return;
      const i = Number(ref ?? 0);
      const name = routeTrainerName(st.region, i);
      const lv = route.niveau[1] + i;
      const first = route.rencontres[0][0];
      const second = route.rencontres[1]?.[0] ?? first;
      duel(
        { speaker: name, lines: [`${name} : La route est longue : un duel pour me dégourdir les jambes ?`] },
        {
          team: [[first, lv], [second, lv + 1]],
          trainerName: name,
          stadium: false,
          reward: 120 + 60 * (WORLD.ordre.indexOf(st.region) + 1) + 40 * i,
          onFinish: (r: FightResult) => {
            if (r !== "win") return;
            useGame.getState().setFlag(`rt_${route.id}_${i}`);
            talk({ speaker: name, lines: [`${name} : Bien joué ! Bonne route.`] });
          },
        },
      );
      return;
    }
    case "champion":
      challengeGate();
      return;
    case "league":
      interactLeague();
      return;
    case "legend":
      interactLegend();
      return;
  }
}
