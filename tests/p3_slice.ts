// Test P3 (headless) : npx tsx tests/p3_slice.ts  → "AFIKALA_SLICE OK"
// Scénario scripté : village → professeur → starter → rival → Team Poussière → Bayo → badge Rythme → Masqu'Éveil.
import { interact, npcList, nextGym, travelStatus } from "../src/game/story";
import { gymsOf, WORLD } from "../src/game/data";
import { autoBattle, endBattle, flushDialogs, goTo, store } from "./helpers";

const errors: string[] = [];
const check = (c: boolean, m: string) => !c && errors.push(m);
const ids = () => npcList().map((n) => n.id);

store().newGame("Kofi", "kofi");
check(!ids().includes("rival") && !ids().includes("grunt"), "rival et sbire absents avant le starter");

// Bayo (Cité Djembé) refuse tant que le scénario n'est pas avancé
goTo("afi_cite_djembe", "afi_r_soleilna__cite_djembe");
interact("champion");
check(/Pas si vite/.test(store().dialog?.lines.join(" ") ?? ""), "Bayo refuse sans starter / rival / Team Poussière");
flushDialogs();
check(store().phase === "overworld" && !store().battleRequest, "aucun combat lancé");
goTo("afi_soleilna");

// Professeur Baobara → choix du starter (Flambaobab)
interact("prof");
flushDialogs();
check(store().phase === "starter", "le professeur ouvre le choix des 3 starters");
check(WORLD.regions.afikala.starters.join() === "flambaobab,cameleolia,hippotide", "les 3 starters d'Afikala");
store().chooseStarter("flambaobab");
store().setPhase("overworld");
store().setTeamLevel(24); // accélère le test : les niveaux de scénario sont couverts par les tests de combat
check(ids().includes("rival"), "le rival apparaît après le starter");

// Rival (Amina) : starter contre-type
interact("rival");
flushDialogs();
check(store().phase === "transition" && store().battleRequest?.kind === "trainer", "duel du rival lancé");
check(store().battleRequest?.enemyParty[0].speciesId === "hippotide", "le rival choisit le starter Eau contre un Flambaobab");
let core = autoBattle();
endBattle(core);
check(core.result === "win" && store().flags.rivalIntro === true, "rival battu → flag rivalIntro");
flushDialogs();

// Première rencontre avec la Team Poussière : sur la route Village Soleilna → Cité Djembé
goTo("afi_r_soleilna__cite_djembe", "afi_soleilna");
check(ids().includes("grunt"), "le sbire de la Team Poussière bloque la route");
interact("grunt");
flushDialogs();
check(store().battleRequest?.trainerName?.includes("Poussière") === true, "combat contre la Team Poussière");
core = autoBattle();
endBattle(core);
flushDialogs();
check(core.result === "win" && store().flags.poussiereVue === true && !ids().includes("grunt"), "Team Poussière battue → route libre");

// Arène 1 : Bayo (Normal/Sonore), dans SA ville : Cité Djembé
goTo("afi_cite_djembe", "afi_r_soleilna__cite_djembe");
const bayo = nextGym("afikala", store().badges)!;
check(bayo.champion === "BAYO" && bayo.typeSpecialise.join() === "normal,sonore" && bayo.nomBadge === "Rythme", "arène 1 = Bayo, badge Rythme");
interact("champion");
flushDialogs();
check(store().battleRequest?.trainerName === "BAYO" && store().battleRequest?.stadium === true, "combat d'arène lancé");
check(store().battleRequest?.enemyParty.map((c) => c.speciesId).join() === "rattamba,girafonie", "équipe de Bayo : Rattamba, Girafonie");
core = autoBattle();
endBattle(core);
flushDialogs();
check(core.result === "win" && store().badges.includes("badge_rythme"), "badge Rythme obtenu");
check(nextGym("afikala", store().badges)?.champion === "NALA", "le portail propose ensuite Nala (arène 2)");

// Masqu'Éveil débloqué par la professeure, au village de départ
goTo("afi_soleilna");
check(!store().inventory.masque_ancestral, "pas de masque avant le badge");
interact("prof");
flushDialogs();
check(store().inventory.masque_ancestral === 1 && store().party[0].held === "masque_ancestral" && store().flags.masqueRecu === true, "Masque Ancestral reçu et tenu : Masqu'Éveil débloqué");

// Carte mondiale : quatre continents, trois verrouillés avec leur condition
const locked = (["ameritopia", "ashikawa", "euroterra"] as const).map((r) => travelStatus(r));
check(locked.every((l) => !l.open && l.reason.length > 0), "trois régions verrouillées avec leur condition");
check(WORLD.ordre.length === 4, "quatre continents");

// 32 arènes : champion, type, équipe, badge, salle
let gymCount = 0;
for (const r of WORLD.ordre) for (const g of gymsOf(r)) {
  gymCount++;
  check(!!g.champion && g.typeSpecialise.length > 0 && g.equipe.length >= 2 && !!g.badge && !!g.salle, `arène incomplète ${g.id}`);
}
check(gymCount === 32, "32 arènes");

if (errors.length) {
  console.error("AFIKALA_SLICE ÉCHEC\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("AFIKALA_SLICE OK");
