// Test P1 (headless) : npx tsx tests/p1_battle.ts  → "BATTLE OK"
import { getMove, typeMultiplier } from "../src/game/data";
import { activeOf, availableBoosts, calcDamage, computeStats, createBattle, createCreature, finalizeEvolutions, maxHpOf, playTurn, type BattleCore } from "../src/game/engine";

const errors: string[] = [];
const check = (cond: boolean, msg: string) => !cond && errors.push(msg);
const inv = { sphere: 99, super_sphere: 99, savane_ball: 99, potion: 5 };
const mk = (kind: "wild" | "trainer", me: string, mel: number, foe: string, fl: number, zone = "plains"): BattleCore =>
  createBattle({ kind, trainerName: "T", playerParty: [createCreature(me, mel)], enemyParty: [createCreature(foe, fl)], inventory: { ...inv }, zone });

// 1. Multiplicateurs de types (matrice générée)
check(typeMultiplier("feu", "plante") === 2, "Feu > Plante");
check(typeMultiplier("eau", "feu") === 2, "Eau > Feu");
check(typeMultiplier("eau", ["eau"]) === 0.5, "Eau peu efficace sur Eau");
check(typeMultiplier("feu", "eau") === 0.5, "Feu peu efficace sur Eau (non très efficace)");
check(typeMultiplier("feu", ["plante", "eau"]) === 1, "double type : 2 × 0.5 = 1");
check(typeMultiplier("normal", "spectre") === 0, "Normal sans effet sur Spectre");
check(typeMultiplier("solaire", "spectre") === 2, "Solaire > Spectre (type culturel)");
check(typeMultiplier("eau", "sable") === 2, "Eau > Sable (type culturel)");
check(typeMultiplier("lumiere", "yokai") === 2 && typeMultiplier("solaire", "lumiere") === 2, "Lumière / Yōkai / Solaire");

// 2. Dégâts : Feu > Plante, Eau non très efficace sur Feu (jets fixés)
{
  const core = mk("wild", "flambaobab", 30, "cameleolia", 30);
  const feu = getMove("feu_2");
  const vsPlante = calcDamage(core, "player", feu, { roll: 1 });
  const neutral = mk("wild", "flambaobab", 30, "rattamba", 30); // Normal/Sonore : neutre contre Feu
  const vsNeutre = calcDamage(neutral, "player", feu, { roll: 1 });
  check(vsPlante.eff === 2 && vsPlante.damage > vsNeutre.damage * 1.6, `Feu sur Plante doit doubler (${vsPlante.damage} vs ${vsNeutre.damage})`);
  const eau = mk("wild", "hippotide", 30, "flambaobab", 30);
  const eauVsFeu = calcDamage(eau, "player", getMove("eau_2"), { roll: 1 });
  const eauNeutre = calcDamage(mk("wild", "hippotide", 30, "rattamba", 30), "player", getMove("eau_2"), { roll: 1 });
  check(eauVsFeu.eff === 2, "Eau super efficace sur Feu");
  const peu = calcDamage(mk("wild", "hippotide", 30, "hippotide", 30), "player", getMove("eau_2"), { roll: 1 });
  check(peu.eff === 0.5 && peu.damage < eauNeutre.damage, "Eau sur Eau : non très efficace");
}

// 3. Météo : le soleil intense renforce Feu et affaiblit Eau
{
  const core = mk("wild", "flambaobab", 40, "rattamba", 40);
  const base = calcDamage(core, "player", getMove("feu_2"), { roll: 1 }).damage;
  core.weather = { id: "soleilIntense", turns: 5 };
  const sun = calcDamage(core, "player", getMove("feu_2"), { roll: 1 }).damage;
  check(sun / base > 1.4 && sun / base < 1.6, `soleil ×1.5 sur Feu (${(sun / base).toFixed(2)})`);
}

// 4. Capture : Savane Ball ×3 en savane (zone plains), sans bonus ailleurs
function catchRate(item: string, zone: string, n = 1500): number {
  let ok = 0;
  for (let i = 0; i < n; i++) {
    const core = mk("wild", "flambaobab", 20, "infernobaobab", 20, zone);
    activeOf(core, "enemy").hp = 1;
    playTurn(core, { k: "item", item });
    if (core.result === "caught") ok++;
  }
  return ok / n;
}
{
  const sphere = catchRate("sphere", "plains");
  const savane = catchRate("savane_ball", "plains");
  const savaneFar = catchRate("savane_ball", "far");
  check(savane > sphere + 0.15, `Savane Ball ×3 en savane : ${savane.toFixed(2)} vs sphère ${sphere.toFixed(2)}`);
  check(Math.abs(savaneFar - sphere) < 0.07, `Savane Ball sans bonus hors savane (${savaneFar.toFixed(2)} vs ${sphere.toFixed(2)})`);
}

