import dialoguesJson from "../../data/dialogues.json";
import trainersJson from "../../data/trainers.json";
import { BOOSTS, getSpecies, gymsOf, resolveTeam, SPECIES, TYPE_INFO, WORLD, type Gym } from "./data";
import { createCreature, isAlive } from "./engine";
import { pushSave, registerHall } from "./persistence";
import { useGame, type BattleRequest, type FightResult } from "./store";
import type { BoostKey, Creature, RegionId } from "./types";
import { NPC_POS } from "./world";

type Dialogue = { speaker: string; lines: string[] };
const D = dialoguesJson as unknown as Record<string, Dialogue>;
const T = trainersJson as unknown as {
  heros: Record<string, { nom: string; rival: string; peau: string; cheveux: string; veste: string; pantalon: string; casquette: string; sac: string; intro: string }>;
  rivalIntro: { equipeSelonStarter: Record<string, Array<[string, number]>>; defaut: Array<[string, number]> };
  sbiresPoussiere: { nom: string; equipe: Array<[string, number]> };
  chefs: Record<string, { nom: string; equipe: Array<[string, number]>; boost: { cle: BoostKey; tour: number } }>;
};

export interface NpcStyle {
  jacket: string;
  pants: string;
  cap: string;
  skin: string;
  hair: string;
  pack: string;
  trim: string;
}
export type NpcKind = "nurse" | "vendor" | "prof" | "rival" | "grunt" | "champion";
export interface NpcDef {
  id: NpcKind;
  name: string;
  pos: { x: number; z: number };
  style: NpcStyle;
  marker: boolean;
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
  st.travel(region);
}

/* -------------------------------------------------------------------------- */
/*  PNJ                                                                       */
/* -------------------------------------------------------------------------- */

const SKIN = ["#7a4a2e", "#6a4228", "#8a5a3a", "#d9a678", "#f2c9a0"];

