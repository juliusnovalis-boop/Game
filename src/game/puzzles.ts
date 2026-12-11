// Énigmes de salles d'arène (P6 du master : « énigmes d'arène »).
// Trois mécaniques jouables à la souris/au doigt, déclinées par thème de région.
// Ce module est de la logique pure (testable en headless) ; l'interface est dans components/ui/PuzzleOverlay.tsx.

export type PuzzleKind = "sequence" | "path" | "pairs";

/** Choix de l'énigme selon la description de la salle (data/gyms.json → salle). */
export function puzzleKind(salle: string, region: string, numero: number): PuzzleKind {
  const s = salle.toLowerCase();
  if (/rythm|musi|cadence|marché|braise|épice/.test(s)) return "sequence";
  if (/labyrinthe|tunnel|maïs|dédale|sentier|rues|radeau|plateforme|pont|liane|canop|drakkar|plongeoir|cratère|éboulis|parois/.test(s)) return "path";
  if (/illusion|masque|vision|zen|conte|brume|vitrail|nef|palais|clairière|feuilles|atelier|temple|jardin/.test(s)) return "pairs";
  const order = ["afikala", "ameritopia", "ashikawa", "euroterra"].indexOf(region);
  return (["sequence", "path", "pairs"] as const)[(numero + Math.max(0, order)) % 3];
}

/** Symboles propres à chaque région (4 pour la séquence, 8 pour les paires). */
export const THEME_SYMBOLS: Record<string, string[]> = {
  afikala: ["🥁", "🪘", "🦁", "🌿", "🐘", "🪵", "🌅", "🎭"],
  ameritopia: ["🦅", "🐻", "🌽", "🏔️", "⚡", "🐍", "🌲", "🦬"],
  ashikawa: ["🏮", "🐉", "🎋", "⛩️", "🌸", "🐼", "🎐", "🦊"],
  euroterra: ["🛡️", "🗡️", "🏰", "👑", "⚓", "🔔", "🐺", "🕯️"],
};

export const PAD_COLORS = ["#e8742a", "#2fae6a", "#4a8fe8", "#e0c040"];

export const symbolsOf = (region: string) => THEME_SYMBOLS[region] ?? THEME_SYMBOLS.afikala;

/** Difficulté croissante avec le numéro d'arène (1 → 8). */
export const sequenceLength = (numero: number) => Math.min(8, 3 + Math.ceil(numero * 0.6));
export const pathRows = (numero: number) => Math.min(7, 3 + Math.ceil(numero / 2));
export const pairCount = (numero: number) => Math.min(8, 4 + Math.ceil(numero / 2));
export const PATH_COLS = 4;

/** Séquence de plots à reproduire (indices 0..pads-1, jamais plus de 2 fois le même d'affilée). */
export function makeSequence(length: number, pads = 4, rnd: () => number = Math.random): number[] {
  const out: number[] = [];
  while (out.length < length) {
    const n = Math.floor(rnd() * pads);
    if (out.length >= 2 && out[out.length - 1] === n && out[out.length - 2] === n) continue;
    out.push(n);
  }
  return out;
}

/** Colonne sûre de chaque rangée (de bas en haut) : deux rangées successives sont adjacentes (±1). */
export function makePath(rows: number, cols = PATH_COLS, rnd: () => number = Math.random): number[] {
  const out: number[] = [Math.floor(rnd() * cols)];
  while (out.length < rows) {
    const prev = out[out.length - 1];
    const options = [prev - 1, prev, prev + 1].filter((c) => c >= 0 && c < cols);
    out.push(options[Math.floor(rnd() * options.length)]);
  }
  return out;
}

/** Plateau de paires mélangé (chaque symbole apparaît exactement deux fois). */
export function makePairs(count: number, symbols: string[], rnd: () => number = Math.random): string[] {
  const chosen = symbols.slice(0, Math.min(count, symbols.length));
  const deck = [...chosen, ...chosen];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Vrai si la saisie (jusqu'ici) est un préfixe correct de la séquence. */
export const sequenceOk = (seq: number[], input: number[]) => input.every((v, i) => seq[i] === v);

/** Vrai si une marche sur le chemin (colonnes cliquées rangée par rangée) est correcte jusqu'ici. */
export const pathOk = (path: number[], steps: number[]) => steps.every((c, i) => path[i] === c);
