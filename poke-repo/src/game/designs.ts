import type { CreatureDesign, EarKind, ExtraKind, TailKind } from "./types";

export interface DesignSpec {
  arch: string;
  pal: string[]; // [corps, ventre, accent, sombre]
  scale: number;
  tail: string | null;
  extras: string[];
  glow: boolean;
}

type Leg = CreatureDesign["legs"];

/** Fabrique un design procédural (ellipsoïdes toon) depuis un archétype et une palette. */
export function buildDesign(s: DesignSpec): CreatureDesign {
  const [c1, c2, c3, c4] = s.pal;
  const eyes = { color: s.glow ? c3 : "#1c1410", size: 0.075, gap: 0.14, glow: s.glow };
  const legs = (count: 2 | 4, len: number, thick: number): Leg => ({ count, color: c1, len, thick, foot: c4 });
  const tail = (def: TailKind | null, size = 1) => {
    const kind = (s.tail as TailKind | null) ?? def;
    return kind ? { kind, color: c1, tip: c3, size } : undefined;
  };
  const ears = (kind: EarKind, size: number, gap: number) => ({ kind, color: c1, inner: kind === "leaf" ? c3 : c4, size, gap });
  const base = { scale: s.scale, accent: c3, eyes, extras: s.extras as ExtraKind[] };

  switch (s.arch) {
    case "fox":
      return { ...base, body: { color: c1, belly: c2, w: 0.36, h: 0.32, d: 0.5 }, head: { r: 0.33, y: 0.42, z: 0.38, snout: { color: c2, len: 0.16, size: 0.12 } }, ears: ears("point", 0.27, 0.2), tail: tail("puff", 1.1), legs: legs(4, 0.22, 0.09) };
    case "sprout":
      return { ...base, body: { color: c1, belly: c2, w: 0.36, h: 0.32, d: 0.42 }, head: { r: 0.34, y: 0.4, z: 0.34 }, ears: ears("leaf", 0.32, 0.2), tail: tail("puff", 0.9), legs: legs(4, 0.2, 0.09) };
    case "lizard":
      return { ...base, body: { color: c1, belly: c2, w: 0.3, h: 0.28, d: 0.55 }, head: { r: 0.3, y: 0.34, z: 0.55, snout: { color: c2, len: 0.14, size: 0.1 } }, tail: tail("long", 1.1), legs: legs(4, 0.17, 0.07) };
    case "hippo":
      return { ...base, body: { color: c1, belly: c2, w: 0.5, h: 0.42, d: 0.52 }, head: { r: 0.36, y: 0.38, z: 0.44, snout: { color: c2, len: 0.1, size: 0.2 } }, ears: ears("round", 0.12, 0.26), tail: tail("puff", 0.7), legs: legs(4, 0.15, 0.13) };
    case "cat":
      return { ...base, body: { color: c1, belly: c2, w: 0.32, h: 0.3, d: 0.56 }, head: { r: 0.3, y: 0.38, z: 0.5, snout: { color: c2, len: 0.1, size: 0.1 } }, ears: ears("point", 0.2, 0.18), tail: tail("long", 1.2), legs: legs(4, 0.26, 0.08) };
    case "beast":
      return { ...base, body: { color: c1, belly: c2, w: 0.5, h: 0.44, d: 0.58 }, head: { r: 0.32, y: 0.34, z: 0.56, wide: 1.1, snout: { color: c2, len: 0.1, size: 0.16 } }, ears: ears("round", 0.12, 0.24), tail: tail("puff", 0.6), legs: legs(4, 0.24, 0.15) };
    case "bird":
      return { ...base, extras: s.extras.length ? (s.extras as ExtraKind[]) : (["wings", "tuft"] as ExtraKind[]), body: { color: c1, belly: c2, w: 0.42, h: 0.42, d: 0.4 }, head: { r: 0.3, y: 0.55, z: 0.12, snout: { color: c3, len: 0.14, size: 0.09 } }, tail: tail("fin", 0.9), legs: { count: 2, color: c3, len: 0.22, thick: 0.05 } };
    case "bat":
      return { ...base, extras: s.extras.length ? (s.extras as ExtraKind[]) : (["wings"] as ExtraKind[]), body: { color: c1, belly: c2, w: 0.36, h: 0.42, d: 0.34 }, head: { r: 0.34, y: 0.5, z: 0.1 }, ears: ears("bat", 0.38, 0.2), tail: tail("long", 0.7), legs: { count: 2, color: c4, len: 0.2, thick: 0.07, foot: c3 } };
    case "bug":
      return { ...base, body: { color: c1, belly: c2, w: 0.3, h: 0.26, d: 0.5 }, head: { r: 0.26, y: 0.3, z: 0.5 }, eyes: { ...eyes, size: 0.085, glow: s.glow }, tail: tail(null), legs: legs(4, 0.15, 0.06) };
    case "golem":
      return { ...base, extras: s.extras.length ? (s.extras as ExtraKind[]) : (["crystals"] as ExtraKind[]), body: { color: c1, belly: c2, w: 0.5, h: 0.42, d: 0.56 }, head: { r: 0.32, y: 0.38, z: 0.5, wide: 1.1 }, eyes: { ...eyes, color: s.glow ? c3 : "#ffcc33", glow: true }, tail: tail(null), legs: legs(4, 0.2, 0.15) };
    case "serpent":
      return { ...base, body: { color: c1, belly: c2, w: 0.26, h: 0.24, d: 0.85 }, head: { r: 0.28, y: 0.28, z: 0.85, snout: { color: c2, len: 0.12, size: 0.09 } }, tail: tail("long", 1.5), legs: { count: 2, color: c1, len: 0.05, thick: 0.06, foot: c4 } };
    case "dragon":
      return { ...base, extras: s.extras.length ? (s.extras as ExtraKind[]) : (["wings", "horns"] as ExtraKind[]), body: { color: c1, belly: c2, w: 0.42, h: 0.38, d: 0.6 }, head: { r: 0.32, y: 0.38, z: 0.6, snout: { color: c2, len: 0.2, size: 0.14 } }, tail: tail("long", 1.3), legs: legs(4, 0.26, 0.12) };
    case "spirit":
      return { ...base, body: { color: c1, belly: c2, w: 0.34, h: 0.44, d: 0.3 }, head: { r: 0.32, y: 0.5, z: 0.08 }, ears: ears("long", 0.3, 0.16), tail: tail("long", 0.8), legs: { count: 2, color: c1, len: 0.03, thick: 0.05, foot: c3 } };
    case "humanoid":
      return { ...base, body: { color: c1, belly: c2, w: 0.34, h: 0.46, d: 0.3 }, head: { r: 0.3, y: 0.55, z: 0.1 }, ears: ears("point", 0.14, 0.2), tail: tail(null), legs: { count: 2, color: c4, len: 0.28, thick: 0.09, foot: c3 } };
    case "hog":
      return { ...base, body: { color: c1, belly: c2, w: 0.38, h: 0.36, d: 0.42 }, head: { r: 0.3, y: 0.36, z: 0.3, snout: { color: c2, len: 0.08, size: 0.09 } }, ears: ears("point", 0.22, 0.17), tail: tail("bolt", 1), legs: legs(4, 0.16, 0.08) };
    case "bunny":
      return { ...base, body: { color: c1, belly: c2, w: 0.34, h: 0.34, d: 0.38 }, head: { r: 0.32, y: 0.42, z: 0.24 }, ears: { kind: "long", color: c1, inner: c3, size: 0.5, gap: 0.14 }, tail: tail("puff", 0.9), legs: legs(4, 0.18, 0.08) };
    default:
      return { ...base, body: { color: c1, belly: c2, w: 0.36, h: 0.32, d: 0.46 }, head: { r: 0.32, y: 0.4, z: 0.34 }, ears: ears("round", 0.16, 0.2), tail: tail("puff", 0.9), legs: legs(4, 0.2, 0.09) };
  }
}
