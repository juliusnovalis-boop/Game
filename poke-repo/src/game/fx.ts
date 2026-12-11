import { create } from "zustand";

/** Full-screen "cover" used for battle wipes. */
export const useFx = create<{ cover: boolean }>(() => ({ cover: false }));

export function coverScreen(): Promise<void> {
  useFx.setState({ cover: true });
  return new Promise((resolve) => setTimeout(resolve, 800));
}

export function revealScreen() {
  useFx.setState({ cover: false });
}
