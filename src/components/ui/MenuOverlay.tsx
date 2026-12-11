"use client";

import { useEffect, useState } from "react";
import { ACCESSORIES, BOOSTS, getMove, getSpecies, gymsOf, ITEM_LIST, ITEMS, SPECIES_ORDER, typeInfo, WORLD } from "@/game/data";
import { computeStats, maxHpOf, nameOf } from "@/game/engine";
import { fetchHall, pushSave, type HallEntry } from "@/game/persistence";
import { useGame } from "@/game/store";
import type { Creature } from "@/game/types";
import { HpBar, TypePill } from "./Bits";
import { GameOptions } from "./Options";
import { AboutLyra, HallOfFame, QualityPicker } from "./TitleScreen";

type Tab = "team" | "bag" | "access" | "dex" | "system";

const STATUS_TXT: Record<string, string> = { poison: "Poison", paralysie: "Paralysie", sommeil: "Sommeil", brulure: "Brûlure", gel: "Gel" };

function CreatureCard({ c, index }: { c: Creature; index: number }) {
  const sp = getSpecies(c.speciesId);
  const stats = computeStats(c);
  const inventory = useGame((s) => s.inventory);
  const useItemOn = useGame((s) => s.useItemOn);
  const moveToFront = useGame((s) => s.moveToFront);
  const swap = useGame((s) => s.swapWithBox);
  const setHeld = useGame((s) => s.setHeld);
  const toast = useGame((s) => s.toast);
  const max = maxHpOf(c);
  const holdables = ITEM_LIST.filter((i) => i.categorie === "boost_hold" && (inventory[i.id] ?? 0) > 0);
  const heals = ITEM_LIST.filter((i) => i.categorie === "soin" && (inventory[i.id] ?? 0) > 0);
  const rule = c.held ? BOOSTS[ITEMS[c.held]?.typeBoost ?? "ascendance"] : null;

  return (
    <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/25">
      <div className="flex items-center gap-3">
        <span className="h-12 w-12 rounded-full ring-4 ring-white/70" style={{ background: `radial-gradient(circle at 30% 30%, ${sp.design.body.belly}, ${sp.design.body.color})` }} />
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-lg font-black">{nameOf(c)}</span>
            {sp.types.map((t) => (
              <TypePill key={t} type={t} small />
            ))}
            {c.status && <span className="rounded bg-fuchsia-700 px-1.5 text-[10px] font-black">{STATUS_TXT[c.status]}</span>}
            {index === 0 && <span className="rounded bg-amber-300 px-1.5 text-[10px] font-black text-slate-900">EN TÊTE</span>}
          </div>
          <div className="text-xs text-white/70">
            Nv.{c.level} · {c.hp}/{max} PV
          </div>
          <HpBar hp={c.hp} max={max} height={7} />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-5 gap-1 text-center text-[11px]">
        {(
          [
            ["ATQ", stats.atk],
            ["DÉF", stats.def],
            ["SPA", stats.spa],
            ["SPD", stats.spd],
            ["VIT", stats.spe],
          ] as const
        ).map(([l, v]) => (
          <div key={l} className="rounded bg-black/30 py-1">
            <div className="text-white/60">{l}</div>
            <div className="font-bold">{v}</div>
          </div>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        {c.moves.map((m) => {
          const mv = getMove(m.id);
          return (
            <div key={m.id} className="rounded-lg px-2 py-1 text-xs font-bold text-white" style={{ background: `${typeInfo(mv.type).color}cc` }}>
              {mv.name}
              <span className="float-right font-mono opacity-80">
                {m.pp}/{mv.pp}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs">
        <span className="text-white/70">Objet tenu</span>
        <select value={c.held ?? ""} onChange={(e) => setHeld(c.uid, e.target.value || null)} className="flex-1 rounded-lg bg-black/40 px-2 py-1 text-white ring-1 ring-white/30">
          <option value="">— aucun —</option>
          {holdables.map((i) => (
            <option key={i.id} value={i.id}>
              {i.nom} (×{inventory[i.id]})
            </option>
          ))}
        </select>
      </div>
      {rule && <p className="mt-1 text-[11px] text-white/60">{rule.description}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {index > 0 && (
          <button onClick={() => moveToFront(c.uid)} className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold hover:bg-white/25">
            ⬆ En tête
          </button>
        )}
        {heals.map((i) => (
          <button
            key={i.id}
            onClick={() => (useItemOn(c.uid, i.id) ? toast(`${i.nom} utilisé sur ${nameOf(c)}.`) : toast("Cela n'aurait aucun effet."))}
            className="rounded-lg bg-emerald-500/70 px-3 py-1.5 text-xs font-bold hover:bg-emerald-500"
          >
            {i.nom} ×{inventory[i.id]}
          </button>
        ))}
        <button onClick={() => swap(c.uid)} className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold hover:bg-white/25">
          📦 Déposer
        </button>
      </div>
    </div>
  );
}

export function MenuOverlay() {
  const open = useGame((s) => s.menuOpen);
  const phase = useGame((s) => s.phase);
  const setOpen = useGame((s) => s.setMenuOpen);
  const party = useGame((s) => s.party);
  const box = useGame((s) => s.box);
  const inventory = useGame((s) => s.inventory);
  const seen = useGame((s) => s.seen);
  const caught = useGame((s) => s.caught);
  const name = useGame((s) => s.name);
  const badges = useGame((s) => s.badges);
  const money = useGame((s) => s.money);
  const playSeconds = useGame((s) => s.playSeconds);
  const accessories = useGame((s) => s.accessories);
  const equipped = useGame((s) => s.equipped);
  const sandbox = useGame((s) => s.sandbox);
  const region = useGame((s) => s.region);
  const swap = useGame((s) => s.swapWithBox);
  const equip = useGame((s) => s.equip);
  const toast = useGame((s) => s.toast);
  const [tab, setTab] = useState<Tab>("team");
  const [hall, setHall] = useState<HallEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [level, setLevel] = useState(30);

  useEffect(() => {
    if (open && tab === "system") void fetchHall().then(setHall);
  }, [open, tab]);

  if (!open || phase !== "overworld") return null;
  const tabs: Array<[Tab, string]> = [
    ["team", "🐾 Équipe"],
    ["bag", "🎒 Sac"],
    ["access", "🧢 Accessoires"],
    ["dex", "📖 Lyrodex"],
    ["system", "⚙️ Système"],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-8" onClick={() => setOpen(false)}>
      <div className="glass-panel flex max-h-full w-full max-w-4xl flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2 border-b border-white/15 px-4 py-3">
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map(([t, label]) => (
              <button key={t} onClick={() => setTab(t)} className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-bold transition ${tab === t ? "bg-cyan-300 text-slate-900" : "text-white/80 hover:bg-white/15"}`}>
                {label}
              </button>
            ))}
          </div>
          <button onClick={() => setOpen(false)} className="rounded-full bg-white/15 px-3 py-1 text-sm font-bold hover:bg-white/25">
            ✕
          </button>
        </div>

        <div className="overflow-auto p-4 sm:p-5">
          {tab === "team" && (
            <div>
              {party.length === 0 && <p className="text-white/70">Vous n&apos;avez pas encore de compagnon : allez voir la Professeure.</p>}
              <div className="grid gap-3 md:grid-cols-2">
                {party.map((c, i) => (
                  <CreatureCard key={c.uid} c={c} index={i} />
                ))}
              </div>
              {box.length > 0 && (
                <div className="mt-5">
                  <h3 className="mb-2 text-sm font-black uppercase tracking-widest text-cyan-300">Réserve ({box.length})</h3>
                  <div className="flex flex-wrap gap-2">
                    {box.map((c) => (
                      <button key={c.uid} onClick={() => swap(c.uid)} disabled={party.length >= 6} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold ring-1 ring-white/25 hover:bg-white/20 disabled:opacity-40">
                        {nameOf(c)} Nv.{c.level} ↑
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "bag" && (
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="col-span-full text-sm font-bold text-amber-300">🪙 {money} pièces</div>
              {Object.entries(inventory)
                .filter(([, n]) => n > 0)
                .map(([id, n]) => (
                  <div key={id} className="flex items-center justify-between rounded-xl bg-white/10 p-3 ring-1 ring-white/25">
                    <div>
                      <div className="font-black">{ITEMS[id]?.nom ?? id}</div>
                      <div className="text-xs text-white/70">{ITEMS[id]?.description}</div>
                    </div>
                    <div className="font-mono text-2xl text-amber-300">×{n}</div>
                  </div>
                ))}
              <p className="col-span-full text-xs text-white/60">Soins : onglet Équipe. Objets de boost : à faire tenir par une créature (onglet Équipe). Les sphères se lancent en combat contre les créatures sauvages.</p>
            </div>
          )}

          {tab === "access" && (
            <div className="grid gap-2 sm:grid-cols-2">
              {ACCESSORIES.map((a) => {
                const owned = accessories.includes(a.id);
                const on = equipped[a.emplacement] === a.id;
                return (
                  <div key={a.id} className={`rounded-xl p-3 ring-1 ${owned ? "bg-white/10 ring-white/25" : "bg-black/30 opacity-60 ring-white/10"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-black">{a.nom}</div>
                        <div className="text-xs text-white/70">
                          {a.emplacement} · {a.categorie === "objet_boost" ? "objet de boost" : "cosmétique"}
                          {a.deblocage ? ` · débloqué par ${a.deblocage.replace("badge_", "le badge ")}` : ""}
                        </div>
                      </div>
                      <span className="h-6 w-6 rounded-full ring-2 ring-white/60" style={{ background: a.couleur ?? "#fff" }} />
                    </div>
                    <button disabled={!owned} onClick={() => equip(a.id)} className={`mt-2 w-full rounded-lg py-1.5 text-xs font-bold ${on ? "bg-cyan-300 text-slate-900" : "bg-white/15 hover:bg-white/25"} disabled:opacity-40`}>
                      {owned ? (on ? "Équipé ✓ (retirer)" : "Équiper") : "Non possédé"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === "dex" && (
            <div>
              <p className="mb-3 text-sm text-white/75">
                Vus : {seen.length}/{SPECIES_ORDER.length} · Capturés : {caught.length}/{SPECIES_ORDER.length}
              </p>
              {WORLD.ordre.map((r) => (
                <div key={r} className="mb-4">
                  <h3 className="mb-2 text-xs font-black uppercase tracking-widest text-cyan-300">{WORLD.regions[r].nom}</h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {SPECIES_ORDER.filter((id) => getSpecies(id).region === r).map((id) => {
                      const sp = getSpecies(id);
                      const isSeen = seen.includes(id);
                      return (
                        <div key={id} className="rounded-xl bg-white/10 p-2 ring-1 ring-white/20">
                          <div className="flex items-center gap-2">
                            <span className="h-8 w-8 shrink-0 rounded-full ring-2 ring-white/60" style={{ background: isSeen ? sp.design.body.color : "#222", filter: isSeen ? "none" : "brightness(0.4)" }} />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-black">{isSeen ? sp.name : "???"}</div>
                              {isSeen && (
                                <div className="flex gap-1">
                                  {sp.types.map((t) => (
                                    <TypePill key={t} type={t} small />
                                  ))}
                                </div>
                              )}
                            </div>
                            {caught.includes(id) && <span className="ml-auto text-sm">●</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "system" && (
            <div className="space-y-5">
              <div className="rounded-xl bg-white/10 p-4 ring-1 ring-white/25">
                <div className="text-lg font-black">
                  {name} · {WORLD.regions[region].nom}
                </div>
                <div className="text-sm text-white/75">
                  🏅 {badges.length} badge(s) · ⏱ {Math.floor(playSeconds / 60)} min · 📖 {caught.length} capturés · 🪙 {money}
                </div>
                <div className="mt-2 grid gap-1 text-xs text-white/70 sm:grid-cols-4">
                  {WORLD.ordre.map((r) => (
                    <div key={r}>
                      {WORLD.regions[r].nom} : {gymsOf(r).filter((g) => badges.includes(g.badge)).length}/8
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-bold">Qualité graphique</span>
                <QualityPicker />
                <GameOptions />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={saving || party.length === 0}
                  onClick={async () => {
                    setSaving(true);
                    const ok = await pushSave(useGame.getState().snapshot());
                    setSaving(false);
                    toast(ok ? "Partie sauvegardée en ligne." : "Échec de la sauvegarde.");
                  }}
                  className="rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-5 py-2.5 font-black text-slate-900 shadow disabled:opacity-50"
                >
                  💾 {saving ? "Sauvegarde…" : "Sauvegarder"}
                </button>
                <button onClick={() => location.reload()} className="rounded-xl bg-white/15 px-5 py-2.5 font-bold hover:bg-white/25">
                  🏠 Écran titre
                </button>
                <button onClick={() => setShowAbout((v) => !v)} className="rounded-xl bg-white/15 px-5 py-2.5 font-bold hover:bg-white/25">
                  ✨ À propos
                </button>
              </div>
              {showAbout && (
                <div className="rounded-xl bg-black/30 p-4">
                  <AboutLyra />
                </div>
              )}
              <div className="rounded-xl bg-black/30 p-4 ring-1 ring-amber-300/40">
                <h3 className="text-sm font-black uppercase tracking-widest text-amber-300">Mode bac à sable</h3>
                <p className="mt-1 text-xs text-white/70">
                  Ouvre toutes les traversées (<code>travel.openFromStart</code>), accorde objets de boost, bracelet et sphères, et permet de régler le niveau de l&apos;équipe pour visiter les quatre continents.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button onClick={() => useGame.getState().setSandbox(!sandbox)} className={`rounded-lg px-4 py-2 text-sm font-bold ${sandbox ? "bg-amber-300 text-slate-900" : "bg-white/15 hover:bg-white/25"}`}>
                    {sandbox ? "Activé ✓" : "Activer"}
                  </button>
                  {sandbox && (
                    <>
                      <input type="range" min={5} max={100} value={level} onChange={(e) => setLevel(Number(e.target.value))} />
                      <span className="font-mono text-sm">Nv.{level}</span>
                      <button onClick={() => useGame.getState().setTeamLevel(level)} className="rounded-lg bg-emerald-500/80 px-3 py-2 text-sm font-bold hover:bg-emerald-500">
                        Régler l&apos;équipe
                      </button>
                    </>
                  )}
                </div>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-black uppercase tracking-widest text-amber-300">Panthéon des Champions</h3>
                <HallOfFame entries={hall} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
