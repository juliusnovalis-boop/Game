// Test P1 (headless) : npx tsx tests/p1_boosts.ts  → "BOOSTS OK"
import { BOOSTS, getMove } from "../src/game/data";
import { activeOf, availableBoosts, calcDamage, createBattle, createCreature, effMaxHp, maxHpOf, playTurn, typesOf, type BattleCore } from "../src/game/engine";
import type { BoostKey, Creature } from "../src/game/types";

const errors: string[] = [];
const check = (c: boolean, m: string) => !c && errors.push(m);
const withMoves = (c: Creature, ...ids: string[]): Creature => ({ ...c, moves: ids.map((id) => ({ id, pp: 99 })) });
const mk = (me: Creature, foe: Creature, opts: { bracelet?: boolean; plan?: { key: BoostKey; turn: number } } = {}): BattleCore =>
  createBattle({ kind: "trainer", trainerName: "T", playerParty: [me], enemyParty: [foe], inventory: {}, bracelet: opts.bracelet, enemyBoost: opts.plan ?? null });
const sleeper = (id: string, lv: number) => withMoves(createCreature(id, lv), "sieste");
const msgs = (evs: ReturnType<typeof playTurn>) => evs.filter((e) => e.k === "msg").map((e) => (e as { text: string }).text).join(" | ");
const force = (core: BattleCore, key: BoostKey) => {
  core.player.boost = { key, turns: BOOSTS[key].duree || -1, uid: activeOf(core, "player").uid, stat: key === "totem_spirit" ? "atk" : undefined };
};

// 1. Exclusivité : un seul boost actif ; refus avec message ; tour non consommé
{
  const me = withMoves(createCreature("flambaobab", 30, "masque_ancestral"), "normal_1", "feu_2");
  const core = mk(me, sleeper("gaiatitan", 90), { bracelet: true });
  check(availableBoosts(core, "player").join() === "masqueveil,forme_titanesque", `boosts proposés : ${availableBoosts(core, "player").join()}`);
  playTurn(core, { k: "move", index: 0, boost: "masqueveil" });
  check(core.player.boost?.key === "masqueveil", "Masqu'Éveil actif");
  check(availableBoosts(core, "player").length === 0, "aucun autre boost tant qu'un boost est actif");
  const turn = core.turn;
  const evs = playTurn(core, { k: "move", index: 0, boost: "forme_titanesque" });
  check(/pas disponible/.test(msgs(evs)) && core.turn === turn, "activation refusée avec message, tour non consommé");
  // Fin du Masqu'Éveil après 3 tours ; limite 1/combat ; le Titanesque redevient possible
  for (let i = 0; i < 3 && core.player.boost; i++) playTurn(core, { k: "move", index: 0 });
  check(core.player.boost === null, "le Masqu'Éveil s'arrête après 3 tours");
  const left = availableBoosts(core, "player");
  check(!left.includes("masqueveil") && left.includes("forme_titanesque"), `limite 1/combat (${left.join()})`);
  // Recharge entre deux combats
  const core2 = mk(me, sleeper("gaiatitan", 90), { bracelet: true });
  check(availableBoosts(core2, "player").includes("masqueveil") && core2.player.boost === null, "recharge entre deux combats");
}

// 2. Forme Titanesque : 3 tours, PV ×2.5, capacités Titan, retour à la normale
{
  const me = withMoves(createCreature("hippotide", 30), "eau_2", "normal_1");
  const core = mk(me, sleeper("gaiatitan", 95), { bracelet: true });
  const max = maxHpOf(me);
  const evs = playTurn(core, { k: "move", index: 0, boost: "forme_titanesque" });
  check(effMaxHp(core, "player") === Math.round(max * 2.5), "PV max ×2.5");
  check(me.hp === max && activeOf(core, "player").hp === Math.round(max * 2.5), "PV actuels ×2.5 à l'activation");
  check(/utilise Titan-/.test(msgs(evs)), "capacités Titan");
  check(core.player.boost?.turns === 2, `3 tours : reste ${core.player.boost?.turns} après le tour 1`);
  playTurn(core, { k: "move", index: 0 });
  check(core.player.boost?.turns === 1, "reste 1 après le tour 2");
  playTurn(core, { k: "move", index: 0 });
  check(core.player.boost === null, "retour à la normale à la fin du tour 3");
  check(effMaxHp(core, "player") === max && activeOf(core, "player").hp <= max && activeOf(core, "player").hp > 0, "PV restaurés à l'échelle normale");
}

