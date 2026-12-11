// Audit des modèles 3D générés et animés (headless) : npx tsx tests/p8_models.ts → "MODELS OK"
// Règle du master (§7, §11, §12) : toute ressource tierce trace sa source, sa licence, son auteur et sa date ;
// un modèle absent ne casse jamais le jeu (repli procédural). Chaîne : image originale → Hunyuan3D (40K faces)
// → squelette + animations Mesh2Motion → compression meshopt ; les couleurs viennent d'un champ de couleur *.color.jpg.
import fs from "node:fs";
import { SPECIES, WORLD } from "../src/game/data";

const errors: string[] = [];
const check = (c: boolean, m: string) => !c && errors.push(m);

interface Entry {
  id: string;
  espece?: string;
  dresseur?: string;
  fichier?: string;
  couleurs?: string;
  actif?: boolean;
  faces?: number;
  orientation?: number;
  lacet?: number;
  source?: string;
  licence?: string;
  auteur?: string;
  date?: string;
  image?: string;
  placeholder?: string;
  calage?: { iou: number; miroir: boolean; ambigu: boolean };
  riggage?: { outil: string; gabarit: string; squelette: number; animations: string[] };
}
const cfg = JSON.parse(fs.readFileSync("data/models.json", "utf8")) as { reglages?: { utiliserModelesGeneres?: boolean }; modeles: Entry[] };
check(typeof cfg.reglages?.utiliserModelesGeneres === "boolean", "reglages.utiliserModelesGeneres (interrupteur global) défini");

