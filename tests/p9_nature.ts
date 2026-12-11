// NATURE-01 (headless) : npx tsx tests/p9_nature.ts → "NATURE OK"
// Vérifie les règles de crédibilité du monde sans moteur physique : collisions circulaires (arbres, rochers, bâtiments, PNJ),
// végétation hors sentiers / portes / bâtiments, disposition stable, eau infranchissable, portes de village qui ne changent
// jamais de région, traversées déclenchées au panneau de rive uniquement.
import { SPECIES, WORLD } from "../src/game/data";
import { applyLocation, arrivalOf, LOCS, MAPS, departOf, getLoc } from "../src/game/locations";
import { interact, npcList, travelStatus, type NpcKind } from "../src/game/story";
import { CAMP, GATE, INTERACT_RANGE, LAB_POS, NPC_POS, WATER_LEVEL, getScene, getWorldData, heightAt, isWalkable, pathDistance, resolveCollisions } from "../src/game/world";
import type { RegionId } from "../src/game/types";
import { flushDialogs, goTo, store } from "./helpers";

const errors: string[] = [];
const check = (c: boolean, m: string) => !c && errors.push(m);
const PLAYER_R = 0.38; // rayon du joueur (World.tsx)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fonction de hachage de la disposition d'une scène : sert à contrôler la stabilité (graine stable). */
const layoutHash = () => {
  const w = getWorldData();
  let h = 0;
  for (let i = 0; i < w.treeCount * 7; i++) h = (h * 31 + Math.round(w.trees[i] * 1000)) | 0;
  for (let i = 0; i < w.rockCount * 7; i++) h = (h * 31 + Math.round(w.rocks[i] * 1000)) | 0;
  return `${w.treeCount}/${w.rockCount}/${h}`;
};

/** Marche vers un obstacle comme le fait le joueur (poussée circulaire) et renvoie la distance finale à son centre. */
function walkInto(tx: number, tz: number, angle: number) {
  let x = tx + Math.cos(angle) * 4;
  let z = tz + Math.sin(angle) * 4;
  for (let i = 0; i < 160; i++) {
    const dx = tx - x;
    const dz = tz - z;
    const d = Math.hypot(dx, dz) || 1;
    const step = Math.min(0.07, d);
    const nx = x + (dx / d) * step;
    const nz = z + (dz / d) * step;
    const c = resolveCollisions(nx, nz, PLAYER_R);
    if (!isWalkable(c.x, c.z)) break;
    x = c.x;
    z = c.z;
  }
  return Math.hypot(tx - x, tz - z);
}

