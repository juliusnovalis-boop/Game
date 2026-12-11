"use client";

import { useEffect, useRef, useState } from "react";
import { padNote, sfx } from "@/game/audio";
import { PAD_COLORS, PATH_COLS, makePairs, makePath, makeSequence, pairCount, pathOk, pathRows, sequenceLength, sequenceOk, symbolsOf } from "@/game/puzzles";
import { useGame, type PuzzleRequest } from "@/game/store";

const INSTRUCTIONS: Record<PuzzleRequest["kind"], string> = {
  sequence: "Écoute la cadence, puis reproduis-la dans le même ordre.",
  path: "Mémorise le chemin sûr, puis traverse rangée après rangée. Une erreur te ramène au départ !",
  pairs: "Retrouve toutes les paires de symboles pour dissiper les illusions.",
};

export function PuzzleOverlay() {
  const puzzle = useGame((s) => s.puzzle);
  if (!puzzle) return null;
  return <PuzzleFrame key={puzzle.gymId} puzzle={puzzle} />;
}

function PuzzleFrame({ puzzle }: { puzzle: PuzzleRequest }) {
  const [fails, setFails] = useState(0);
  const [done, setDone] = useState(false);
  const symbols = symbolsOf(puzzle.region);

  const solved = () => {
    if (done) return;
    setDone(true);
    sfx("levelUp");
    setTimeout(() => {
      useGame.getState().closePuzzle();
      puzzle.onSolved();
    }, 1100);
  };
  const fail = () => {
    setFails((f) => f + 1);
    sfx("wrong");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-lg p-5">
        <div className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-300">Épreuve de {puzzle.champion}</div>
        <h2 className="mt-1 text-xl font-black text-white">{puzzle.salle}</h2>
        <p className="mt-1 text-sm text-white/75">{INSTRUCTIONS[puzzle.kind]}</p>

        <div className="relative mt-4">
          {puzzle.kind === "sequence" && <SequencePuzzle numero={puzzle.numero} symbols={symbols} onSolved={solved} onFail={fail} />}
          {puzzle.kind === "path" && <PathPuzzle numero={puzzle.numero} symbols={symbols} onSolved={solved} onFail={fail} />}
          {puzzle.kind === "pairs" && <PairsPuzzle numero={puzzle.numero} symbols={symbols} onSolved={solved} />}
          {done && (
            <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-emerald-500/85 text-2xl font-black text-white">
              ✔ Énigme résolue !
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button onClick={() => useGame.getState().closePuzzle()} className="rounded-xl bg-white/15 px-4 py-2 text-sm font-bold hover:bg-white/25">
            Abandonner
          </button>
          <span className="text-xs text-white/60">Échecs : {fails}</span>
          {fails >= 3 && (
            <button onClick={solved} className="rounded-xl bg-amber-400/90 px-4 py-2 text-sm font-black text-slate-900 hover:bg-amber-300">
              Passer l&apos;énigme
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Rythme ------------------------------------ */

function SequencePuzzle({ numero, symbols, onSolved, onFail }: { numero: number; symbols: string[]; onSolved: () => void; onFail: () => void }) {
  const [seq] = useState(() => makeSequence(sequenceLength(numero)));
  const [phase, setPhase] = useState<"watch" | "play">("watch");
  const [lit, setLit] = useState(-1);
  const [input, setInput] = useState<number[]>([]);
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  const playSeq = () => {
    clear();
    setPhase("watch");
    setInput([]);
    seq.forEach((p, i) => {
      timers.current.push(
        window.setTimeout(() => {
          setLit(p);
          padNote(p);
        }, 700 + i * 650),
        window.setTimeout(() => setLit(-1), 700 + i * 650 + 420),
      );
    });
    timers.current.push(window.setTimeout(() => setPhase("play"), 700 + seq.length * 650));
  };
  useEffect(() => {
    playSeq();
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const press = (p: number) => {
    if (phase !== "play") return;
    padNote(p);
    setLit(p);
    window.setTimeout(() => setLit(-1), 180);
    const next = [...input, p];
    if (!sequenceOk(seq, next)) {
      onFail();
      playSeq();
      return;
    }
    setInput(next);
    if (next.length === seq.length) onSolved();
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm font-bold text-white/80">
        <span>{phase === "watch" ? "👂 Écoute…" : `🎯 À toi ! ${input.length}/${seq.length}`}</span>
        <button disabled={phase === "watch"} onClick={playSeq} className="rounded-lg bg-white/15 px-3 py-1 text-xs hover:bg-white/25 disabled:opacity-40">
          ↻ Réécouter
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((p) => (
          <button
            key={p}
            onClick={() => press(p)}
            disabled={phase !== "play"}
            className="flex h-24 items-center justify-center rounded-2xl text-5xl shadow-lg ring-2 ring-white/30 transition active:scale-95"
            style={{ background: PAD_COLORS[p], opacity: lit === p ? 1 : 0.55, transform: lit === p ? "scale(1.06)" : undefined, boxShadow: lit === p ? `0 0 34px ${PAD_COLORS[p]}` : undefined }}
          >
            {symbols[p]}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Chemin sûr -------------------------------- */

function PathPuzzle({ numero, symbols, onSolved, onFail }: { numero: number; symbols: string[]; onSolved: () => void; onFail: () => void }) {
  const rows = pathRows(numero);
  const [path] = useState(() => makePath(rows));
  const [steps, setSteps] = useState<number[]>([]);
  const [reveal, setReveal] = useState(true);
  const [hints, setHints] = useState(0);
  const [flash, setFlash] = useState<{ r: number; c: number } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setReveal(false), 3400);
    return () => window.clearTimeout(t);
  }, []);

  const showHint = () => {
    if (hints >= 3 || reveal) return;
    setHints((h) => h + 1);
    setReveal(true);
    window.setTimeout(() => setReveal(false), 2200);
  };

  const tap = (r: number, c: number) => {
    if (reveal || flash || r !== steps.length) return;
    if (pathOk(path, [...steps, c])) {
      sfx("confirm");
      const n = [...steps, c];
      setSteps(n);
      if (n.length === rows) onSolved();
    } else {
      setFlash({ r, c });
      onFail();
      window.setTimeout(() => {
        setFlash(null);
        setSteps([]);
      }, 700);
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm font-bold text-white/80">
        <span>{reveal ? "👁 Mémorise le chemin…" : `🚶 Rangée ${Math.min(steps.length + 1, rows)}/${rows}`}</span>
        <button disabled={reveal || hints >= 3} onClick={showHint} className="rounded-lg bg-white/15 px-3 py-1 text-xs hover:bg-white/25 disabled:opacity-40">
          💡 Revoir ({3 - hints})
        </button>
      </div>
      <div className="grid gap-2">
        {Array.from({ length: rows }, (_, i) => rows - 1 - i).map((r) => (
          <div key={r} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${PATH_COLS}, minmax(0, 1fr))` }}>
            {Array.from({ length: PATH_COLS }, (_, c) => {
              const safe = path[r] === c;
              const walked = steps[r] === c;
              const bad = flash?.r === r && flash.c === c;
              const current = r === steps.length && !reveal;
              return (
                <button
                  key={c}
                  onClick={() => tap(r, c)}
                  className="flex h-11 items-center justify-center rounded-xl text-xl ring-2 transition"
                  style={{
                    background: bad ? "#e0364a" : walked ? "#2fae6a" : reveal && safe ? "#e8b84b" : "rgba(255,255,255,0.12)",
                    boxShadow: current ? "0 0 0 2px #7df9ff" : undefined,
                    opacity: r > steps.length && !reveal ? 0.6 : 1,
                  }}
                >
                  {bad ? "✖" : walked ? "✔" : symbols[(r * 3 + c) % symbols.length]}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Paires ------------------------------------ */

function PairsPuzzle({ numero, symbols, onSolved }: { numero: number; symbols: string[]; onSolved: () => void }) {
  const [deck] = useState(() => makePairs(pairCount(numero), symbols));
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);

  useEffect(() => {
    if (matched.length === deck.length && deck.length > 0) onSolved();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matched]);

  const flip = (i: number) => {
    if (open.length >= 2 || open.includes(i) || matched.includes(i)) return;
    sfx("click");
    const o = [...open, i];
    setOpen(o);
    if (o.length === 2) {
      setMoves((m) => m + 1);
      if (deck[o[0]] === deck[o[1]]) {
        window.setTimeout(() => {
          setMatched((m) => [...m, o[0], o[1]]);
          setOpen([]);
          sfx("heal");
        }, 450);
      } else window.setTimeout(() => setOpen([]), 850);
    }
  };

  return (
    <div>
      <div className="mb-2 text-sm font-bold text-white/80">
        🃏 Paires trouvées : {matched.length / 2}/{deck.length / 2} · coups : {moves}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {deck.map((sym, i) => {
          const up = open.includes(i) || matched.includes(i);
          return (
            <button
              key={i}
              onClick={() => flip(i)}
              className="flex h-16 items-center justify-center rounded-xl text-3xl ring-2 ring-white/30 transition"
              style={{ background: matched.includes(i) ? "#2fae6a" : up ? "#e8b84b" : "linear-gradient(135deg,#2a3a8a,#5b3a9a)" }}
            >
              {up ? sym : "?"}
            </button>
          );
        })}
      </div>
    </div>
  );
}
