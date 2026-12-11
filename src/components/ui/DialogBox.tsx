"use client";

import { useEffect, useState } from "react";
import { useGame } from "@/game/store";

export function DialogBox() {
  const dialog = useGame((s) => s.dialog);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [dialog]);

  const advance = () => {
    if (!dialog) return;
    if (index + 1 >= dialog.lines.length) {
      setIndex(0);
      useGame.getState().closeDialog();
    } else setIndex(index + 1);
  };

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "e" || k === "enter" || k === " ") {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!dialog) return null;
  const line = dialog.lines[index] ?? "";
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex justify-center p-4 sm:p-8" onClick={advance}>
      <div className="glass-panel w-full max-w-3xl cursor-pointer px-6 py-5">
        <div className="mb-1 text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">{dialog.speaker}</div>
        <p className="min-h-[3rem] text-lg leading-snug text-white sm:text-xl">{line}</p>
        <div className="mt-2 text-right text-xs text-white/60">
          {index + 1}/{dialog.lines.length} · E / Entrée / clic ▶
        </div>
      </div>
    </div>
  );
}