// 3. Ascendance : multiplicateurs d'attaque lus dans pokemon.json
{
  const me = withMoves(createCreature("flambaobab", 80, "gemme_ascendance"), "normal_2");
  const core = mk(me, sleeper("gaiatitan", 90));
  const before = calcDamage(core, "player", getMove("normal_2"), { roll: 1 }).damage;
  playTurn(core, { k: "move", index: 0, boost: "ascendance" });
  const ratio = calcDamage(core, "player", getMove("normal_2"), { roll: 1 }).damage / before;
  check(core.player.boost?.turns === -1, "Ascendance dure jusqu'à la fin du combat");
  check(ratio > 1.2 && ratio < 1.4, `Ascendance attaque ×1.3 (ratio ${ratio.toFixed(2)})`);
  // exclusivité avec la Forme Titanesque pour la même créature
  const core2 = mk(withMoves(createCreature("flambaobab", 30, "gemme_ascendance"), "normal_1"), sleeper("gaiatitan", 90), { bracelet: true });
  playTurn(core2, { k: "move", index: 0, boost: "ascendance" });
  for (let i = 0; i < 3; i++) playTurn(core2, { k: "move", index: 0 });
  check(!availableBoosts(core2, "player").includes("forme_titanesque"), "Ascendance et Forme Titanesque ne se cumulent pas");
}