let scenes = 0;
let obstaclesWalked = 0;
let treeTotal = 0;
let rockTotal = 0;
let minTrunk = Infinity;
for (const [id, loc] of LOCS) {
  applyLocation(id);
  scenes++;
  const w = getWorldData();
  const F = getScene().features;
  const cols = w.colliders;
  const cover = (x: number, z: number, rmin: number) => cols.some((c) => Math.abs(c.x - x) < 0.01 && Math.abs(c.z - z) < 0.01 && c.r >= rmin);
  const at = (arr: Float32Array, i: number) => ({ x: arr[i * 7], z: arr[i * 7 + 2], s: arr[i * 7 + 3] });

  // 1. Chaque arbre et chaque rocher bloque (rayon minimal conseillé : 0,22 tronc, 0,3 rocher)
  const obstacles: Array<{ x: number; z: number; r: number; kind: string }> = [];
  for (let i = 0; i < w.treeCount; i++) {
    const t = at(w.trees, i);
    const r = 0.42 * t.s;
    treeTotal++;
    minTrunk = Math.min(minTrunk, r);
    if (!cover(t.x, t.z, 0.22)) check(false, `${id} : arbre ${i} sans collision`);
    obstacles.push({ x: t.x, z: t.z, r, kind: "arbre" });
  }
  for (let i = 0; i < w.rockCount; i++) {
    const t = at(w.rocks, i);
    rockTotal++;
    if (!cover(t.x, t.z, 0.3)) check(false, `${id} : rocher ${i} sans collision`);
    obstacles.push({ x: t.x, z: t.z, r: 0.75 * t.s, kind: "rocher" });
  }

  // 2. Le joueur est réellement arrêté (échantillon réparti, angle déterministe)
  const stepN = Math.max(1, Math.floor(obstacles.length / 14));
  for (let k = 0; k < obstacles.length; k += stepN) {
    const o = obstacles[k];
    const dist = walkInto(o.x, o.z, (k * 2.399) % (Math.PI * 2));
    obstaclesWalked++;
    // tolérance : un amas peut repousser dans un voisin ; on exige de ne jamais atteindre le centre de l'obstacle
    check(dist >= Math.max(0.2, o.r * 0.8), `${id} : le joueur traverse ${o.kind} #${k} (distance finale ${dist.toFixed(2)} < ${o.r.toFixed(2)})`);
  }

  // 3. Aucune végétation sur le sentier, devant une sortie, dans l'emprise d'un bâtiment
  const buildings: Array<{ x: number; z: number; r: number; nom: string }> = [];
  if (F.lab) buildings.push({ x: LAB_POS.x, z: LAB_POS.z, r: 3.6, nom: "laboratoire" });
  if (F.camp) buildings.push({ x: -5, z: -9.5, r: 2.6, nom: "tente" }, { x: CAMP.x, z: CAMP.z, r: 0.9, nom: "feu de camp" });
  if (F.gate) buildings.push({ x: GATE.x - 4.6, z: GATE.z, r: 0.9, nom: "pilier" }, { x: GATE.x + 4.6, z: GATE.z, r: 0.9, nom: "pilier" });
  for (const o of obstacles) {
    check(pathDistance(o.x, o.z) >= 2.0, `${id} : ${o.kind} sur le sentier (à ${pathDistance(o.x, o.z).toFixed(2)} m)`);
    for (const e of loc.exits) check(Math.hypot(o.x - e.pos.x, o.z - e.pos.z) >= 1.5 + o.r, `${id} : ${o.kind} devant la sortie ${e.to}`);
    for (const b of buildings) check(Math.hypot(o.x - b.x, o.z - b.z) >= b.r + o.r * 0.9, `${id} : ${o.kind} dans l'emprise de ${b.nom}`);
  }

  // 3b. Herbes et fleurs : traversables, mais absentes des sentiers et de l'emprise des bâtiments
  {
    let onPath = 0;
    let onBuilding = 0;
    const flat = (arr: Float32Array, n: number, stride: number) => {
      for (let i = 0; i < n; i++) {
        const x = arr[i * stride];
        const z = arr[i * stride + 2];
        if (pathDistance(x, z) < 1.4) onPath++;
        if (buildings.some((b) => b.nom !== 'feu de camp' && Math.hypot(x - b.x, z - b.z) < b.r * 0.9)) onBuilding++;
      }
    };
    flat(w.flowers, w.flowerCount, 5);
    flat(w.grass, w.grassCount, 6);
    check(onPath === 0, `${id} : ${onPath} herbes/fleurs sur le sentier`);
    check(onBuilding === 0, `${id} : ${onBuilding} herbes/fleurs dans l'emprise d'un bâtiment`);
  }

  // 4. Aucune végétation dans l'eau, et l'eau est infranchissable
  for (const o of obstacles) check(heightAt(o.x, o.z) > WATER_LEVEL + 0.3, `${id} : ${o.kind} dans l'eau`);
  let wet = 0;
  for (let gx = -70; gx <= 70; gx += 7) {
    for (let gz = -70; gz <= 70; gz += 7) {
      if (heightAt(gx, gz) <= WATER_LEVEL + 0.08) {
        wet++;
        check(!isWalkable(gx, gz), `${id} : on peut marcher dans l'eau en (${gx},${gz})`);
      }
    }
  }
  void wet;

  // 5. Disposition stable : même graine, même scène → mêmes arbres après un détour par une autre scène
  const first = layoutHash();
  applyLocation(departOf(loc.region === "afikala" ? "ameritopia" : "afikala"));
  getWorldData();
  applyLocation(id);
  check(layoutHash() === first, `${id} : la disposition des arbres change entre deux visites`);
}
check(scenes >= 80, `≥ 80 scènes contrôlées (${scenes})`);
check(minTrunk >= 0.22, `rayon de tronc minimal ≥ 0,22 (${minTrunk.toFixed(2)})`);
check(treeTotal > 5000 && rockTotal > 1000, `volumes contrôlés : ${treeTotal} arbres, ${rockTotal} rochers`);