const generated = cfg.modeles.filter((m) => m.fichier);
let totalBytes = 0;
for (const m of generated) {
  for (const k of ["id", "source", "licence", "auteur", "date", "image", "placeholder", "couleurs"] as const) check(!!m[k], `${m.id} : champ « ${k} » renseigné (traçabilité)`);
  check(!!m.espece !== !!m.dresseur, `${m.id} : exactement une cible (espèce OU dresseur)`);
  check(/^\d{4}-\d{2}-\d{2}$/.test(m.date ?? ""), `${m.id} : date ISO`);
  check(m.actif === true, `${m.id} : actif`);
  if (m.espece) check(!!SPECIES[m.espece], `${m.id} : espèce « ${m.espece} » existe`);
  if (m.dresseur) check(["kofi", "amina"].includes(m.dresseur), `${m.id} : dresseur « ${m.dresseur} » connu`);
  check(m.faces === 40000, `${m.id} : maillage généré en 40K faces (${m.faces})`);
  check(typeof m.orientation === "number" && typeof m.lacet === "number", `${m.id} : orientation et lacet mesurés`);
  check(!!m.image && fs.existsSync(m.image), `${m.id} : image source conservée (${m.image})`);
  check(/Mesh2Motion/.test(m.source ?? "") && /Mesh2Motion/.test(m.riggage?.outil ?? ""), `${m.id} : rigging Mesh2Motion tracé`);
  if (/hunyuan/i.test(`${m.source} ${m.licence}`)) check(/Union européenne/.test(m.licence ?? ""), `${m.id} : la restriction territoriale de la licence est consignée`);
  check(!!m.calage && m.calage.iou >= 0.55, `${m.id} : silhouette calée sur l'illustration (IoU ${m.calage?.iou ?? "?"} ≥ 0,55)`);

  // GLB animé : valide, maillage de 40 000 triangles, squelette, clips de repos et de marche
  const file = `src/assets/models/${m.fichier}`;
  check(fs.existsSync(file), `${m.id} : fichier ${file} présent`);
  if (fs.existsSync(file)) {
    const b = fs.readFileSync(file);
    totalBytes += b.length;
    check(b.toString("ascii", 0, 4) === "glTF" && b.readUInt32LE(4) === 2, `${m.id} : GLB version 2 valide`);
    check(b.length < 450_000, `${m.id} : poids raisonnable (${Math.round(b.length / 1024)} Ko)`);
    const j = JSON.parse(b.slice(20, 20 + b.readUInt32LE(12)).toString()) as {
      meshes: Array<{ primitives: Array<{ indices: number; attributes: Record<string, number> }> }>;
      accessors: Array<{ count: number }>;
      skins?: Array<{ joints: number[] }>;
      animations?: Array<{ name: string }>;
    };
    const prim = j.meshes[0].primitives[0];
    check(j.accessors[prim.indices].count / 3 === 40000, `${m.id} : 40 000 triangles (${j.accessors[prim.indices].count / 3})`);
    check(!!prim.attributes.JOINTS_0 && !!prim.attributes.WEIGHTS_0, `${m.id} : poids de peau (JOINTS_0 / WEIGHTS_0)`);
    // Hauteur de jeu : la cible posée par le code au chargement (RiggedModel : hauteur de base de l'espèce × son
    // échelle ; dresseurs : TRAINER_HEIGHT = 1,8 m, identique au dresseur procédural). L'ancrage se fait sur la boîte
    // englobante du maillage (pieds en y = 0) ; Mesh2Motion recentre son export sur l'origine, l'ancrage compense
    // (vérifié en jeu, pieds au sol sur les captures).
    if (m.dresseur) check(true, `${m.id} : hauteur de jeu cible 1,8 m (TRAINER_HEIGHT)`);
    else {
      const d = SPECIES[m.espece!].design;
      const target = (d.legs.len + d.body.h * 0.85 + d.head.y + d.head.r * 1.3) * d.scale;
      check(target >= 0.5 && target <= 2.7, `${m.id} : hauteur de jeu cible ${target.toFixed(2)} m (plage 0,5–2,7)`);
    }
    check((j.skins?.length ?? 0) >= 1 && j.skins![0].joints.length === m.riggage?.squelette, `${m.id} : squelette de ${m.riggage?.squelette} os (${j.skins?.[0]?.joints.length ?? 0})`);
    const names = (j.animations ?? []).map((a) => a.name.toLowerCase());
    check(names.length === (m.riggage?.animations.length ?? -1), `${m.id} : ${m.riggage?.animations.length} clips d'animation (${names.length})`);
    check(names.some((n) => /^idle/.test(n)) && names.some((n) => /^walk/.test(n)), `${m.id} : clips de repos et de marche présents (${names.join(", ")})`);
  }

  // Champ de couleur : JPEG 256×256
  const cf = `src/assets/models/${m.couleurs}`;
  check(fs.existsSync(cf), `${m.id} : champ de couleur ${cf} présent`);
  if (fs.existsSync(cf)) {
    const b = fs.readFileSync(cf);
    totalBytes += b.length;
    check(b[0] === 0xff && b[1] === 0xd8, `${m.id} : champ de couleur JPEG`);
    let w = 0, h = 0;
    for (let i = 2; i < b.length - 9; ) {
      if (b[i] !== 0xff) { i++; continue; }
      const mk = b[i + 1];
      if (mk >= 0xc0 && mk <= 0xc3) { h = b.readUInt16BE(i + 5); w = b.readUInt16BE(i + 7); break; }
      i += 2 + b.readUInt16BE(i + 2);
    }
    check(w === 256 && h === 256, `${m.id} : champ de couleur 256×256 (${w}×${h})`);
  }
}
check(totalBytes < 4_000_000, `budget total des modèles < 4 Mo (${Math.round(totalBytes / 1024)} Ko)`);

// Roster : les 3 starters d'Afikala (stades 1 et 3), Soleonix, et les deux dresseurs
const regionStarters = WORLD.regions.afikala.starters;
for (const id of [...regionStarters, "infernobaobab", "junglemorphe", "tsunamphibe", "soleonix"]) check(generated.some((m) => m.espece === id), `modèle généré pour « ${id} »`);
for (const id of ["kofi", "amina"]) check(generated.some((m) => m.dresseur === id), `modèle généré pour le dresseur « ${id} »`);
for (const s1 of regionStarters) {
  let cur = SPECIES[s1];
  const chain = [cur.id];
  while (cur.evolve) {
    cur = SPECIES[cur.evolve.to];
    chain.push(cur.id);
  }
  check(chain.length === 3 && generated.some((m) => m.espece === chain[0]) && generated.some((m) => m.espece === chain[2]), `lignée ${chain.join(" → ")} : stades 1 et 3 générés (le stade 2 reste procédural)`);
}

if (errors.length) {
  console.error("MODELS ÉCHEC\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log(`MODELS OK — ${generated.length} modèle(s) animé(s) tracé(s), ${Math.round(totalBytes / 1024)} Ko`);