// 4. Frappe Héritage : une fois par combat, capacité du type de la relique, effet garanti
{
  const me = withMoves(createCreature("flambaobab", 20, "relique_heritage_feu"), "normal_1", "feu_1");
  const core = mk(me, sleeper("gaiatitan", 90));
  const bad = playTurn(core, { k: "move", index: 0, boost: "frappe_heritage" });
  check(/ne répond qu'à/.test(msgs(bad)), "relique : capacité du mauvais type refusée");
  const ok = playTurn(core, { k: "move", index: 1, boost: "frappe_heritage" });
  check(/Frappe Héritage/.test(msgs(ok)), "Frappe Héritage utilisée");
  check(!availableBoosts(core, "player").includes("frappe_heritage"), "Frappe Héritage : 1 fois par combat");
}

// 5. Masqu'Éveil : défenses ×1.3, type ajouté, soin 25 %, immunité au sommeil
{
  const me = withMoves(createCreature("frondeleon", 30, "masque_ancestral"), "normal_1");
  me.hp = Math.floor(maxHpOf(me) / 2);
  const hp0 = me.hp;
  const core = mk(me, withMoves(createCreature("gaiatitan", 90), "sieste"));
  check(!typesOf(core, "player").includes("spectre"), "pas de type ajouté avant le boost");
  playTurn(core, { k: "move", index: 0, boost: "masqueveil" });
  check(typesOf(core, "player").includes("spectre"), "type Spectre ajouté");
  check(activeOf(core, "player").hp >= hp0 + Math.floor(maxHpOf(me) * 0.25) - 1, "soin de 25 % à l'entrée");
  let slept = false;
  for (let t = 0; t < 40; t++) {
    const c = mk(withMoves(createCreature("frondeleon", 30, "masque_ancestral"), "normal_1"), withMoves(createCreature("rattamba", 30), "berceuse"));
    playTurn(c, { k: "move", index: 0, boost: "masqueveil" });
    if (c.player.boost && activeOf(c, "player").status === "sommeil") slept = true;
  }
  check(!slept, "immunité au sommeil pendant le Masqu'Éveil");
  const jm = mk(withMoves(createCreature("junglemorphe", 40, "masque_ancestral"), "normal_1"), sleeper("gaiatitan", 90));
  force(jm, "masqueveil");
  check(typesOf(jm, "player").includes("ancetre"), "type ajouté lu dans pokemon.json (Junglémorphe)");
}

// 6. Totem-Spirit : une stat ×1.25, météo brève
{
  const me = withMoves(createCreature("hippotide", 80, "totem_esprit"), "normal_2");
  const core = mk(me, sleeper("gaiatitan", 90));
  const before = calcDamage(core, "player", getMove("normal_2"), { roll: 1 }).damage;
  playTurn(core, { k: "move", index: 0, boost: "totem_spirit" });
  check(core.weather?.id === "orage", "Totem-Spirit invoque un orage bref");
  check(core.player.boost?.turns === 3 || core.player.boost?.turns === 4, "durée 4 tours");
  const ratio = calcDamage(core, "player", getMove("normal_2"), { roll: 1 }).damage / before;
  check(ratio > 1.15 && ratio < 1.35, `Totem-Spirit stat ×1.25 (ratio ${ratio.toFixed(2)})`);
}

// 7. Satori-Yōkai : priorité +1 et immunité aux statuts
{
  const slow = () => withMoves(createCreature("roccadune", 30, "parchemin_satori"), "normal_1");
  const fast = () => withMoves(createCreature("aiglemartial", 60), "normal_1");
  const firstSide = (core: BattleCore, boost?: BoostKey) => (playTurn(core, { k: "move", index: 0, boost }).find((e) => e.k === "attack") as { side: string }).side;
  check(firstSide(mk(slow(), fast())) === "enemy", "sans boost, l'adversaire rapide agit en premier");
  check(firstSide(mk(slow(), fast()), "satori_yokai") === "player", "Satori-Yōkai : priorité +1");
  let poisoned = false;
  for (let t = 0; t < 40; t++) {
    const c = mk(slow(), withMoves(createCreature("scorpiroi", 30), "poudre_toxik"));
    playTurn(c, { k: "move", index: 0, boost: "satori_yokai" });
    if (c.player.boost && activeOf(c, "player").status) poisoned = true;
  }
  check(!poisoned, "immunité à tous les statuts pendant le Satori-Yōkai");
}

// 8. Bénédiction Runique : dégâts absorbés, riposte
{
  const core = mk(withMoves(createCreature("vikinguphoque", 60, "rune_serment"), "sieste"), withMoves(createCreature("buffleguerre", 60), "normal_2"));
  const plain = calcDamage(core, "enemy", getMove("normal_2"), { roll: 1 }).damage;
  force(core, "benediction_runique");
  const blessed = calcDamage(core, "enemy", getMove("normal_2"), { roll: 1 }).damage;
  check(blessed / plain < 0.75 && blessed / plain > 0.4, `dégâts absorbés (ratio ${(blessed / plain).toFixed(2)})`);
  const c2 = mk(withMoves(createCreature("vikinguphoque", 60, "rune_serment"), "sieste"), withMoves(createCreature("buffleguerre", 60), "normal_2"));
  const foeMax = maxHpOf(activeOf(c2, "enemy"));
  playTurn(c2, { k: "move", index: 0, boost: "benediction_runique" });
  check(activeOf(c2, "enemy").hp < foeMax, "riposte runique après un coup physique");
}

// 9. Affinité de type ×1.2 (Lunafrika Ancêtre + Masqu'Éveil) et plans de boost adverses
{
  const core = mk(withMoves(createCreature("lunafrika", 60, "masque_ancestral"), "tenebres_2"), sleeper("gaiatitan", 90));
  const base = calcDamage(core, "player", getMove("tenebres_2"), { roll: 1 }).damage;
  force(core, "masqueveil");
  const ratio = calcDamage(core, "player", getMove("tenebres_2"), { roll: 1 }).damage / base;
  check(ratio > 1.12 && ratio < 1.28, `affinité de type ×1.2 (ratio ${ratio.toFixed(2)})`);
  const noAff = mk(withMoves(createCreature("hippotide", 60, "masque_ancestral"), "eau_2"), sleeper("gaiatitan", 90));
  const b2 = calcDamage(noAff, "player", getMove("eau_2"), { roll: 1 }).damage;
  force(noAff, "masqueveil");
  check(Math.abs(calcDamage(noAff, "player", getMove("eau_2"), { roll: 1 }).damage / b2 - 1) < 0.05, "pas d'affinité pour Eau + Masqu'Éveil");
  const boss = mk(withMoves(createCreature("hippotide", 30), "sieste"), withMoves(createCreature("scorpiroi", 40), "sieste"), { plan: { key: "masqueveil", turn: 2 } });
  playTurn(boss, { k: "move", index: 0 });
  check(!boss.enemy.boost, "le chef n'active pas son boost avant le tour prévu");
  playTurn(boss, { k: "move", index: 0 });
  check(boss.enemy.boost?.key === "masqueveil", "le chef utilise son boost au tour prévu");
}

if (errors.length) {
  console.error("BOOSTS ÉCHEC\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("BOOSTS OK");
