"use client";

import { useState } from "react";
import { BOOSTS, getSpecies, gymsOf, typeInfo, WORLD } from "@/game/data";
import { regionBadgeCount, travelStatus, travelTo } from "@/game/story";
import { useGame } from "@/game/store";
import type { RegionId } from "@/game/types";
import { TypePill } from "./Bits";

// Silhouettes stylisées (clip-path) : formes évoquant les continents, pas à l'échelle.
const SHAPES: Record<RegionId, string> = {
  afikala: "polygon(30% 4%, 62% 2%, 78% 14%, 96% 22%, 84% 46%, 72% 64%, 62% 92%, 46% 98%, 36% 76%, 18% 54%, 4% 34%, 12% 14%)",
  ameritopia: "polygon(22% 2%, 52% 6%, 66% 22%, 54% 34%, 70% 46%, 62% 68%, 50% 98%, 38% 86%, 40% 62%, 24% 46%, 8% 30%, 10% 12%)",
  ashikawa: "polygon(6% 22%, 30% 4%, 62% 6%, 94% 20%, 98% 46%, 80% 62%, 66% 90%, 52% 70%, 34% 78%, 20% 56%, 4% 46%)",
  euroterra: "polygon(14% 20%, 36% 6%, 60% 10%, 82% 4%, 94% 24%, 78% 44%, 86% 66%, 62% 88%, 44% 74%, 30% 92%, 20% 60%, 6% 42%)",
};
const CONNECT: Array<[RegionId, RegionId]> = [
  ["afikala", "ameritopia"],
  ["ameritopia", "ashikawa"],
  ["ashikawa", "euroterra"],
];

export function MapUI() {
  const open = useGame((s) => s.mapOpen);
  const phase = useGame((s) => s.phase);
  const current = useGame((s) => s.region);
  const badges = useGame((s) => s.badges);
  const flags = useGame((s) => s.flags);
  const sandbox = useGame((s) => s.sandbox);
  const unlocked = useGame((s) => s.unlocked);
  const setOpen = useGame((s) => s.setMapOpen);
  const [sel, setSel] = useState<RegionId>(current);
  void flags;
  void sandbox;
  void unlocked;
  if (!open || phase !== "overworld") return null;

  const reg = WORLD.regions[sel];
  const status = travelStatus(sel);
  const gyms = gymsOf(sel);
  const nbBadges = regionBadgeCount(sel, badges);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-6" onClick={() => setOpen(false)}>
      <div className="glass-panel flex max-h-full w-full max-w-5xl flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/15 px-5 py-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">Carte des Quatre Continents</div>
            <div className="text-xs text-white/60">Consultable dès l&apos;intro · les traversées s&apos;ouvrent avec 8 badges + le chef de team</div>
          </div>
          <button onClick={() => setOpen(false)} className="rounded-full bg-white/15 px-3 py-1 text-sm font-bold hover:bg-white/25">
            ✕ Fermer (Y)
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-auto p-4 md:grid-cols-[1.1fr_1fr]">
          <div className="relative">
            <div className="grid grid-cols-2 gap-3">
              {WORLD.ordre.map((id) => {
                const r = WORLD.regions[id];
                const st = travelStatus(id);
                const locked = !st.open;
                if (locked && !WORLD.travel.showLockedRegions) return null;
                return (
                  <button key={id} onClick={() => setSel(id)} className={`relative overflow-hidden rounded-2xl p-3 text-left transition ${sel === id ? "ring-4 ring-white" : "ring-1 ring-white/30 hover:ring-white/70"}`} style={{ background: `linear-gradient(135deg, ${r.theme.palette[1]}cc, ${r.theme.palette[3]}cc)`, filter: locked ? "grayscale(0.85) brightness(0.7)" : "none" }}>
                    <div className="relative mx-auto mb-2 h-24 w-full max-w-[150px]">
                      <div className="absolute inset-0" style={{ clipPath: SHAPES[id], background: `linear-gradient(160deg, ${r.theme.palette[0]}, ${r.theme.palette[2]})`, boxShadow: "inset 0 0 20px rgba(0,0,0,.35)" }} />
                      {current === id && <span className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-white" />}
                      {current === id && <span className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-slate-900" />}
                      {locked && <span className="absolute inset-0 flex items-center justify-center text-3xl">🔒</span>}
                    </div>
                    <div className="text-lg font-black text-white drop-shadow">{r.nom}</div>
                    <div className="text-[11px] text-white/80">{r.continent} · {r.villeDepart}</div>
                    <div className="mt-1 flex gap-1">
                      {r.theme.palette.map((c) => (
                        <span key={c} className="h-3 flex-1 rounded-sm" style={{ background: c }} />
                      ))}
                    </div>
                    <div className="mt-1 text-[11px] font-bold text-white/90">
                      🏅 {regionBadgeCount(id, badges)}/8 {locked ? `· ${st.reason}` : current === id ? "· vous êtes ici" : "· accessible"}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 text-[11px] text-white/60">
              Traversées : {CONNECT.map(([a, b]) => `${WORLD.regions[a].traversee?.point} ↔ ${WORLD.regions[a].traversee?.arrivee} (${WORLD.regions[a].nom} → ${WORLD.regions[b].nom})`).join(" · ")}
            </div>
          </div>

          <div className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/20">
            <div className="flex items-center justify-between">
              <h3 className="text-2xl font-black">{reg.nom}</h3>
              <span className="text-xs text-white/60">{reg.ligue}</span>
            </div>
            <div className="mt-1 text-xs text-white/70">
              {reg.professeur.nom} ({reg.professeur.specialite}) · {reg.team.nom} — chef {reg.team.chef}
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {reg.typesDominants.map((t) => (
                <TypePill key={t} type={t} small />
              ))}
            </div>
            <div className="mt-2 text-xs text-white/80">
              Boost signature : <b style={{ color: typeInfo(reg.typesDominants[0]).color }}>{BOOSTS[reg.boostSignature].nom}</b> · Starters : {reg.starters.map((s) => getSpecies(s).name).join(", ")}
            </div>
            <div className="text-xs text-white/60">Légendaires : {reg.legendaires.map((s) => getSpecies(s).name).join(", ")}</div>

            <h4 className="mt-3 text-xs font-black uppercase tracking-widest text-amber-300">Arènes ({nbBadges}/8)</h4>
            <div className="mt-1 grid gap-1">
              {gyms.map((g) => {
                const has = badges.includes(g.badge);
                return (
                  <div key={g.id} className={`flex items-center gap-2 rounded-lg px-2 py-1 text-xs ${has ? "bg-emerald-500/25" : "bg-white/10"}`}>
                    <span className="w-4 text-center font-black">{has ? "✓" : g.numero}</span>
                    <span className="flex-1 truncate">
                      <b>{g.champion}</b> · {g.lieu}
                    </span>
                    <span className="flex gap-0.5">
                      {g.typeSpecialise.map((t) => (
                        <TypePill key={t} type={t} small />
                      ))}
                    </span>
                    <span className="hidden w-20 truncate text-right text-white/70 sm:block">Badge {g.nomBadge}</span>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="text-xs text-white/70">{sel === current ? "Région actuelle" : status.open ? `Traversée disponible (${status.reason || "ouverte"})` : `Verrouillée : ${status.reason}`}</div>
              <button
                disabled={sel === current || !status.open}
                onClick={() => travelTo(sel)}
                className="rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-5 py-2 font-black text-slate-900 shadow disabled:opacity-40"
              >
                ⛵ Voyager
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
