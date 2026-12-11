"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { getAudioSettings, sfx, setAudioSettings, subscribeAudio } from "@/game/audio";
import { GENERATED, setGeneratedEnabled, useGeneratedEnabled } from "@/game/models";

/** Volumes (musique / effets), sourdine et plein écran : options de jeu persistantes. */
export function GameOptions({ compact = false }: { compact?: boolean }) {
  const s = useSyncExternalStore(subscribeAudio, getAudioSettings);
  const [full, setFull] = useState(false);
  const gen = useGeneratedEnabled();

  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  return (
    <div className={`flex items-center gap-2 rounded-full bg-black/35 px-2 py-1 ring-1 ring-white/25 ${compact ? "" : "flex-wrap"}`}>
      <button
        onClick={() => setAudioSettings({ muted: !s.muted })}
        className="rounded-full px-2 py-1 text-sm hover:bg-white/15"
        title={s.muted ? "Activer le son" : "Couper le son"}
        aria-label={s.muted ? "Activer le son" : "Couper le son"}
      >
        {s.muted ? "🔇" : "🔊"}
      </button>
      {!compact && (
        <>
          <label className="flex items-center gap-1 text-xs font-bold text-white/80">
            Musique
            <input type="range" min={0} max={1} step={0.05} value={s.music} onChange={(e) => setAudioSettings({ music: Number(e.target.value), muted: false })} className="w-24 accent-cyan-300" />
          </label>
          <label className="flex items-center gap-1 text-xs font-bold text-white/80">
            Effets
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={s.sfx}
              onChange={(e) => setAudioSettings({ sfx: Number(e.target.value), muted: false })}
              onPointerUp={() => sfx("confirm")}
              className="w-24 accent-cyan-300"
            />
          </label>
        </>
      )}
      {!compact && Object.keys(GENERATED).length > 0 && (
        <label className="flex items-center gap-1 text-xs font-bold text-white/80" title="Modèles 3D créés par IA (Hunyuan3D). Décochez pour revenir aux créatures procédurales.">
          <input type="checkbox" checked={gen} onChange={(e) => setGeneratedEnabled(e.target.checked)} className="accent-cyan-300" />
          Modèles 3D générés
        </label>
      )}
      <button onClick={toggleFull} className="rounded-full px-2 py-1 text-sm hover:bg-white/15" title={full ? "Quitter le plein écran" : "Plein écran"} aria-label="Plein écran">
        {full ? "🗗" : "⛶"}
      </button>
    </div>
  );
}
