"use client";

import dynamic from "next/dynamic";

const Game = dynamic(() => import("./Game"), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#0b1030] to-[#2d1b69] text-white">
      <h1 className="title-logo text-5xl font-black sm:text-7xl">LYRA QUEST</h1>
      <p className="mt-4 animate-pulse text-sm tracking-[0.35em] text-cyan-200">CHARGEMENT DU MONDE…</p>
    </div>
  ),
});

export default function GameLoader() {
  return <Game />;
}
