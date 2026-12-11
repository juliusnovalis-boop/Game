"use client";

import { useState } from "react";
import { BOOSTS, getSpecies, gymsOf, typeInfo, WORLD } from "@/game/data";
import { CROSSINGS, getLoc, MAPS, type RegionMap } from "@/game/locations";
import { regionBadgeCount, travelStatus, travelTo } from "@/game/story";
import { useGame } from "@/game/store";
import type { RegionId } from "@/game/types";
import { TypePill } from "./Bits";

/* Planisphère stylisé : emplacement de chaque continent (viewBox 100 × 62). */
const BOX: Record<RegionId, { x: number; y: number; w: number; h: number }> = {
  ameritopia: { x: 2, y: 2, w: 31, h: 58 },
  euroterra: { x: 37, y: 2, w: 21, h: 22 },
  afikala: { x: 37, y: 27, w: 22, h: 33 },
  ashikawa: { x: 61, y: 5, w: 37, h: 40 },
};

function placement(region: RegionId) {
  const m = MAPS[region].meta.bounds;
  const b = BOX[region];
  const s = Math.min(b.w / m.w, b.h / m.h);
  return { s, ox: b.x + (b.w - m.w * s) / 2, oy: b.y + (b.h - m.h * s) / 2 };
}
function worldPt(region: RegionId, p: { x: number; z: number }) {
  const { s, ox, oy } = placement(region);
  return { x: ox + p.x * s, y: oy + p.z * s };
}
const poly = (ring: number[][], f: (x: number, z: number) => [number, number]) => ring.map(([x, z]) => f(x, z).join(",")).join(" ");

