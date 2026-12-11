"use client";

import { useEffect, useRef, useState } from "react";
import { getSpecies, WORLD } from "@/game/data";
import { maxHpOf, nameOf } from "@/game/engine";
import { live, useGame } from "@/game/store";
import { getLoc } from "@/game/locations";
import { CAMP, GATE, heightAt, terrainColor, WATER_LEVEL } from "@/game/world";
import { HpBar } from "./Bits";

const MAP_PX_PER_UNIT = 2;
const MAP_SPAN = 160;
const baseMaps: Record<string, HTMLCanvasElement> = {};

function getBaseMap(key: string): HTMLCanvasElement {
  if (baseMaps[key]) return baseMaps[key];
  const size = MAP_SPAN * MAP_PX_PER_UNIT;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = px / MAP_PX_PER_UNIT - MAP_SPAN / 2;
      const z = py / MAP_PX_PER_UNIT - MAP_SPAN / 2;
      const h = heightAt(x, z);
      let r: number;
      let g: number;
      let b: number;
      if (h < WATER_LEVEL) {
        const d = Math.min(1, (WATER_LEVEL - h) / 2.6);
        r = 90 - d * 60;
        g = 205 - d * 80;
        b = 225 - d * 50;
      } else {
        const c = terrainColor(x, z, h, 0);
        r = c[0] * 255;
        g = c[1] * 255;
        b = c[2] * 255;
      }
      const i = (py * size + px) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  baseMaps[key] = canvas;
  return canvas;
}

function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null);
  const region = useGame((s) => s.region);
  const version = useGame((s) => s.worldVersion);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const base = getBaseMap(`${region}:${version}`);
    const S = canvas.width;
    const zoom = 4.4; // canvas px per world unit
    const k = zoom / MAP_PX_PER_UNIT;
    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, S, S);
      ctx.save();
      ctx.translate(S / 2, S / 2);
      const rot = -Math.PI / 2 - Math.atan2(-Math.cos(live.yaw), -Math.sin(live.yaw));
      ctx.rotate(rot);
      const mx = (live.px + MAP_SPAN / 2) * MAP_PX_PER_UNIT;
      const my = (live.pz + MAP_SPAN / 2) * MAP_PX_PER_UNIT;
      ctx.drawImage(base, -mx * k, -my * k, base.width * k, base.height * k);
      const dot = (wx: number, wz: number, color: string, r: number) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc((wx - live.px) * zoom, (wz - live.pz) * zoom, r, 0, Math.PI * 2);
        ctx.fill();
      };
      for (const w of live.wilds) {
        if (Math.hypot(w.x - live.px, w.z - live.pz) < 42) dot(w.x, w.z, w.aggressive ? "#ff4466" : "#ffffff", w.aggressive ? 3.4 : 2.6);
      }
      const here = getLoc(useGame.getState().location);
      if (!here || here.features.camp) dot(CAMP.x, CAMP.z, "#ffb03a", 4.5);
      if (!here || here.features.gate) dot(GATE.x, GATE.z, "#7df9ff", 4.5);
      for (const e of here?.exits ?? []) dot(e.pos.x, e.pos.z, "#9bff7d", 5);
      ctx.restore();
      // player arrow
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#1b2a6c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(S / 2, S / 2 - 9);
      ctx.lineTo(S / 2 + 6, S / 2 + 7);
      ctx.lineTo(S / 2, S / 2 + 3);
      ctx.lineTo(S / 2 - 6, S / 2 + 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [region, version]);
  return (
    <div className="relative h-[150px] w-[150px] overflow-hidden rounded-full ring-4 ring-white/80 shadow-2xl sm:h-[170px] sm:w-[170px]">
      <canvas ref={ref} width={170} height={170} className="h-full w-full" />
      <div className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 text-[10px] font-black text-white drop-shadow">N↑</div>
    </div>
  );
}

function Toasts() {
  const toasts = useGame((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed left-1/2 top-4 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="toast-in glass-panel px-5 py-2 text-sm font-semibold text-white sm:text-base">
          {t.text}
        </div>
      ))}
    </div>
  );
}

function Prompt() {
  const [text, setText] = useState("");
  useEffect(() => {
    const id = setInterval(() => setText((p) => (p === live.prompt ? p : live.prompt)), 100);
    return () => clearInterval(id);
  }, []);
  const dialog = useGame((s) => s.dialog);
  const menu = useGame((s) => s.menuOpen);
  if (!text || dialog || menu) return null;
  return (
    <div className="pointer-events-none fixed bottom-28 left-1/2 z-30 -translate-x-1/2 sm:bottom-20">
      <div className="prompt-pulse rounded-full bg-black/60 px-6 py-2.5 text-base font-bold text-white ring-2 ring-cyan-300/80 backdrop-blur">{text}</div>
    </div>
  );
}

