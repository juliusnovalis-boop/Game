// Test P1.5 (headless) : npx tsx tests/p15_world.ts  → "WORLD OK"
import { SPECIES, WORLD } from "../src/game/data";
import { CAMP, configureWorld, getWorldData, GATE, heightAt, isWalkable, LAB_POS, mulberry32, NPC_POS, pickSpecies, PLAYER_START, WATER_LEVEL, zoneAt, type Zone } from "../src/game/world";

const errors: string[] = [];
const err = (m: string) => errors.push(m);

for (const id of WORLD.ordre) {
  const reg = WORLD.regions[id];
  configureWorld({ seed: reg.theme.seed, terrain: reg.theme.terrain, niveauBase: reg.niveauBase, rencontres: reg.rencontres });

  // relief : une partie de la carte doit être au-dessus de l'eau
  let walk = 0;
  let total = 0;
  for (let x = -70; x <= 70; x += 2) for (let z = -70; z <= 70; z += 2) {
    if (Math.hypot(x, z) > 70) continue;
    total++;
    if (isWalkable(x, z)) walk++;
  }
  if (walk / total < 0.35) err(`${id} : trop peu de terre (${((walk / total) * 100).toFixed(0)} %)`);

  // accessibilité depuis le départ : porte d'arène, PNJ, laboratoire, centre
  const seen = new Set<string>(["0,2"]);
  const stack: Array<[number, number]> = [[PLAYER_START.x, PLAYER_START.z]];
  while (stack.length) {
    const [x, z] = stack.pop()!;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      const k = `${nx},${nz}`;
      if (seen.has(k) || !isWalkable(nx, nz)) continue;
      seen.add(k);
      stack.push([nx, nz]);
    }
  }
  const reach = (x: number, z: number) => seen.has(`${Math.round(x)},${Math.round(z)}`) || [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]].some(([dx, dz]) => seen.has(`${Math.round(x) + dx},${Math.round(z) + dz}`));
  const points: Array<[string, { x: number; z: number }]> = [["porte d'arène", { x: GATE.x, z: GATE.z + 3 }], ["champion", NPC_POS.champion], ["rival", NPC_POS.rival], ["sbire", NPC_POS.grunt], ["professeur", NPC_POS.prof], ["infirmière", NPC_POS.nurse], ["marchand", NPC_POS.vendor], ["laboratoire", { x: LAB_POS.x, z: LAB_POS.z + 4.5 }], ["camp", CAMP]];
  for (const [label, p] of points) if (!reach(p.x, p.z)) err(`${id} : ${label} inaccessible depuis le départ`);
  if (heightAt(CAMP.x, CAMP.z) < WATER_LEVEL + 0.5) err(`${id} : camp sous l'eau`);

  // décor : arbres, rochers, herbe, fleurs
  const w = getWorldData();
  if (w.treeCount < 60) err(`${id} : seulement ${w.treeCount} arbres`);
  if (w.grassCount < 8000) err(`${id} : seulement ${w.grassCount} touffes d'herbe`);
  if (w.rockCount < 20) err(`${id} : seulement ${w.rockCount} rochers`);

  // rencontres : chaque zone produit des espèces existantes
  const rnd = mulberry32(5);
  for (const zone of ["plains", "forest", "hills", "shore", "far"] as Zone[]) {
    for (let i = 0; i < 40; i++) {
      const sp = pickSpecies(zone, reg.niveauBase + 5, rnd);
      if (!SPECIES[sp]) err(`${id}/${zone} : espèce inconnue ${sp}`);
    }
  }
  // chaque zone géographique est atteignable
  const zones = new Set<string>();
  for (let x = -70; x <= 70; x += 3) for (let z = -70; z <= 70; z += 3) if (isWalkable(x, z)) zones.add(zoneAt(x, z));
  if (zones.size < 3) err(`${id} : seulement ${zones.size} zones de rencontre`);
  console.log(`${id}: terre ${((walk / total) * 100).toFixed(0)} %, arbres ${w.treeCount}, rochers ${w.rockCount}, herbe ${w.grassCount}, zones ${[...zones].join("/")}`);
}

if (errors.length) {
  console.error("WORLD ÉCHEC\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("WORLD OK");
