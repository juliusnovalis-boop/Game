// Test P4-WORLD (headless) : npx tsx tests/p7_world.ts → "WORLDLAYOUT OK"
// Vérifie le PLACEMENT : lieux conformes au document source, silhouettes, villes, routes, centres, arènes
// posées chacune dans leur ville, graphe connexe de sorties réciproques, sol praticable partout.
import fs from "node:fs";
import { gymsOf, SPECIES, WORLD } from "../src/game/data";
import { applyLocation, arrivalOf, departOf, getLoc, LOCS, locationsOf, MAPS, townOfGym, type Loc } from "../src/game/locations";
import { npcList } from "../src/game/story";
import { getScene, isWalkable, NPC_POS, PLAYER_START, trainerPos } from "../src/game/world";
import type { RegionId } from "../src/game/types";
import { store } from "./helpers";

const errors: string[] = [];
const check = (c: boolean, m: string) => !c && errors.push(m);

/* 1. Les 32 lieux d'arènes, lus directement dans le document source */
const doc = fs.readFileSync("spec/Cartes_regions_Pokemon_modifiees.txt", "utf8");
const headings = [...doc.matchAll(/^#+ Arène (\d) – (.+)$/gm)].map((m) => m[2].trim());
check(headings.length === 32, `32 arènes dans le document (${headings.length})`);

const inPoly = (pt: [number, number], poly: number[][]) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > pt[1] !== zj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};

WORLD.ordre.forEach((region: RegionId, ri) => {
  const m = MAPS[region];
  const gyms = gymsOf(region);

  /* 2. Conformité des noms de lieux et un bâtiment d'arène par ville */
  gyms.forEach((g, i) => {
    const expected = headings[ri * 8 + i];
    check(g.lieu.toUpperCase() === expected, `${g.id} : lieu « ${g.lieu} » ≠ document « ${expected} »`);
    const arena = m.arenas.find((a) => a.gymId === g.id);
    check(!!arena && Number.isFinite(arena.pos.x) && Number.isFinite(arena.pos.z), `${g.id} : arène posée sur la carte`);
    const town = m.towns.find((t) => t.id === arena?.town);
    check(!!town && town.gymId === g.id && town.nom.toUpperCase() === expected, `${g.id} : ville « ${town?.nom} » conforme au document`);
    check(!!arena?.batiment && !!arena.sallePuzzle, `${g.id} : bâtiment et salle d'énigme décrits`);
    check(townOfGym(g.id) === town?.id, `${g.id} : townOfGym`);
    check(!g.equipe.some((e) => e.espece.startsWith("auto:")), `${g.id} : aucune équipe auto:`);
  });
  check(m.arenas.length === 8 && new Set(m.arenas.map((a) => a.town)).size === 8, `${region} : 8 arènes dans 8 villes distinctes (ancres uniques)`);

  /* 3. Volumes et silhouette */
  check(m.centers.length >= 3, `${region} : ≥ 3 centres (${m.centers.length})`);
  check(m.routes.length >= 6, `${region} : ≥ 6 routes (${m.routes.length})`);
  check(m.meta.silhouette.length >= 30, `${region} : silhouette ≥ 30 points (${m.meta.silhouette.length})`);
  check(m.towns.length >= 10, `${region} : ≥ 10 lieux`);
  const rings = [m.meta.silhouette, ...m.meta.islands];
  for (const t of [...m.towns]) {
    check(rings.some((r) => inPoly([t.pos.x, t.pos.z], r)), `${region} : « ${t.nom} » est à l'intérieur du continent`);
  }
  check(m.hideouts.length >= 1 && !!m.sanctuary.loc, `${region} : repaire et sanctuaire`);

  /* 4. Routes : tables de rencontres valides */
  for (const r of m.routes) {
    check(!!m.towns.find((t) => t.id === r.de) && !!m.towns.find((t) => t.id === r.vers), `${r.id} : relie deux villes existantes`);
    check(r.rencontres.length >= 3 && r.rencontres.every(([id]) => !!SPECIES[id] && !SPECIES[id].legendary), `${r.id} : rencontres valides`);
    check(r.niveau[0] >= 2 && r.niveau[0] <= r.niveau[1] && r.niveau[1] <= 100, `${r.id} : niveaux ${r.niveau.join("-")}`);
    check(r.dresseurs >= 1, `${r.id} : dresseurs`);
  }
  check(m.routes.some((r) => r.grunt), `${region} : une route porte le sbire de la team`);
  for (const a of WORLD.regions[region].team.admins.slice(0, 2)) {
    check(m.routes.some((r) => r.admin === a.toLowerCase()), `${region} : admin ${a} posé sur une route`);
  }

  /* 5. Graphe : sorties réciproques et connexité depuis le départ */
  const locs = locationsOf(region);
  for (const l of locs) {
    check(l.exits.length >= 1, `${l.id} : au moins une sortie`);
    for (const e of l.exits) check(!!getLoc(e.to)?.exits.some((b) => b.to === l.id), `${l.id} → ${e.to} : sortie réciproque`);
    const sorted = [...l.exits].map((e) => e.angle).sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) check(sorted[i] - sorted[i - 1] > 0.5, `${l.id} : sorties suffisamment espacées`);
  }
  const seen = new Set<string>([departOf(region)]);
  const queue = [departOf(region)];
  while (queue.length) for (const e of getLoc(queue.shift()!)!.exits) if (!seen.has(e.to)) (seen.add(e.to), queue.push(e.to));
  check(seen.size === locs.length, `${region} : graphe connexe (${seen.size}/${locs.length} lieux atteints)`);
  check(seen.has(arrivalOf(region)), `${region} : port d'arrivée relié au reste de la région`);

  /* 6. Sol praticable dans CHAQUE scène : sorties, arrivées, PNJ, route */
  for (const l of locs) {
    applyLocation(l.id);
    const F = getScene().features;
    const solid = (what: string, p: { x: number; z: number }) => check(isWalkable(p.x, p.z), `${l.id} : ${what} sur sol praticable`);
    for (const e of l.exits) {
      solid(`sortie → ${e.to}`, e.pos);
      solid(`arrivée depuis ${e.to}`, e.arrive);
    }
    if (l.town) solid("départ du joueur", PLAYER_START);
    if (F.camp) (solid("infirmière", NPC_POS.nurse), solid("marchand", NPC_POS.vendor));
    if (F.lab) solid("professeur", NPC_POS.prof);
    if (F.gate) (solid("champion", NPC_POS.champion), solid("Conseil", NPC_POS.league));
    if (l.kind === "sanctuary") solid("légendaire", NPC_POS.legend);
    if (l.kind === "route" || l.town?.depart) (solid("rival/sbire", NPC_POS.grunt), solid("admin", NPC_POS.admin));
    if (l.route) for (let i = 0; i < l.route.dresseurs; i++) solid(`dresseur ${i}`, trainerPos(i));
  }
});

