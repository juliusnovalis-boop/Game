// Générateur des tables de données (P0) : types + matrice, capacités, espèces, arènes.
// Usage : node scripts/gen-data.mjs   → écrit data/types.json, typechart.generated.json, moves.json, pokemon.json, gyms.json
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, "..", "data");
fs.mkdirSync(OUT, { recursive: true });
const write = (name, obj) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(obj, null, 1) + "\n");

/* ------------------------------------------------------------------ */
/*  TYPES                                                             */
/* ------------------------------------------------------------------ */
// Types génériques : [nom, couleur, super efficace contre, peu efficace contre, sans effet sur]
const GENERIC = {
  normal: ["Normal", "#A8A77A", [], ["roche", "acier"], ["spectre"]],
  feu: ["Feu", "#EE8130", ["plante", "glace", "insecte", "acier"], ["feu", "eau", "roche", "dragon"], []],
  eau: ["Eau", "#6390F0", ["feu", "sol", "roche"], ["eau", "plante", "dragon"], []],
  plante: ["Plante", "#7AC74C", ["eau", "sol", "roche"], ["feu", "plante", "poison", "vol", "insecte", "dragon", "acier"], []],
  electrik: ["Électrik", "#F7D02C", ["eau", "vol"], ["electrik", "plante", "dragon"], ["sol"]],
  glace: ["Glace", "#96D9D6", ["plante", "sol", "vol", "dragon"], ["feu", "eau", "glace", "acier"], []],
  combat: ["Combat", "#C22E28", ["normal", "glace", "roche", "tenebres", "acier"], ["poison", "vol", "psy", "insecte", "fee"], ["spectre"]],
  poison: ["Poison", "#A33EA1", ["plante", "fee"], ["poison", "sol", "roche", "spectre"], ["acier"]],
  sol: ["Sol", "#E2BF65", ["feu", "electrik", "poison", "roche", "acier"], ["plante", "insecte"], ["vol"]],
  vol: ["Vol", "#A98FF3", ["plante", "combat", "insecte"], ["electrik", "roche", "acier"], []],
  psy: ["Psy", "#F95587", ["combat", "poison"], ["psy", "acier"], ["tenebres"]],
  insecte: ["Insecte", "#A6B91A", ["plante", "psy", "tenebres"], ["feu", "combat", "poison", "vol", "spectre", "acier", "fee"], []],
  roche: ["Roche", "#B6A136", ["feu", "glace", "vol", "insecte"], ["combat", "sol", "acier"], []],
  spectre: ["Spectre", "#735797", ["psy", "spectre"], ["tenebres"], ["normal"]],
  dragon: ["Dragon", "#6F35FC", ["dragon"], ["acier"], ["fee"]],
  tenebres: ["Ténèbres", "#705746", ["psy", "spectre"], ["combat", "tenebres", "fee"], []],
  acier: ["Acier", "#B7B7CE", ["glace", "roche", "fee"], ["feu", "eau", "electrik", "acier"], []],
  fee: ["Fée", "#D685AD", ["combat", "dragon", "tenebres"], ["feu", "poison", "acier"], []],
};

// Types culturels : [id, nom, couleur, région, origine, fort, résiste, faible, immun, mécanique]
const CULTURAL = [
  ["solaire", "Solaire", "#F5A623", "afikala", "Culte du soleil et du lion dans la savane", ["spectre", "plante", "glace"], ["feu", "plante", "sol", "fee"], ["eau", "glace", "roche"], [], { soinParTourSoleil: 0.06, implemente: true }],
  ["sonore", "Sonore", "#E8742A", "afikala", "Musique, djembé et rythme", ["psy", "insecte", "normal"], ["psy", "insecte", "vol"], ["spectre", "tenebres"], [], { precisionSon: 0.1, criEntree: "atk-1", implemente: false }],
  ["sable", "Sable", "#D9C08A", "afikala", "Désert, oasis et temples enfouis", ["feu", "roche", "insecte"], ["feu", "roche", "poison", "normal"], ["eau", "plante", "glace"], [], { immuniteTempeteSable: true, esquive: 0.05, implemente: true }],
  ["ancetre", "Ancêtre", "#5B3FA0", "afikala", "Masques et esprits des ancêtres", ["psy", "spectre", "fee"], ["psy", "spectre", "fee", "combat"], ["acier", "tenebres"], [], { soinEquipeEntree: 0.1, implemente: false }],
  ["savane", "Savane", "#9AA23C", "afikala", "Herbes hautes, baobabs et vie sèche", ["sol", "eau", "roche"], ["sol", "eau", "roche", "electrik"], ["feu", "insecte", "vol"], [], { vitesseHerbeSeche: 0.1, implemente: false }],
  ["totem", "Totem", "#A8442C", "ameritopia", "Totems amérindiens et esprits animaux", ["combat", "sol", "electrik"], ["combat", "sol", "electrik", "roche"], ["eau", "feu", "plante"], [], { defSiAlliéTombe: 1.2, implemente: false }],
  ["orage", "Orage", "#6B7F9C", "ameritopia", "Thunderbird et orages des plaines", ["vol", "eau", "glace"], ["vol", "electrik", "acier", "glace"], ["sol", "roche"], [], { meteoEntree: "orage", implemente: false }],
  ["jungle", "Jungle", "#2FAE6A", "ameritopia", "Amazonie, lianes et venins", ["sol", "roche", "eau"], ["sol", "eau", "electrik", "plante"], ["feu", "glace", "vol"], [], { contactStatut: "poison", implemente: false }],
  ["boreal", "Boréal", "#6EE0E8", "ameritopia", "Grand Nord, wendigo et glaces", ["vol", "sol", "dragon"], ["glace", "vol", "dragon", "eau"], ["feu", "combat", "roche", "acier"], [], { immuniteGel: true, implemente: true }],
  ["industrie", "Industrie", "#3F6FA8", "ameritopia", "Méga-cité, machines et usines", ["glace", "roche", "acier"], ["glace", "roche", "acier", "normal"], ["feu", "combat", "sol"], [], { attaquePluie: 1.2, implemente: true }],
  ["yokai", "Yōkai", "#8A5AC8", "ashikawa", "Esprits follets et illusions", ["tenebres", "psy", "fee"], ["tenebres", "psy", "spectre", "normal"], ["acier", "fee", "lumiere"], [], { esquiveNuit: 0.1, implemente: false }],
  ["bois", "Bois", "#6FB85A", "ashikawa", "Forêts de bambou et arts martiaux", ["sol", "eau", "vol"], ["sol", "eau", "electrik", "plante"], ["feu", "vol", "insecte"], [], { contrePriorite: true, implemente: false }],
  ["vent", "Vent", "#A9D4F0", "ashikawa", "Steppes, ciel immense et cavalerie", ["insecte", "plante", "combat"], ["insecte", "plante", "combat", "sol"], ["electrik", "roche", "glace"], [], { prioriteRapide: 1, implemente: false }],
  ["karma", "Karma", "#F0E2B0", "ashikawa", "Sagesse des temples et voie spirituelle", ["tenebres", "spectre", "combat"], ["tenebres", "spectre", "combat", "normal"], ["psy", "fee"], [], { soinStatutEquipe: true, implemente: false }],
  ["neon", "Néon", "#E040C8", "ashikawa", "Néotokya, hologrammes et circuits", ["poison", "spectre", "electrik"], ["poison", "spectre", "electrik", "glace"], ["sol", "acier"], [], { eclaireNuit: true, implemente: false }],
  ["rune", "Runique", "#4A6A8A", "euroterra", "Runes nordiques et Vikings", ["glace", "acier", "dragon"], ["glace", "acier", "dragon", "normal"], ["feu", "combat", "sol"], [], { resistanceAleatoire: true, implemente: false }],
  ["brume", "Brume", "#8A7FA0", "euroterra", "Forêt Noire, brouillard et mythes", ["psy", "spectre", "tenebres"], ["psy", "spectre", "tenebres", "eau"], ["feu", "acier"], [], { esquiveBrume: 0.1, implemente: true }],
  ["chevalerie", "Chevalerie", "#C9B26A", "euroterra", "Arthur, serments et honneur", ["tenebres", "dragon", "combat"], ["tenebres", "dragon", "combat", "normal"], ["feu", "spectre"], [], { critiquesSubis: -0.2, implemente: true }],
  ["temps", "Temps", "#B07A3A", "euroterra", "Steampunk, engrenages et horloges", ["psy", "acier", "spectre"], ["psy", "acier", "spectre", "normal"], ["combat", "feu"], [], { prioriteInversee: true, implemente: false }],
  ["marin", "Marin", "#1F8A8A", "euroterra", "Mers du Nord et drakkars", ["glace", "roche", "sol"], ["glace", "eau", "roche", "feu"], ["electrik", "plante"], [], { defensePluie: 1.5, implemente: true }],
  ["lumiere", "Lumière", "#FFF3B0", "transregional", "Soleil divin, vitraux sacrés et aurores", ["spectre", "tenebres", "yokai", "dragon"], ["fee", "plante", "psy", "normal"], ["acier", "roche", "solaire"], [], { tenebresAffaiblies: 0.2, implemente: true }],
];

