// Test P0 (headless) : node tests/p0_types.mjs  → "P0 OK"
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const D = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const load = (f) => JSON.parse(fs.readFileSync(path.join(D, f), "utf8"));
const types = load("types.json");
const chart = load("typechart.generated.json");
const species = load("pokemon.json");
const moves = load("moves.json");
const gyms = load("gyms.json");
const items = load("items.json");
const world = load("world.json");
const errors = [];
const err = (m) => errors.push(m);
const ids = new Set(types.map((t) => t.id));

// 1. Périmètre : 18 génériques + 20 culturels + lumière
const cultural = types.filter((t) => !["generique"].includes(t.region));
if (types.length !== 39) err(`39 types attendus, ${types.length} trouvés`);
if (types.filter((t) => t.region === "generique").length !== 18) err("18 types génériques attendus");
if (cultural.length !== 21) err("20 types culturels + lumière attendus");
for (const r of ["afikala", "ameritopia", "ashikawa", "euroterra"]) if (types.filter((t) => t.region === r).length !== 5) err(`5 types culturels attendus pour ${r}`);

// 2. Validité des références + symétrie fort/faible, résistances, immunités
for (const t of types) {
  const e = t.efficacite;
  for (const k of ["fortContre", "resisteContre", "faibleContre", "immunContre", "peuEfficaceContre", "sansEffetSur"]) for (const x of e[k]) if (!ids.has(x)) err(`${t.id}.${k} référence un type inconnu : ${x}`);
  for (const d of e.fortContre) if (!types.find((x) => x.id === d).efficacite.faibleContre.includes(t.id)) err(`asymétrie : ${t.id} fort contre ${d} mais ${d} non faible contre ${t.id}`);
  for (const a of e.faibleContre) if (!types.find((x) => x.id === a).efficacite.fortContre.includes(t.id)) err(`asymétrie : ${t.id} faible contre ${a} mais ${a} non fort contre ${t.id}`);
  for (const a of e.resisteContre) if (!types.find((x) => x.id === a).efficacite.peuEfficaceContre.includes(t.id)) err(`asymétrie résistance : ${t.id} / ${a}`);
  for (const a of e.immunContre) if (!types.find((x) => x.id === a).efficacite.sansEffetSur.includes(t.id)) err(`asymétrie immunité : ${t.id} / ${a}`);
  // 3. Fourchettes (strictes pour les nouveaux types)
  const isNew = t.region !== "generique";
  if (isNew) {
    if (e.faibleContre.length < 2 || e.faibleContre.length > 5) err(`${t.id} : ${e.faibleContre.length} faiblesses (2 à 5 attendues)`);
    if (e.resisteContre.length < 3 || e.resisteContre.length > 6) err(`${t.id} : ${e.resisteContre.length} résistances (3 à 6 attendues)`);
    if (e.immunContre.length > 1) err(`${t.id} : plus d'une immunité`);
    if (e.fortContre.length < 2) err(`${t.id} : moins de 2 forces`);
  } else {
    if (e.faibleContre.length < 1) err(`${t.id} (générique) sans aucune faiblesse`);
    if (e.immunContre.length > 2) err(`${t.id} (générique) : plus de 2 immunités`);
  }
}
// 4. Cohérence matrice ↔ listes
for (const a of chart.types) for (const d of chart.types) {
  const m = chart.matrix[a][d];
  const ta = types.find((x) => x.id === a).efficacite, td = types.find((x) => x.id === d).efficacite;
  if ((m === 2) !== ta.fortContre.includes(d)) err(`matrice ${a}→${d}`);
  if ((m === 2) !== td.faibleContre.includes(a)) err(`matrice inverse ${a}→${d}`);
}
// 5. Références des données
for (const s of species) {
  if (!s.types.length || s.types.length > 2) err(`${s.id} : 1 à 2 types attendus`);
  for (const t of s.types) if (!ids.has(t)) err(`${s.id} : type inconnu ${t}`);
  for (const ev of s.evolutions) if (!species.find((x) => x.id === ev.vers)) err(`${s.id} : évolution inconnue ${ev.vers}`);
}
for (const m of moves) for (const t of m.types) if (!ids.has(t)) err(`capacité ${m.id} : type inconnu ${t}`);
for (const g of gyms) {
  g.typeSpecialise.forEach((t) => !ids.has(t) && err(`arène ${g.id} : type inconnu ${t}`));
  for (const e of g.equipe) if (!e.espece.startsWith("auto:") && !species.find((x) => x.id === e.espece)) err(`arène ${g.id} : espèce inconnue ${e.espece}`);
  if (g.equipe.length < 2) err(`arène ${g.id} : équipe trop courte`);
}
if (gyms.length !== 32) err(`32 arènes attendues, ${gyms.length}`);
for (const r of Object.keys(world.regions)) {
  const reg = world.regions[r];
  for (const id of [...reg.starters, ...reg.legendaires]) if (!species.find((x) => x.id === id)) err(`${r} : espèce inconnue ${id}`);
  if (gyms.filter((g) => g.region === r).length !== 8) err(`${r} : 8 arènes attendues`);
  for (const zone of Object.values(reg.rencontres)) for (const [id] of zone) if (!species.find((x) => x.id === id)) err(`${r} rencontre inconnue ${id}`);
}
for (const it of items) if (it.categorie === "ball") (it.bonus.types ?? []).forEach((t) => !ids.has(t) && err(`ball ${it.id} : type inconnu ${t}`));
if (items.filter((i) => i.categorie === "ball").length !== 24) err("24 balls régionales attendues");

if (errors.length) {
  console.error("P0 ÉCHEC\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log("TYPES OK");
console.log("P0 OK");
