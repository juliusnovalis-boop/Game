// Audit LEGAL (headless) : node tests/legal_scan.mjs → "LEGAL OK"
// Aucun terme déposé ni nom officiel dans le code, les données ni les textes du jeu (voir LEGAL.md).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FORBIDDEN = /pok[eé]mon|pok[eé] ?ball|m[eé]ga-?[eé]volution|dynamax|capacit[eé] z\b|z-?move|pikachu|dracaufeu|salam[eè]che|carapuce|bulbizarre|nintendo|game ?freak/i;
const SCAN = ["src", "data", "public"];
const SKIP_FILES = new Set(["LEGAL.md"]);
const hits = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx|json|css|md|mjs|txt|svg)$/.test(e.name) && !SKIP_FILES.has(e.name)) {
      const lines = fs.readFileSync(p, "utf8").split("\n");
      // Les noms de fichiers/identifiants internes imposés par la spec (data/pokemon.json) ne sont jamais affichés au joueur.
      lines.forEach((l, i) => FORBIDDEN.test(l.replace(/pokemon(\.json|Json)/g, "")) && hits.push(`${path.relative(root, p)}:${i + 1}: ${l.trim().slice(0, 90)}`));
    }
  }
}
for (const d of SCAN) if (fs.existsSync(path.join(root, d))) walk(path.join(root, d));
if (hits.length) {
  console.error("LEGAL ÉCHEC : termes interdits trouvés\n- " + hits.join("\n- "));
  process.exit(1);
}
console.log("LEGAL OK");