export function npcList(): NpcDef[] {
  const st = useGame.getState();
  const reg = WORLD.regions[st.region];
  const [c0, c1, c2] = reg.theme.palette;
  const list: NpcDef[] = [];
  list.push({ id: "nurse", name: `Infirmière ${reg.infirmiere.nom}`, pos: NPC_POS.nurse, marker: false, style: { jacket: "#ffffff", pants: "#f4f4f4", cap: c0, skin: SKIN[0], hair: "#1a120c", pack: c2, trim: c1 } });
  list.push({ id: "vendor", name: "Marchand", pos: NPC_POS.vendor, marker: false, style: { jacket: c2, pants: "#4a3a2a", cap: c0, skin: SKIN[1], hair: "#12100e", pack: c1, trim: "#ffffff" } });
  list.push({ id: "prof", name: reg.professeur.nom, pos: NPC_POS.prof, marker: st.region === "afikala" && (!st.flags.starterChoisi || (st.badges.includes("badge_rythme") && !st.flags.masqueRecu)), style: { jacket: c2, pants: "#e8e0d0", cap: "#f2f2f2", skin: SKIN[2], hair: "#f2f2f2", pack: c0, trim: "#f0d070" } });
  if (st.region === "afikala" && st.flags.starterChoisi) {
    const rivalId = T.heros[st.hero].rival;
    list.push({ id: "rival", name: T.heros[rivalId].nom, pos: NPC_POS.rival, marker: !st.flags.rivalIntro, style: heroStyle(rivalId) });
  }
  if (st.region === "afikala" && st.flags.rivalIntro && !st.flags.poussiereVue) {
    list.push({ id: "grunt", name: "Sbire de la Team Poussière", pos: NPC_POS.grunt, marker: true, style: { jacket: "#d8c08a", pants: "#a89060", cap: "#c8a860", skin: SKIN[2], hair: "#2a2018", pack: "#6a5030", trim: "#2a2a2a" } });
  }
  const gym = nextGym(st.region, st.badges);
  const type = gym?.typeSpecialise[0] ?? "normal";
  list.push({
    id: "champion",
    name: gym ? gym.champion : reg.team.chef,
    pos: NPC_POS.champion,
    marker: true,
    style: { jacket: gym ? TYPE_INFO[type].color : "#3a2a3a", pants: "#2a2438", cap: "#ffffff", skin: SKIN[(gym?.numero ?? 3) % SKIN.length], hair: "#1a1410", pack: reg.theme.props.banniereA, trim: "#f0d070" },
  });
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
      return st.flags.rivalIntro ? `E · Parler à ${npc.name}` : `E · Défier ${npc.name}`;
    case "grunt":
      return "E · Affronter le sbire";
    default: {
      const gym = nextGym(st.region, st.badges);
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
  const gym = nextGym(st.region, st.badges);
  if (gym) {
    const ready = st.region !== "afikala" || gym.numero > 1 || st.sandbox || (st.flags.starterChoisi && st.flags.rivalIntro && st.flags.poussiereVue);
    if (!ready) return talk(D.bayo_non);
    const dialogue = st.region === "afikala" && gym.numero === 1 ? D.bayo_avant : { speaker: gym.champion, lines: [`${gym.champion} : ${gym.phrase}`, `(${gym.salle})`] };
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
    return;
  }
  // 8 badges : chef de team
  if (st.flags[reg.team.flagChef]) {
    const to = reg.traversee?.vers;
    return talk({ speaker: reg.team.chef, lines: [`${reg.team.chef} : Tu as brisé ${reg.team.nom}…`, to ? `La traversée vers ${WORLD.regions[to].nom} est ouverte : ouvre la carte (Y) !` : `Il ne te reste que la Ligue : ${reg.ligue}.`] });
  }
  const sek = reg.team.chef === "SEKHMET" ? T.chefs.sekhmet : null;
  const gyms = gymsOf(st.region);
  const lvl = gyms[7].equipe[gyms[7].equipe.length - 1].niveau + 3;
  const team: Array<[string, number]> = sek ? sek.equipe : resolveTeam(reg.typesDominants.slice(0, 3).map((t, i) => ({ espece: `auto:${t}`, niveau: lvl + i * 2 })), st.region);
  duel(
    { speaker: reg.team.chef, lines: [`${reg.team.chef} : La vie est faible. Seule la poussière est éternelle !`, `${reg.team.chef} : Tu veux m'arrêter ? Alors affronte ${reg.team.nom} tout entière !`] },
    {
      team,
      trainerName: reg.team.chef,
      reward: 3000,
      enemyBoost: { key: reg.boostSignature, turn: 2 },
      onFinish: (r: FightResult) => {
        if (r !== "win") return;
        useGame.getState().setFlag(reg.team.flagChef);
        useGame.getState().toast(reg.traversee ? `Traversée vers ${WORLD.regions[reg.traversee.vers].nom} débloquée !` : `${reg.team.nom} est défaite !`);
        void saveNow();
      },
    },
  );
}

export function confirmStarter(id: string) {
  const st = useGame.getState();
  st.chooseStarter(id);
  talk(D.baobara_apres_starter);
}

export function interact(id: NpcKind) {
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
          void saveNow().then((ok) => ok && useGame.getState().toast("Partie sauvegardée en ligne."));
        },
      );
      return;
    case "vendor":
      talk(D.boutique, () => useGame.getState().setShopOpen(true));
      return;
    case "prof":
      if (st.region !== "afikala") {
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
      if (!flags.starterChoisi) return;
      const rivalId = T.heros[st.hero].rival;
      if (flags.rivalIntro) return talk({ speaker: T.heros[rivalId].nom, lines: [`${T.heros[rivalId].nom} : Je t'attends à la Cité Djembé !`] });
      const starter = baseSpecies(st.party[0]?.speciesId ?? "flambaobab");
      const team = T.rivalIntro.equipeSelonStarter[starter] ?? T.rivalIntro.defaut;
      duel(D[`rival_${rivalId}`], {
        team,
        trainerName: T.heros[rivalId].nom,
        reward: 150,
        onFinish: () => {
          useGame.getState().setFlag("rivalIntro");
          talk({ speaker: T.heros[rivalId].nom, lines: D.rival_apres.lines });
        },
      });
      return;
    }
    case "grunt":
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
    case "champion":
      challengeGate();
      return;
  }
}

