import { create } from "zustand";
import { ACCESSORIES, ITEM_LIST, ITEMS, MAX_LEVEL, START_INVENTORY, START_MONEY, WORLD } from "./data";
import { createCreature, evolveToLevel, expForLevel, finalizeEvolutions, healFully, isAlive, maxHpOf, movesAtLevel, nameOf, type BattleCore } from "./engine";
import type { BoostKey, Creature, Inventory, RegionId, SaveState } from "./types";
import { NPC_POS, PLAYER_START } from "./world";
import { applyLocation, arrivalOf, arrivalSpot, departOf, getLoc } from "./locations";

export type Phase = "title" | "charselect" | "starter" | "overworld" | "transition" | "battle";
export type Quality = "low" | "medium" | "high";
export type FightResult = "win" | "lose" | "fled" | "caught";

export interface BattleRequest {
  kind: "wild" | "trainer";
  enemyParty: Creature[];
  trainerName?: string;
  stadium: boolean;
  wildId?: string;
  zone?: string;
  enemyBoost?: { key: BoostKey; turn: number } | null;
  reward?: number;
  onFinish?: (result: FightResult) => void;
}

export interface BattleOutcome {
  nonce: number;
  wildId?: string;
  result: FightResult;
}

/** Valeurs temps réel mutées chaque frame par le monde 3D et lues par le HUD (sans re-rendu React). */
export const live = {
  px: PLAYER_START.x,
  pz: PLAYER_START.z,
  yaw: 0,
  prompt: "" as string,
  wilds: [] as Array<{ x: number; z: number; aggressive: boolean }>,
  teleport: null as null | { x: number; z: number },
  interact: false,
  moveX: 0,
  moveY: 0,
  run: false,
  cam: { x: 0, y: 0, z: 0 },
};

export { applyRegion } from "./locations";
applyLocation(departOf("afikala"));

/** Énigme d'arène à résoudre avant le duel contre le champion (voir src/game/puzzles.ts). */
export interface PuzzleRequest {
  gymId: string;
  region: RegionId;
  numero: number;
  champion: string;
  salle: string;
  kind: "sequence" | "path" | "pairs";
  onSolved: () => void;
}

interface GameStore {
  phase: Phase;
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
  quality: Quality;
  menuOpen: boolean;
  mapOpen: boolean;
  shopOpen: boolean;
  starterPick: string;
  battleRequest: BattleRequest | null;
  lastOutcome: BattleOutcome | null;
  toasts: Array<{ id: number; text: string }>;
  dialog: null | { speaker: string; lines: string[]; onDone?: () => void };
  puzzle: PuzzleRequest | null;
  /** Fondu au noir en cours (traversées entre continents). */
  fade: boolean;
  hasSave: boolean;
  worldVersion: number;
  /** Lieu courant : id d'une ville, d'une route, d'un repaire ou d'un sanctuaire (data/world). */
  location: string;

  setPhase: (p: Phase) => void;
  setQuality: (q: Quality) => void;
  setMenuOpen: (v: boolean) => void;
  setMapOpen: (v: boolean) => void;
  setShopOpen: (v: boolean) => void;
  setStarterPick: (id: string) => void;
  setHasSave: (v: boolean) => void;
  toast: (text: string) => void;
  openDialog: (d: NonNullable<GameStore["dialog"]>) => void;
  openPuzzle: (p: PuzzleRequest) => void;
  closePuzzle: () => void;
  setFade: (v: boolean) => void;
  closeDialog: () => void;
  newGame: (name: string, hero: "kofi" | "amina") => void;
  chooseStarter: (id: string) => void;
  loadSave: (s: SaveState) => boolean;
  snapshot: () => SaveState;
  tickPlayTime: (s: number) => void;
  startBattle: (req: BattleRequest) => void;
  beginBattleScene: () => void;
  finishBattle: (core: BattleCore) => void;
  healAll: () => void;
  useItemOn: (uid: string, item: string) => boolean;
  moveToFront: (uid: string) => void;
  swapWithBox: (uid: string) => void;
  giveItem: (id: string, n?: number) => void;
  setFlag: (key: string, value?: boolean) => void;
  addBadge: (badge: string) => void;
  setHeld: (uid: string, item: string | null) => void;
  equip: (id: string) => void;
  buyItem: (id: string, qty: number) => boolean;
  travel: (region: RegionId) => void;
  goTo: (id: string, from?: string) => void;
  setSandbox: (v: boolean) => void;
  setTeamLevel: (level: number) => void;
}

