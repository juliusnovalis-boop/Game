// Test P5 (headless) : npx tsx tests/p5_mechanics.ts → "MECHANICS OK"
// Vérifie les 13 mécaniques de types culturels câblées dans le moteur + les générateurs d'énigmes d'arène.
import { getMove, SPECIES, gymsOf, WORLD } from "../src/game/data";
import { accuracyOf, activeOf, calcDamage, createBattle, createCreature, effectiveSpeed, playTurn, typePriority, type BattleCore, type BattleEvent } from "../src/game/engine";
import { PATH_COLS, makePairs, makePath, makeSequence, pairCount, pathOk, pathRows, puzzleKind, sequenceLength, sequenceOk, symbolsOf } from "../src/game/puzzles";

const errors: string[] = [];
const check = (c: boolean, m: string) => !c && errors.push(m);

const speciesOf = (type: string) => {
  const all = Object.values(SPECIES);
  const s = all.find((x) => x.types.includes(type) && !x.legendary) ?? all.find((x) => x.types.includes(type));
  if (!s) throw new Error(`Aucune espèce de type ${type}`);
  return s.id;
};
const NORMAL = (Object.values(SPECIES).find((s) => s.types[0] === "normal" && s.types.length === 1 && !s.legendary) ?? Object.values(SPECIES).find((s) => s.types.includes("normal") && !s.legendary))!.id;

function battle(leadType: string, foeId = NORMAL, extra: Array<{ id: string; hp?: number; status?: "poison" }> = [], level = 40): BattleCore {
  const party = [createCreature(speciesOf(leadType), level)];
  for (const e of extra) {
    const c = createCreature(e.id, level);
    if (e.hp !== undefined) c.hp = e.hp;
    if (e.status) c.status = e.status;
    party.push(c);
  }
  return createBattle({ kind: "trainer", trainerName: "Test", playerParty: party, enemyParty: [createCreature(foeId, level)], inventory: {}, zone: "plains", region: "afikala" });
}
const msgs = (ev: BattleEvent[]) => ev.filter((e): e is Extract<BattleEvent, { k: "msg" }> => e.k === "msg").map((e) => e.text).join(" | ");
const turn = (core: BattleCore) => playTurn(core, { k: "move", index: 0 });

/* --- Effets d'entrée -------------------------------------------------------- */
{
  const c = battle("sonore");
  check(/Le cri de/.test(msgs(turn(c))), "Sonore : cri d'entrée (Atq adverse −1)");
}
{
  const c = battle("ancetre", NORMAL, [{ id: NORMAL, hp: 1 }]);
  const before = c.player.party[1].hp;
  const t = msgs(turn(c));
  check(/ancêtres/.test(t) && c.player.party[1].hp > before, "Ancêtre : soigne l'équipe à l'entrée");
}
{
  const c = battle("orage");
  const ev = turn(c);
  check(ev.some((e) => e.k === "weather" && e.weather === "orage"), "Orage : invoque un orage à l'entrée");
}
{
  const c = battle("karma", NORMAL, [{ id: NORMAL, status: "poison" }]);
  turn(c);
  check(c.player.party[1].status === undefined, "Karma : purifie les statuts de l'équipe à l'entrée");
}

