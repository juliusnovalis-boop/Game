import type { SaveState } from "./types";

const KEY = "lyra-client-id";

export function getClientId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id || !/^[a-zA-Z0-9_-]{8,80}$/.test(id)) {
      id = `c_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return "anonymous_session";
  }
}

export async function fetchSave(): Promise<SaveState | null> {
  try {
    const res = await fetch(`/api/save?clientId=${encodeURIComponent(getClientId())}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { state: SaveState | null };
    return data.state;
  } catch {
    return null;
  }
}

export async function pushSave(state: SaveState): Promise<boolean> {
  try {
    const res = await fetch("/api/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: getClientId(), state }),
    });
    return res.ok;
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

export async function fetchHall(): Promise<HallEntry[]> {
  try {
    const res = await fetch("/api/hall-of-fame", { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as { entries: HallEntry[] };
    return data.entries;
  } catch {
    return [];
  }
}

export async function registerHall(): Promise<void> {
  try {
    await fetch("/api/hall-of-fame", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId: getClientId() }),
    });
  } catch {
    /* ignore */
  }
}
