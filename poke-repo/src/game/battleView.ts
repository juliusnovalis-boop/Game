import { create } from "zustand";
import type { BoostKey, ElementType, StatusId, Weather } from "./types";
import type { MonView, Side } from "./engine";

export type Shot = "intro" | "idle" | "playerAttack" | "enemyAttack" | "catch" | "win";

export type Cue =
  | { id: number; type: "attack"; side: Side; element: ElementType; category: "physical" | "special" | "status"; dmax: boolean }
  | { id: number; type: "hit"; side: Side; element: ElementType; eff: number; crit: boolean; strong: boolean }
  | { id: number; type: "faint"; side: Side }
  | { id: number; type: "sendOut"; side: Side }
  | { id: number; type: "heal"; side: Side }
  | { id: number; type: "stat"; side: Side; up: boolean }
  | { id: number; type: "throw"; item: string }
  | { id: number; type: "shake" }
  | { id: number; type: "caught" }
  | { id: number; type: "escaped" }
  | { id: number; type: "boost"; side: Side; key: BoostKey; on: boolean }
  | { id: number; type: "intro" };

export type CueInput = Cue extends infer C ? (C extends { id: number } ? Omit<C, "id"> : never) : never;

export const CUE_MS: Record<Cue["type"], number> = {
  attack: 950,
  hit: 650,
  faint: 1100,
  sendOut: 900,
  heal: 800,
  stat: 800,
  throw: 1500,
  shake: 850,
  caught: 1500,
  escaped: 900,
  boost: 1500,
  intro: 2600,
};

interface BattleView {
  active: boolean;
  stadium: boolean;
  kind: "wild" | "trainer";
  trainerName?: string;
  player: MonView | null;
  enemy: MonView | null;
  playerFainted: boolean;
  enemyFainted: boolean;
  enemyCount: number;
  playerBoost: BoostKey | null;
  enemyBoost: BoostKey | null;
  weather: Weather | null;
  shot: Shot;
  cue: Cue | null;
  playerExp: number;
  set: (patch: Partial<Omit<BattleView, "set" | "play">>) => void;
  play: (cue: CueInput) => void;
}

let cueId = 1;

export const useBattleView = create<BattleView>((set) => ({
  active: false,
  stadium: false,
  kind: "wild",
  player: null,
  enemy: null,
  playerFainted: false,
  enemyFainted: false,
  enemyCount: 1,
  playerBoost: null,
  enemyBoost: null,
  weather: null,
  shot: "intro",
  cue: null,
  playerExp: 0,
  set: (patch) => set(patch),
  play: (cue) => set({ cue: { ...cue, id: cueId++ } as Cue }),
}));

export type { StatusId };