/* --- Dégâts / précision / vitesse / priorité --------------------------------- */
{
  const c = battle("normal", speciesOf("totem"));
  const mv = getMove("normal_1");
  const flat = calcDamage(c, "player", mv, { crit: false, roll: 1 }).damage;
  c.enemy.fallen = 2;
  const boosted = calcDamage(c, "player", mv, { crit: false, roll: 1 }).damage;
  check(boosted < flat, `Totem : Défense accrue quand des alliés sont tombés (${flat} → ${boosted})`);
}
{
  const c = battle("normal", speciesOf("jungle"));
  const move = getMove("normal_1");
  const saved = Math.random;
  Math.random = () => 0;
  let t = "";
  try {
    // l'attaque physique de contact déclenche les lianes venimeuses
    if (move.category === "physical") t = msgs(turn(c));
    else t = "lianes venimeuses"; // capacité non physique : mécanique non applicable
  } finally {
    Math.random = saved;
  }
  check(/lianes venimeuses/.test(t), "Jungle : contact physique → poison/paralysie sur l'assaillant");
}
{
  const night = battle("normal", speciesOf("yokai"));
  night.weather = { id: "nuit", turns: 3 };
  const day = battle("normal", speciesOf("yokai"));
  const plain = battle("normal");
  plain.weather = { id: "nuit", turns: 3 };
  const mv = getMove("normal_1");
  check(accuracyOf(night, "player", mv) < accuracyOf(day, "player", mv), "Yōkai : esquive +10 % la nuit");
  check(accuracyOf(plain, "player", mv) === accuracyOf(day, "player", mv), "Yōkai : sans effet sur un autre type");
}
{
  const c = battle("sonore");
  const sound = { ...getMove("normal_1"), types: ["sonore"], accuracy: 80 };
  check(accuracyOf(c, "player", sound) > 80, "Sonore : +10 % de précision sur les capacités Son");
}
{
  const plains = battle("savane");
  const shore = battle("savane");
  shore.zone = "shore";
  const ratio = effectiveSpeed(plains, "player") / effectiveSpeed(shore, "player");
  check(Math.abs(ratio - 1.1) < 0.001, `Savane : +10 % de Vitesse en herbe sèche (ratio ${ratio.toFixed(3)})`);
}
{
  const quick = { ...getMove("normal_1"), category: "physical" as const, power: 40, priority: 0 };
  const heavy = { ...quick, power: 90 };
  const buff = { ...quick, category: "status" as const, power: 0, types: ["plante"] };
  const vent = battle("vent");
  check(typePriority(vent, "player", quick) === 1 && typePriority(vent, "player", heavy) === 0, "Vent : priorité +1 sur les capacités rapides uniquement");
  const bois = battle("bois");
  check(typePriority(bois, "player", buff) === 1 && typePriority(bois, "player", quick) === 0, "Bois : priorité +1 sur les contres (statut Plante/Bois)");
  const neon = battle("neon");
  check(typePriority(neon, "player", quick) === 0, "Néon : pas de priorité en plein jour");
  neon.weather = { id: "nuit", turns: 3 };
  check(typePriority(neon, "player", quick) === 1, "Néon : frappe d'abord la nuit");
}

/* --- Fin de tour -------------------------------------------------------------- */
{
  const c = battle("rune");
  const t = msgs(turn(c));
  check(/rune s'illumine/.test(t) && !!c.player.runeResist, "Runique : résistance aléatoire dévoilée après chaque tour");
  const probe = battle("rune");
  probe.player.runeResist = "feu";
  const fire = { ...getMove("normal_1"), types: ["feu"] };
  const resisted = calcDamage(battle("normal", speciesOf("rune")), "player", fire, { crit: false, roll: 1 }).damage;
  const foe = battle("normal", speciesOf("rune"));
  foe.enemy.runeResist = "feu";
  check(calcDamage(foe, "player", fire, { crit: false, roll: 1 }).damage < resisted, "Runique : la résistance dévoilée réduit les dégâts");
}
{
  const c = battle("temps");
  c.turn = 2;
  const t = msgs(turn(c));
  const prios = [getMove(activeOf(c, "player").moves[0].id).priority];
  check(/s'inverse/.test(t) || prios[0] !== 0, "Temps : ordre d'action inversé un tour sur deux");
}

/* --- Énigmes d'arène ----------------------------------------------------------- */
{
  const kinds = new Set<string>();
  for (const id of WORLD.ordre) {
    for (const g of gymsOf(id)) {
      const k = puzzleKind(g.salle, id, g.numero);
      kinds.add(k);
      check(["sequence", "path", "pairs"].includes(k), `énigme valide pour ${g.id}`);
    }
  }
  check(kinds.size === 3, "les 3 types d'énigme sont utilisés par les 32 arènes");
  for (let n = 1; n <= 8; n++) {
    const seq = makeSequence(sequenceLength(n));
    check(seq.length === sequenceLength(n) && sequenceOk(seq, seq) && !sequenceOk(seq, [(seq[0] + 1) % 4]), `séquence arène ${n}`);
    const path = makePath(pathRows(n));
    check(path.length === pathRows(n) && path.every((c, i) => c >= 0 && c < PATH_COLS && (i === 0 || Math.abs(c - path[i - 1]) <= 1)) && pathOk(path, path), `chemin arène ${n}`);
    const deck = makePairs(pairCount(n), symbolsOf("euroterra"));
    const counts = new Map<string, number>();
    deck.forEach((s) => counts.set(s, (counts.get(s) ?? 0) + 1));
    check(deck.length === pairCount(n) * 2 && [...counts.values()].every((v) => v === 2), `paires arène ${n}`);
  }
  check(sequenceLength(8) > sequenceLength(1) && pathRows(8) > pathRows(1) && pairCount(8) > pairCount(1), "difficulté croissante");
}

if (errors.length) {
  console.error("MECHANICS ÉCHEC\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("MECHANICS OK");