function PartyStrip() {
  const party = useGame((s) => s.party);
  return (
    <div className="pointer-events-none fixed bottom-3 left-3 z-20 flex flex-col gap-1.5 sm:bottom-5 sm:left-5">
      {party.map((c) => {
        const sp = getSpecies(c.speciesId);
        const max = maxHpOf(c);
        return (
          <div key={c.uid} className="flex w-[170px] items-center gap-2 rounded-xl bg-black/45 px-2 py-1.5 ring-1 ring-white/25 backdrop-blur sm:w-[200px]">
            <span className="h-7 w-7 shrink-0 rounded-full ring-2 ring-white/70" style={{ background: sp.design.body.color, opacity: c.hp > 0 ? 1 : 0.4 }} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-white">
                <span className="truncate">{nameOf(c)}</span>
                <span className="text-white/70">Nv.{c.level}</span>
              </div>
              <HpBar hp={c.hp} max={max} height={5} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TouchControls() {
  const [coarse, setCoarse] = useState(false);
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const id = useRef<number | null>(null);

  useEffect(() => {
    setCoarse(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  if (!coarse) return null;

  const update = (e: React.PointerEvent) => {
    const b = base.current;
    if (!b || !knob.current) return;
    const r = b.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
    live.moveX = dx / max;
    live.moveY = -dy / max;
  };
  const reset = () => {
    id.current = null;
    if (knob.current) knob.current.style.transform = "translate(0,0)";
    live.moveX = 0;
    live.moveY = 0;
  };

  return (
    <>
      <div
        ref={base}
        className="fixed bottom-24 left-6 z-30 h-32 w-32 touch-none rounded-full bg-white/15 ring-2 ring-white/40 backdrop-blur"
        onPointerDown={(e) => {
          id.current = e.pointerId;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          update(e);
        }}
        onPointerMove={(e) => id.current === e.pointerId && update(e)}
        onPointerUp={reset}
        onPointerCancel={reset}
      >
        <div ref={knob} className="pointer-events-none absolute left-1/2 top-1/2 -ml-7 -mt-7 h-14 w-14 rounded-full bg-white/70 shadow-xl" />
      </div>
      <div className="fixed bottom-24 right-6 z-30 flex flex-col gap-3">
        <button
          className="h-16 w-16 touch-none rounded-full bg-amber-400/90 text-xl font-black text-slate-900 shadow-xl"
          onPointerDown={() => (live.interact = true)}
        >
          E
        </button>
        <button
          className="h-14 w-14 touch-none rounded-full bg-cyan-300/80 text-sm font-black text-slate-900 shadow-xl"
          onPointerDown={() => (live.run = true)}
          onPointerUp={() => (live.run = false)}
          onPointerCancel={() => (live.run = false)}
        >
          Run
        </button>
      </div>
    </>
  );
}

export function HUD() {
  const name = useGame((s) => s.name);
  const badges = useGame((s) => s.badges);
  const money = useGame((s) => s.money);
  const region = useGame((s) => s.region);
  const location = useGame((s) => s.location);
  const setMapOpen = useGame((s) => s.setMapOpen);
  const caught = useGame((s) => s.caught.length);
  const phase = useGame((s) => s.phase);
  const setMenuOpen = useGame((s) => s.setMenuOpen);

  return (
    <div className="pointer-events-none fixed inset-0 z-20" style={{ opacity: phase === "overworld" ? 1 : 0.0, transition: "opacity 300ms" }}>
      <div className="absolute left-3 top-3 sm:left-5 sm:top-5">
        <div className="glass-panel pointer-events-none px-4 py-2">
          <div className="text-sm font-black">{name}</div>
          <div className="text-xs text-white/75">📍 {getLoc(location)?.nom ?? WORLD.regions[region].nom} ({WORLD.regions[region].nom}) · 🏅 {badges.length} · 📖 {caught} · 🪙 {money}</div>
        </div>
      </div>
      <div className="absolute right-3 top-3 flex flex-col items-end gap-2 sm:right-5 sm:top-5">
        <Minimap />
        <button
          onClick={() => setMenuOpen(true)}
          className="pointer-events-auto rounded-full bg-black/45 px-4 py-1.5 text-sm font-bold text-white ring-1 ring-white/40 backdrop-blur hover:bg-black/60"
        >
          ☰ Menu (Échap)
        </button>
        <button
          onClick={() => setMapOpen(true)}
          className="pointer-events-auto rounded-full bg-black/45 px-4 py-1.5 text-sm font-bold text-white ring-1 ring-white/40 backdrop-blur hover:bg-black/60"
        >
          🗺 Carte (Y)
        </button>
      </div>
      <PartyStrip />
      <Prompt />
      <TouchControls />
      <div className="absolute bottom-3 right-5 hidden text-right text-[11px] font-semibold text-white/80 drop-shadow lg:block">
        ZQSD/WASD marcher · Maj courir · glisser = caméra · X/C tourner · E interagir · Y carte
      </div>
      <Toasts />
    </div>
  );
}

export { Toasts };
