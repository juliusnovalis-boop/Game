"use client";

import { useEffect, useRef, useState } from "react";
import { cry, sfx } from "@/game/audio";
import { BOOSTS, getMove, getSpecies, ITEMS, moveEffectiveness, typeInfo } from "@/game/data";
import { CUE_MS, useBattleView } from "@/game/battleView";
import {
  availableBoosts,
  createBattle,
  effMaxHp,
  expFraction,
  isAlive,
  maxHpOf,
  movePower,
  nameOf,
  playTurn,
  typesOf,
  viewOf,
  type BattleCore,
  type BattleEvent,
  type PlayerAction,
} from "@/game/engine";
import { coverScreen, revealScreen } from "@/game/fx";
import { useGame } from "@/game/store";
import type { BoostKey, StatusId, Weather } from "@/game/types";
import { HpBar, TypePill } from "./Bits";

type Menu = "busy" | "command" | "moves" | "bag" | "party" | "forced";
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const STATUS_PILL: Record<StatusId, { label: string; color: string }> = {
  poison: { label: "PSN", color: "#a33ea1" },
  paralysie: { label: "PAR", color: "#d6b400" },
  sommeil: { label: "SOM", color: "#6a7ab0" },
  brulure: { label: "BRÛ", color: "#e8602a" },
  gel: { label: "GEL", color: "#4ab8c8" },
};
const WEATHER_LABEL: Record<Weather, string> = { soleilIntense: "☀ Soleil intense", pluie: "🌧 Pluie", orage: "⛈ Orage", brume: "🌫 Brume", sable: "🏜 Tempête de sable", neige: "❄ Neige", nuit: "🌙 Nuit" };

function StatusPill({ status }: { status?: StatusId }) {
  if (!status) return null;
  const s = STATUS_PILL[status];
  return (
    <span className="rounded px-1.5 py-0.5 text-[10px] font-black text-white" style={{ background: s.color }}>
      {s.label}
    </span>
  );
}

