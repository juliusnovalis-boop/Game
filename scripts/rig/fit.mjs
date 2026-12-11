// Normalisation + calage du squelette Mesh2Motion sur un maillage Hunyuan (repères mesurés sur le maillage).
//   node scripts/rig/fit.mjs <id> <human|quad>
// Entrées  : $RIG_IN/<id>.glb (maillage 40K de hy3d.dev), $RIG_WORK/template-{human,fox}.json (gabarits Mesh2Motion)
// Sorties  : $RIG_WORK/<id>.prepped.glb (maillage orienté, mis à l'échelle), <id>.bones.json (position de chaque os), <id>.report.json
//
// Point clé : Mesh2Motion supprime les positions animées sauf celle du bassin (pelvis/hips), laissée en coordonnées du gabarit.
// Le maillage est donc mis à l'échelle pour que SON bassin tombe exactement sur le bassin du gabarit.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readGlb, writeGlb } from "./glbio.mjs";

const SB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const IN = process.env.RIG_IN ?? "/tmp/gen/out40";
const WORK = process.env.RIG_WORK ?? "/tmp/gen/work";
const models = JSON.parse(fs.readFileSync(`${SB}/data/models.json`, "utf8")).modeles;
const [, , id, kind] = process.argv;
const entry = models.find((m) => m.espece === id || m.dresseur === id);
if (!entry) throw new Error(`modèle inconnu : ${id}`);
const theta = entry.orientation ?? 0;

const g = readGlb(`${IN}/${id}.glb`);
const n = g.pos.length / 3;

/* ------------------------------ outils ----------------------------------- */
const pct = (arr, p) => {
  if (!arr.length) return NaN;
  const a = Float64Array.from(arr).sort();
  return a[Math.min(a.length - 1, Math.max(0, Math.round(p * (a.length - 1))))];
};
const mean = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Interpolation linéaire par morceaux (extrapolation sur la pente des extrémités). */
function pm(v, T, M) {
  for (let i = 0; i < T.length - 1; i++) if (v <= T[i + 1] || i === T.length - 2) return M[i] + ((v - T[i]) / (T[i + 1] - T[i])) * (M[i + 1] - M[i]);
  return v;
}

