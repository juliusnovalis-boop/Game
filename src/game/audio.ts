// Moteur audio 100 % synthétisé (WebAudio) : aucune ressource externe, aucun son officiel.
//  - musique générative propre à chaque région (gamme, tempo, timbres, percussions) + combat / boss / titre
//  - effets sonores (coups, soin, badge, capture, évolution…) et cris synthétiques par espèce
// Le contexte audio n'est créé qu'au premier geste du joueur (politique des navigateurs).

import type { RegionId } from "./types";

export type SfxName =
  | "click" | "confirm" | "wrong" | "dialog" | "encounter"
  | "attack" | "hit" | "crit" | "super" | "resist"
  | "faint" | "heal" | "stat" | "boost" | "weather"
  | "throw" | "shake" | "caught" | "escape"
  | "levelUp" | "evolve" | "badge" | "win" | "coin" | "legend";

export type MusicMode = "none" | "title" | "explore" | "battle" | "boss";

interface Settings {
  music: number;
  sfx: number;
  muted: boolean;
}

const KEY = "lyra-audio";
const defaults: Settings = { music: 0.6, sfx: 0.8, muted: false };

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...defaults, ...(JSON.parse(raw) as Partial<Settings>) } : { ...defaults };
  } catch {
    return { ...defaults };
  }
}

let settings: Settings = typeof localStorage === "undefined" ? { ...defaults } : load();
const listeners = new Set<() => void>();
let snapshot: Settings = { ...settings };

export const getAudioSettings = () => snapshot;
export const subscribeAudio = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function setAudioSettings(patch: Partial<Settings>) {
  settings = { ...settings, ...patch };
  snapshot = { ...settings };
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
  applyVolumes();
  listeners.forEach((l) => l());
}

/* -------------------------------------------------------------------------- */
/*  Contexte et bus                                                           */
/* -------------------------------------------------------------------------- */

let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
let sfxBus: GainNode;
let noiseBuf: AudioBuffer | null = null;

function applyVolumes() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(settings.muted ? 0 : 1, t, 0.03);
  musicBus.gain.setTargetAtTime(settings.music * 0.34, t, 0.05);
  sfxBus.gain.setTargetAtTime(settings.sfx * 0.7, t, 0.05);
}

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    musicBus.connect(master);
    sfxBus.connect(master);
    master.connect(comp);
    comp.connect(ctx.destination);
    applyVolumes();
    document.addEventListener("visibilitychange", () => {
      if (!ctx) return;
      if (document.hidden) void ctx.suspend();
      else void ctx.resume();
    });
  }
  if (ctx.state === "suspended" && !document.hidden) void ctx.resume();
  return ctx;
}

/** À appeler sur le premier geste du joueur. */
export function unlockAudio() {
  ensure();
  startScheduler();
}

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface ToneOpts {
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  slideTo?: number;
  vibrato?: number;
  detune?: number;
  bus?: AudioNode;
}

