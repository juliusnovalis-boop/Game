// Test P2 (headless) : npx tsx tests/p2_overworld.ts  → "OVERWORLD OK"
// Parcours : nouvelle partie → village → professeur → starter → centre de soin → sauvegarde → rechargement.
import { interact, npcList, travelStatus } from "../src/game/story";
import { live, useGame } from "../src/game/store";
import { flushDialogs, store } from "./helpers";

const errors: string[] = [];
const check = (c: boolean, m: string) => !c && errors.push(m);

store().newGame("Testeuse", "amina");
check(store().phase === "overworld" && store().party.length === 0, "nouvelle partie : overworld sans compagnon");
check(npcList().map((n) => n.id).join() === "nurse,vendor,prof", `PNJ du village de départ : ${npcList().map((n) => n.id).join()}`);
check(store().accessories.includes("bracelet_dore") && store().equipped.poignet === "bracelet_dore", "accessoire de départ d'Amina équipé");

// La carte est remise à la première interaction au laboratoire et consultable dès l'intro
const ts = travelStatus("ameritopia");
check(!ts.open && ts.reason.includes("8 badges"), "traversée verrouillée avec sa condition affichée");
interact("prof");
flushDialogs();
check(store().phase === "starter" && (store().inventory.carte_continents ?? 0) === 1, "intro : carte remise, choix du starter ouvert");
store().chooseStarter("hippotide");
store().setPhase("overworld");
check(store().party.length === 1 && store().flags.starterChoisi === true, "starter choisi");

// Centre de soin : K.O. puis soin complet
store().party[0].hp = 1;
store().party[0].status = "poison";
interact("nurse");
flushDialogs();
const healed = store().party[0];
check(healed.hp > 1 && !healed.status, "le Centre soigne PV et statut");

// Boutique : achat avec l'argent du joueur
const money = store().money;
check(store().buyItem("potion", 2) && store().money === money - 300 && store().inventory.potion === 5, "achat de 2 potions");
check(!store().buyItem("hyper_potion", 99), "achat refusé faute d'argent");

// Sauvegarde / rechargement (aller-retour JSON, comme le serveur)
live.px = 12.5;
live.pz = -3.25;
store().setFlag("rivalIntro");
const snap = JSON.parse(JSON.stringify(store().snapshot()));
store().newGame("Autre", "kofi");
check(store().party.length === 0 && !store().flags.rivalIntro, "nouvelle partie réinitialise l'état");
check(store().loadSave(snap), "rechargement accepté");
check(store().name === "Testeuse" && store().hero === "amina" && store().party[0].speciesId === "hippotide" && store().flags.rivalIntro === true && store().region === "afikala", "état rechargé");
check(Math.abs(live.px - 12.5) < 1e-9 && Math.abs(live.pz + 3.25) < 1e-9, "position rechargée");
check(!store().loadSave({ ...snap, version: 1 }), "ancienne version refusée");

// Traversée : bac à sable ouvre tout, changement de région
store().setSandbox(true);
check(travelStatus("euroterra").open, "bac à sable : toutes les traversées ouvertes");
store().travel("ashikawa");
check(store().region === "ashikawa", "traversée vers Ashikawa");

if (errors.length) {
  console.error("OVERWORLD ÉCHEC\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("OVERWORLD OK");