let toastId = 1;
let outcomeNonce = 1;
const addUnique = (list: string[], id: string) => (list.includes(id) ? list : [...list, id]);
const cloneCreature = (c: Creature): Creature => ({ ...c, moves: c.moves.map((m) => ({ ...m })) });

export const useGame = create<GameStore>((set, get) => ({
  phase: "title",
  name: "Alex",
  hero: "kofi",
  region: "afikala",
  party: [],
  box: [],
  inventory: { ...START_INVENTORY },
  money: START_MONEY,
  flags: {},
  badges: [],
  seen: [],
  caught: [],
  accessories: [],
  equipped: {},
  unlocked: ["afikala"],
  sandbox: false,
  playSeconds: 0,
  quality: "medium",
  menuOpen: false,
  mapOpen: false,
  shopOpen: false,
  starterPick: "",
  battleRequest: null,
  lastOutcome: null,
  toasts: [],
  dialog: null,
  hasSave: false,
  worldVersion: 0,
  location: departOf("afikala"),
  puzzle: null,
  fade: false,

  setPhase: (phase) => set({ phase }),
  setQuality: (quality) => {
    try {
      localStorage.setItem("lyra-quality", quality);
    } catch {
      /* ignore */
    }
    set({ quality });
  },
  setMenuOpen: (menuOpen) => set({ menuOpen, ...(menuOpen ? { mapOpen: false } : {}) }),
  setMapOpen: (mapOpen) => set({ mapOpen, ...(mapOpen ? { menuOpen: false } : {}) }),
  setShopOpen: (shopOpen) => set({ shopOpen }),
  setStarterPick: (starterPick) => set({ starterPick }),
  setHasSave: (hasSave) => set({ hasSave }),
  toast: (text) => {
    const id = toastId++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4600);
  },
  openDialog: (dialog) => set({ dialog }),
  openPuzzle: (puzzle) => set({ puzzle, menuOpen: false, mapOpen: false, shopOpen: false }),
  closePuzzle: () => set({ puzzle: null }),
  setFade: (fade) => set({ fade }),
  closeDialog: () => {
    const d = get().dialog;
    set({ dialog: null });
    d?.onDone?.();
  },

  newGame: (name, hero) => {
    const startId = departOf("afikala");
    applyLocation(startId);
    live.px = PLAYER_START.x;
    live.pz = PLAYER_START.z;
    live.teleport = { x: PLAYER_START.x, z: PLAYER_START.z };
    const cosmetic = ACCESSORIES.filter((a) => a.visibleSur?.includes(hero) && a.categorie === "cosmetique" && !a.prix).map((a) => a.id);
    set((s) => ({
      name: name.trim() || (hero === "kofi" ? "Kofi" : "Amina"),
      hero,
      region: "afikala",
      location: startId,
      party: [],
      box: [],
      inventory: { ...START_INVENTORY },
      money: START_MONEY,
      flags: {},
      badges: [],
      seen: [],
      caught: [],
      accessories: cosmetic,
      equipped: Object.fromEntries(cosmetic.map((id) => [ACCESSORIES.find((a) => a.id === id)!.emplacement, id])),
      unlocked: ["afikala"],
      sandbox: false,
      playSeconds: 0,
      phase: "overworld",
      menuOpen: false,
      mapOpen: false,
      worldVersion: s.worldVersion + 1,
    }));
  },

  chooseStarter: (id) => {
    // Compagnon régional offert par le professeur des régions 2 à 4 : il s'ajoute à l'équipe.
    if (get().flags.starterChoisi) {
      const region = get().region;
      const level = Math.max(8, (WORLD.regions[region].niveauBase ?? 8) - 6);
      const gift = createCreature(evolveToLevel(id, level), level);
      set((s) => ({
        party: s.party.length < 6 ? [...s.party, gift] : s.party,
        box: s.party.length < 6 ? s.box : [...s.box, gift],
        flags: { ...s.flags, [`starter_${region}`]: true },
        seen: addUnique(s.seen, gift.speciesId),
        caught: addUnique(s.caught, gift.speciesId),
        phase: "overworld",
      }));
      get().toast(`${nameOf(gift)} rejoint ${get().party.includes(gift) ? "votre équipe" : "la réserve"} !`);
      return;
    }
    const starter = createCreature(id, 5);
    set((s) => ({
      party: [starter],
      flags: { ...s.flags, starterChoisi: true },
      seen: addUnique(s.seen, id),
      caught: addUnique(s.caught, id),
      inventory: { ...s.inventory, carte_continents: 1 },
      phase: "overworld",
    }));
  },

  loadSave: (s) => {
    if (!s || s.version !== 2) return false;
    const locId = s.location && getLoc(s.location)?.region === s.region ? s.location : departOf(s.region);
    applyLocation(locId);
    live.px = s.position.x;
    live.pz = s.position.z;
    live.teleport = { x: s.position.x, z: s.position.z };
    set((st) => ({
      location: locId,
      name: s.name,
      hero: s.hero,
      region: s.region,
      party: s.party,
      box: s.box,
      inventory: s.inventory,
      money: s.money,
      flags: s.flags,
      badges: s.badges,
      seen: s.seen,
      caught: s.caught,
      accessories: s.accessories,
      equipped: s.equipped,
      unlocked: s.unlocked,
      sandbox: s.sandbox,
      playSeconds: s.playSeconds,
      phase: "overworld",
      menuOpen: false,
      mapOpen: false,
      worldVersion: st.worldVersion + 1,
    }));
    return true;
  },

  snapshot: () => {
    const s = get();
    return {
      version: 2,
      location: s.location,
      name: s.name,
      hero: s.hero,
      region: s.region,
      party: s.party,
      box: s.box,
      inventory: s.inventory,
      money: s.money,
      flags: s.flags,
      badges: s.badges,
      seen: s.seen,
      caught: s.caught,
      accessories: s.accessories,
      equipped: s.equipped,
      unlocked: s.unlocked,
      sandbox: s.sandbox,
      playSeconds: Math.floor(s.playSeconds),
      position: { x: live.px, z: live.pz },
    };
  },

  tickPlayTime: (sec) => set((s) => ({ playSeconds: s.playSeconds + sec })),

  startBattle: (req) => {
    if (get().phase !== "overworld") return;
    const seen = req.enemyParty.reduce((acc, c) => addUnique(acc, c.speciesId), get().seen);
    set({ battleRequest: req, phase: "transition", seen, menuOpen: false, mapOpen: false });
  },

  beginBattleScene: () => set({ phase: "battle" }),

  finishBattle: (core) => {
    const state = get();
    const req = state.battleRequest;
    let party = core.player.party;
    let box = state.box;
    let caught = state.caught;
    const result: FightResult = core.result ?? "fled";
    let location = state.location;
    let worldVersion = state.worldVersion;

    if (result === "caught" && core.caught) {
      caught = addUnique(caught, core.caught.speciesId);
      if (party.length < 6) party = [...party, core.caught];
      else box = [...box, core.caught];
    }
    const evoMessages = finalizeEvolutions(party);
    let seen = state.seen;
    for (const c of party) {
      seen = addUnique(seen, c.speciesId);
      caught = addUnique(caught, c.speciesId);
    }
    let money = state.money;
    if (result === "win" && req?.kind === "trainer") money += req.reward ?? 0;
    if (result === "lose") {
      party = party.map((c) => {
        const copy = cloneCreature(c);
        healFully(copy);
        return copy;
      });
      money = Math.floor(money * 0.9);
      // Retour au Centre : on reste en ville s'il y en a un, sinon retour au village de départ
      if (!getLoc(state.location)?.town?.nurse) {
        location = departOf(state.region);
        applyLocation(location);
        worldVersion += 1;
        live.wilds = [];
      }
      live.teleport = { x: NPC_POS.nurse.x + 1.2, z: NPC_POS.nurse.z + 1.8 };
      live.px = live.teleport.x;
      live.pz = live.teleport.z;
    } else {
      // le statut ne survit pas à l'ascendance ; les créatures K.O. restent K.O. jusqu'au soin
      party = party.map((c) => ({ ...c, sleep: 0 }));
    }
    set({
      party,
      box,
      caught,
      seen,
      money,
      inventory: core.inventory,
      lastOutcome: { nonce: outcomeNonce++, wildId: req?.wildId, result },
      location,
      worldVersion,
      phase: "transition",
      battleRequest: null,
    });
    if (result === "lose") get().toast("Vous vous réveillez au Centre : vos créatures sont soignées.");
    if (result === "win" && req?.kind === "trainer" && req.reward) get().toast(`+${req.reward} pièces !`);
    if (result === "caught" && core.caught) get().toast(`${nameOf(core.caught)} rejoint ${party.includes(core.caught) ? "votre équipe" : "la réserve"} !`);
    evoMessages.forEach((m) => get().toast(m));
    req?.onFinish?.(result);
  },

  healAll: () =>
    set((s) => ({
      party: s.party.map((c) => {
        const copy = cloneCreature(c);
        healFully(copy);
        return copy;
      }),
    })),

  useItemOn: (uid, item) => {
    const s = get();
    const info = ITEMS[item];
    if (!info || (s.inventory[item] ?? 0) <= 0) return false;
    const target = s.party.find((c) => c.uid === uid);
    if (!target) return false;
    const max = maxHpOf(target);
    let next: Creature;
    if (info.ranime) {
      if (isAlive(target)) return false;
      next = { ...target, hp: Math.floor(max * (info.soin ?? 0.5)) };
    } else if (info.soin && info.soin > 1) {
      if (!isAlive(target) || target.hp >= max) return false;
      next = { ...target, hp: Math.min(max, target.hp + info.soin) };
    } else if (info.soinStatut) {
      if (!target.status) return false;
      next = { ...target, status: undefined, sleep: 0 };
    } else return false;
    set({ inventory: { ...s.inventory, [item]: s.inventory[item] - 1 }, party: s.party.map((c) => (c.uid === uid ? next : c)) });
    return true;
  },

  moveToFront: (uid) =>
    set((s) => {
      const idx = s.party.findIndex((c) => c.uid === uid);
      if (idx <= 0) return {};
      const next = [...s.party];
      const [mon] = next.splice(idx, 1);
      next.unshift(mon);
      return { party: next };
    }),

  swapWithBox: (uid) =>
    set((s) => {
      const inBox = s.box.find((c) => c.uid === uid);
      if (inBox) {
        if (s.party.length >= 6) return {};
        return { box: s.box.filter((c) => c.uid !== uid), party: [...s.party, inBox] };
      }
      const inParty = s.party.find((c) => c.uid === uid);
      if (!inParty || s.party.length <= 1) return {};
      return { party: s.party.filter((c) => c.uid !== uid), box: [...s.box, inParty] };
    }),

  giveItem: (id, n = 1) => set((s) => ({ inventory: { ...s.inventory, [id]: (s.inventory[id] ?? 0) + n } })),
  setFlag: (key, value = true) => set((s) => ({ flags: { ...s.flags, [key]: value } })),

  addBadge: (badge) => {
    const s = get();
    if (s.badges.includes(badge)) return;
    set({ badges: [...s.badges, badge] });
    for (const a of ACCESSORIES) {
      if (a.deblocage === badge && !s.accessories.includes(a.id)) {
        set((st) => ({ accessories: [...st.accessories, a.id], equipped: { ...st.equipped, [a.emplacement]: a.id } }));
        get().toast(`${a.nom} obtenu et équipé !`);
      }
    }
  },

  setHeld: (uid, item) => {
    const s = get();
    if (item) {
      const owned = s.inventory[item] ?? 0;
      const holders = s.party.filter((c) => c.held === item && c.uid !== uid).length;
      if (!ITEMS[item] || ITEMS[item].categorie !== "boost_hold" || holders >= owned) {
        get().toast("Aucun exemplaire disponible.");
        return;
      }
    }
    set({ party: s.party.map((c) => (c.uid === uid ? { ...c, held: item ?? undefined } : c)) });
  },

  equip: (id) =>
    set((s) => {
      const a = ACCESSORIES.find((x) => x.id === id);
      if (!a || !s.accessories.includes(id)) return {};
      const equipped = { ...s.equipped };
      if (equipped[a.emplacement] === id) delete equipped[a.emplacement];
      else equipped[a.emplacement] = id;
      return { equipped };
    }),

  buyItem: (id, qty) => {
    const s = get();
    const price = (ITEMS[id]?.prix ?? 0) * qty;
    if (!ITEMS[id] || price <= 0 || s.money < price) return false;
    set({ money: s.money - price, inventory: { ...s.inventory, [id]: (s.inventory[id] ?? 0) + qty } });
    return true;
  },

  travel: (region) => {
    const arrival = arrivalOf(region);
    applyLocation(arrival);
    const r = WORLD.regions[region];
    live.teleport = { x: PLAYER_START.x, z: PLAYER_START.z };
    live.px = PLAYER_START.x;
    live.pz = PLAYER_START.z;
    live.wilds = [];
    set((s) => ({
      region,
      location: arrival,
      worldVersion: s.worldVersion + 1,
      mapOpen: false,
      unlocked: s.unlocked.includes(region) ? s.unlocked : [...s.unlocked, region],
    }));
    get().toast(`Vous arrivez à ${getLoc(arrival)?.nom ?? r.villeDepart} (${r.nom}).`);
  },

  goTo: (id, from) => {
    const loc = getLoc(id);
    if (!loc) return;
    applyLocation(id);
    const spot = arrivalSpot(id, from) ?? (loc.town ? PLAYER_START : (loc.exits[0]?.arrive ?? PLAYER_START));
    live.teleport = { x: spot.x, z: spot.z };
    live.px = spot.x;
    live.pz = spot.z;
    live.wilds = [];
    set((s) => ({ location: id, region: loc.region, worldVersion: s.worldVersion + 1, menuOpen: false, mapOpen: false }));
    get().toast(`📍 ${loc.nom}`);
  },

  setSandbox: (sandbox) => {
    set({ sandbox });
    if (!sandbox) return;
    const s = get();
    const inv = { ...s.inventory };
    for (const it of ITEM_LIST) {
      if (it.categorie === "ball") inv[it.id] = Math.max(inv[it.id] ?? 0, 5);
      if (it.categorie === "boost_hold") inv[it.id] = Math.max(inv[it.id] ?? 0, 2);
      if (it.categorie === "soin") inv[it.id] = Math.max(inv[it.id] ?? 0, 10);
    }
    inv.sphere = Math.max(inv.sphere ?? 0, 20);
    inv.super_sphere = Math.max(inv.super_sphere ?? 0, 10);
    inv.carte_continents = 1;
    const accessories = addUnique(s.accessories, "bracelet_titan");
    set({ inventory: inv, accessories, equipped: { ...s.equipped, poignet: "bracelet_titan" }, money: Math.max(s.money, 20000), unlocked: [...WORLD.ordre] });
    get().toast("Mode bac à sable : traversées ouvertes, kit de boosts et objets accordés.");
  },

  setTeamLevel: (level) => {
    const L = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
    set((s) => ({
      party: s.party.map((c) => {
        const next: Creature = { ...cloneCreature(c), level: L, exp: expForLevel(L) };
        next.moves = movesAtLevel(next.speciesId, L).map((id) => ({ id, pp: 99 }));
        healFully(next);
        return next;
      }),
    }));
  },
}));