function tone(freq: number, t: number, dur: number, o: ToneOpts = {}) {
  const c = ctx;
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(freq, t);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideTo), t + dur);
  if (o.detune) osc.detune.value = o.detune;
  const a = Math.min(o.attack ?? 0.01, dur * 0.5);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain ?? 0.2), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (o.vibrato) {
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 5.5;
    lg.gain.value = freq * o.vibrato;
    lfo.connect(lg);
    lg.connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }
  osc.connect(g);
  g.connect(o.bus ?? sfxBus);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(t: number, dur: number, o: { gain?: number; hp?: number; lp?: number; bp?: number; bus?: AudioNode } = {}) {
  const c = ctx;
  if (!c) return;
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const g = c.createGain();
  g.gain.setValueAtTime(o.gain ?? 0.2, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = src;
  const add = (type: BiquadFilterType, f: number) => {
    const bq = c.createBiquadFilter();
    bq.type = type;
    bq.frequency.value = f;
    node.connect(bq);
    node = bq;
  };
  if (o.hp) add("highpass", o.hp);
  if (o.lp) add("lowpass", o.lp);
  if (o.bp) add("bandpass", o.bp);
  node.connect(g);
  g.connect(o.bus ?? sfxBus);
  src.start(t);
  src.stop(t + dur + 0.05);
}

/* -------------------------------------------------------------------------- */
/*  Effets sonores                                                            */
/* -------------------------------------------------------------------------- */

export function sfx(name: SfxName) {
  const c = ensure();
  if (!c || settings.muted) return;
  const t = c.currentTime + 0.005;
  const seq = (notes: number[], step: number, o: ToneOpts, len = step * 1.6) => notes.forEach((n, i) => tone(mtof(n), t + i * step, len, o));
  switch (name) {
    case "click":
      tone(900, t, 0.06, { type: "triangle", gain: 0.12, slideTo: 600 });
      break;
    case "confirm":
      seq([72, 79], 0.07, { type: "triangle", gain: 0.16 });
      break;
    case "wrong":
      tone(180, t, 0.25, { type: "sawtooth", gain: 0.14, slideTo: 110 });
      break;
    case "dialog":
      tone(520 + Math.random() * 120, t, 0.05, { type: "square", gain: 0.05 });
      break;
    case "encounter":
      seq([64, 67, 71, 76], 0.07, { type: "square", gain: 0.1 });
      noise(t, 0.3, { gain: 0.08, hp: 2000 });
      break;
    case "attack":
      noise(t, 0.16, { gain: 0.18, bp: 1400 });
      tone(420, t, 0.16, { type: "sawtooth", gain: 0.08, slideTo: 160 });
      break;
    case "hit":
      noise(t, 0.12, { gain: 0.3, lp: 1800 });
      tone(150, t, 0.14, { type: "square", gain: 0.2, slideTo: 60 });
      break;
    case "crit":
      noise(t, 0.2, { gain: 0.38, lp: 2600 });
      tone(220, t, 0.2, { type: "sawtooth", gain: 0.24, slideTo: 55 });
      tone(1200, t, 0.1, { type: "triangle", gain: 0.12, slideTo: 2400 });
      break;
    case "super":
      noise(t, 0.16, { gain: 0.34, lp: 2400 });
      tone(180, t, 0.18, { type: "square", gain: 0.22, slideTo: 70 });
      seq([76, 83], 0.07, { type: "triangle", gain: 0.12 });
      break;
    case "resist":
      noise(t, 0.1, { gain: 0.14, lp: 700 });
      tone(120, t, 0.14, { type: "sine", gain: 0.2, slideTo: 80 });
      break;
    case "faint":
      tone(440, t, 0.7, { type: "sawtooth", gain: 0.14, slideTo: 70 });
      break;
    case "heal":
      seq([72, 76, 79, 84], 0.09, { type: "sine", gain: 0.14 }, 0.22);
      break;
    case "stat":
      tone(500, t, 0.25, { type: "triangle", gain: 0.12, slideTo: 900 });
      break;
    case "boost":
      noise(t, 0.6, { gain: 0.12, hp: 900 });
      seq([55, 62, 67, 74, 79], 0.1, { type: "sawtooth", gain: 0.1 }, 0.5);
      break;
    case "weather":
      noise(t, 0.9, { gain: 0.1, bp: 700 });
      break;
    case "throw":
      tone(300, t, 0.3, { type: "triangle", gain: 0.12, slideTo: 800 });
      break;
    case "shake":
      tone(240, t, 0.1, { type: "square", gain: 0.12, slideTo: 200 });
      tone(180, t + 0.12, 0.1, { type: "square", gain: 0.1, slideTo: 150 });
      break;
    case "caught":
      seq([72, 76, 79, 84, 88, 91], 0.1, { type: "triangle", gain: 0.16 }, 0.35);
      break;
    case "escape":
      tone(700, t, 0.35, { type: "triangle", gain: 0.12, slideTo: 180 });
      break;
    case "levelUp":
      seq([67, 72, 76, 79, 84], 0.08, { type: "square", gain: 0.1 }, 0.28);
      break;
    case "evolve":
      seq([60, 64, 67, 72, 76, 79, 84, 88], 0.12, { type: "sawtooth", gain: 0.09 }, 0.5);
      break;
    case "badge":
      seq([65, 69, 72, 77, 72, 77, 81, 84], 0.13, { type: "square", gain: 0.1 }, 0.4);
      seq([53, 57, 60, 65], 0.26, { type: "triangle", gain: 0.14 }, 0.8);
      break;
    case "win":
      seq([67, 67, 67, 72, 76, 79], 0.13, { type: "square", gain: 0.1 }, 0.3);
      break;
    case "coin":
      seq([83, 88], 0.06, { type: "square", gain: 0.08 }, 0.12);
      break;
    case "legend":
      noise(t, 1.2, { gain: 0.12, hp: 600 });
      seq([48, 55, 60, 67, 72, 79], 0.2, { type: "sawtooth", gain: 0.1 }, 1.0);
      break;
  }
}

/** Note de pad (énigme de rythme) : i = 0..3. */
export function padNote(i: number) {
  const c = ensure();
  if (!c || settings.muted) return;
  const notes = [62, 66, 69, 74];
  tone(mtof(notes[i % 4]), c.currentTime + 0.005, 0.32, { type: "triangle", gain: 0.22, attack: 0.008 });
  noise(c.currentTime + 0.005, 0.05, { gain: 0.06, bp: 1500 });
}

/** Cri synthétique déterministe par espèce. */
export function cry(speciesId: string, legendary = false) {
  const c = ensure();
  if (!c || settings.muted) return;
  let h = 2166136261;
  for (let i = 0; i < speciesId.length; i++) h = Math.imul(h ^ speciesId.charCodeAt(i), 16777619);
  h >>>= 0;
  const base = legendary ? 110 + (h % 90) : 170 + (h % 520);
  const types: OscillatorType[] = ["sine", "triangle", "sawtooth", "square"];
  const type = types[(h >> 3) % 4];
  const dur = legendary ? 1.0 : 0.28 + ((h >> 6) % 20) / 100;
  const up = (h >> 9) % 2 === 0;
  const t = c.currentTime + 0.005;
  tone(base * (up ? 0.8 : 1.25), t, dur, { type, gain: 0.17, slideTo: base * (up ? 1.35 : 0.7), vibrato: 0.012, attack: 0.02 });
  tone(base * 2.01, t, dur * 0.8, { type: "sine", gain: 0.06, slideTo: base * (up ? 2.6 : 1.4) });
  if (legendary) noise(t, dur, { gain: 0.07, bp: base * 3 });
}

/* -------------------------------------------------------------------------- */
/*  Musique générative                                                        */
/* -------------------------------------------------------------------------- */

interface Theme {
  root: number;
  scale: number[];
  bpm: number;
  lead: OscillatorType;
  pad: OscillatorType;
  drum: "djembe" | "tom" | "taiko" | "march";
  prog: number[];
  vib: number;
}

const THEMES: Record<RegionId, Theme> = {
  afikala: { root: 57, scale: [0, 3, 5, 7, 10], bpm: 108, lead: "triangle", pad: "sine", drum: "djembe", prog: [0, 3, 4, 2], vib: 0.004 },
  ameritopia: { root: 55, scale: [0, 2, 4, 7, 9], bpm: 96, lead: "sine", pad: "triangle", drum: "tom", prog: [0, 2, 4, 3], vib: 0.01 },
  ashikawa: { root: 59, scale: [0, 2, 3, 7, 8], bpm: 88, lead: "triangle", pad: "sine", drum: "taiko", prog: [0, 4, 2, 3], vib: 0.008 },
  euroterra: { root: 52, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 96, lead: "sawtooth", pad: "triangle", drum: "march", prog: [0, 5, 3, 4], vib: 0.003 },
};

let curMode: MusicMode = "none";
let curRegion: RegionId = "afikala";
let trackGain: GainNode | null = null;
let stepIdx = 0;
let nextTime = 0;
let timer: ReturnType<typeof setInterval> | null = null;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function setMusic(mode: MusicMode, region: RegionId) {
  if (mode === curMode && region === curRegion) return;
  curMode = mode;
  curRegion = region;
  const c = ctx;
  if (!c) return;
  const t = c.currentTime;
  if (trackGain) {
    const old = trackGain;
    old.gain.cancelScheduledValues(t);
    old.gain.setTargetAtTime(0, t, 0.12);
    setTimeout(() => old.disconnect(), 900);
    trackGain = null;
  }
  if (mode === "none") return;
  trackGain = c.createGain();
  trackGain.gain.setValueAtTime(0.0001, t);
  trackGain.gain.setTargetAtTime(1, t + 0.15, 0.35);
  trackGain.connect(musicBus);
  stepIdx = 0;
  nextTime = t + 0.2;
}

function startScheduler() {
  if (timer || !ctx) return;
  if (!trackGain && curMode !== "none") {
    const mode = curMode;
    const region = curRegion;
    curMode = "none";
    setMusic(mode, region);
  }
  timer = setInterval(() => {
    const c = ctx;
    if (!c || !trackGain || curMode === "none" || c.state !== "running") return;
    const base = THEMES[curRegion];
    const tempoMul = curMode === "battle" ? 1.3 : curMode === "boss" ? 1.45 : curMode === "title" ? 0.7 : 1;
    const stepDur = 60 / (base.bpm * tempoMul) / 2;
    while (nextTime < c.currentTime + 0.2) {
      scheduleStep(stepIdx, nextTime, stepDur);
      nextTime += stepDur;
      stepIdx++;
    }
  }, 45);
}

function scheduleStep(i: number, t: number, stepDur: number) {
  const th = THEMES[curRegion];
  const bus = trackGain!;
  const mode = curMode;
  const bar = Math.floor(i / 8);
  const inBar = i % 8;
  const chordDeg = th.prog[bar % th.prog.length];
  const rootNote = th.root + th.scale[chordDeg % th.scale.length] - (mode === "battle" || mode === "boss" ? 5 : 0);
  const note = (deg: number, oct = 0) => th.root + 12 * oct + th.scale[((deg % th.scale.length) + th.scale.length) % th.scale.length] + 12 * Math.floor(deg / th.scale.length) - (mode === "battle" || mode === "boss" ? 5 : 0);
  const r = rng(bar * 7919 + curRegion.length * 131 + (mode === "battle" ? 17 : mode === "boss" ? 31 : 0) + (inBar + 1) * 101);

  // Basse
  if (inBar % 2 === 0 || mode === "boss") {
    tone(mtof(rootNote - 24), t, stepDur * (mode === "boss" ? 1.1 : 1.8), { type: mode === "explore" || mode === "title" ? "sine" : "sawtooth", gain: mode === "explore" ? 0.2 : 0.17, bus });
  }
  // Nappe
  if (inBar === 0 && mode !== "boss") {
    for (const d of [0, 2, 4]) tone(mtof(note(chordDeg + d, 0)), t, stepDur * 8.2, { type: th.pad, gain: mode === "title" ? 0.09 : 0.06, attack: stepDur * 2, bus });
  }
  // Mélodie
  const density = mode === "title" ? 0.45 : mode === "explore" ? 0.5 : mode === "battle" ? 0.78 : 0.9;
  if (r() < density) {
    const walk = Math.floor(r() * 7) - 2;
    const deg = chordDeg + walk + (inBar === 0 ? 0 : (i * 3) % 3);
    const len = (r() < 0.3 ? 3 : 1.4) * stepDur;
    const oct = mode === "battle" || mode === "boss" ? 1 : 1;
    tone(mtof(note(deg, oct)), t, len, { type: mode === "battle" || mode === "boss" ? (th.lead === "sine" ? "triangle" : "square") : th.lead, gain: mode === "explore" ? 0.12 : 0.1, vibrato: th.vib, detune: mode === "boss" ? 7 : 0, bus });
  }
  if (mode === "boss" && inBar % 2 === 1) tone(mtof(note(chordDeg + (inBar % 4), 2)), t, stepDur * 0.9, { type: "sawtooth", gain: 0.05, bus });
  // Percussions propres à la région
  const strong = mode === "battle" || mode === "boss";
  if (mode === "title") return;
  switch (th.drum) {
    case "djembe":
      if ([0, 3, 6].includes(inBar)) tone(150, t, 0.16, { type: "sine", gain: strong ? 0.3 : 0.22, slideTo: 80, bus });
      if ([2, 5, 7].includes(inBar)) noise(t, 0.05, { gain: strong ? 0.14 : 0.09, bp: 2200, bus });
      break;
    case "tom":
      if (inBar % 4 === 0) tone(110, t, 0.22, { type: "sine", gain: strong ? 0.32 : 0.24, slideTo: 55, bus });
      if (inBar % 4 === 2) noise(t, 0.04, { gain: 0.07, hp: 4000, bus });
      break;
    case "taiko":
      if (inBar === 0 || (strong && inBar === 4)) tone(80, t, 0.4, { type: "sine", gain: 0.34, slideTo: 40, bus });
      if (inBar === 6) tone(120, t, 0.18, { type: "triangle", gain: 0.16, slideTo: 70, bus });
      break;
    case "march":
      if (inBar % 2 === 0) tone(100, t, 0.14, { type: "sine", gain: 0.26, slideTo: 50, bus });
      if (inBar % 4 === 2) noise(t, 0.09, { gain: strong ? 0.2 : 0.12, bp: 1800, bus });
      break;
  }
  if (strong) noise(t, 0.03, { gain: 0.05, hp: 6000, bus });
}
