"use client";

import { useEffect } from "react";
import { startGamepad } from "@/game/input";
import { useGame, type Quality } from "@/game/store";
import { AudioManager } from "./AudioManager";
import GameCanvas from "./GameCanvas";
import { BattleUI } from "./ui/BattleUI";
import { DialogBox } from "./ui/DialogBox";
import { HUD } from "./ui/HUD";
import { MapUI } from "./ui/MapUI";
import { MenuOverlay } from "./ui/MenuOverlay";
import { PuzzleOverlay } from "./ui/PuzzleOverlay";
import { ShopOverlay } from "./ui/ShopOverlay";
import { CharSelect, StarterUI, TitleScreen } from "./ui/TitleScreen";
import { Transition } from "./ui/Transition";

export default function Game() {
  const phase = useGame((s) => s.phase);

  useEffect(() => {
    let q: Quality = "medium";
    try {
      const stored = localStorage.getItem("lyra-quality") as Quality | null;
      if (stored === "low" || stored === "medium" || stored === "high") q = stored;
      else if (window.matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency ?? 8) <= 4) q = "low";
    } catch {
      /* ignore */
    }
    useGame.setState({ quality: q });
    // Optional debug hook (?debug) used for automated smoke tests.
    if (new URLSearchParams(location.search).has("debug")) {
      void Promise.all([import("@/game/store"), import("@/game/battleView"), import("@/game/engine"), import("@/game/story"), import("@/game/locations")]).then(([store, bv, engine, story, locations]) => {
        (window as unknown as Record<string, unknown>).__lyra = { ...store, ...bv, ...engine, ...story, ...locations };
      });
    }
    // Les touches de jeu ne doivent pas faire défiler la page ni ouvrir de menu du navigateur
    const stopGamepad = startGamepad();
    const block = (e: KeyboardEvent) => {
      if ((e.key === " " || e.key === "Tab" || e.key.startsWith("Arrow")) && !(e.target instanceof HTMLInputElement)) e.preventDefault();
    };
    window.addEventListener("keydown", block);
    const noCtx = (e: Event) => e.preventDefault();
    window.addEventListener("contextmenu", noCtx);
    return () => {
      stopGamepad();
      window.removeEventListener("keydown", block);
      window.removeEventListener("contextmenu", noCtx);
    };
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0b1030]">
      <GameCanvas />
      {phase === "title" && <TitleScreen />}
      {phase === "charselect" && <CharSelect />}
      {phase === "starter" && <StarterUI />}
      {(phase === "overworld" || phase === "transition") && <HUD />}
      {phase === "battle" && <BattleUI />}
      <MenuOverlay />
      <MapUI />
      <ShopOverlay />
      <DialogBox />
      <PuzzleOverlay />
      <Transition />
      <AudioManager />
    </div>
  );
}