const typeIds = [...Object.keys(GENERIC), ...CULTURAL.map((c) => c[0])];
const claims = new Map();
const conflicts = [];
const claim = (att, def, v, src) => {
  const k = `${att}|${def}`;
  const prev = claims.get(k);
  if (prev && prev.v !== v) conflicts.push(`${att}→${def}: ${prev.src}=${prev.v} vs ${src}=${v}`);
  else claims.set(k, { v, src });
};
for (const [a, [, , se, nve, imm]] of Object.entries(GENERIC)) {
  se.forEach((d) => claim(a, d, 2, `std:${a}`));
  nve.forEach((d) => claim(a, d, 0.5, `std:${a}`));
  imm.forEach((d) => claim(a, d, 0, `std:${a}`));
}
for (const [id, , , , , fort, resiste, faible, immun] of CULTURAL) {
  fort.forEach((t) => claim(id, t, 2, `${id}.fort`));
  faible.forEach((t) => claim(t, id, 2, `${id}.faible`));
  resiste.forEach((t) => claim(t, id, 0.5, `${id}.resiste`));
  immun.forEach((t) => claim(t, id, 0, `${id}.immun`));
}
if (conflicts.length) {
  console.error("CONFLITS DE TYPES :\n" + conflicts.join("\n"));
  process.exit(1);
}
const matrix = {};
for (const a of typeIds) {
  matrix[a] = {};
  for (const d of typeIds) matrix[a][d] = claims.get(`${a}|${d}`)?.v ?? 1;
}
const types = typeIds.map((id) => {
  const g = GENERIC[id];
  const c = CULTURAL.find((x) => x[0] === id);
  return {
    id,
    nom: g ? g[0] : c[1],
    couleur: g ? g[1] : c[2],
    region: g ? "generique" : c[3],
    origineCulturelle: g ? "Type générique" : c[4],
    efficacite: {
      fortContre: typeIds.filter((d) => matrix[id][d] === 2),
      peuEfficaceContre: typeIds.filter((d) => matrix[id][d] > 0 && matrix[id][d] < 1),
      sansEffetSur: typeIds.filter((d) => matrix[id][d] === 0),
      resisteContre: typeIds.filter((a) => matrix[a][id] === 0.5),
      faibleContre: typeIds.filter((a) => matrix[a][id] === 2),
      immunContre: typeIds.filter((a) => matrix[a][id] === 0),
    },
    mecanique: g ? {} : c[9],
    icone: `assets/sprites/types/${id}.png`,
  };
});
write("types.json", types);
write("typechart.generated.json", { types: typeIds, matrix });

