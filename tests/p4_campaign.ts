// Test P4/P5 (headless) : npx tsx tests/p4_campaign.ts → "CAMPAIGN OK"
// Parcours complet des 4 régions, lieu par lieu : starter régional (village de départ), rival ×3, sbire sur sa route,
// dresseurs de route, 8 arènes (chacune dans SA ville), admins (sur leurs routes), chef de team (dans son repaire),
// traversée, Ligue (au sommet : Conseil de 4 + champion) et 3 légendaires (au sanctuaire).
import { gymsOf, SPECIES, WORLD } from "../src/game/data";
import { createBattle, createCreature, playTurn } from "../src/game/engine";
import { arrivalOf, departOf, MAPS, townOfGym } from "../src/game/locations";
import { CAMPAIGN, confirmStarter, currentLegend, interact, ligueReady, nextAdmin, npcList, rivalNext, travelStatus, type NpcKind } from "../src/game/story";
import { useGame } from "../src/game/store";
import type { RegionId } from "../src/game/types";
import { autoBattle, endBattle, flushDialogs, goTo, store } from "./helpers";

const errors: string[] = [];
const check = (c: boolean, m: string) => !c && errors.push(m);
const ids = () => npcList().map((n) => n.id);

/** Interagit, ferme les dialogues et joue le combat éventuel. Renvoie son résultat. */
function fightOnce(npc: NpcKind, ref?: string): string | null {
  store().healAll();
  // un seul compagnon niveau 100 : on évite l'épuisement des PP sur les longs combats de Ligue
  useGame.setState({ party: store().party.map((c) => ({ ...c, moves: c.moves.map((m) => ({ ...m, pp: 99 })) })) });
  interact(npc, ref);
  flushDialogs();
  if (!store().battleRequest) return null;
  const core = autoBattle(400);
  endBattle(core);
  flushDialogs();
  return core.result ?? null;
}

/** Comme un vrai joueur : après une défaite (soin au Centre), on réessaie (3 tentatives). */
function fight(npc: NpcKind, ref?: string): string | null {
  let res: string | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    res = fightOnce(npc, ref);
    if (res !== "lose") return res;
    // la défaite ramène au Centre : on retourne sur place
  }
  return res;
}

function catchLegend(region: RegionId, expect: string) {
  const lg = currentLegend();
  check(lg?.id === expect, `${region} : légendaire attendu ${expect}, obtenu ${lg?.id}`);
  goTo(MAPS[region].sanctuary.loc);
  check(ids().includes("legend"), `${region} : le légendaire ${expect} est visible au sanctuaire`);
  store().healAll();
  interact("legend");
  flushDialogs();
  const req = store().battleRequest;
  check(req?.kind === "wild" && req.enemyParty[0].speciesId === expect, `${region} : combat sauvage contre ${expect}`);
  if (!req) return;
  check((store().inventory.sphere_sanctuaire ?? 0) >= 6, `${region} : Sphères Sanctuaire offertes`);
  const core = createBattle({ kind: "wild", playerParty: store().party, enemyParty: req.enemyParty, inventory: store().inventory, zone: req.zone, region });
  core.enemy.party[0].hp = 1;
  core.enemy.party[0].status = "sommeil";
  core.enemy.party[0].sleep = 99;
  for (let i = 0; i < 120 && !core.over; i++) {
    if ((core.inventory.sphere_sanctuaire ?? 0) <= 0) core.inventory.sphere_sanctuaire = 6;
    playTurn(core, { k: "item", item: "sphere_sanctuaire" });
  }
  check(core.result === "caught", `${region} : ${expect} capturé`);
  endBattle(core);
  flushDialogs();
  check(!!store().flags[`leg_${expect}_pris`] && store().caught.includes(expect), `${region} : ${expect} dans l'équipe et au registre`);
}

