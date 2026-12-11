// Support manette (API Gamepad) : stick / croix = déplacement en exploration, navigation spatiale
// dans les menus, le combat et les énigmes ; A = valider / interagir ; B = retour ; Start = menu ; Y = carte.
import { live, useGame } from "./store";

const key = (k: string) => {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
  window.dispatchEvent(new KeyboardEvent("keyup", { key: k, bubbles: true }));
};

function visibleButtons(): HTMLButtonElement[] {
  return Array.from(document.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")).filter((b) => {
    const r = b.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return false;
    const cs = getComputedStyle(b);
    return cs.visibility !== "hidden" && cs.pointerEvents !== "none" && b.offsetParent !== null;
  });
}

/** Déplace le focus vers le bouton le plus proche dans la direction demandée. */
function moveFocus(dx: number, dy: number) {
  const list = visibleButtons();
  if (list.length === 0) return;
  const cur = document.activeElement instanceof HTMLButtonElement && list.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) {
    list[0].focus();
    return;
  }
  const c = cur.getBoundingClientRect();
  const cx = c.left + c.width / 2;
  const cy = c.top + c.height / 2;
  let best: HTMLButtonElement | null = null;
  let bestScore = Infinity;
  for (const b of list) {
    if (b === cur) continue;
    const r = b.getBoundingClientRect();
    const vx = r.left + r.width / 2 - cx;
    const vy = r.top + r.height / 2 - cy;
    const along = vx * dx + vy * dy;
    if (along < 6) continue;
    const across = Math.abs(vx * dy) + Math.abs(vy * dx);
    const score = along + across * 2;
    if (score < bestScore) {
      bestScore = score;
      best = b;
    }
  }
  best?.focus();
}

export function startGamepad(): () => void {
  if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return () => undefined;
  let raf = 0;
  let padMoving = false;
  const was: Record<number, boolean> = {};
  const edge = (i: number, pressed: boolean) => {
    const r = pressed && !was[i];
    was[i] = pressed;
    return r;
  };

  const loop = () => {
    raf = requestAnimationFrame(loop);
    const pad = Array.from(navigator.getGamepads()).find((p): p is Gamepad => !!p);
    if (!pad) return;
    const b = (i: number) => !!pad.buttons[i]?.pressed;
    const st = useGame.getState();
    const uiMode = st.phase !== "overworld" || st.menuOpen || st.mapOpen || st.shopOpen || !!st.dialog || !!st.puzzle;
    const sx = Math.abs(pad.axes[0] ?? 0) > 0.25 ? pad.axes[0] : 0;
    const sy = Math.abs(pad.axes[1] ?? 0) > 0.25 ? pad.axes[1] : 0;
    const dx = (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
    const dy = (b(13) ? 1 : 0) - (b(12) ? 1 : 0); // bas = +1

    if (uiMode) {
      if (padMoving) {
        live.moveX = 0;
        live.moveY = 0;
        padMoving = false;
      }
      if (edge(100, dx > 0 || sx > 0.6)) moveFocus(1, 0);
      if (edge(101, dx < 0 || sx < -0.6)) moveFocus(-1, 0);
      if (edge(102, dy > 0 || sy > 0.6)) moveFocus(0, 1);
      if (edge(103, dy < 0 || sy < -0.6)) moveFocus(0, -1);
      if (edge(0, b(0))) {
        const el = document.activeElement;
        if (st.dialog) key("Enter");
        else if (el instanceof HTMLButtonElement) el.click();
        else moveFocus(1, 0);
      }
      if (edge(1, b(1)) && (st.menuOpen || st.mapOpen || st.shopOpen)) key("Escape");
      if (edge(9, b(9)) && st.phase === "overworld") key("Escape");
    } else {
      if (sx || sy || dx || dy) {
        live.moveX = sx || dx;
        live.moveY = sy ? -sy : -dy;
        padMoving = true;
      } else if (padMoving) {
        live.moveX = 0;
        live.moveY = 0;
        padMoving = false;
      }
      live.run = b(7) || b(5) || b(2) || live.run;
      if (edge(0, b(0))) key("Enter");
      if (edge(9, b(9)) || edge(1, b(1))) key("Escape");
      if (edge(3, b(3))) key("y");
    }
  };
  raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
}