/* ------------------------------------------------------------------ */
/*  CAPACITÉS                                                         */
/* ------------------------------------------------------------------ */
const MOVE_NAMES = {
  normal: ["Charge", "Plaquage", "Méga-Charge"], feu: ["Braise", "Crocs de Feu", "Lance-Flammes"], eau: ["Bulles d'O", "Aqua-Jet", "Cascade"],
  plante: ["Fouet Lianes", "Lame-Feuille", "Bomb-Graine"], electrik: ["Choc Électrique", "Étincelle", "Coup d'Jus"], glace: ["Givre Léger", "Éclat de Glace", "Blizzard Polaire"],
  combat: ["Coup de Poing", "Balayage", "Poing Titan"], poison: ["Dard Venin", "Crachat Toxique", "Bombe Vénéneuse"], sol: ["Jet de Sable", "Tir de Boue", "Séisme"],
  vol: ["Piqué", "Rafale", "Aile Tranchante"], psy: ["Choc Mental", "Psyko-Onde", "Vision Astrale"], insecte: ["Piqûre", "Dard-Nuée", "Ruée Insecte"],
  roche: ["Jet-Pierres", "Éboulement", "Poing Rocheux"], spectre: ["Lèche-Ombre", "Ombre Portée", "Hantise"], dragon: ["Souffle Draco", "Griffe Draconique", "Colère Dragon"],
  tenebres: ["Morsure Sombre", "Ténèbres", "Éclipse"], acier: ["Griffe d'Acier", "Tête de Fer", "Canon d'Acier"], fee: ["Éclat Féerique", "Rayon de Lune", "Câlinerie"],
  solaire: ["Rayon Doré", "Lance-Soleil", "Aube Ardente"], sonore: ["Cri Rythmé", "Onde de Djembé", "Symphonie Sauvage"], sable: ["Rafale de Sable", "Dune Mouvante", "Tempête d'Ocre"],
  ancetre: ["Murmure Ancien", "Masque Hanté", "Appel des Ancêtres"], savane: ["Herbe Sèche", "Charge de Savane", "Ruée des Baobabs"], totem: ["Coup de Totem", "Esprit Gardien", "Chant du Totem"],
  orage: ["Éclair de Plaine", "Foudre Plumée", "Tonnerre Sacré"], jungle: ["Liane Venimeuse", "Spores de Jungle", "Étreinte Verte"], boreal: ["Souffle Boréal", "Givre du Nord", "Hurlement Blanc"],
  industrie: ["Piston Furieux", "Rouage Brûlant", "Charge Locomotive"], yokai: ["Feu Follet", "Illusion Yōkai", "Parade des Esprits"], bois: ["Bambou Fouet", "Pousse Bambou", "Danse du Dojo"],
  vent: ["Coup de Vent", "Galop des Steppes", "Cavalcade Céleste"], karma: ["Méditation Vive", "Onde de Sagesse", "Rayon Satori"], neon: ["Flash Néon", "Circuit Fou", "Hologramme Choc"],
  rune: ["Rune Gelée", "Sceau Nordique", "Serment des Runes"], brume: ["Voile de Brume", "Griffe Brumeuse", "Nuit Noire"], chevalerie: ["Estoc Loyal", "Serment d'Honneur", "Excalibrade"],
  temps: ["Tic-Tac", "Rouage du Temps", "Horloge Funeste"], marin: ["Vague du Nord", "Drakkar Furieux", "Maelström"], lumiere: ["Éclat de Vitrail", "Rayon d'Aurore", "Jugement Lumineux"],
};
const PHYSICAL = new Set(["normal", "combat", "sol", "roche", "insecte", "acier", "savane", "totem", "bois", "chevalerie", "industrie", "sable", "vent", "dragon", "poison", "vol"]);
const STATUS_ON = { feu: ["brulure", 0.3], electrik: ["paralysie", 0.3], poison: ["poison", 0.4], glace: ["gel", 0.1], jungle: ["poison", 0.3], sonore: ["paralysie", 0.2], yokai: ["sommeil", 0.15], brume: ["sommeil", 0.1] };
const POWER = [40, 65, 95];
const ACC = [100, 100, 90];
const PP = [30, 20, 10];
const moves = [];
for (const t of typeIds) {
  MOVE_NAMES[t].forEach((nom, i) => {
    const mv = { id: `${t}_${i + 1}`, nom, types: [t], categorie: PHYSICAL.has(t) ? "physique" : "special", puissance: POWER[i], precision: ACC[i], pp: PP[i], priorite: t === "vent" && i === 0 ? 1 : 0 };
    if (i >= 1 && STATUS_ON[t]) mv.effet = { statut: { id: STATUS_ON[t][0], chance: STATUS_ON[t][1] } };
    moves.push(mv);
  });
}
const st = (id, nom, type, effet, precision = 100, pp = 20) => moves.push({ id, nom, types: [type], categorie: "statut", puissance: 0, precision, pp, priorite: 0, effet });
st("rugissement", "Rugissement", "normal", { stat: { stat: "atk", stages: -1, cible: "adversaire" } }, 100, 40);
st("regard_sinistre", "Regard Sinistre", "tenebres", { stat: { stat: "def", stages: -1, cible: "adversaire" } });
st("voile", "Voile d'Eau", "eau", { stat: { stat: "def", stages: 1, cible: "soi" } });
st("carapace", "Carapace", "roche", { stat: { stat: "def", stages: 2, cible: "soi" } });
st("concentration", "Concentration", "feu", { stat: { stat: "spa", stages: 1, cible: "soi" } });
st("survolt", "Survolt", "electrik", { stat: { stat: "spe", stages: 2, cible: "soi" } });
st("danse_etoilee", "Danse Étoilée", "fee", { stat: { stat: "spa", stages: 1, cible: "soi" } });
st("soin", "Soin Sylvestre", "plante", { soin: 0.5 }, 100, 8);
st("sieste", "Sieste", "normal", { soin: 0.5 }, 100, 5);
st("poudre_toxik", "Poudre Toxik", "poison", { statut: { id: "poison", chance: 1 } }, 90);
st("cage_eclair", "Cage-Éclair", "electrik", { statut: { id: "paralysie", chance: 1 } }, 90);
st("berceuse", "Berceuse du Djembé", "sonore", { statut: { id: "sommeil", chance: 1 } }, 75);
st("flamme_follet", "Flamme Follette", "feu", { statut: { id: "brulure", chance: 1 } }, 85);
const sig = (id, nom, types, puissance, precision, effet) => moves.push({ id, nom, types, categorie: "special", puissance, precision, pp: 5, priorite: 0, signature: true, ...(effet ? { effet } : {}) });
sig("rugissement_aurore", "Rugissement d'Aurore", ["solaire", "feu"], 150, 90, { metMeteo: "soleilIntense" });
sig("eclipse_nocturne", "Éclipse Nocturne", ["tenebres", "ancetre"], 150, 90, { metMeteo: "nuit" });
sig("seisme_originel", "Séisme Originel", ["sol", "dragon"], 180, 85, { metMeteo: "sable" });
sig("foudre_ailee", "Foudre Ailée", ["orage", "vol"], 140, 90, { metMeteo: "orage" });
sig("souffle_plumes", "Souffle des Plumes d'Or", ["dragon", "totem"], 140, 90);
sig("hurlement_polaire", "Hurlement Polaire", ["boreal", "spectre"], 140, 90, { metMeteo: "neige" });
sig("dragon_vitrail", "Dragon de Vitrail", ["dragon", "lumiere"], 150, 90);
sig("eclair_blanc", "Éclair Blanc Néotokya", ["neon", "combat"], 140, 90);
sig("carapace_zen", "Marée de Sagesse", ["karma", "roche"], 140, 90);
sig("bramement_sacre", "Bramement Sacré", ["lumiere", "fee"], 140, 90, { metMeteo: "soleilIntense" });
sig("morsure_ragnarok", "Morsure du Ragnarök", ["tenebres", "brume"], 140, 90, { metMeteo: "brume" });
sig("excalibrade_royale", "Excalibrade Royale", ["acier", "chevalerie"], 150, 90);
write("moves.json", moves);