export function MapUI() {
  const open = useGame((s) => s.mapOpen);
  const phase = useGame((s) => s.phase);
  const current = useGame((s) => s.region);
  const location = useGame((s) => s.location);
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
  const here = getLoc(location);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-6" onClick={() => setOpen(false)}>
      <div className="glass-panel flex max-h-full w-full max-w-6xl flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/15 px-5 py-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">Carte des Quatre Continents</div>
            <div className="text-xs text-white/60">
              Vous êtes à <b className="text-white">{here?.nom ?? "—"}</b> · les traversées s&apos;ouvrent avec 8 badges + le chef de team
            </div>
          </div>
          <button onClick={() => setOpen(false)} className="rounded-full bg-white/15 px-3 py-1 text-sm font-bold hover:bg-white/25">
            ✕ Fermer (Y)
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-auto p-4 lg:grid-cols-[1.15fr_1fr]">
          {/* --- Planisphère --- */}
          <div>
            <svg viewBox="0 0 100 62" className="w-full rounded-2xl bg-[#0a1230] ring-1 ring-white/20" role="img" aria-label="Carte du monde">
              <defs>
                <pattern id="grid" width="6" height="6" patternUnits="userSpaceOnUse">
                  <path d="M 6 0 L 0 0 0 6" fill="none" stroke="rgba(125,249,255,0.07)" strokeWidth="0.15" />
                </pattern>
              </defs>
              <rect width="100" height="62" fill="url(#grid)" />
              {CROSSINGS.map(([a, ta, b, tb]) => {
                const pa = MAPS[a].towns.find((t) => t.id === ta)!;
                const pb = MAPS[b].towns.find((t) => t.id === tb)!;
                const A = worldPt(a, pa.pos);
                const B = worldPt(b, pb.pos);
                const st = travelStatus(b);
                const mx = (A.x + B.x) / 2;
                const my = (A.y + B.y) / 2 - 3;
                return (
                  <g key={`${a}-${b}`}>
                    <path d={`M ${A.x} ${A.y} Q ${mx} ${my} ${B.x} ${B.y}`} fill="none" stroke={st.open ? "#7df9ff" : "#7b8499"} strokeWidth="0.45" strokeDasharray="1.2 0.9" />
                    <text x={mx} y={my + 1} textAnchor="middle" fontSize="2.6">
                      {st.open ? "⛵" : "🔒"}
                    </text>
                  </g>
                );
              })}
              {WORLD.ordre.map((id) => {
                const r = WORLD.regions[id];
                const m = MAPS[id];
                const st = travelStatus(id);
                const locked = !st.open;
                if (locked && !WORLD.travel.showLockedRegions) return null;
                const { s, ox, oy } = placement(id);
                const f = (x: number, z: number): [number, number] => [ox + x * s, oy + z * s];
                const fill = locked ? "#4b5266" : r.theme.palette[0];
                return (
                  <g key={id} onClick={() => setSel(id)} style={{ cursor: "pointer" }} opacity={locked ? 0.75 : 1}>
                    {[m.meta.silhouette, ...m.meta.islands].map((ring, i) => (
                      <polygon key={i} points={poly(ring, f)} fill={fill} stroke={sel === id ? "#ffffff" : "rgba(255,255,255,0.45)"} strokeWidth={sel === id ? 0.55 : 0.25} strokeLinejoin="round" />
                    ))}
                    {m.towns
                      .filter((t) => t.gymId || t.ligue || t.depart)
                      .map((t) => {
                        const p = worldPt(id, t.pos);
                        return <circle key={t.id} cx={p.x} cy={p.y} r={t.ligue ? 0.85 : 0.6} fill={t.ligue ? "#ffd24a" : "#ffffff"} stroke="#12182f" strokeWidth="0.2" />;
                      })}
                    {(() => {
                      const d = worldPt(id, m.towns.find((t) => t.depart)!.pos);
                      return current === id ? <circle cx={d.x} cy={d.y} r="1.9" fill="none" stroke="#7df9ff" strokeWidth="0.35" /> : null;
                    })()}
                    <text x={BOX[id].x + BOX[id].w / 2} y={BOX[id].y + BOX[id].h + 0.2} textAnchor="middle" fontSize="2.3" fontWeight="800" fill="#ffffff" stroke="#0a1230" strokeWidth="0.35" paintOrder="stroke">
                      {r.nom} {locked ? "🔒" : ""}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-white/65">
              {CROSSINGS.map(([a, , b]) => (
                <div key={`${a}-${b}`}>
                  {travelStatus(b).open ? "⛵" : "🔒"} {WORLD.regions[a].traversee?.point} ↔ {WORLD.regions[a].traversee?.arrivee} ({WORLD.regions[a].nom} → {WORLD.regions[b].nom})
                </div>
              ))}
            </div>
          </div>

          {/* --- Région sélectionnée --- */}
          <div className="rounded-2xl bg-black/30 p-4 ring-1 ring-white/20">
            <div className="flex items-center justify-between">
              <h3 className="text-2xl font-black">{reg.nom}</h3>
              <span className="text-xs text-white/60">{reg.ligue}</span>
            </div>
            <RegionMapView region={sel} badges={badges} location={location} />
            <div className="mt-1 text-xs text-white/70">
              {reg.professeur.nom} ({reg.professeur.specialite}) · {reg.team.nom} — chef {reg.team.chef}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {reg.typesDominants.map((t) => (
                <TypePill key={t} type={t} small />
              ))}
              <span className="ml-1 text-xs text-white/80">
                Boost : <b style={{ color: typeInfo(reg.typesDominants[0]).color }}>{BOOSTS[reg.boostSignature].nom}</b>
              </span>
            </div>
            <div className="mt-1 text-xs text-white/60">
              Starters : {reg.starters.map((s) => getSpecies(s).name).join(", ")} · Légendaires : {reg.legendaires.map((s) => getSpecies(s).name).join(", ")}
            </div>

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
                Traverser →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Carte détaillée d'une région : silhouette, routes, villes, arènes (verrous), centres, repaire, sanctuaire. */
function RegionMapView({ region, badges, location }: { region: RegionId; badges: string[]; location: string }) {
  const m: RegionMap = MAPS[region];
  const reg = WORLD.regions[region];
  const { w, h } = m.meta.bounds;
  const K = 100;
  const P = (p: { x: number; z: number }) => ({ x: p.x * K, y: p.z * K });
  const f = (x: number, z: number): [number, number] => [x * K, z * K];
  const town = new Map(m.towns.map((t) => [t.id, t]));
  const gymOf = (id?: string) => gymsOf(region).find((g) => g.id === id);
  const curLoc = getLoc(location);
  const curPos = curLoc && curLoc.region === region ? P(curLoc.mapPos) : null;
  const centers = new Set(m.centers.map((c) => c.townId));
  const fs = Math.max(w, h) * 2.9;

  return (
    <svg viewBox={`${-2} ${-2} ${w * K + 4} ${h * K + 4}`} className="mt-2 max-h-[340px] w-full rounded-xl bg-[#0b1030]/80 ring-1 ring-white/15" role="img" aria-label={`Carte de ${reg.nom}`}>
      <defs>
        <linearGradient id={`g-${region}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={reg.theme.palette[0]} />
          <stop offset="100%" stopColor={reg.theme.palette[2]} />
        </linearGradient>
      </defs>
      {[m.meta.silhouette, ...m.meta.islands].map((ring, i) => (
        <polygon key={i} points={poly(ring, f)} fill={`url(#g-${region})`} stroke="rgba(255,255,255,0.7)" strokeWidth="0.7" strokeLinejoin="round" />
      ))}
      {m.routes.map((r) => {
        const a = P(town.get(r.de)!.pos);
        const b = P(town.get(r.vers)!.pos);
        return <line key={r.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={location === r.id ? "#7df9ff" : "rgba(255,255,255,0.7)"} strokeWidth={location === r.id ? 1.2 : 0.55} strokeDasharray="1.6 1.1" />;
      })}
      {/* Repaire de la team et sanctuaire */}
      {(() => {
        const hd = m.hideouts[0];
        const hp = P(hd.pos);
        const sp = P(m.sanctuary.pos);
        return (
          <>
            <rect x={hp.x - 1.4} y={hp.y - 1.4} width="2.8" height="2.8" fill="#c0293b" stroke="#fff" strokeWidth="0.3" transform={`rotate(45 ${hp.x} ${hp.y})`} />
            <text x={hp.x} y={hp.y - 2.6} textAnchor="middle" fontSize={fs * 0.72} fill="#ffb3bd" stroke="#0b1030" strokeWidth="0.5" paintOrder="stroke">
              {hd.team}
            </text>
            <text x={sp.x} y={sp.y + 1.4} textAnchor="middle" fontSize={fs * 1.1}>
              ✦
            </text>
          </>
        );
      })()}
      {m.towns.map((t) => {
        const p = P(t.pos);
        const g = gymOf(t.gymId);
        const has = !!g && badges.includes(g.badge);
        const prev = g && g.numero > 1 ? gymsOf(region)[g.numero - 2] : undefined;
        const lockedGym = !!g && !has && !!prev && !badges.includes(prev.badge);
        const fill = t.ligue ? "#ffd24a" : has ? "#34d399" : g ? "#ffffff" : "#cfd8ff";
        return (
          <g key={t.id}>
            <circle cx={p.x} cy={p.y} r={g || t.ligue ? 2.3 : 1.6} fill={fill} stroke={lockedGym ? "#7b8499" : "#12182f"} strokeWidth="0.55" opacity={lockedGym ? 0.65 : 1} />
            {g && (
              <text x={p.x} y={p.y + 0.9} textAnchor="middle" fontSize={fs * 0.75} fontWeight="900" fill="#12182f">
                {has ? "✓" : g.numero}
              </text>
            )}
            {t.ligue && (
              <text x={p.x} y={p.y + 1.2} textAnchor="middle" fontSize={fs * 0.9} fill="#12182f">
                ★
              </text>
            )}
            {centers.has(t.id) && (
              <text x={p.x + 2.6} y={p.y - 1.4} fontSize={fs * 0.85}>
                🏥
              </text>
            )}
            {lockedGym && (
              <text x={p.x - 4.6} y={p.y - 1.2} fontSize={fs * 0.85}>
                🔒
              </text>
            )}
            <text x={p.x} y={p.y + (g || t.ligue ? 5.6 : 4.8)} textAnchor="middle" fontSize={fs * 0.7} fill="#ffffff" stroke="#0b1030" strokeWidth="0.55" paintOrder="stroke">
              {t.nom}
            </text>
          </g>
        );
      })}
      {curPos && (
        <g>
          <circle cx={curPos.x} cy={curPos.y} r="4.2" fill="none" stroke="#7df9ff" strokeWidth="0.8">
            <animate attributeName="r" values="3;6;3" dur="1.8s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="1;0.2;1" dur="1.8s" repeatCount="indefinite" />
          </circle>
          <circle cx={curPos.x} cy={curPos.y} r="1.4" fill="#7df9ff" />
        </g>
      )}
    </svg>
  );
}
