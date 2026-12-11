// Prépare la colorisation d'un modèle généré (Hunyuan3D ne rend QUE la forme).
//   node scripts/rig/bake-colors.mjs [id …]        (sans argument : tous les modèles de data/models.json ayant une image)
// Pour chaque modèle :
//   1. compare la silhouette du maillage d'origine à celle de l'illustration (IoU), avec et sans miroir → sens du regard ;
//   2. écrit l'orientation dans data/models.json (animaux : ±π/2 ; dresseurs, reconstruits de face : 0) ;
//   3. écrit src/assets/models/<id>.color.jpg : le sujet recadré à sa boîte englobante, fond blanc effacé, 256×256.
// Au chargement, le jeu projette cette image sur le maillage animé (voir src/components/three/riggedMesh.ts).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import jpeg from "jpeg-js";
import { PNG } from "pngjs";
import { readGlb } from "./glbio.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const IN = process.env.RIG_IN ?? path.join(root, "assets_src", "hunyuan");
const modelsPath = path.join(root, "data", "models.json");
const cfg = JSON.parse(fs.readFileSync(modelsPath, "utf8"));
const wanted = new Set(process.argv.slice(2));
const SIZE = 256;

function readImage(file) {
  const b = fs.readFileSync(file);
  if (b[0] === 0xff && b[1] === 0xd8) return jpeg.decode(b, { useTArray: true, formatAsRGBA: true });
  if (b[0] === 0x89 && b[1] === 0x50) return PNG.sync.read(b);
  throw new Error(`${file} : format d'image inconnu`);
}

/** Masque du sujet : tout ce qui n'est PAS du fond blanc relié aux bords. */
function subjectMask(img) {
  const { width: w, height: h, data } = img;
  const isWhite = (i) => data[i * 4] >= 244 && data[i * 4 + 1] >= 244 && data[i * 4 + 2] >= 244;
  const bg = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    const i = y * w + x;
    if (!bg[i] && isWhite(i)) (bg[i] = 1, stack.push(i));
  };
  for (let x = 0; x < w; x++) (push(x, 0), push(x, h - 1));
  for (let y = 0; y < h; y++) (push(0, y), push(w - 1, y));
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    const y = (i / w) | 0;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = bg[i] ? 0 : 1;
  const col = new Uint32Array(w);
  const row = new Uint32Array(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) (col[x]++, row[y]++);
  const first = (arr, min) => arr.findIndex((v) => v >= min);
  const last = (arr, min) => arr.length - 1 - [...arr].reverse().findIndex((v) => v >= min);
  return { mask, w, h, x0: first(col, 3), x1: last(col, 3), y0: first(row, 3), y1: last(row, 3) };
}

/* ------------------------------ Silhouettes ------------------------------- */
const G = 96;
function imageGrid(m) {
  const g = new Uint8Array(G * G);
  const bw = m.x1 - m.x0 + 1;
  const bh = m.y1 - m.y0 + 1;
  for (let gy = 0; gy < G; gy++)
    for (let gx = 0; gx < G; gx++) {
      let n = 0;
      let t = 0;
      const xa = m.x0 + Math.floor((gx * bw) / G);
      const xb = m.x0 + Math.floor(((gx + 1) * bw) / G);
      const ya = m.y0 + Math.floor((gy * bh) / G);
      const yb = m.y0 + Math.floor(((gy + 1) * bh) / G);
      for (let y = ya; y <= yb; y += 2) for (let x = xa; x <= xb; x += 2) (t++, (n += m.mask[y * m.w + x]));
      g[gy * G + gx] = t && n / t > 0.4 ? 1 : 0;
    }
  return g;
}
function meshGrid(glb, bbox, flip) {
  const g = new Uint8Array(G * G);
  const { pos, idx } = glb;
  const px = (i) => (flip ? 1 - (pos[i * 3] - bbox.minX) / (bbox.maxX - bbox.minX) : (pos[i * 3] - bbox.minX) / (bbox.maxX - bbox.minX)) * G;
  const py = (i) => (1 - (pos[i * 3 + 1] - bbox.minY) / (bbox.maxY - bbox.minY)) * G;
  const tris = idx.length / 3;
  for (let f = 0; f < tris; f++) {
    const a = idx[f * 3], b = idx[f * 3 + 1], c = idx[f * 3 + 2];
    const [ax, ay, bx, by, cx, cy] = [px(a), py(a), px(b), py(b), px(c), py(c)];
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(G - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(G - 1, Math.ceil(Math.max(ay, by, cy)));
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        if (Math.abs(den) < 1e-9) { g[y * G + x] = 1; continue; }
        const sx = x + 0.5, sy = y + 0.5;
        const l1 = ((by - cy) * (sx - cx) + (cx - bx) * (sy - cy)) / den;
        const l2 = ((cy - ay) * (sx - cx) + (ax - cx) * (sy - cy)) / den;
        if (l1 >= -0.15 && l2 >= -0.15 && 1 - l1 - l2 >= -0.15) g[y * G + x] = 1;
      }
  }
  return g;
}
const iou = (a, b) => {
  let i = 0, u = 0;
  for (let k = 0; k < a.length; k++) (a[k] && b[k] && i++, (a[k] || b[k]) && u++);
  return u ? i / u : 0;
};