/* 7. Les PNJ de chaque lieu : un champion DIFFÉRENT par ville d'arène, chef au repaire, Ligue au sommet */
store().newGame("Testeur", "kofi");
store().chooseStarter("flambaobab");
store().setSandbox(true);
for (const region of WORLD.ordre) {
  const names = new Set<string>();
  for (const g of gymsOf(region)) {
    store().goTo(townOfGym(g.id)!);
    const champ = npcList().filter((n) => n.id === "champion");
    check(champ.length === 1 && champ[0].name === g.champion, `${g.id} : « ${g.champion} » est le champion de ${g.lieu}`);
    names.add(champ[0]?.name ?? "");
  }
  check(names.size === 8, `${region} : 8 champions distincts (${names.size})`);
  const m = MAPS[region];
  store().goTo(m.hideouts[0].loc);
  check(npcList().some((n) => n.id === "champion" && n.name === WORLD.regions[region].team.chef), `${region} : chef de team dans son repaire`);
  store().goTo(m.towns.find((t) => t.ligue)!.id);
  check(npcList().some((n) => n.id === "league"), `${region} : Conseil de la Ligue au sommet`);
  store().goTo(m.sanctuary.loc);
  check(npcList().some((n) => n.id === "legend"), `${region} : légendaire au sanctuaire`);
  store().goTo(departOf(region));
  check(npcList().some((n) => n.id === "prof"), `${region} : professeur au village de départ`);
  check(!npcList().some((n) => n.id === "legend" || n.id === "league"), `${region} : pas de Ligue ni de légendaire au village`);
}

/* 8. Traversées : arrivée au port prévu par le master (§1.4) */
const names: Record<string, string> = { ameritopia: "Port Marítimo", ashikawa: "Île aux Épices", euroterra: "Fjords du Nord" };
for (const [r, nom] of Object.entries(names)) {
  store().travel(r as RegionId);
  check(getLoc(store().location)?.nom === nom && store().region === r, `traversée → ${r} : arrivée à « ${nom} » (${getLoc(store().location)?.nom})`);
}
check(LOCS.size >= 80, `≥ 80 scènes au total (${LOCS.size})`);

if (errors.length) {
  console.error(`WORLDLAYOUT ÉCHEC (${errors.length})\n- ` + errors.slice(0, 25).join("\n- "));
  process.exit(1);
}
console.log(`WORLDLAYOUT OK — ${LOCS.size} scènes, 32 arènes dans 32 villes, 4 silhouettes`);