function playRegion(region: RegionId) {
  const reg = WORLD.regions[region];
  const camp = CAMPAIGN.regions[region];
  const map = MAPS[region];
  const gyms = gymsOf(region);
  const depart = departOf(region);
  const gruntRoute = map.routes.find((r) => r.grunt)!;

  // 1. Village de départ : compagnon régional (régions 2 à 4)
  goTo(depart);
  if (region !== "afikala") {
    const before = store().party.length + store().box.length;
    check(!!npcList().find((n) => n.id === "prof")?.marker, `${region} : le professeur signale le cadeau`);
    interact("prof");
    flushDialogs();
    check(store().phase === "starter", `${region} : le professeur ouvre le choix du compagnon régional`);
    check(reg.starters.length === 3, `${region} : 3 compagnons régionaux`);
    confirmStarter(reg.starters[1]);
    store().setPhase("overworld");
    flushDialogs();
    check(store().party.length + store().box.length === before + 1 && !!store().flags[`starter_${region}`], `${region} : compagnon régional ajouté à l'équipe`);
    // L'arène 1 refuse tant que rival + team ne sont pas passés
    goTo(townOfGym(gyms[0].id)!);
    interact("champion");
    check(/Pas si vite/.test(store().dialog?.lines.join(" ") ?? "") && !store().battleRequest, `${region} : arène 1 fermée avant rival + team`);
    flushDialogs();
    goTo(depart);
  }

  // 2. Rival (étape 1) au village, puis sbire de la team sur sa route
  check(ids().includes("rival") && rivalNext() === 1, `${region} : rival disponible au village de départ`);
  check(fight("rival") === "win", `${region} : rival étape 1 battu`);
  goTo(gruntRoute.id, gruntRoute.de);
  check(ids().includes("grunt"), `${region} : sbire de ${reg.team.nom} sur la route`);
  check(fight("grunt") === "win" && !ids().includes("grunt"), `${region} : sbire battu`);
  // Dresseurs de cette route : chacun combat une fois puis s'efface
  for (let i = 0; i < gruntRoute.dresseurs; i++) {
    const before = ids().filter((x) => x === "trainer").length;
    check(fight("trainer", String(i)) === "win" && ids().filter((x) => x === "trainer").length === before - 1, `${region} : dresseur de route ${i + 1} battu et effacé`);
  }

  // 3. Huit arènes dans huit villes, avec admins (sur leurs routes) et rival (étape 2 après 4 badges)
  for (const gym of gyms) {
    goTo(townOfGym(gym.id)!);
    check(fight("champion") === "win" && store().badges.includes(gym.badge), `${region} : badge ${gym.nomBadge} gagné à ${gym.lieu}`);
    const count = gyms.filter((g) => store().badges.includes(g.badge)).length;
    for (const a of camp.admins) {
      if (count >= a.apresBadges && !store().flags[`admin_${a.id}`]) {
        const route = map.routes.find((r) => r.admin === a.id)!;
        goTo(route.id, route.de);
        check(ids().includes("admin") && nextAdmin()?.id === a.id, `${region} : admin ${a.nom} apparaît sur ${route.nom}`);
        check(fight("admin") === "win" && !!store().flags[`admin_${a.id}`], `${region} : admin ${a.nom} battu`);
      }
    }
    if (count === 4) {
      goTo(depart);
      check(rivalNext() === 2, `${region} : rival étape 2 après 4 badges`);
      check(fight("rival") === "win", `${region} : rival étape 2 battu`);
    }
  }
  goTo(depart);
  check(rivalNext() === 3, `${region} : rival étape 3 après 8 badges`);
  check(fight("rival") === "win" && rivalNext() === 0, `${region} : rival étape 3 battu`);

  // 4. Chef de team, dans son repaire
  check(!ligueReady(region), `${region} : Ligue fermée avant le chef de team`);
  goTo(map.hideouts[0].loc);
  check(ids().includes("champion"), `${region} : ${reg.team.chef} attend dans ${map.hideouts[0].nom}`);
  check(fight("champion") === "win" && !!store().flags[reg.team.flagChef], `${region} : chef ${reg.team.chef} battu`);
  if (reg.traversee) check(travelStatus(reg.traversee.vers).open, `${region} : traversée vers ${reg.traversee.vers} ouverte`);

  // 5. Ligue, au sommet : 4 membres puis le champion ; chaque victoire de membre soigne l'équipe
  goTo(map.towns.find((t) => t.ligue)!.id);
  check(ligueReady(region) && ids().includes("league"), `${region} : la Ligue est ouverte`);
  const total = camp.ligue.membres.length + 1;
  let guard = 0;
  let steps = 0;
  while (!store().flags[`ligue_${region}`] && guard++ < 30) {
    const res = fightOnce("league");
    if (res === "win") steps++;
    check(res === "win" || res === "lose", `${region} : Ligue — combat valide (résultat : ${res})`);
    if (res === "lose") goTo(map.towns.find((t) => t.ligue)!.id);
  }
  check(steps >= total, `${region} : Ligue — Conseil de ${total - 1} + champion enchaînés (${steps} victoires)`);
  check(!!store().flags[`ligue_${region}`], `${region} : ${camp.ligue.nom} remportée`);

  // 6. Trois légendaires du continent, dans l'ordre du scénario, au sanctuaire
  for (const lg of camp.legendaires) catchLegend(region, lg.id);
  check(currentLegend() === undefined && !ids().includes("legend"), `${region} : plus aucun légendaire à capturer`);
}

/* --- Parcours --------------------------------------------------------------------- */
store().newGame("Kofi", "kofi");
interact("prof");
flushDialogs();
store().chooseStarter("flambaobab");
store().setPhase("overworld");
// Équipe complète de 6 créatures de types variés, comme un vrai joueur en fin de parcours
const ofType = (t: string) => (Object.values(SPECIES).filter((s) => s.types.includes(t) && !s.legendary).sort((a, b) => b.stage - a.stage)[0] ?? Object.values(SPECIES)[0]).id;
useGame.setState({ party: [...store().party, ...["eau", "plante", "sol", "glace", "psy"].map((t) => createCreature(ofType(t), 100))] });
store().setTeamLevel(100);

for (let i = 0; i < WORLD.ordre.length; i++) {
  const region = WORLD.ordre[i];
  if (i > 0) {
    check(travelStatus(region).open, `traversée vers ${region} ouverte`);
    store().travel(region);
    store().setTeamLevel(100);
    check(store().region === region && store().location === arrivalOf(region), `arrivée en ${region} au port prévu`);
  }
  playRegion(region);
}

check(!!store().flags.jeuTermine, "épilogue : jeuTermine après la Ligue d'Euroterra");
check(store().badges.length === 32, `32 badges obtenus (${store().badges.length})`);
const legendIds = WORLD.ordre.flatMap((r) => CAMPAIGN.regions[r].legendaires.map((l) => l.id));
check(legendIds.length === 12 && legendIds.every((id) => store().caught.includes(id)), "les 12 légendaires sont capturés");

if (errors.length) {
  console.error("CAMPAIGN ÉCHEC\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("CAMPAIGN OK");