/* Relief : le sol n'est pas plat (la revue le croyait) */
applyLocation("afi_r_soleilna__cite_djembe");
{
  let lo = Infinity;
  let hi = -Infinity;
  for (let x = -60; x <= 60; x += 4) for (let z = -60; z <= 60; z += 4) { const h = heightAt(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  check(hi - lo > 3, `relief présent sur une route (écart ${(hi - lo).toFixed(1)} m)`);
}

/* PNJ : chaque PNJ de village bloque (r ≥ 0,45) et les personnages ne se chevauchent pas */
store().newGame("Testeur", "kofi");
store().chooseStarter("flambaobab");
store().setSandbox(true);
goTo(departOf("afikala"));
{
  const w = getWorldData();
  for (const n of npcList()) {
    const c = w.colliders.find((k) => Math.abs(k.x - n.pos.x) < 0.01 && Math.abs(k.z - n.pos.z) < 0.01);
    check(!!c && c.r >= 0.45, `PNJ « ${n.name} » : collision r ≥ 0,45 (${c?.r ?? 'aucune'})`);
    // on s'arrête devant (collision + joueur) puis on agit : la portée E doit donc dépasser ce rayon, sinon l'interaction serait inatteignable
    check(!!c && c.r + PLAYER_R + 0.5 < INTERACT_RANGE, `PNJ « ${n.name} » : portée E (${INTERACT_RANGE}) > collision + joueur (${((c?.r ?? 0) + PLAYER_R).toFixed(2)})`);
  }
  const list = npcList();
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) check(Math.hypot(list[i].pos.x - list[j].pos.x, list[i].pos.z - list[j].pos.z) >= 0.9, `PNJ « ${list[i].name} » / « ${list[j].name} » se chevauchent`);
}

/* Portes de village : aucune interaction de PNJ ne change de région ni de scène */
{
  const KINDS: NpcKind[] = ["nurse", "vendor", "prof", "rival", "grunt", "champion", "admin", "league", "legend", "trainer"];
  for (const region of WORLD.ordre as RegionId[]) {
    store().travel(region);
    store().setSandbox(true);
    for (const t of MAPS[region].towns) {
      goTo(t.id);
      const before = { region: store().region, loc: store().location };
      for (const n of npcList()) {
        if (!KINDS.includes(n.id)) continue;
        store().healAll();
        interact(n.id, n.ref);
        flushDialogs();
        if (store().battleRequest) store().setPhase("overworld"), (store().battleRequest = null);
        store().closePuzzle();
        check(store().region === before.region && store().location === before.loc, `${t.id} : « ${n.name} » (${n.id}) a déplacé le joueur (${before.region}/${before.loc} → ${store().region}/${store().location})`);
        if (store().phase !== "overworld") store().setPhase("overworld");
      }
    }
  }
}

/* Traversées : panneau de rive, condition, déplacement différé (fondu) */
store().newGame("Testeur", "kofi");
store().chooseStarter("flambaobab");
const SIGNS: Array<{ town: string; region: RegionId; to: RegionId }> = [
  { town: "afi_cap_esperance", region: "afikala", to: "ameritopia" },
  { town: "ame_port_maritimo", region: "ameritopia", to: "ashikawa" },
  { town: "ash_steppe_vent", region: "ashikawa", to: "euroterra" },
];
for (const s of SIGNS) {
  // partie neuve à chaque panneau : le mode bac à sable débloque toutes les régions de façon permanente
  store().newGame("Testeur", "kofi");
  store().chooseStarter("flambaobab");
  store().travel(s.region);
  goTo(s.town);
  const sign = npcList().find((n) => n.id === 'crossing');
  check(!!sign, `${s.town} : un panneau de traversée est présent`);
  check(isWalkable(NPC_POS.crossing.x, NPC_POS.crossing.z), `${s.town} : le panneau repose sur un sol praticable`);
  check(Math.hypot(NPC_POS.crossing.x - NPC_POS.nurse.x, NPC_POS.crossing.z - NPC_POS.nurse.z) > 1.5, `${s.town} : le panneau ne chevauche pas l'infirmière`);
  if (!sign) continue;
  // verrouillée : message de condition, aucun déplacement
  interact('crossing');
  check(/badge/i.test(store().dialog?.lines.join(' ') ?? ''), `${s.town} : message de condition (badges + chef)`);
  flushDialogs();
  check(store().region === s.region && !store().fade, `${s.town} : traversée refusée tant que la condition échoue`);
  // la carte reste verrouillée aussi
  check(!travelStatus(s.to).open, `${s.town} : la carte garde la traversée verrouillée`);
  // condition remplie : fondu, PUIS arrivée au marqueur (jamais instantané)
  store().setSandbox(true);
  interact('crossing');
  check(/voie est ouverte/i.test(store().dialog?.lines.join(' ') ?? ''), `${s.town} : message d'embarquement`);
  flushDialogs();
  check(store().region === s.region, `${s.town} : pas de téléport instantané (région inchangée au premier instant)`);
  check(store().fade, `${s.town} : fondu au noir enclenché`);
  await sleep(900);
  check(store().region === s.to && store().location === arrivalOf(s.to) && !store().fade, `${s.town} : arrivée à ${arrivalOf(s.to)} puis fondu retiré (région ${store().region}, fondu ${store().fade})`);
}

if (errors.length) {
  console.error(`NATURE ÉCHEC (${errors.length})\n- ` + errors.slice(0, 30).join("\n- "));
  process.exit(1);
}
console.log(`NATURE OK — ${scenes} scènes, ${treeTotal} arbres et ${rockTotal} rochers bloquants, ${obstaclesWalked} marches vers un obstacle, 0 porte de village qui téléporte`);
void SPECIES;
void getLoc;
