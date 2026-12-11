// Utilitaires communs des tests headless (moteur + store + scénario).
import { getMove } from "../src/game/data";
import { activeOf, createBattle, playTurn, type BattleCore } from "../src/game/engine";
import { useGame } from "../src/game/store";

export const store = () => useGame.getState();

/** Ferme tous les dialogues (déclenche leurs actions onDone, comme l'interface). */
export function flushDialogs(max = 20) {
  let n = 0;
  while (store().dialog && n++ < max) store().closeDialog();
}

/** Joue le combat en attente de la requête du store, en choisissant la meilleure capacité. */
export function autoBattle(maxTurns = 200): BattleCore {
  const st = store();
  const req = st.battleRequest;
  if (!req) throw new Error("Aucun combat en attente");
  const bracelet = st.equipped.poignet === "bracelet_titan";
  const core = createBattle({ kind: req.kind, trainerName: req.trainerName, playerParty: st.party, enemyParty: req.enemyParty, inventory: st.inventory, zone: req.zone, region: st.region, bracelet, enemyBoost: req.enemyBoost });
  let turns = 0;
  while (!core.over && turns++ < maxTurns) {
    if (core.awaitingSwitch) {
      playTurn(core, { k: "forced", index: core.player.party.findIndex((c) => c.hp > 0) });
      continue;
    }
    const me = activeOf(core, "player");
    let best = 0;
    me.moves.forEach((m, i) => {
      if (getMove(m.id).power * (m.pp > 0 ? 1 : 0) > getMove(me.moves[best].id).power) best = i;
    });
    playTurn(core, { k: "move", index: best });
  }
  return core;
}

/** Termine le combat comme le fait l'interface : finishBattle puis retour à l'overworld. */
export function endBattle(core: BattleCore) {
  store().finishBattle(core);
  store().setPhase("overworld");
}

/** Passe à un lieu (ville, route, repaire, sanctuaire), comme le ferait une sortie. */
export function goTo(locId: string, from?: string) {
  store().goTo(locId, from);
}