export function BattleUI() {
  const core = useRef<BattleCore | null>(null);
  const run = useRef(0);
  const [menu, setMenu] = useState<Menu>("busy");
  const [text, setText] = useState("");
  const [boostSel, setBoostSel] = useState<BoostKey | null>(null);
  const [, setTick] = useState(0);
  const bv = useBattleView();

  const applyHp = (side: "player" | "enemy", hp: number, maxHp: number) => {
    const st = useBattleView.getState();
    if (side === "player" && st.player) st.set({ player: { ...st.player, hp, maxHp } });
    if (side === "enemy" && st.enemy) st.set({ enemy: { ...st.enemy, hp, maxHp } });
  };
  const applyStatus = (side: "player" | "enemy", status: StatusId | null) => {
    const st = useBattleView.getState();
    if (side === "player" && st.player) st.set({ player: { ...st.player, status: status ?? undefined } });
    if (side === "enemy" && st.enemy) st.set({ enemy: { ...st.enemy, status: status ?? undefined } });
  };

  const play = async (events: BattleEvent[], id: number) => {
    const alive = () => run.current === id;
    const store = () => useBattleView.getState();
    for (let i = 0; i < events.length; i++) {
      if (!alive()) return;
      const e = events[i];
      switch (e.k) {
        case "msg":
          setText(e.text);
          await wait(e.text.length > 46 ? 1500 : 1150);
          break;
        case "attack": {
          store().set({ shot: e.side === "player" ? "playerAttack" : "enemyAttack" });
          sfx("attack");
          store().play({ type: "attack", side: e.side, element: e.type, category: e.category, dmax: e.dmax });
          const next = events[i + 1];
          if (next && next.k === "hp" && e.category !== "status") {
            await wait(540);
            applyHp(next.side, next.hp, next.maxHp);
            sfx(next.crit ? "crit" : next.eff > 1 ? "super" : next.eff < 1 ? "resist" : "hit");
            store().play({ type: "hit", side: next.side, element: e.type, eff: next.eff, crit: next.crit, strong: next.eff > 1 || next.crit });
            await wait(800);
            i++;
          } else await wait(CUE_MS.attack - 100);
          store().set({ shot: "idle" });
          break;
        }
        case "hp":
          applyHp(e.side, e.hp, e.maxHp);
          await wait(500);
          break;
        case "stat":
          sfx("stat");
          store().play({ type: "stat", side: e.side, up: e.stages > 0 });
          await wait(CUE_MS.stat);
          break;
        case "heal":
          applyHp(e.side, e.hp, e.maxHp);
          sfx("heal");
          store().play({ type: "heal", side: e.side });
          await wait(CUE_MS.heal);
          break;
        case "status":
          applyStatus(e.side, e.status);
          break;
        case "weather":
          if (e.weather) sfx("weather");
          store().set({ weather: e.weather });
          break;
        case "faint":
          sfx("faint");
          store().play({ type: "faint", side: e.side });
          await wait(CUE_MS.faint);
          if (e.side === "player") store().set({ playerFainted: true });
          else store().set({ enemyFainted: true });
          break;
        case "sendOut": {
          if (e.side === "player") {
            const mon = core.current?.player.party.find((p) => p.uid === e.mon.uid);
            store().set({ player: e.mon, playerFainted: false, playerExp: mon ? expFraction(mon) : 0, playerBoost: null });
          } else store().set({ enemy: e.mon, enemyFainted: false, enemyBoost: null });
          cry(e.mon.speciesId, getSpecies(e.mon.speciesId).legendary);
          store().play({ type: "sendOut", side: e.side });
          await wait(CUE_MS.sendOut);
          break;
        }
        case "xp": {
          const cur = store().player;
          if (cur && cur.uid === e.mon.uid) store().set({ player: { ...e.mon, status: cur.status }, playerExp: e.frac });
          if (e.leveled) sfx("levelUp");
          await wait(e.leveled ? 900 : 500);
          break;
        }
        case "boost":
          if (e.side === "player") store().set({ playerBoost: e.on ? e.key : null });
          else store().set({ enemyBoost: e.on ? e.key : null });
          if (e.hp !== undefined && e.maxHp !== undefined) applyHp(e.side, e.hp, e.maxHp);
          if (e.on) {
            sfx("boost");
            store().play({ type: "boost", side: e.side, key: e.key, on: true });
            await wait(CUE_MS.boost);
          } else await wait(300);
          break;
        case "throw":
          store().set({ shot: "catch" });
          sfx("throw");
          store().play({ type: "throw", item: e.item });
          await wait(CUE_MS.throw);
          break;
        case "shake":
          sfx("shake");
          store().play({ type: "shake" });
          await wait(CUE_MS.shake);
          break;
        case "caught":
          sfx("caught");
          store().play({ type: "caught" });
          await wait(CUE_MS.caught);
          break;
        case "escaped":
          sfx("escape");
          store().play({ type: "escaped" });
          store().set({ shot: "idle" });
          await wait(CUE_MS.escaped);
          break;
        default:
          break;
      }
    }
  };

  const finishFlow = async (id: number) => {
    const c = core.current;
    if (!c) return;
    if (c.result === "win" || c.result === "caught") useBattleView.getState().set({ shot: "win" });
    await wait(c.result === "win" && c.kind === "trainer" ? 1800 : 900);
    if (run.current !== id) return;
    await coverScreen();
    useGame.getState().finishBattle(c);
    useBattleView.getState().set({ active: false, cue: null, playerBoost: null, enemyBoost: null, weather: null });
    useGame.getState().setPhase("overworld");
    revealScreen();
  };

  const conclude = async (id: number) => {
    const c = core.current;
    if (!c || run.current !== id) return;
    if (c.over) {
      await finishFlow(id);
      return;
    }
    if (c.awaitingSwitch) {
      setText("Choisissez la créature suivante !");
      setMenu("forced");
      return;
    }
    setText(`Que doit faire ${nameOf(c.player.party[c.player.active])} ?`);
    setBoostSel(null);
    setMenu("command");
  };

  const act = async (action: PlayerAction) => {
    const c = core.current;
    if (!c || menu === "busy") return;
    const id = run.current;
    setMenu("busy");
    const events = playTurn(c, action);
    setTick((t) => t + 1);
    await play(events, id);
    await conclude(id);
  };

  useEffect(() => {
    const st = useGame.getState();
    const req = st.battleRequest;
    if (!req) return;
    const id = ++run.current;
    const c = createBattle({
      kind: req.kind,
      trainerName: req.trainerName,
      playerParty: st.party,
      enemyParty: req.enemyParty,
      inventory: st.inventory,
      zone: req.zone,
      region: st.region,
      bracelet: st.equipped.poignet === "bracelet_titan",
      enemyBoost: req.enemyBoost,
    });
    core.current = c;
    const pm = c.player.party[c.player.active];
    const em = c.enemy.party[0];
    useBattleView.getState().set({
      active: true,
      stadium: req.stadium,
      kind: req.kind,
      trainerName: req.trainerName,
      player: viewOf(pm),
      enemy: viewOf(em),
      playerFainted: false,
      enemyFainted: false,
      enemyCount: c.enemy.party.length,
      playerBoost: null,
      enemyBoost: null,
      weather: null,
      shot: "intro",
      cue: null,
      playerExp: expFraction(pm),
    });
    void (async () => {
      useBattleView.getState().play({ type: "intro" });
      setText(req.kind === "wild" ? `Un ${nameOf(em)} sauvage apparaît !` : `${req.trainerName} vous défie en duel !`);
      await wait(1500);
      if (run.current !== id) return;
      useBattleView.getState().set({ shot: "idle" });
      await wait(1100);
      if (run.current !== id) return;
      if (req.kind === "trainer") {
        setText(`${req.trainerName} envoie ${nameOf(em)} !`);
        await wait(900);
      }
      setText(`Go ! ${nameOf(pm)} !`);
      await wait(700);
      if (run.current !== id) return;
      setText(`Que doit faire ${nameOf(pm)} ?`);
      setMenu("command");
    })();
    return () => {
      run.current++;
      useBattleView.getState().set({ active: false, cue: null, playerBoost: null, enemyBoost: null });
    };
  }, []);

  /* ---------------------------------- UI ----------------------------------- */
  const c = core.current;
  const active = c?.player.party[c.player.active];
  const enemy = bv.enemy;
  const player = bv.player;
  const enemySpecies = enemy ? getSpecies(enemy.speciesId) : null;
  const playerSpecies = player ? getSpecies(player.speciesId) : null;
  const enemyAlive = c ? c.enemy.party.filter((p) => p.hp > 0).length : 0;
  const boosts = c && menu === "moves" ? availableBoosts(c, "player") : [];
  const activeBoost = c?.player.boost;
  const titan = boostSel === "forme_titanesque" || activeBoost?.key === "forme_titanesque";
  const relic = active?.held ? ITEMS[active.held]?.typeRelique : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!c) return;
      if (menu === "moves") {
        const idx = Number(e.key) - 1;
        const mv = c.player.party[c.player.active].moves[idx];
        if (mv && mv.pp > 0) void act({ k: "move", index: idx, boost: boostSel ?? undefined });
        if (e.key === "Escape") setMenu("command");
      } else if ((menu === "bag" || menu === "party") && e.key === "Escape") setMenu("command");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const hint = (types: string[]) => {
    if (!c) return null;
    const m = moveEffectiveness(types, typesOf(c, "enemy"));
    if (m > 1) return <span className="text-emerald-300">Super efficace ▲</span>;
    if (m === 0) return <span className="text-slate-300">Sans effet</span>;
    if (m < 1) return <span className="text-rose-300">Peu efficace ▼</span>;
    return <span className="text-white/60">Normal</span>;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 select-none">
      {bv.weather && (
        <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-black/55 px-4 py-1 text-sm font-bold text-white ring-1 ring-white/40">{WEATHER_LABEL[bv.weather]}</div>
      )}

      {enemy && enemySpecies && (
        <div className="absolute left-3 top-3 w-[min(360px,70vw)] sm:left-8 sm:top-7">
          <div className="battle-panel pointer-events-auto px-5 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-lg font-extrabold text-white drop-shadow">{nameOf(enemy)}</span>
                {enemySpecies.types.map((t) => (
                  <TypePill key={t} type={t} small />
                ))}
                <StatusPill status={enemy.status} />
              </div>
              <span className="font-bold text-white/90">Nv.{enemy.level}</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[11px] font-black tracking-widest text-amber-300">PV</span>
              <div className="flex-1">
                <HpBar hp={enemy.hp} max={enemy.maxHp} />
              </div>
            </div>
            {bv.enemyBoost && <div className="mt-1 text-[11px] font-black" style={{ color: BOOSTS[bv.enemyBoost].couleur }}>✦ {BOOSTS[bv.enemyBoost].nom}</div>}
            {bv.kind === "trainer" && (
              <div className="mt-2 flex items-center justify-between text-xs text-white/70">
                <span>{bv.trainerName}</span>
                <span className="flex gap-1">
                  {Array.from({ length: bv.enemyCount }).map((_, i) => (
                    <span key={i} className={`h-3 w-3 rounded-full border border-white/60 ${i < enemyAlive ? "bg-rose-400" : "bg-black/50"}`} />
                  ))}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {player && playerSpecies && (
        <div className="absolute bottom-[212px] right-3 w-[min(390px,84vw)] sm:bottom-[262px] sm:right-8">
          <div className="battle-panel pointer-events-auto px-5 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-lg font-extrabold text-white drop-shadow">{nameOf(player)}</span>
                {playerSpecies.types.map((t) => (
                  <TypePill key={t} type={t} small />
                ))}
                <StatusPill status={player.status} />
              </div>
              <span className="font-bold text-white/90">Nv.{player.level}</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[11px] font-black tracking-widest text-amber-300">PV</span>
              <div className="flex-1">
                <HpBar hp={player.hp} max={player.maxHp} />
              </div>
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-white/80">
              <span className="font-mono">
                {player.hp}/{player.maxHp}
              </span>
              {bv.playerBoost ? (
                <span className="animate-pulse font-black" style={{ color: BOOSTS[bv.playerBoost].couleur }}>
                  ✦ {BOOSTS[bv.playerBoost].nom}
                  {activeBoost && activeBoost.turns > 0 ? ` (${activeBoost.turns})` : ""}
                </span>
              ) : (
                <span className="text-cyan-300">EXP</span>
              )}
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-black/50">
              <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-300" style={{ width: `${bv.playerExp * 100}%`, transition: "width 900ms" }} />
            </div>
          </div>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 p-3 sm:flex-row sm:items-end sm:justify-between sm:p-6">
        <div className="battle-textbox pointer-events-auto flex min-h-[84px] flex-1 items-center px-6 py-4 sm:max-w-[48%]">
          <p className="text-lg font-semibold leading-snug text-white sm:text-xl">{text}</p>
        </div>

        <div className="pointer-events-auto w-full sm:w-[min(500px,50%)]">
          {menu === "command" && (
            <div className="grid grid-cols-2 gap-2">
              <CmdButton label="Combat" icon="⚔️" color="from-rose-500 to-orange-400" onClick={() => setMenu("moves")} />
              <CmdButton label="Sac" icon="🎒" color="from-amber-500 to-yellow-400" onClick={() => setMenu("bag")} />
              <CmdButton label="Équipe" icon="🐾" color="from-emerald-500 to-lime-400" onClick={() => setMenu("party")} />
              <CmdButton label="Fuite" icon="💨" color="from-sky-500 to-cyan-400" onClick={() => void act({ k: "run" })} />
            </div>
          )}

          {menu === "moves" && c && active && (
            <div>
              <div className="grid grid-cols-2 gap-2">
                {active.moves.map((slot, i) => {
                  const mv = getMove(slot.id);
                  const info = typeInfo(mv.type);
                  const isTitan = titan && mv.category !== "status";
                  const heritageBlocked = boostSel === "frappe_heritage" && (!mv.types.includes(relic ?? "") || mv.category === "status");
                  const disabled = slot.pp <= 0 || heritageBlocked;
                  return (
                    <button
                      key={slot.id + i}
                      disabled={disabled}
                      onClick={() => void act({ k: "move", index: i, boost: boostSel ?? undefined })}
                      className="move-btn relative overflow-hidden rounded-xl p-3 text-left text-white shadow-lg transition disabled:opacity-40"
                      style={{ background: `linear-gradient(135deg, ${info.color}, ${info.color}aa)`, border: `2px solid ${info.glow}88` }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[15px] font-extrabold drop-shadow">{isTitan ? `Titan-${mv.name}` : mv.name}</span>
                        <span className="rounded bg-black/30 px-1.5 text-[10px] font-bold">{i + 1}</span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-white/90">
                        <span>
                          {mv.types.map((t) => typeInfo(t).label).join("/")} · {mv.category === "physical" ? "Phys." : mv.category === "special" ? "Spé." : "Statut"}
                          {mv.category !== "status" ? ` · ${movePower(c, "player", mv)}` : ""}
                        </span>
                        <span className="font-mono">
                          PP {slot.pp}/{mv.pp}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px]">{mv.category === "status" ? <span className="text-white/60">Effet</span> : hint(mv.types)}</div>
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {boosts.map((b) => (
                  <button
                    key={b}
                    onClick={() => setBoostSel((s) => (s === b ? null : b))}
                    className={`flex-1 rounded-xl px-3 py-2 text-xs font-black tracking-wide text-white shadow transition sm:text-sm ${boostSel === b ? "ring-2 ring-white" : "opacity-85 ring-1 ring-white/30"}`}
                    style={{ background: `linear-gradient(90deg, ${BOOSTS[b].couleur}, ${BOOSTS[b].couleur}88)` }}
                    title={BOOSTS[b].description}
                  >
                    ✦ {BOOSTS[b].nom}
                    {boostSel === b ? " — activé" : ""}
                  </button>
                ))}
                {boosts.length === 0 && activeBoost && <span className="flex-1 self-center text-xs font-bold text-white/70">✦ {BOOSTS[activeBoost.key].nom} en cours</span>}
                <button onClick={() => setMenu("command")} className="rounded-xl bg-white/15 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/30 hover:bg-white/25">
                  Retour
                </button>
              </div>
            </div>
          )}

          {menu === "bag" && c && (
            <div className="glass-panel max-h-[40vh] overflow-auto p-3">
              <div className="grid gap-2">
                {Object.entries(c.inventory)
                  .filter(([id, n]) => n > 0 && ["sphere", "ball", "soin"].includes(ITEMS[id]?.categorie ?? ""))
                  .map(([id, n]) => {
                    const it = ITEMS[id];
                    const isB = it.categorie === "ball" || it.categorie === "sphere";
                    const full = active ? active.hp >= effMaxHp(c, "player") : true;
                    const useless = it.ranime || (it.soinStatut ? !active?.status : full);
                    const disabled = (isB && c.kind === "trainer") || (!isB && useless);
                    return (
                      <button
                        key={id}
                        disabled={disabled}
                        onClick={() => void act({ k: "item", item: id })}
                        className="flex items-center justify-between rounded-lg bg-white/10 px-3 py-2 text-left text-white ring-1 ring-white/20 transition hover:bg-white/20 disabled:opacity-35"
                      >
                        <span>
                          <span className="font-bold">{it.nom}</span>
                          <span className="ml-2 text-xs text-white/70">{it.description}</span>
                        </span>
                        <span className="font-mono text-amber-300">×{n}</span>
                      </button>
                    );
                  })}
              </div>
              <button onClick={() => setMenu("command")} className="mt-2 w-full rounded-lg bg-white/15 py-2 text-sm font-bold text-white ring-1 ring-white/30 hover:bg-white/25">
                Retour
              </button>
            </div>
          )}

          {(menu === "party" || menu === "forced") && c && (
            <div className="glass-panel p-3">
              <div className="grid gap-2">
                {c.player.party.map((p, i) => {
                  const sp = getSpecies(p.speciesId);
                  const isActive = i === c.player.active;
                  const disabled = !isAlive(p) || isActive;
                  return (
                    <button
                      key={p.uid}
                      disabled={disabled}
                      onClick={() => void act(menu === "forced" ? { k: "forced", index: i } : { k: "switch", index: i })}
                      className="flex items-center gap-3 rounded-lg bg-white/10 px-3 py-2 text-left text-white ring-1 ring-white/20 transition hover:bg-white/20 disabled:opacity-40"
                    >
                      <span className="h-8 w-8 rounded-full ring-2 ring-white/70" style={{ background: sp.design.body.color }} />
                      <span className="flex-1">
                        <span className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 font-bold">
                            {nameOf(p)} <span className="text-xs text-white/70">Nv.{p.level}</span>
                            <StatusPill status={p.status} />
                          </span>
                          <span className="font-mono text-xs">
                            {p.hp}/{maxHpOf(p)}
                          </span>
                        </span>
                        <HpBar hp={p.hp} max={maxHpOf(p)} height={6} />
                      </span>
                    </button>
                  );
                })}
              </div>
              {menu === "party" && (
                <button onClick={() => setMenu("command")} className="mt-2 w-full rounded-lg bg-white/15 py-2 text-sm font-bold text-white ring-1 ring-white/30 hover:bg-white/25">
                  Retour
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CmdButton({ label, icon, color, onClick }: { label: string; icon: string; color: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`cmd-btn flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-br ${color} px-4 py-4 text-lg font-black tracking-wide text-white shadow-xl ring-2 ring-white/40 transition hover:scale-[1.03] active:scale-95`}>
      <span className="text-2xl">{icon}</span>
      <span className="drop-shadow">{label}</span>
    </button>
  );
}
