"use client";

import { useEffect } from "react";
import { coverScreen, revealScreen, useFx } from "@/game/fx";
import { useGame } from "@/game/store";

const BARS = 9;

/** Battle wipe: animated bars slide in, the scene is swapped behind them, then they slide out. */
export function Transition() {
  const cover = useFx((s) => s.cover);
  const phase = useGame((s) => s.phase);
  const req = useGame((s) => s.battleRequest);
  const fade = useGame((s) => s.fade);

  useEffect(() => {
    if (phase !== "transition" || !req) return;
    let cancelled = false;
    void coverScreen().then(() => {
      if (cancelled) return;
      useGame.getState().beginBattleScene();
      setTimeout(revealScreen, 250);
    });
    return () => {
      cancelled = true;
    };
  }, [phase, req]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      {Array.from({ length: BARS }).map((_, i) => {
        const fromLeft = i % 2 === 0;
        return (
          <div
            key={i}
            className="absolute left-0 w-full"
            style={{
              top: `${(i * 100) / BARS}%`,
              height: `${100 / BARS + 0.6}%`,
              transform: cover ? "translateX(0)" : `translateX(${fromLeft ? "-105%" : "105%"})`,
              transition: `transform 520ms cubic-bezier(.7,0,.2,1) ${cover ? i * 28 : (BARS - i) * 22}ms`,
              background: i % 3 === 0 ? "linear-gradient(90deg,#0b1030,#1a2a6c)" : i % 3 === 1 ? "linear-gradient(90deg,#1a2a6c,#2d1b69)" : "linear-gradient(90deg,#2d1b69,#0b1030)",
              borderBottom: "2px solid rgba(125,249,255,0.55)",
              boxShadow: "0 0 24px rgba(125,249,255,0.25)",
            }}
          />
        );
      })}
      <div
        className="absolute inset-0 bg-white"
        style={{ opacity: cover ? 0 : 0, transition: "opacity 200ms" }}
      />
      {/* Traversée entre continents : fondu au noir de 0,4 s, jamais de téléport instantané */}
      <div className="absolute inset-0 bg-black" style={{ opacity: fade ? 1 : 0, transition: "opacity 400ms ease" }} />
    </div>
  );
}
