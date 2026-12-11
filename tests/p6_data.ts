// Test données (headless) : npx tsx tests/p6_data.ts → "DATA OK"
// Verrouille les exigences de la revue : vivant étoffé par région, équipes d'arènes nommées,
// 24 balls régionales, capacités signatures apprises par les légendaires, évolutions valides.
import { gymsOf, ITEMS, MOVES, SPECIES, WORLD } from "../src/game/data";
import { movesAtLevel } from "../src/game/engine";
import campaignJson from "../data/campaign.json";

const errors: string[] = [];
const check = (c: boolean, m: string) => !c && errors.push(m);

const all = Object.values(SPECIES);
const byRegion: Record<string, number> = {};
for (const s of all) byRegion[s.region] = (byRegion[s.region] ?? 0) + 1;

/* 1. Vivant par région : Afikala reste la région la plus riche, les autres ≥ 30 espèces */
check((byRegion.afikala ?? 0) >= 40, `Afikala ≥ 40 espèces (${byRegion.afikala})`);
for (const r of WORLD.ordre) {
  if (r === "afikala") continue;
  check((byRegion[r] ?? 0) >= 30, `${r} ≥ 30 espèces (${byRegion[r]})`);
  const legendary = all.filter((s) => s.region === r && s.legendary).length;
  check(legendary === 3, `${r} : 3 légendaires (${legendary})`);
}

/* 2. Les 32 arènes mènent des créatures nommées, existantes et du bon type */
let auto = 0;
let named = 0;
for (const id of WORLD.ordre) {
  for (const g of gymsOf(id)) {
    check(g.equipe.length >= 2, `${g.id} : au moins 2 créatures`);
    g.equipe.forEach((e, i) => {
      if (e.espece.startsWith("auto:")) auto++;
      else named++;
      const sp = SPECIES[e.espece];
      check(!!sp, `${g.id} : espèce inconnue ${e.espece}`);
      if (!sp) return;
      check(!sp.legendary, `${g.id} : pas de légendaire en équipe d'arène`);
      if (i === 0) check(sp.types.some((t) => g.typeSpecialise.includes(t)), `${g.id} : le premier porte le type ${g.typeSpecialise.join("/")} (reçu ${sp.types.join("/")})`);
      check(e.niveau > 0 && e.niveau <= 100, `${g.id} : niveau ${e.niveau} valide`);
    });
  }
}
check(auto === 0 && named >= 89, `équipes entièrement nommées (auto=${auto}, nommées=${named})`);

/* 3. Balls régionales : 24 comme dans le master (6 × 4 régions) */
const balls = Object.values(ITEMS).filter((i) => i.categorie === "ball");
check(balls.length === 24, `24 balls régionales (${balls.length})`);
const byBall: Record<string, number> = {};
for (const b of balls) byBall[b.region ?? "?"] = (byBall[b.region ?? "?"] ?? 0) + 1;
for (const r of WORLD.ordre) check(byBall[r] >= 5, `${r} : ≥ 5 balls (${byBall[r]})`);

/* 4. Les 12 légendaires apprennent leur capacité signature */
const signatures = Object.values(MOVES).filter((m) => m.signature);
check(signatures.length === 12, `12 capacités signature (${signatures.length})`);
const legendaries = all.filter((s) => s.legendary);
check(legendaries.length === 12, `12 légendaires (${legendaries.length})`);
for (const sp of legendaries) {
  const known = movesAtLevel(sp.id, 60);
  const sig = signatures.find((m) => m.types.every((x) => sp.types.includes(x)));
  check(!!sig && known.includes(sig.id), `${sp.id} apprend ${sig?.id ?? "sa signature"} (appris : ${known.join(", ")})`);
}

/* 5. Chaînes d'évolution valides et compagnons régionaux inclus */
for (const sp of all) {
  if (sp.evolve) check(!!SPECIES[sp.evolve.to], `${sp.id} évolue vers ${sp.evolve.to} inconnu`);
}
const camp = campaignJson as unknown as { regions: Record<string, { rivaux: unknown[]; ligue: { membres: unknown[] } }> };
for (const r of WORLD.ordre) {
  const c = camp.regions[r];
  if (r !== "afikala") check((c.rivaux ?? []).length === 2, `${r} : 2 rivaux`);
  check(c.ligue.membres.length === 4, `${r} : 4 membres de Ligue`);
}

if (errors.length) {
  console.error("DATA ÉCHEC\n- " + errors.slice(0, 20).join("\n- "));
  process.exit(1);
}
console.log("DATA OK");
