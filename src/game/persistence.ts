// Sauvegarde 100 % locale (localStorage) : le jeu est autonome, aucun serveur requis.
// Même interface asynchrone qu'auparavant pour ne rien changer aux écrans qui l'utilisent.
import { useGame } from "./store";
import type { SaveState } from "./types";

const ID_KEY = "lyra-client-id";
const SAVE_KEY = "lyra-save-v2";
const HALL_KEY = "lyra-hall-v1";

export function getClientId(): string {
  try {
    let id = localStorage.getItem(ID_KEY);
    if (!id || !/^[a-zA-Z0-9_-]{8,80}$/.test(id)) {
      id = `c_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      localStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    return "anonymous_session";
  }
}

export async function fetchSave(): Promise<SaveState | null> {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveState;
    return data && data.version === 2 ? data : null;
  } catch {
    return null;
  }
}

export async function pushSave(state: SaveState): Promise<boolean> {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export interface HallEntry {
  id: number;
  trainerName: string;
  team: Array<{ speciesId: string; level: number; nickname: string | null }>;
  playSeconds: number;
  createdAt: string;
}

function readHall(): HallEntry[] {
  try {
    const raw = localStorage.getItem(HALL_KEY);
    const list = raw ? (JSON.parse(raw) as HallEntry[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function fetchHall(): Promise<HallEntry[]> {
  return readHall()
    .sort((a, b) => b.id - a.id)
    .slice(0, 30);
}

/** Inscrit l'équipe actuelle au Panthéon (premier badge, 8 badges, victoire en Ligue…). */
export async function registerHall(): Promise<void> {
  try {
    const s = useGame.getState();
    if (s.party.length === 0) return;
    const entry: HallEntry = {
      id: Date.now(),
      trainerName: s.name,
      team: s.party.map((c) => ({ speciesId: c.speciesId, level: c.level, nickname: c.nickname ?? null })),
      playSeconds: Math.floor(s.playSeconds),
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(HALL_KEY, JSON.stringify([...readHall(), entry].slice(-60)));
  } catch {
    /* ignore */
  }
}
