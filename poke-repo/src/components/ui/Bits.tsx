"use client";

import { TYPE_INFO } from "@/game/data";
import type { ElementType } from "@/game/types";

export function hpColor(frac: number) {
  if (frac > 0.5) return "linear-gradient(90deg,#34d399,#86efac)";
  if (frac > 0.2) return "linear-gradient(90deg,#f59e0b,#fde047)";
  return "linear-gradient(90deg,#ef4444,#fca5a5)";
}

export function HpBar({ hp, max, height = 10 }: { hp: number; max: number; height?: number }) {
  const frac = max > 0 ? Math.max(0, Math.min(1, hp / max)) : 0;
  return (
    <div className="overflow-hidden rounded-full bg-black/55 ring-1 ring-white/25" style={{ height }}>
      <div
        className="h-full rounded-full"
        style={{ width: `${frac * 100}%`, background: hpColor(frac), transition: "width 900ms cubic-bezier(.3,.7,.2,1), background 400ms" }}
      />
    </div>
  );
}

export function TypePill({ type, small }: { type: ElementType; small?: boolean }) {
  const info = TYPE_INFO[type];
  return (
    <span
      className={`inline-flex items-center rounded-full font-bold uppercase tracking-wider text-white shadow ${small ? "px-2 py-0.5 text-[10px]" : "px-3 py-1 text-xs"}`}
      style={{ background: info.color, textShadow: "0 1px 2px rgba(0,0,0,.45)" }}
    >
      {info.label}
    </span>
  );
}