// 1) rotation autour de Y (orientation du modèle), puis sol à y = 0
const P = new Float32Array(g.pos.length);
const c = Math.cos(theta);
const s = Math.sin(theta);
for (let i = 0; i < n; i++) {
  const x = g.pos[i * 3];
  const y = g.pos[i * 3 + 1];
  const z = g.pos[i * 3 + 2];
  P[i * 3] = x * c + z * s;
  P[i * 3 + 1] = y;
  P[i * 3 + 2] = -x * s + z * c;
}
// 1b) lacet : Hunyuan reconstruit la créature dans la pose de l'illustration (souvent de trois-quarts). On cherche l'angle qui rend
//     la vue de dessus la plus symétrique gauche/droite (IoU d'une grille d'occupation et de son miroir), dans ±70° autour de l'axe choisi.
const SYM = 44;
function symScore(phi) {
  const cs = Math.cos(phi), sn = Math.sin(phi);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const X = new Float32Array(n), Z = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], z = P[i * 3 + 2];
    X[i] = x * cs + z * sn; Z[i] = -x * sn + z * cs;
    if (X[i] < x0) x0 = X[i]; if (X[i] > x1) x1 = X[i]; if (Z[i] < z0) z0 = Z[i]; if (Z[i] > z1) z1 = Z[i];
  }
  const half = Math.max(x1 - x0, 1e-6) / 2, xm = (x0 + x1) / 2;
  const grid = new Uint8Array(SYM * SYM);
  for (let i = 0; i < n; i += 2) {
    const gx = Math.min(SYM - 1, Math.floor(((X[i] - xm) / half / 2 + 0.5) * SYM));
    const gz = Math.min(SYM - 1, Math.floor(((Z[i] - z0) / Math.max(z1 - z0, 1e-6)) * SYM));
    grid[gz * SYM + gx] = 1;
  }
  let inter = 0, uni = 0;
  for (let gz = 0; gz < SYM; gz++) for (let gx = 0; gx < SYM; gx++) { const a = grid[gz * SYM + gx], b = grid[gz * SYM + (SYM - 1 - gx)]; if (a && b) inter++; if (a || b) uni++; }
  return inter / uni;
}
let lacet = 0, best = symScore(0);
const base = best;
for (let d = -70; d <= 70; d += 2) { const sc = symScore((d * Math.PI) / 180); if (sc > best) { best = sc; lacet = (d * Math.PI) / 180; } }
for (let d = -2; d <= 2; d += 0.5) { const phi = lacet + (d * Math.PI) / 180; const sc = symScore(phi); if (sc > best) { best = sc; lacet = phi; } }
if (best - base < 0.015) lacet = 0; // gain négligeable : on ne touche à rien
{
  const cs = Math.cos(lacet), sn = Math.sin(lacet);
  for (let i = 0; i < n; i++) { const x = P[i * 3], z = P[i * 3 + 2]; P[i * 3] = x * cs + z * sn; P[i * 3 + 2] = -x * sn + z * cs; }
}
entry.lacet = +lacet.toFixed(4);
{ // mémorisé pour que le jeu retrouve le repère de l'image lors de la projection des couleurs
  const all = JSON.parse(fs.readFileSync(`${SB}/data/models.json`, 'utf8'));
  const e = all.modeles.find((m) => m.id === entry.id);
  e.lacet = entry.lacet;
  fs.writeFileSync(`${SB}/data/models.json`, JSON.stringify(all, null, 2) + '\n');
}
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
for (let i = 0; i < n; i++) {
  minX = Math.min(minX, P[i * 3]); maxX = Math.max(maxX, P[i * 3]);
  minY = Math.min(minY, P[i * 3 + 1]); maxY = Math.max(maxY, P[i * 3 + 1]);
  minZ = Math.min(minZ, P[i * 3 + 2]); maxZ = Math.max(maxZ, P[i * 3 + 2]);
}
for (let i = 0; i < n; i++) P[i * 3 + 1] -= minY;
maxY -= minY;
const H = maxY;
const xc = (minX + maxX) / 2;
const verts = Array.from({ length: n }, (_, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
const where = (f) => verts.filter(f);

const tpl = JSON.parse(fs.readFileSync(`${WORK}/template-${kind === "human" ? "human" : "fox"}.json`, "utf8"));
const T = Object.fromEntries(tpl.map((b) => [b.name, b.pos]));
const target = {}; // positions dans le repère maillage (avant échelle finale)
const report = { id, kind, H: +H.toFixed(3), lacetDeg: +((lacet * 180) / Math.PI).toFixed(1), symetrie: +best.toFixed(2), symetrieAvant: +base.toFixed(2) };
let hips; // [y, z] du bassin dans le repère maillage

/* ------------------------------ HUMAIN ----------------------------------- */
if (kind === "human") {
  const W = maxX - minX;
  const zc = pct(where((v) => v[1] > 0.45 * H && v[1] < 0.7 * H).map((v) => v[2]), 0.5);
  // entrejambe : le plus haut y où la colonne centrale est vide
  let crotch = 0.3 * H;
  for (let y = 0.62 * H; y > 0.15 * H; y -= 0.01 * H) {
    const occ = verts.filter((v) => Math.abs(v[0] - xc) < 0.04 * W && Math.abs(v[1] - y) < 0.012 * H).length;
    if (occ <= 3) { crotch = y; break; }
  }
  const pelvisY = clamp(crotch + 0.06 * H, 0.44 * H, 0.56 * H);
  // creux du cou : largeur minimale dans [0.66H, 0.9H]
  const wAt = (y) => { const xs = where((v) => Math.abs(v[1] - y) < 0.012 * H).map((v) => v[0]); return xs.length > 10 ? pct(xs, 0.98) - pct(xs, 0.02) : Infinity; };
  let neckY = 0.8 * H, best = Infinity;
  // plage anatomique : le creux du cou est entre 0,72 H et 0,86 H (une queue de tresses ou un chapeau peut fausser le minimum)
  for (let y = 0.72 * H; y < 0.86 * H; y += 0.01 * H) { const w = (wAt(y - 0.01 * H) + wAt(y) + wAt(y + 0.01 * H)) / 3; if (w < best) { best = w; neckY = y; } }
  if (neckY > 0.845 * H || neckY < 0.725 * H) neckY = 0.8 * H; // minimum collé à une borne : mesure non fiable, proportion du gabarit
  const shoulderY = neckY - 0.045 * H;
  const swx = (() => { const xs = where((v) => Math.abs(v[1] - (shoulderY - 0.02 * H)) < 0.015 * H).map((v) => v[0]); return (pct(xs, 0.98) - pct(xs, 0.02)) / 2; })();
  // mains : x extrêmes dans la bande des hanches
  const hand = (sign) => {
    const side = where((v) => v[1] > 0.3 * H && v[1] < 0.58 * H && sign * (v[0] - xc) > 0);
    const m = pct(side.map((v) => Math.abs(v[0] - xc)), 0.985);
    const ext = side.filter((v) => Math.abs(v[0] - xc) > 0.86 * m);
    return [mean(ext.map((v) => v[0])), mean(ext.map((v) => v[1])), mean(ext.map((v) => v[2]))];
  };
  const foot = (sign) => {
    const f = where((v) => v[1] < 0.05 * H && sign * (v[0] - xc) > 0);
    return { x: mean(f.map((v) => v[0])), z: mean(f.map((v) => v[2])), toe: pct(f.map((v) => v[2]), 0.97) };
  };
  const HL = hand(+1), HR = hand(-1), FL = foot(+1), FR = foot(-1);
  Object.assign(report, { pelvisY: +pelvisY.toFixed(3), neckY: +neckY.toFixed(3), shoulderY: +shoulderY.toFixed(3), shoulderHalfW: +swx.toFixed(3), handL: HL.map((v) => +v.toFixed(2)), handR: HR.map((v) => +v.toFixed(2)) });

  const ymap = (y) => pm(y, [0, 0.92, 1.45, 1.64], [0, pelvisY, neckY, 0.995 * H]);
  for (const b of tpl) {
    const ty = b.pos[1];
    let p = [xc, ymap(ty), zc];
    const side = b.name.endsWith("_l") ? 1 : b.name.endsWith("_r") ? -1 : 0;
    const F = side > 0 ? FL : FR;
    const Hh = side > 0 ? HL : HR;
    if (b.name === "root") p = [xc, 0, zc];
    else if (b.name.startsWith("clavicle")) p = [xc + side * 0.03 * W, shoulderY + 0.02 * H, zc];
    else if (b.name.startsWith("upperarm")) p = [xc + side * swx * 0.78, shoulderY, zc];
    else if (b.name.startsWith("hand")) p = [Hh[0], Hh[1] + 0.035 * H, Hh[2]];
    else if (b.name.startsWith("middle_01")) p = [Hh[0], Hh[1] - 0.045 * H, Hh[2]];
    else if (b.name.startsWith("thigh")) p = [xc + (F.x - xc) * 0.8, pelvisY, zc];
    else if (b.name.startsWith("calf")) p = [F.x, pelvisY * 0.5, (zc + F.z) / 2];
    else if (b.name.startsWith("foot")) p = [F.x, 0.075 * H, F.z - 0.03 * H];
    else if (b.name.startsWith("ball_leaf")) p = [F.x, 0.01 * H, F.toe];
    else if (b.name.startsWith("ball")) p = [F.x, 0.025 * H, F.z + 0.04 * H];
    target[b.name] = p;
  }
  for (const side of ["l", "r"]) { // coude : milieu épaule–poignet, légèrement en arrière
    const u = target[`upperarm_${side}`], h = target[`hand_${side}`];
    target[`lowerarm_${side}`] = [(u[0] + h[0]) / 2, (u[1] + h[1]) / 2, (u[2] + h[2]) / 2 - 0.01 * H];
  }
  hips = [target.pelvis[1], target.pelvis[2]];
  report.hips = hips;
} else {
  /* ----------------------------- QUADRUPÈDE ------------------------------- */
  const L = maxZ - minZ;
  const low = where((v) => v[1] < 0.1 * H);
  const km = (pts) => { // 2 groupes sur z (k-means, init aux extrêmes)
    if (pts.length < 8) return [pts, []];
    let a = Math.min(...pts.map((p) => p[2])), b = Math.max(...pts.map((p) => p[2]));
    let A = [], B = [];
    for (let it = 0; it < 12; it++) { A = pts.filter((p) => Math.abs(p[2] - a) <= Math.abs(p[2] - b)); B = pts.filter((p) => Math.abs(p[2] - a) > Math.abs(p[2] - b)); if (!A.length || !B.length) break; a = mean(A.map((p) => p[2])); b = mean(B.map((p) => p[2])); }
    return [A, B];
  };
  const groups = [];
  for (const sign of [1, -1]) {
    const side = low.filter((v) => sign * (v[0] - xc) > 0);
    const [A, B] = km(side);
    const rear = mean(A.map((p) => p[2])) < mean(B.map((p) => p[2])) ? [A, B] : [B, A];
    groups.push({ sign, rear: rear[0], front: rear[1] });
  }
  const gc = (pts) => [mean(pts.map((p) => p[0])), mean(pts.map((p) => p[2]))];
  const feet = { rl: gc(groups[0].rear), fl: gc(groups[0].front), rr: gc(groups[1].rear), fr: gc(groups[1].front) };
  const legHalf = mean([Math.abs(feet.rl[0] - xc), Math.abs(feet.fl[0] - xc), Math.abs(feet.rr[0] - xc), Math.abs(feet.fr[0] - xc)]);
  let zrf = mean([feet.rl[1], feet.rr[1]]);
  let zff = mean([feet.fl[1], feet.fr[1]]);
  if (!(zff - zrf > 0.15 * L)) { zrf = minZ + 0.28 * L; zff = minZ + 0.66 * L; report.avertissement = "pieds mal séparés : repli proportionnel"; }
  // dos et ventre entre les pattes
  const zlo = zrf + 0.3 * (zff - zrf), zhi = zff - 0.3 * (zff - zrf);
  const tops = [], bellies = [];
  for (let z = zlo; z <= zhi; z += (zhi - zlo) / 8 || 1) {
    const sl = where((v) => Math.abs(v[2] - z) < 0.02 * L);
    if (sl.length > 10) { tops.push(pct(sl.map((v) => v[1]), 0.99)); const mid = sl.filter((v) => Math.abs(v[0] - xc) < 0.35 * legHalf); if (mid.length > 5) bellies.push(pct(mid.map((v) => v[1]), 0.03)); }
  }
  const Hd = pct(tops, 0.5);
  const Hb = bellies.length ? pct(bellies, 0.5) : 0.35 * H;
  const hipY = Hb + 0.6 * (Hd - Hb);
  const headVerts = where((v) => v[2] > maxZ - 0.12 * L);
  const headY = pct(headVerts.map((v) => v[1]), 0.5);
  Object.assign(report, { L: +L.toFixed(3), legHalf: +legHalf.toFixed(3), zrf: +zrf.toFixed(3), zff: +zff.toFixed(3), Hd: +Hd.toFixed(3), Hb: +Hb.toFixed(3), hipY: +hipY.toFixed(3), headY: +headY.toFixed(3) });
  // garde-fous de monotonie
  const zA = [minZ, zrf, zff, maxZ];
  if (zA[0] > zA[1] - 0.05 * L) zA[0] = zA[1] - 0.12 * L;
  if (zA[3] < zA[2] + 0.05 * L) zA[3] = zA[2] + 0.12 * L;
  const yA = [0.005 * H, hipY, Math.max(headY, hipY + 0.05 * H), Math.max(maxY, headY + 0.05 * H)];
  const zmap = (z) => pm(z, [-2.07, -0.76, 0.43, 1.43], zA);
  const ymap = (y) => pm(y, [0.03, 1.07, 1.33, 1.67], yA);
  const xs = legHalf / 0.16;
  for (const b of tpl) target[b.name] = [xc + b.pos[0] * xs, ymap(b.pos[1]), zmap(b.pos[2])];
  target.root = [xc, 0, target.hips[2]];
  hips = [target.hips[1], target.hips[2]];
  report.hips = hips;
}

/* --------- échelle finale : le bassin du maillage tombe sur le bassin du gabarit --------- */
const hipName = kind === "human" ? "pelvis" : "hips";
const [, thy, thz] = T[hipName];
const S = thy / hips[0];
const tf = (p) => [S * (p[0] - xc), S * p[1], S * (p[2] - hips[1]) + thz];
const out = new Float32Array(g.pos.length);
for (let i = 0; i < n; i++) { const q = tf(verts[i]); out[i * 3] = q[0]; out[i * 3 + 1] = q[1]; out[i * 3 + 2] = q[2]; }
fs.mkdirSync(WORK, { recursive: true });
writeGlb(`${WORK}/${id}.prepped.glb`, g, out);
const bones = {};
for (const b of tpl) bones[b.name] = tf(target[b.name]).map((v) => +v.toFixed(4));
bones.root = [0, 0, 0];
fs.writeFileSync(`${WORK}/${id}.bones.json`, JSON.stringify({ kind, order: tpl.map((b) => b.name), bones }, null, 1));
report.scale = +S.toFixed(3);
report.finalHeight = +(S * H).toFixed(3);
fs.writeFileSync(`${WORK}/${id}.report.json`, JSON.stringify(report, null, 1));
console.log(id, JSON.stringify(report));
