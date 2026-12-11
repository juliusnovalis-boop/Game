"use client";

import { useEffect, useState } from "react";
import trainersJson from "../../../data/trainers.json";
import { getSpecies, typeInfo, WORLD } from "@/game/data";
import { fetchHall, fetchSave, type HallEntry } from "@/game/persistence";
import { confirmStarter } from "@/game/story";
import { useGame, type Quality } from "@/game/store";
import type { SaveState } from "@/game/types";
import { TypePill } from "./Bits";
import { GameOptions } from "./Options";

const HEROES = trainersJson.heros as Record<string, { nom: string; intro: string; peau: string; veste: string; casquette: string }>;

export function QualityPicker() {
  const quality = useGame((s) => s.quality);
  const setQuality = useGame((s) => s.setQuality);
  const opts: Array<[Quality, string]> = [
    ["low", "Éco"],
    ["medium", "Équilibré"],
    ["high", "Ultra"],
  ];
  return (
    <div className="flex items-center gap-1 rounded-full bg-black/35 p-1 ring-1 ring-white/25">
      {opts.map(([q, label]) => (
        <button key={q} onClick={() => setQuality(q)} className={`rounded-full px-3 py-1 text-xs font-bold transition ${quality === q ? "bg-cyan-300 text-slate-900" : "text-white/80 hover:bg-white/15"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function HallOfFame({ entries }: { entries: HallEntry[] }) {
  if (entries.length === 0) return <p className="text-sm text-white/70">Personne n&apos;a encore décroché de badge. Soyez le premier !</p>;
  return (
    <div className="grid gap-2">
      {entries.map((e) => (
        <div key={e.id} className="rounded-xl bg-white/10 p-3 ring-1 ring-white/20">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-amber-300">🏆 {e.trainerName}</span>
            <span className="text-xs text-white/60">
              {new Date(e.createdAt).toLocaleDateString("fr-FR")} · {Math.floor(e.playSeconds / 60)} min
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {e.team.map((m, i) => {
              const sp = getSpecies(m.speciesId);
              return (
                <span key={i} className="flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 text-xs text-white">
                  <span className="h-3 w-3 rounded-full" style={{ background: typeInfo(sp.type).color }} />
                  {m.nickname ?? sp.name} Nv.{m.level}
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function AboutLyra() {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-white/85">
      <p>
        <b className="text-cyan-300">Les Monstres des Quatre Continents</b> est un jeu de rôle 3D au tour par tour : Afikala, Ameritopia, Ashikawa et Euroterra, 39 types dont 21 culturels, 7 mécaniques de
        boost et 32 arènes. Jeu fan-made, gratuit, non affilié, sans asset officiel (voir LEGAL.md).
      </p>
      <p>
        <b className="text-cyan-300">Lyra</b> (NVIDIA) génère des scènes 3D en Gaussian Splatting mais exige un GPU A100/H100 : voir <code className="rounded bg-black/40 px-1">LYRA_INTEGRATION.md</code> pour l&apos;utiliser en
        décor.
      </p>
      <a className="inline-block text-cyan-300 underline" href="https://github.com/nv-tlabs/lyra" target="_blank" rel="noreferrer">
        github.com/nv-tlabs/lyra ↗
      </a>
    </div>
  );
}

export function TitleScreen() {
  const [save, setSave] = useState<SaveState | null>(null);
  const [panel, setPanel] = useState<null | "hall" | "about">(null);
  const [hall, setHall] = useState<HallEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const setPhase = useGame((s) => s.setPhase);
  const loadSave = useGame((s) => s.loadSave);

  useEffect(() => {
    let alive = true;
    void fetchSave().then((s) => {
      if (!alive) return;
      setSave(s && s.version === 2 ? s : null);
      useGame.getState().setHasSave(!!s && s.version === 2);
      setLoading(false);
    });
    void fetchHall().then((h) => alive && setHall(h));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between p-6 sm:p-10">
      <div className="pointer-events-auto flex w-full flex-wrap justify-end gap-2">
        <GameOptions compact />
        <QualityPicker />
      </div>
      <div className="text-center">
        <div className="mb-2 text-xs font-bold uppercase tracking-[0.5em] text-cyan-200 drop-shadow">Afikala · Ameritopia · Ashikawa · Euroterra</div>
        <h1 className="title-logo text-5xl font-black leading-none tracking-tight sm:text-7xl">LES MONSTRES</h1>
        <div className="title-logo mt-1 text-3xl font-black sm:text-5xl">DES QUATRE CONTINENTS</div>
        <div className="mt-3 text-sm font-semibold tracking-[0.3em] text-white drop-shadow-lg sm:text-lg">RPG 3D AU TOUR PAR TOUR</div>
      </div>
      <div className="pointer-events-auto flex w-full max-w-md flex-col gap-3">
        {save && (
          <button onClick={() => loadSave(save)} className="rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-500 px-6 py-4 text-xl font-black text-slate-900 shadow-2xl ring-2 ring-white/60 transition hover:scale-[1.02] active:scale-95">
            ▶ Continuer · {save.name}{" "}
            <span className="text-sm font-bold opacity-70">
              ({save.badges.length} badge{save.badges.length > 1 ? "s" : ""} · {WORLD.regions[save.region].nom})
            </span>
          </button>
        )}
        <button
          onClick={() => setPhase("charselect")}
          className={`rounded-2xl px-6 py-4 text-xl font-black shadow-2xl ring-2 ring-white/60 transition hover:scale-[1.02] active:scale-95 ${save ? "bg-white/20 text-white backdrop-blur" : "bg-gradient-to-r from-amber-300 to-orange-400 text-slate-900"}`}
        >
          {loading ? "Chargement…" : save ? "Nouvelle partie" : "Commencer l'aventure"}
        </button>
        <div className="flex gap-2">
          <button onClick={() => setPanel("hall")} className="flex-1 rounded-xl bg-black/35 py-2.5 text-sm font-bold text-white ring-1 ring-white/30 backdrop-blur hover:bg-black/50">
            🏆 Panthéon
          </button>
          <button onClick={() => setPanel("about")} className="flex-1 rounded-xl bg-black/35 py-2.5 text-sm font-bold text-white ring-1 ring-white/30 backdrop-blur hover:bg-black/50">
            ✨ À propos
          </button>
        </div>
        <p className="text-center text-xs text-white/70">ZQSD / WASD · Maj courir · glisser = caméra · E interagir · Y carte · Échap menu</p>
      </div>
      {panel && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" onClick={() => setPanel(null)}>
          <div className="glass-panel max-h-[80vh] w-full max-w-lg overflow-auto p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-2xl font-black">{panel === "hall" ? "🏆 Panthéon des Champions" : "✨ À propos"}</h2>
              <button onClick={() => setPanel(null)} className="rounded-full bg-white/15 px-3 py-1 text-sm font-bold hover:bg-white/25">
                ✕
              </button>
            </div>
            {panel === "hall" ? <HallOfFame entries={hall} /> : <AboutLyra />}
          </div>
        </div>
      )}
    </div>
  );
}

/** Choix du dresseur de départ : Kofi ou Amina (l'autre devient le rival). */
export function CharSelect() {
  const [hero, setHero] = useState<"kofi" | "amina">("kofi");
  const [name, setName] = useState("Kofi");
  const newGame = useGame((s) => s.newGame);
  const setPhase = useGame((s) => s.setPhase);
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center p-4">
      <div className="glass-panel pointer-events-auto w-full max-w-2xl p-6">
        <div className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">Village Soleilna · Afikala</div>
        <h2 className="mt-1 text-3xl font-black">Qui es-tu ?</h2>
        <p className="mt-1 text-sm text-white/75">Celui que tu ne choisis pas devient ton rival amical.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {(["kofi", "amina"] as const).map((h) => (
            <button
              key={h}
              onClick={() => {
                setHero(h);
                setName(HEROES[h].nom);
              }}
              className={`rounded-2xl p-4 text-left transition ${hero === h ? "scale-[1.02] ring-4 ring-white" : "opacity-80 ring-1 ring-white/30 hover:opacity-100"}`}
              style={{ background: `linear-gradient(135deg, ${HEROES[h].veste}dd, #1a1f4acc)` }}
            >
              <div className="flex items-center gap-3">
                <span className="h-12 w-12 rounded-full ring-2 ring-white/70" style={{ background: HEROES[h].peau }} />
                <span className="text-2xl font-black">{HEROES[h].nom}</span>
              </div>
              <p className="mt-2 text-sm italic text-white/90">« {HEROES[h].intro} »</p>
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="flex flex-1 items-center gap-2 text-sm font-bold">
            Ton nom
            <input value={name} onChange={(e) => setName(e.target.value.slice(0, 14))} maxLength={14} className="flex-1 rounded-lg bg-black/40 px-3 py-2 text-white outline-none ring-1 ring-white/30 focus:ring-cyan-300" />
          </label>
          <button onClick={() => setPhase("title")} className="rounded-xl bg-white/15 px-4 py-3 font-bold hover:bg-white/25">
            Retour
          </button>
          <button onClick={() => newGame(name, hero)} className="rounded-xl bg-gradient-to-r from-amber-300 to-orange-400 px-6 py-3 text-lg font-black text-slate-900 shadow-xl ring-2 ring-white/60 transition hover:scale-[1.03] active:scale-95">
            Partir à l&apos;aventure →
          </button>
        </div>
      </div>
    </div>
  );
}

export function StarterUI() {
  const region = useGame((s) => s.region);
  const pick = useGame((s) => s.starterPick);
  const setPick = useGame((s) => s.setStarterPick);
  const starters = WORLD.regions[region].starters;
  const current = pick || starters[0];
  const sp = getSpecies(current);
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between p-4 sm:p-8">
      <div className="glass-panel pointer-events-auto mt-2 px-6 py-3 text-center">
        <div className="text-xs font-bold uppercase tracking-[0.3em] text-cyan-300">{WORLD.regions[region].professeur.nom}</div>
        <p className="mt-1 text-base text-white sm:text-lg">« Choisis ton premier compagnon pour explorer {WORLD.regions[region].nom} ! »</p>
      </div>
      <div className="pointer-events-auto w-full max-w-3xl">
        <div className="mb-3 grid grid-cols-3 gap-2 sm:gap-3">
          {starters.map((id) => {
            const s = getSpecies(id);
            const sel = id === current;
            return (
              <button key={id} onClick={() => setPick(id)} className={`rounded-2xl p-3 text-left transition ${sel ? "scale-[1.03] ring-4 ring-white" : "opacity-80 ring-1 ring-white/30 hover:opacity-100"}`} style={{ background: `linear-gradient(135deg, ${typeInfo(s.type).color}dd, #1a1f4acc)` }}>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-lg font-black text-white">{s.name}</span>
                  <TypePill type={s.type} small />
                </div>
              </button>
            );
          })}
        </div>
        <div className="glass-panel p-4 sm:p-5">
          <p className="text-white/90">{sp.desc}</p>
          <p className="mt-1 text-xs text-white/60">
            Évolutions : niveau 16 puis 36 ({sp.evolve ? getSpecies(sp.evolve.to).name : "—"}…)
          </p>
          <div className="mt-3 grid grid-cols-3 gap-x-4 gap-y-1 text-xs text-white/80 sm:grid-cols-6">
            {(["hp", "atk", "def", "spa", "spd", "spe"] as const).map((k) => (
              <div key={k}>
                <div className="flex justify-between uppercase">
                  <span>{k === "hp" ? "PV" : k}</span>
                  <span>{sp.base[k]}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-black/40">
                  <div className="h-full rounded-full bg-cyan-300" style={{ width: `${Math.min(100, sp.base[k] * 1.4)}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 text-right">
            <button onClick={() => confirmStarter(current)} className="rounded-xl bg-gradient-to-r from-amber-300 to-orange-400 px-6 py-3 text-lg font-black text-slate-900 shadow-xl ring-2 ring-white/60 transition hover:scale-[1.03] active:scale-95">
              Choisir {sp.name} →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
