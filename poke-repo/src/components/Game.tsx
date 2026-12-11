"use client";

import { useEffect } from "react";
import { useGame, type Quality } from "@/game/store";
import GameCanvas from "./GameCanvas";
import { BattleUI } from "./ui/BattleUI";
import { DialogBox } from "./ui/DialogBox";
import { HUD } from "./ui/HUD";
import { MapUI } from "./ui/MapUI";
import { MenuOverlay } from "./ui/MenuOverlay";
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
      void Promise.all([import("@/game/store"), import("@/game/battleView"), import("@/game/engine"), import("@/game/story")]).then(([store, bv, engine, story]) => {
        (window as unknown as Record<string, unknown>).__lyra = { ...store, ...bv, ...engine, ...story };
      });
    }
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
      <Transition />
    </div>
  );
}