/* --------------------------- Champ de couleur ------------------------------ */
function colorField(img, m) {
  const { width: w, data } = img;
  const bw = m.x1 - m.x0 + 1;
  const bh = m.y1 - m.y0 + 1;
  // érosion du masque (2 px) : on évite le liseré blanc anti-crénelé
  const eroded = new Uint8Array(m.mask.length);
  for (let y = 2; y < m.h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      let ok = 1;
      for (let dy = -2; dy <= 2 && ok; dy += 2) for (let dx = -2; dx <= 2; dx += 2) if (!m.mask[(y + dy) * w + x + dx]) { ok = 0; break; }
      eroded[y * w + x] = ok;
    }
  const sum = new Float64Array(SIZE * SIZE * 3);
  const cnt = new Uint32Array(SIZE * SIZE);
  for (let y = m.y0; y <= m.y1; y++)
    for (let x = m.x0; x <= m.x1; x++) {
      if (!eroded[y * w + x]) continue;
      const gx = Math.min(SIZE - 1, Math.floor(((x - m.x0) / bw) * SIZE));
      const gy = Math.min(SIZE - 1, Math.floor(((y - m.y0) / bh) * SIZE));
      const o = (y * w + x) * 4;
      const k = gy * SIZE + gx;
      sum[k * 3] += data[o]; sum[k * 3 + 1] += data[o + 1]; sum[k * 3 + 2] += data[o + 2];
      cnt[k]++;
    }
  const rgb = new Float32Array(SIZE * SIZE * 3);
  const filled = new Uint8Array(SIZE * SIZE);
  for (let k = 0; k < SIZE * SIZE; k++) if (cnt[k]) { filled[k] = 1; for (let c = 0; c < 3; c++) rgb[k * 3 + c] = sum[k * 3 + c] / cnt[k]; }
  // remplissage des cases vides par la couleur voisine la plus proche (dilatations successives)
  for (let pass = 0; pass < SIZE; pass++) {
    const add = [];
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const k = y * SIZE + x;
        if (filled[k]) continue;
        let r = 0, g = 0, b = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= SIZE || yy >= SIZE) continue;
          const q = yy * SIZE + xx;
          if (filled[q]) { r += rgb[q * 3]; g += rgb[q * 3 + 1]; b += rgb[q * 3 + 2]; n++; }
        }
        if (n) add.push([k, r / n, g / n, b / n]);
      }
    if (!add.length) break;
    for (const [k, r, g, b] of add) { rgb[k * 3] = r; rgb[k * 3 + 1] = g; rgb[k * 3 + 2] = b; filled[k] = 1; }
  }
  const out = Buffer.alloc(SIZE * SIZE * 4);
  for (let k = 0; k < SIZE * SIZE; k++) { out[k * 4] = rgb[k * 3]; out[k * 4 + 1] = rgb[k * 3 + 1]; out[k * 4 + 2] = rgb[k * 3 + 2]; out[k * 4 + 3] = 255; }
  return jpeg.encode({ data: out, width: SIZE, height: SIZE }, 90).data;
}

/* ---------------------------------- Boucle --------------------------------- */
let done = 0;
for (const entry of cfg.modeles) {
  if (!entry.image) continue;
  const id = entry.espece ?? entry.dresseur;
  if (wanted.size && !wanted.has(id)) continue;
  const src = path.join(IN, `${id}.glb`);
  if (!fs.existsSync(src)) { console.log(`${id} : maillage source absent (${src}), ignoré`); continue; }
  const glb = readGlb(src);
  const img = readImage(path.join(root, entry.image));
  const m = subjectMask(img);
  const bbox = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (let i = 0; i < glb.pos.length; i += 3) {
    bbox.minX = Math.min(bbox.minX, glb.pos[i]); bbox.maxX = Math.max(bbox.maxX, glb.pos[i]);
    bbox.minY = Math.min(bbox.minY, glb.pos[i + 1]); bbox.maxY = Math.max(bbox.maxY, glb.pos[i + 1]);
  }
  const ig = imageGrid(m);
  const i0 = iou(ig, meshGrid(glb, bbox, false));
  const i1 = iou(ig, meshGrid(glb, bbox, true));
  const ambigu = Math.abs(i0 - i1) < 0.1;
  // Hunyuan conserve le sens gauche-droite de l'image (aucun miroir observé sur les cas nets) : on ne retourne l'image
  // que si le miroir est nettement meilleur (marge ≥ 0,10).
  const flip = i1 - i0 >= 0.1;
  entry.orientation = entry.dresseur ? 0 : flip ? -Math.PI / 2 : Math.PI / 2;
  entry.calage = { iou: Math.round((flip ? i1 : i0) * 100) / 100, miroir: flip, ambigu };
  entry.couleurs = `${id}.color.jpg`;
  fs.writeFileSync(path.join(root, "src", "assets", "models", entry.couleurs), colorField(img, m));
  console.log(`${id.padEnd(14)} IoU ${(flip ? i1 : i0).toFixed(2)} (sans miroir ${i0.toFixed(2)} / miroir ${i1.toFixed(2)})${ambigu ? " · AMBIGU" : ""} · orientation ${entry.orientation.toFixed(3)}`);
  done++;
}
fs.writeFileSync(modelsPath, JSON.stringify(cfg, null, 2) + "\n");
console.log(`Champs de couleur écrits pour ${done} modèle(s).`);
