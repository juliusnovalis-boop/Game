"use client";

import { useEffect } from "react";
import { setMusic, sfx, unlockAudio, type MusicMode } from "@/game/audio";
import { getSpecies } from "@/game/data";
import { useGame } from "@/game/store";

/** Musique selon le contexte (titre, exploration, combat, boss) et sons d'interface. Aucun rendu. */
export function AudioManager() {
  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      sync();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    const sync = () => {
      const s = useGame.getState();
      let mode: MusicMode = "explore";
      if (s.phase === "title" || s.phase === "charselect" || s.phase === "starter") mode = "title";
      else if ((s.phase === "battle" || s.phase === "transition") && s.battleRequest) {
        const req = s.battleRequest;
        const legendary = req.enemyParty.some((c) => getSpecies(c.speciesId).legendary);
        mode = legendary || (req.kind === "trainer" && (req.reward ?? 0) >= 1500) ? "boss" : "battle";
      }
      setMusic(mode, s.region);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    const onClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest("button")) sfx("click");
    };
    document.addEventListener("click", onClick, true);

    sync();
    const unsub = useGame.subscribe((s, prev) => {
      if (s.phase !== prev.phase || s.region !== prev.region || s.battleRequest !== prev.battleRequest) sync();
      if (s.phase === "transition" && prev.phase === "overworld" && s.battleRequest) sfx("encounter");
      if (s.dialog && s.dialog !== prev.dialog) sfx("dialog");
      if (s.lastOutcome !== prev.lastOutcome && s.lastOutcome) {
        if (s.lastOutcome.result === "win") sfx("win");
        else if (s.lastOutcome.result === "lose") sfx("faint");
      }
      if (s.toasts.length > prev.toasts.length) {
        const text = s.toasts[s.toasts.length - 1]?.text ?? "";
        if (/Badge|remportée|débloquée|défaite !/.test(text)) sfx("badge");
        else if (/évolué/.test(text)) sfx("evolve");
        else if (/pièces|Sphère/.test(text)) sfx("coin");
        else if (/s'évanouit/.test(text)) sfx("escape");
        else if (/à vous !/.test(text)) sfx("legend");
      }
    });
    return () => {
      unsub();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);
  return null;
}