/* ------------------------------------------------------------------ */
/*  ESPÈCES                                                           */
/* ------------------------------------------------------------------ */
const BIAS = {
  bal: [1, 1, 1, 1, 1, 1], atk: [1, 1.45, 1, 0.65, 0.9, 1], spa: [1, 0.65, 0.9, 1.45, 1, 1], def: [1.1, 0.9, 1.5, 0.7, 1.2, 0.7],
  spe: [0.85, 1, 0.8, 1, 0.8, 1.55], tank: [1.5, 0.9, 1.3, 0.7, 1.2, 0.6], mix: [1, 1.2, 0.9, 1.2, 0.9, 1.1],
};
const TOTAL = { s1: 315, s2: 425, s3: 535, mid: 410, low: 330, boss: 500, legend: 650 };
function mkStats(total, bias) {
  const w = BIAS[bias] ?? BIAS.bal;
  const sum = w.reduce((a, b) => a + b, 0);
  const [hp, atk, def, spa, spd, spe] = w.map((x) => Math.round((x / sum) * total));
  return { pv: hp, attaque: atk, defense: def, attaqueSpeciale: spa, defenseSpeciale: spd, vitesse: spe };
}
const species = {};
const S = (id, nom, region, tps, total, bias, arch, pal, o = {}) => {
  species[id] = {
    id, nom: nom.toUpperCase(), region, types: tps, stats: mkStats(TOTAL[total] ?? total, bias), arch, pal,
    scale: o.scale ?? 1, tail: o.tail ?? null, extras: o.extras ?? [], glow: !!o.glow,
    evolutions: o.evo ? [{ vers: o.evo[0], niveau: o.evo[1] }] : [], legendaire: !!o.legend, stade: o.stade ?? 1,
    tauxCapture: o.legend ? 3 : total === "s3" ? 45 : total === "s2" ? 90 : 190, expBase: o.legend ? 300 : total === "s3" ? 170 : total === "s2" ? 110 : total === "boss" ? 190 : 62,
    description: o.desc ?? `Créature de type ${tps.join("/")} que l'on rencontre dans la région ${region}.`,
    boosts: o.boosts ?? {},
  };
};
// ---- Afikala : starters
S("flambaobab", "Flambaobab", "afikala", ["feu"], "s1", "spa", "sprout", ["#a8642c", "#ffd9a0", "#ff5a1f", "#3a2012"], { tail: "flame", extras: ["tuft"], evo: ["brulacacia", 16], desc: "Ce petit être porte une graine de baobab brûlante sur la tête. Il réchauffe ses amis lors des nuits fraîches de la savane.", boosts: { ascendance: { nomForme: "BRÛLACACIA ÉVEILLÉE", mult: { atk: 1.3, spe: 1.2 } } } });
S("brulacacia", "Brûlacacia", "afikala", ["feu", "savane"], "s2", "spa", "sprout", ["#8a5a2a", "#f2d39a", "#ff7a24", "#2a1a0e"], { scale: 1.25, tail: "flame", extras: ["mane"], evo: ["infernobaobab", 36], stade: 2, desc: "Un acacia adolescent dont les branches s'enflamment." });
S("infernobaobab", "Infernobaobab", "afikala", ["feu", "savane"], "s3", "spa", "sprout", ["#6e4420", "#e8c080", "#ff4a14", "#1e1208"], { scale: 1.65, tail: "flame", extras: ["mane", "horns"], stade: 3, desc: "Un colosse végétal en flammes éternelles. Les tribus anciennes le vénéraient comme gardien du feu sacré.", boosts: { ascendance: { nomForme: "INFERNOBAOBAB ÉVEILLÉ", mult: { spa: 1.3, spe: 1.25 } }, masqueveil: { typeAjoute: "ancetre" } } });
S("cameleolia", "Caméléolia", "afikala", ["plante"], "s1", "spe", "lizard", ["#6cc04a", "#e8ffb0", "#ff7aa8", "#2a4a2a"], { tail: "leaf", evo: ["frondeleon", 16], desc: "Il se camoufle dans la végétation de la forêt équatoriale. Sa peau change de couleur selon son humeur." });
S("frondeleon", "Frondéléon", "afikala", ["plante", "normal"], "s2", "spe", "lizard", ["#4fa044", "#d8f0a0", "#ff7aa8", "#1e3a22"], { scale: 1.25, tail: "leaf", evo: ["junglemorphe", 36], stade: 2, desc: "Un caméléon plus grand recouvert de lianes." });
S("junglemorphe", "Junglémorphe", "afikala", ["plante", "ancetre"], "s3", "spa", "lizard", ["#2f7a3a", "#b8e890", "#b46cff", "#143a1c"], { scale: 1.55, tail: "leaf", extras: ["crest"], stade: 3, desc: "Maître du camouflage absolu. On dit qu'il protège les esprits de la forêt.", boosts: { masqueveil: { typeAjoute: "ancetre" } } });
S("hippotide", "Hippotide", "afikala", ["eau"], "s1", "tank", "hippo", ["#5aa8e8", "#e0f4ff", "#3a7ad0", "#1a3a6a"], { tail: "puff", evo: ["marehippo", 16], desc: "Ce petit hippopotame aquatique adore jouer dans les rivières. Il crache des jets d'eau en riant." });
S("marehippo", "Maréhippo", "afikala", ["eau", "sol"], "s2", "tank", "hippo", ["#3f86d0", "#d0eaff", "#2a5ab0", "#10284e"], { scale: 1.3, tail: "puff", evo: ["tsunamphibe", 36], stade: 2, desc: "Un hippopotame adolescent aux motifs de vagues." });
S("tsunamphibe", "Tsunamphibe", "afikala", ["eau", "sable"], "s3", "tank", "hippo", ["#2a62c0", "#c0e0f8", "#d8b868", "#0e2044"], { scale: 1.7, extras: ["shell"], stade: 3, desc: "D'une puissance colossale, il peut provoquer des raz-de-marée en chargeant." });
// ---- Afikala : légendaires
S("soleonix", "Soleonix", "afikala", ["feu", "solaire"], "legend", "mix", "cat", ["#f2a22a", "#fff0b0", "#ff7a14", "#5a2a0a"], { scale: 2.1, tail: "flame", extras: ["mane"], legend: true, stade: 3, desc: "Incarnation du soleil africain. Sa crinière est un véritable astre en fusion." });
S("lunafrika", "Lunafrika", "afikala", ["tenebres", "ancetre"], "legend", "spe", "cat", ["#2a2240", "#5b4a8a", "#b46cff", "#12101e"], { scale: 1.9, tail: "long", extras: ["crest"], glow: true, legend: true, stade: 3, desc: "Gardienne des nuits d'Afrique. Son pelage absorbe la lumière et reflète les étoiles.", boosts: { masqueveil: { typeAjoute: "spectre" } } });
S("gaiatitan", "Gaïatitan", "afikala", ["sol", "dragon"], "legend", "tank", "beast", ["#8a7a5a", "#d8c8a0", "#5ad0b0", "#4a3e2a"], { scale: 2.3, extras: ["crystals", "horns"], legend: true, stade: 3, desc: "Créature primordiale qui aurait façonné le continent." });
// ---- Afikala : arènes, team, sauvages
const A = "afikala";
S("rattamba", "Rattamba", A, ["normal", "sonore"], "mid", "spe", "fox", ["#b8946a", "#f0e0c0", "#e8742a", "#3a2a1a"], { tail: "long" });
S("girafonie", "Girafonie", A, ["normal", "sonore"], "mid", "bal", "beast", ["#e8b84b", "#fff0c0", "#8a4a1a", "#4a3010"], { scale: 1.25, extras: ["crest"] });
S("termitelle", "Termitelle", A, ["insecte"], "low", "def", "bug", ["#c8a070", "#f0d8b0", "#8a6a40", "#3a2a18"], { evo: ["termitron", 18] });
S("termitron", "Termitron", A, ["insecte", "sol"], "mid", "def", "bug", ["#9a7a4a", "#d8c090", "#6a4a2a", "#3a2a18"], { scale: 1.2, extras: ["spikes"], stade: 2 });
S("scarabor", "Scarabor", A, ["insecte", "acier"], "mid", "def", "bug", ["#d0a820", "#fff0a0", "#9aa0b0", "#4a4a3a"], { extras: ["horns"] });
S("caimanox", "Caïmanox", A, ["eau", "tenebres"], "mid", "atk", "lizard", ["#3a6a4a", "#c8d8a0", "#2a2a3a", "#1a2a1a"], { scale: 1.2, tail: "long" });
S("tigrabranche", "Tigrabranche", A, ["eau", "acier"], "mid", "spe", "cat", ["#6a90b0", "#e0f0ff", "#c0c8d8", "#2a3a50"], { tail: "fin" });
S("gorilliane", "Gorilliane", A, ["plante", "combat"], "mid", "atk", "beast", ["#2f5a3a", "#8aa86a", "#7ac74c", "#1a2a1a"], { scale: 1.3 });
S("baobabrute", "Baobabrute", A, ["plante", "roche"], "mid", "def", "golem", ["#8a6a4a", "#c8a878", "#5a9a3a", "#4a3a2a"], { scale: 1.3, extras: ["bulb"] });
S("orchideadly", "Orchidéadly", A, ["plante", "poison"], "mid", "spa", "sprout", ["#9a4a9a", "#ffd0f0", "#ff7aa8", "#3a1a3a"], { tail: "puff", extras: ["bulb"] });
S("hyenalave", "Hyénalave", A, ["feu", "tenebres"], "mid", "spe", "cat", ["#6a3a2a", "#d8a070", "#ff6a1a", "#2a1008"], { tail: "flame" });
S("flamingrage", "Flamingrage", A, ["feu", "vol"], "mid", "spa", "bird", ["#ff6a8a", "#ffd0d8", "#ff9a1a", "#4a1a2a"], { scale: 1.1 });
S("rhinovolcan", "Rhinovolcan", A, ["feu", "roche"], "mid", "tank", "beast", ["#5a4a4a", "#9a8a80", "#ff5a14", "#2a2020"], { scale: 1.4, extras: ["horns"] });
S("masquespectre", "Masquespectre", A, ["spectre", "fee"], "mid", "spa", "spirit", ["#e8e0f0", "#fff8ff", "#b46cff", "#4a3a6a"], { glow: true, extras: ["crest"], boosts: { masqueveil: { typeAjoute: "ancetre" } } });
S("guepombre", "Guépombre", A, ["spectre", "tenebres"], "mid", "spe", "cat", ["#2a2a3a", "#5a5a7a", "#e84a8a", "#101018"], { glow: true, tail: "long" });
S("ancetron", "Ancêtron", A, ["spectre", "normal"], "mid", "tank", "spirit", ["#8a7a9a", "#c8b8d8", "#6a4a9a", "#2a2038"], { scale: 1.25, glow: true });
S("scorpiodune", "Scorpiodune", A, ["sol", "poison"], "mid", "atk", "bug", ["#c8a050", "#f0d898", "#8a4aa0", "#4a3a20"], { scale: 1.2, extras: ["spikes"] });
S("fennecsable", "Fennecsable", A, ["sol", "psy"], "mid", "spa", "fox", ["#e8c888", "#fff0d0", "#d84a8a", "#6a4a28"], { tail: "puff" });
S("serpedune", "Serpedune", A, ["sol", "dragon"], "mid", "atk", "serpent", ["#d8b068", "#f8e0a0", "#5aa0d0", "#5a4020"], { scale: 1.3 });
S("scarasable", "Scarasable", A, ["sol", "insecte"], "mid", "def", "bug", ["#c8a868", "#f0e0b0", "#d8882a", "#5a4828"], {});
S("zuluguerr", "Zuluguerr", A, ["combat", "acier"], "mid", "atk", "humanoid", ["#5a4a3a", "#c0b0a0", "#c8d0e0", "#2a2018"], { scale: 1.2, extras: ["crest"] });
S("buffleguerre", "Buffleguerre", A, ["combat", "normal"], "mid", "tank", "beast", ["#4a3a30", "#9a8878", "#ffcc44", "#201810"], { scale: 1.4, extras: ["horns"] });
S("aiglemartial", "Aiglemartial", A, ["combat", "vol"], "mid", "spe", "bird", ["#6a4a2a", "#fff0d0", "#ffd24a", "#2a1a10"], { scale: 1.25 });
S("lionbataille", "Lionbataille", A, ["combat", "feu"], "mid", "atk", "cat", ["#c8782a", "#f8d890", "#ff5a14", "#4a2008"], { scale: 1.4, extras: ["mane"], tail: "flame" });
S("scorpiroi", "Scorpiroi", A, ["poison", "tenebres"], "boss", "atk", "bug", ["#3a2a4a", "#6a5a8a", "#e8c040", "#18101e"], { scale: 1.7, extras: ["spikes", "horns"], glow: true });
S("roccadune", "Roccadune", A, ["sol", "roche"], "mid", "tank", "golem", ["#a89060", "#d8c890", "#e8a838", "#4a3a20"], { scale: 1.3 });
S("faucontempete", "Faucontempête", A, ["vol", "feu"], "mid", "spe", "bird", ["#b86a3a", "#f0d0a0", "#ff7a1a", "#3a2010"], { scale: 1.2 });
S("guerilion", "Guérilion", A, ["normal", "fee"], "mid", "tank", "cat", ["#f0d8a0", "#ffffff", "#ff8fcf", "#6a4a2a"], { scale: 1.2, extras: ["mane"] });
S("zebrillon", "Zébrillon", A, ["normal", "savane"], "low", "spe", "fox", ["#f0f0f0", "#ffffff", "#2a2a2a", "#2a2a2a"], { tail: "puff" });
S("pelicanor", "Pélicanor", A, ["eau", "vol"], "low", "spa", "bird", ["#e8f0f8", "#ffffff", "#ff9a3a", "#4a5a6a"], {});
S("dunelynx", "Dunelynx", A, ["sable"], "low", "atk", "cat", ["#e0c890", "#fff0d0", "#c89a50", "#4a3a20"], { tail: "long" });
// ---- Ameritopia
const M = "ameritopia";
S("coyotflamme", "Coyotflamme", M, ["feu"], "s1", "spe", "fox", ["#c8783a", "#f0d0a0", "#ff5a1f", "#3a1a0a"], { tail: "flame", evo: ["coyotbrasier", 16], desc: "Un coyote des plaines dont la queue s'embrase au crépuscule." });
S("coyotbrasier", "Coyotbrasier", M, ["feu"], "s2", "spe", "fox", ["#b0602a", "#e8c090", "#ff7a24", "#2a1208"], { scale: 1.25, tail: "flame", evo: ["coyotinferno", 36], stade: 2 });
S("coyotinferno", "Coyotinferno", M, ["feu", "totem"], "s3", "spe", "fox", ["#8a4a20", "#d8a870", "#ff4a14", "#1e0e06"], { scale: 1.6, tail: "flame", extras: ["mane"], stade: 3 });
S("racovert", "Racovert", M, ["plante"], "s1", "bal", "sprout", ["#6a8a5a", "#d8e8b8", "#3f9a3c", "#2a3a2a"], { tail: "puff", evo: ["racolianes", 16], desc: "Un raton laveur masqué de lianes." });
S("racolianes", "Racolianes", M, ["plante", "jungle"], "s2", "bal", "sprout", ["#4a7a4a", "#c8e0a8", "#2fae6a", "#1e2e1e"], { scale: 1.25, tail: "puff", evo: ["sequoiaton", 36], stade: 2 });
S("sequoiaton", "Séquoiaton", M, ["plante", "jungle"], "s3", "def", "beast", ["#6a4a2a", "#a88858", "#2fae6a", "#2a1e10"], { scale: 1.7, extras: ["bulb", "mane"], stade: 3 });
S("castoreau", "Castoreau", M, ["eau"], "s1", "def", "otter", ["#8a6a4a", "#e0c8a0", "#3a8ad0", "#3a2a1a"], { tail: "fin", evo: ["castorbarrage", 16], desc: "Un jeune castor qui bâtit des digues en miniature." });
S("castorbarrage", "Castorbarrage", M, ["eau"], "s2", "def", "otter", ["#7a5a3a", "#d0b890", "#3a8ad0", "#2a1e10"], { scale: 1.3, tail: "fin", evo: ["titancastor", 36], stade: 2 });
S("titancastor", "Titancastor", M, ["eau", "industrie"], "s3", "tank", "otter", ["#6a7a8a", "#c0ccd8", "#4a9ad8", "#202a38"], { scale: 1.75, tail: "fin", extras: ["shell"], stade: 3 });
S("thundereagal", "Thundereagal", M, ["orage", "vol"], "legend", "spe", "bird", ["#4a5a7a", "#d8e0f0", "#ffe83a", "#10182a"], { scale: 2.1, extras: ["crest"], glow: true, legend: true, stade: 3, desc: "L'aigle-tonnerre dont les ailes appellent l'orage sur les plaines." });
S("quetzacoatl", "Quetzacoatl", M, ["dragon", "totem"], "legend", "mix", "serpent", ["#2fae6a", "#f0e8b0", "#ff5a3a", "#14402a"], { scale: 2.1, extras: ["wings", "crest"], legend: true, stade: 3, desc: "Le serpent à plumes, gardien des vents et des saisons." });
S("wendimoth", "Wendimoth", M, ["boreal", "spectre"], "legend", "tank", "beast", ["#a8d8e8", "#f0ffff", "#6ee0e8", "#2a4a5a"], { scale: 2.3, extras: ["horns", "mane"], glow: true, legend: true, stade: 3, desc: "Le colosse du Grand Nord, souffle de glace et de brume." });
// ---- Ashikawa
const K = "ashikawa";
S("tanukiflam", "Tanukiflam", K, ["feu"], "s1", "spa", "fox", ["#8a6a4a", "#e8d8b8", "#ff5a1f", "#2a1a10"], { tail: "flame", evo: ["tanukiyokai", 16], desc: "Un tanuki farceur dont le ventre rebondit comme un tambour." });
S("tanukiyokai", "Tanukiyōkai", K, ["feu", "yokai"], "s2", "spa", "fox", ["#7a5a4a", "#d8c8b0", "#ff7a24", "#241620"], { scale: 1.25, tail: "flame", evo: ["yokaiblaze", 36], stade: 2 });
S("yokaiblaze", "Yokaiblaze", K, ["feu", "yokai"], "s3", "spa", "spirit", ["#5a3a6a", "#c8a8d8", "#ff5a14", "#1a1020"], { scale: 1.6, tail: "flame", extras: ["mane"], glow: true, stade: 3 });
S("pandaboo", "Pandaboo", K, ["plante"], "s1", "def", "hippo", ["#f4f4f0", "#ffffff", "#5e9e5a", "#2a2a2a"], { tail: "puff", evo: ["pandabambou", 16], desc: "Un panda roux de bambou qui s'entraîne à l'aube." });
S("pandabambou", "Pandabambou", K, ["plante", "bois"], "s2", "atk", "hippo", ["#e8e8e0", "#ffffff", "#5e9e5a", "#262626"], { scale: 1.3, tail: "puff", evo: ["shogunbamboo", 36], stade: 2 });
S("shogunbamboo", "Shogunbamboo", K, ["plante", "bois"], "s3", "atk", "humanoid", ["#5e9e5a", "#d8f0b0", "#c8402e", "#1e3a1e"], { scale: 1.7, extras: ["crest", "horns"], stade: 3 });
S("koiryu", "Koïryu", K, ["eau"], "s1", "spa", "otter", ["#ff7a3a", "#fff0e0", "#4a8ad8", "#8a2a10"], { tail: "fin", evo: ["koidragon", 16], desc: "Une carpe qui rêve de remonter la cascade et de devenir dragon." });
S("koidragon", "Koïdragon", K, ["eau", "karma"], "s2", "spa", "serpent", ["#ff6a2a", "#fff0e0", "#4a8ad8", "#7a2008"], { scale: 1.3, tail: "fin", evo: ["empereur_ryu", 36], stade: 2 });
S("empereur_ryu", "Empereur-Ryū", K, ["eau", "karma"], "s3", "spa", "serpent", ["#2a8ad8", "#e8f4ff", "#f0e2b0", "#0e2a4a"], { scale: 1.9, extras: ["wings", "horns", "mane"], stade: 3 });
S("shinryujin", "Shinryūjin", K, ["dragon", "lumiere"], "legend", "mix", "serpent", ["#f0f0ff", "#ffffff", "#ffe08a", "#8a8ab0"], { scale: 2.3, extras: ["wings", "horns", "mane"], glow: true, legend: true, stade: 3, desc: "Le dragon de lumière des sommets de l'Himalaya." });
S("byakkomara", "Byakkomara", K, ["neon", "combat"], "legend", "atk", "cat", ["#f4f4ff", "#ffffff", "#e040c8", "#2a2a4a"], { scale: 2.0, tail: "long", extras: ["spikes"], glow: true, legend: true, stade: 3, desc: "Le tigre blanc des néons, gardien de l'Ouest." });
S("genbushin", "Genbūshin", K, ["roche", "karma"], "legend", "tank", "golem", ["#3a5a5a", "#a8c8c0", "#f0e2b0", "#142424"], { scale: 2.2, extras: ["shell", "crystals"], legend: true, stade: 3, desc: "La tortue-serpent du Nord, sagesse et patience." });
// ---- Euroterra
const E = "euroterra";
S("dragonnet", "Dragonnet", E, ["feu"], "s1", "atk", "dragon", ["#c84a3a", "#f8d8b0", "#ffb42a", "#3a1410"], { tail: "flame", evo: ["dragonnier", 16], desc: "Un jeune dragon qui garde les braises de la forge." });
S("dragonnier", "Dragonnier", E, ["feu", "chevalerie"], "s2", "atk", "dragon", ["#b83a2a", "#f0c8a0", "#ffb42a", "#2e100c"], { scale: 1.25, tail: "flame", evo: ["excaliburn", 36], stade: 2 });
S("excaliburn", "Excaliburn", E, ["feu", "chevalerie"], "s3", "atk", "dragon", ["#a8a8b8", "#e8e8f0", "#ff6a14", "#2a2a38"], { scale: 1.7, tail: "flame", extras: ["wings", "horns"], stade: 3 });
S("faeloup", "Faéloup", E, ["plante"], "s1", "spe", "fox", ["#7a8a9a", "#d8e0e8", "#7ac74c", "#2a323a"], { tail: "long", evo: ["loupfae", 16], desc: "Un louveteau de la forêt noire, gardien des cercles de fées." });
S("loupfae", "Loupfae", E, ["plante", "brume"], "s2", "spe", "fox", ["#6a7a8a", "#c8d0d8", "#7ac74c", "#222a32"], { scale: 1.3, tail: "long", evo: ["garouverne", 36], stade: 2 });
S("garouverne", "Garouverné", E, ["plante", "brume"], "s3", "atk", "beast", ["#4a5a6a", "#a8b0b8", "#7ac74c", "#161e26"], { scale: 1.7, extras: ["mane", "crest"], glow: true, stade: 3 });
S("phoquevalier", "Phoquevalier", E, ["eau"], "s1", "tank", "otter", ["#7a8aa0", "#e0e8f0", "#3a8ad0", "#2a3040"], { tail: "fin", evo: ["phoquevaillant", 16], desc: "Un jeune phoque en armure de bois, prêt à embarquer." });
S("phoquevaillant", "Phoquevaillant", E, ["eau", "marin"], "s2", "tank", "otter", ["#6a7a90", "#d0d8e8", "#3a8ad0", "#222838"], { scale: 1.3, tail: "fin", evo: ["vikinguphoque", 36], stade: 2 });
S("vikinguphoque", "Vikinguphoque", E, ["eau", "marin"], "s3", "tank", "otter", ["#4a6a80", "#c0d0e0", "#1f8a8a", "#182430"], { scale: 1.75, tail: "fin", extras: ["horns", "shell"], stade: 3 });
S("cervanctus", "Cervanctus", E, ["fee", "lumiere"], "legend", "spa", "beast", ["#f4f0e0", "#ffffff", "#ffe08a", "#8a8a70"], { scale: 2.2, extras: ["horns", "mane"], glow: true, legend: true, stade: 3, desc: "Le cerf sacré des vitraux, né de l'aurore." });
S("fenrixion", "Fenrixion", E, ["tenebres", "brume"], "legend", "atk", "fox", ["#22222e", "#4a4a5e", "#7ee0ff", "#0a0a12"], { scale: 2.2, tail: "long", extras: ["mane", "spikes"], glow: true, legend: true, stade: 3, desc: "Le loup des brumes du Nord qui dévore les étoiles." });
S("arthurion", "Arthurion", E, ["acier", "chevalerie"], "legend", "mix", "humanoid", ["#c8c8d8", "#f0f0f8", "#ffd24a", "#3a3a4a"], { scale: 2.1, extras: ["crest", "horns"], glow: true, legend: true, stade: 3, desc: "Le roi-chevalier dont l'épée scelle le serment des Quatre Continents." });
// ---- Espèces transrégionales (couvrent les types manquants)
S("voltik", "Voltik", "afikala", ["electrik"], "low", "spe", "hog", ["#ffd23f", "#fff3c4", "#d98a00", "#2a2208"], { tail: "bolt", extras: ["spikes"] });
S("givrelin", "Givrelin", "ameritopia", ["glace", "boreal"], "mid", "def", "bunny", ["#cfeeff", "#ffffff", "#6ee0e8", "#4a6a7a"], { tail: "puff" });
S("mentalon", "Mentalon", "ameritopia", ["psy", "totem"], "mid", "spa", "bat", ["#b878d8", "#f0d8ff", "#f95587", "#4a2a5a"], { glow: true });
S("ventalon", "Ventalon", "ashikawa", ["vent", "vol"], "mid", "spe", "bird", ["#bfe0f8", "#ffffff", "#5ab0e8", "#3a5a78"], { scale: 1.15, glow: true });
S("voltneon", "Voltnéon", "ashikawa", ["neon", "electrik"], "mid", "spe", "hog", ["#3a3a5a", "#e040c8", "#40e0ff", "#10102a"], { tail: "bolt", extras: ["spikes"], glow: true });
S("runeur", "Runeur", "euroterra", ["rune", "roche"], "mid", "def", "golem", ["#6a7a9a", "#b8c8e0", "#7ee0ff", "#2a3248"], { extras: ["crystals"], glow: true });
S("horlogolem", "Horlogolem", "euroterra", ["temps", "acier"], "mid", "def", "golem", ["#b08a4a", "#e8d8a8", "#ffd24a", "#4a3a1e"], { extras: ["shell"] });
S("bisonpanse", "Bisonpanse", "ameritopia", ["normal", "fee"], "mid", "tank", "beast", ["#8a6a50", "#f0d8c0", "#ff8fcf", "#3a2a20"], { scale: 1.3 });
S("tsurukea", "Tsurukéa", "ashikawa", ["vol", "fee"], "mid", "spa", "bird", ["#ffffff", "#ffe8f0", "#ff8fcf", "#c8402e"], {});
S("licornea", "Licornéa", "euroterra", ["fee", "normal"], "mid", "spa", "beast", ["#fff0f8", "#ffffff", "#ffa8d6", "#8a6a80"], { extras: ["horns", "mane"] });
write("pokemon.json", Object.values(species));

