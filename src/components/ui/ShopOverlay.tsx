"use client";

import { ACCESSORIES, ITEM_LIST } from "@/game/data";
import { useGame } from "@/game/store";

const BASE = ["potion", "super_potion", "hyper_potion", "rappel", "antidote", "sphere", "super_sphere"];

export function ShopOverlay() {
  const open = useGame((s) => s.shopOpen);
  const setOpen = useGame((s) => s.setShopOpen);
  const money = useGame((s) => s.money);
  const inventory = useGame((s) => s.inventory);
  const region = useGame((s) => s.region);
  const accessories = useGame((s) => s.accessories);
  const buyItem = useGame((s) => s.buyItem);
  const toast = useGame((s) => s.toast);
  if (!open) return null;

  const items = ITEM_LIST.filter((i) => BASE.includes(i.id) || (i.categorie === "ball" && i.region === region));
  const cosmetics = ACCESSORIES.filter((a) => a.prix && !accessories.includes(a.id));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm" onClick={() => setOpen(false)}>
      <div className="glass-panel max-h-full w-full max-w-2xl overflow-auto p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-black">🛒 Boutique du village</h2>
          <div className="flex items-center gap-3">
            <span className="font-mono text-lg text-amber-300">🪙 {money}</span>
            <button onClick={() => setOpen(false)} className="rounded-full bg-white/15 px-3 py-1 text-sm font-bold hover:bg-white/25">
              ✕
            </button>
          </div>
        </div>
        <div className="mt-3 grid gap-2">
          {items.map((i) => (
            <div key={i.id} className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-2 ring-1 ring-white/20">
              <div>
                <div className="font-black">
                  {i.nom} <span className="text-xs font-bold text-white/60">(possédé : {inventory[i.id] ?? 0})</span>
                </div>
                <div className="text-xs text-white/70">{i.description}</div>
              </div>
              <button
                onClick={() => (buyItem(i.id, 1) ? toast(`${i.nom} acheté.`) : toast("Pas assez de pièces."))}
                disabled={money < (i.prix ?? 0)}
                className="rounded-lg bg-amber-300 px-3 py-1.5 text-sm font-black text-slate-900 disabled:opacity-40"
              >
                {i.prix} 🪙
              </button>
            </div>
          ))}
          {cosmetics.map((a) => (
            <div key={a.id} className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-2 ring-1 ring-fuchsia-300/40">
              <div>
                <div className="font-black">
                  {a.nom} <span className="text-xs text-fuchsia-200">cosmétique</span>
                </div>
                <div className="text-xs text-white/70">Emplacement : {a.emplacement}</div>
              </div>
              <button
                disabled={money < (a.prix ?? 0)}
                onClick={() => {
                  useGame.setState((s) => ({ money: s.money - (a.prix ?? 0), accessories: [...s.accessories, a.id], equipped: { ...s.equipped, [a.emplacement]: a.id } }));
                  toast(`${a.nom} acheté et équipé !`);
                }}
                className="rounded-lg bg-fuchsia-300 px-3 py-1.5 text-sm font-black text-slate-900 disabled:opacity-40"
              >
                {a.prix} 🪙
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