// 5. Évolution niveau 16 (et 36)
{
  const c = createCreature("flambaobab", 15);
  check(finalizeEvolutions([c]).length === 0 && c.speciesId === "flambaobab", "pas d'évolution à 15");
  c.level = 16;
  const msgs = finalizeEvolutions([c]);
  check(c.speciesId === "brulacacia" && msgs.length === 1, "Flambaobab → Brûlacacia au niveau 16");
  c.level = 36;
  finalizeEvolutions([c]);
  check(c.speciesId === "infernobaobab", "Brûlacacia → Infernobaobab au niveau 36");
}

// 6. Statuts : poison infligé puis dégâts de fin de tour
{
  let done = false;
  for (let i = 0; i < 60 && !done; i++) {
    const core = createBattle({ kind: "wild", playerParty: [{ ...createCreature("hippotide", 30), moves: [{ id: "poudre_toxik", pp: 99 }] }], enemyParty: [{ ...createCreature("rattamba", 30), moves: [{ id: "sieste", pp: 99 }] }], inventory: {} });
    const before = activeOf(core, "enemy").hp;
    playTurn(core, { k: "move", index: 0 });
    if (activeOf(core, "enemy").status === "poison") {
      check(activeOf(core, "enemy").hp < before, "le poison inflige des dégâts en fin de tour");
      done = true;
    }
  }
  check(done, "Poudre Toxik doit empoisonner");
}

// 7. Robustesse : 1500 combats aléatoires (changements, objets, fuite, capture, boosts)
const ids = ["flambaobab", "cameleolia", "hippotide", "soleonix", "rattamba", "scorpiroi", "wendimoth", "masquespectre", "faeloup", "yokaiblaze"];
const heldItems = [undefined, "masque_ancestral", "totem_esprit", "parchemin_satori", "rune_serment", "gemme_ascendance", "relique_heritage_feu"];
const stats: Record<string, number> = {};
for (let n = 0; n < 1500; n++) {
  const kind = Math.random() < 0.5 ? "wild" : "trainer";
  const mkc = (lv: number) => createCreature(ids[Math.floor(Math.random() * ids.length)], lv, heldItems[Math.floor(Math.random() * heldItems.length)]);
  const core = createBattle({ kind, trainerName: "T", playerParty: [mkc(10 + Math.floor(Math.random() * 30)), mkc(12)], enemyParty: kind === "wild" ? [mkc(10 + Math.floor(Math.random() * 30))] : [mkc(20), mkc(22)], inventory: { ...inv }, bracelet: Math.random() < 0.5, enemyBoost: Math.random() < 0.5 ? { key: "masqueveil", turn: 2 } : null });
  let turns = 0;
  while (!core.over && turns++ < 250) {
    let evs;
    if (core.awaitingSwitch) evs = playTurn(core, { k: "forced", index: core.player.party.findIndex((c) => c.hp > 0) });
    else {
      const r = Math.random();
      const me = activeOf(core, "player");
      if (r < 0.05 && kind === "wild") evs = playTurn(core, { k: "run" });
      else if (r < 0.12 && kind === "wild") evs = playTurn(core, { k: "item", item: Math.random() < 0.5 ? "sphere" : "savane_ball" });
      else if (r < 0.16) evs = playTurn(core, { k: "item", item: "potion" });
      else if (r < 0.2 && core.player.party.filter((c) => c.hp > 0).length > 1) evs = playTurn(core, { k: "switch", index: core.player.party.findIndex((c, i) => c.hp > 0 && i !== core.player.active) });
      else {
        const av = availableBoosts(core, "player");
        evs = playTurn(core, { k: "move", index: Math.floor(Math.random() * me.moves.length), boost: av.length && Math.random() < 0.5 ? av[0] : undefined });
      }
    }
    for (const e of evs) {
      if (e.k === "hp" && (e.hp < 0 || e.hp > e.maxHp)) errors.push(`PV hors bornes ${JSON.stringify(e)}`);
      if (e.k === "msg" && /undefined|NaN/.test(e.text)) errors.push(`message invalide ${e.text}`);
    }
  }
  stats[core.over ? (core.result ?? "?") : "infini"] = (stats[core.over ? (core.result ?? "?") : "infini"] ?? 0) + 1;
  for (const c of core.player.party) if (!Number.isFinite(c.hp) || c.hp < 0 || c.moves.length > 4) errors.push("créature invalide");
}
check(!stats.infini, `combats sans fin : ${stats.infini}`);
check(maxHpOf({ speciesId: "flambaobab", level: 50 }) > computeStats({ speciesId: "flambaobab", level: 10 }).hp, "PV croissants avec le niveau");

if (errors.length) {
  console.error("BATTLE ÉCHEC\n- " + [...new Set(errors)].slice(0, 20).join("\n- "));
  process.exit(1);
}
console.log("combats simulés :", JSON.stringify(stats));
console.log("BATTLE OK");