/* ------------------------------------------------------------------ */
/*  ARÈNES (32)                                                       */
/* ------------------------------------------------------------------ */
// [region, n, champion, titre, types, badgeId, badge, lieu, salle, phrase, équipe]
// équipe : espèces explicites (Afikala) ou "auto:<type>" résolu au chargement.
const lv = (base, n, step = 2) => Array.from({ length: n }, (_, i) => base + i * step);
const G = [];
const gym = (region, n, champion, tps, badgeId, badge, lieu, salle, phrase, team, base, step) => {
  const lvls = lv(base, team.length, step);
  G.push({ id: `gym_${region}_${n}`, region, numero: n, champion, role: "champion", typeSpecialise: tps, badge: `badge_${badgeId}`, nomBadge: badge, lieu, salle, phrase, equipe: team.map((e, i) => ({ espece: e, niveau: lvls[i] })), boost: n >= 6 ? "regional" : null });
};
gym("afikala", 1, "BAYO", ["normal", "sonore"], "rythme", "Rythme", "Cité Djembé", "Arène musicale : puzzles rythmiques", "Le rythme de la savane coule dans mes veines ! Montre-moi ta cadence !", ["rattamba", "girafonie"], 9, 2);
gym("afikala", 2, "NALA", ["insecte"], "colonie", "Colonie", "Bourgade Termitia", "Termitière géante : labyrinthe de tunnels", "Les insectes bâtissent des empires ! Peux-tu les renverser ?", ["termitron", "scarabor"], 15, 2);
gym("afikala", 3, "MARIAME", ["eau"], "courant", "Courant", "Ville Fluviana", "Arène flottante : combats sur des radeaux", "Les rivières sont les veines de notre terre. Sens leur puissance !", ["caimanox", "marehippo", "tigrabranche"], 20, 2);
gym("afikala", 4, "KWAME", ["plante", "savane"], "canopee", "Canopée", "Forêt de Baobabia", "Arène dans les canopées : grimper d'arbre en arbre", "La forêt est ma famille. Ses racines sont plus fortes que tout !", ["gorilliane", "baobabrute", "orchideadly"], 26, 2);
gym("afikala", 5, "ZUBERI", ["feu", "solaire"], "cratere", "Cratère", "Plateau Masakara", "Cratère volcanique : plateformes au-dessus de la lave", "Le feu de la terre brûle en moi ! Ose m'affronter !", ["hyenalave", "flamingrage", "rhinovolcan"], 32, 2);
gym("afikala", 6, "SANAA", ["spectre", "ancetre"], "ancetre", "Ancêtre", "Village Espritva", "Village de nuit : illusions et masques qui bougent", "Les esprits des ancêtres me guident. Entends-tu leur voix ?", ["masquespectre", "guepombre", "ancetron"], 38, 2);
gym("afikala", 7, "TARIQ", ["sol", "sable"], "mirage", "Mirage", "Oasis Mirajin", "Temple de sable : tempêtes et illusions", "Le désert cache ses secrets sous le sable. Creuse pour les trouver !", ["scorpiodune", "fennecsable", "serpedune", "scarasable"], 42, 2);
gym("afikala", 8, "MANDÉLA", ["combat"], "courage", "Courage", "Cap Espérance", "Colisée antique : épreuves de courage", "La vraie force vient du cœur. Prouve que le tien est indomptable !", ["zuluguerr", "buffleguerre", "aiglemartial", "lionbataille"], 45, 2);
const auto = (...t) => t.map((x) => `auto:${x}`);
const mk = (region, rows, base, step) => rows.forEach((r, i) => gym(region, i + 1, r[0], r[1], r[2], r[3], r[4], r[5], r[6], auto(...r[1], r[1][0]), base + i * step, 2));
mk("ameritopia", [
  ["PEPE", ["plante", "jungle"], "recolte", "Récolte", "Village Maïzena", "Champs de maïs en labyrinthe", "Le maïs pousse, la jungle gronde !"],
  ["IXCHEL", ["psy", "totem"], "prophetie", "Prophétie", "Cité Aztékia", "Pyramide à degrés : visions du futur", "Les étoiles m'ont dit que tu viendrais."],
  ["CLAY", ["roche"], "strate", "Strate", "Canyon Rouge", "Parois de canyon et éboulis", "Chaque strate raconte une histoire !"],
  ["FLORA", ["poison", "jungle"], "venin", "Venin", "Jungle Amazonia", "Pont de lianes au-dessus du fleuve", "Ma jungle est belle… et mortelle."],
  ["STONE", ["electrik", "industrie"], "neon", "Néon", "Mégapole Liberta", "Usine électrifiée sous la pluie", "La ville ne dort jamais, mes machines non plus !"],
  ["AUTUMN", ["fee"], "enchantement", "Enchantement", "Forêt d'Érable", "Clairière de feuilles rousses", "Les feuilles tombent, la magie reste."],
  ["GRIZZWALD", ["acier"], "forge", "Forge", "Montagnes Rocheuses", "Forge de mine géante", "L'acier se forge dans le feu et la patience."],
  ["AURORA", ["glace", "boreal"], "polaire", "Polaire", "Glaciers du Nord", "Palais de glace sous l'aurore", "Le Grand Nord ne pardonne pas."],
], 46, 3);
mk("ashikawa", [
  ["RAJAN", ["feu"], "epice", "Épice", "Île aux Épices", "Marché de braises et d'épices", "Mes piments brûlent plus fort que ton courage !"],
  ["CORALIA", ["eau"], "perle", "Perle", "Côte des Perles", "Bassin de koï et plongeoirs", "La perle naît dans la patience de l'eau."],
  ["TETSUO", ["acier", "chevalerie"], "lame", "Lame", "Forge des Lames", "Dojo de forgerons", "Ma lame ne connaît pas la peur."],
  ["HINATA", ["roche", "temps"], "magma", "Magma", "Montagne de Magma", "Temple de lave et d'horloges", "Le temps érode même la roche."],
  ["CYBER", ["electrik", "neon"], "circuit", "Circuit", "Néotokya", "Rues de néon et hologrammes", "Connecte-toi, dresseur, si tu l'oses !"],
  ["MEI LIN", ["plante", "bois"], "bambou", "Bambou", "Forêt de Bambou", "Dojo de bambous mouvants", "Plie comme le bambou, ne romps jamais."],
  ["BODHI", ["psy", "karma"], "nirvana", "Nirvana", "Temple d'Éveil", "Jardin zen aux illusions", "La paix est un combat intérieur."],
  ["KHAN", ["dragon", "vent"], "dynaste", "Dynaste", "Steppe du Vent", "Plateau de cavalerie céleste", "Chevauche le vent ou sois balayé !"],
], 68, 2);
mk("euroterra", [
  ["OLIVIA", ["plante"], "provence", "Provence", "Village Provencia", "Oliveraie et lavande", "Les oliviers me murmurent tes secrets."],
  ["MARCO", ["eau", "marin"], "ancre", "Ancre", "Port d'Ancre", "Pont de drakkar amarré", "Larguez les amarres, moussaillon !"],
  ["BELLA", ["normal"], "artiste", "Artiste", "Cité des Artistes", "Atelier de peintres et sculpteurs", "L'art est ma force, la grâce mon arme."],
  ["GLADIUS", ["combat", "chevalerie"], "gladiateur", "Gladiateur", "Arènes de Gladius", "Colisée de chevaliers", "Honneur et acier, voilà mon credo !"],
  ["VULCAIN", ["acier", "temps"], "engrenage", "Engrenage", "Cité des Engrenages", "Usine d'horloges géantes", "Chaque seconde compte, chaque rouage aussi."],
  ["CÉLESTIA", ["fee", "lumiere"], "vitrail", "Vitrail", "Cathédrale de Luminis", "Nef de vitraux scintillants", "La lumière te guidera… ou t'aveuglera."],
  ["GRIMM", ["tenebres", "brume"], "crepuscule", "Crépuscule", "Forêt Noire", "Sentier de brume et de contes", "Dans la brume, les contes prennent vie."],
  ["BJORN", ["glace", "rune"], "fjord", "Fjord", "Fjords du Nord", "Drakkar gelé et runes", "Par les runes de mes pères, tu ne passeras pas !"],
], 83, 2);
write("gyms.json", G);

console.log(`OK : ${typeIds.length} types, ${moves.length} capacités, ${Object.keys(species).length} espèces, ${G.length} arènes.`);
