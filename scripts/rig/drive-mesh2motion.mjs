// Pilote Mesh2Motion (local) : charge le maillage normalisé, place les os, lie, choisit les animations, exporte.
import { chromium } from "playwright";
import fs from "node:fs";
const [, , id, rigLabel, step = "fit"] = process.argv; // step : fit | bind | export
const shots = "/home/user/sandbox/.tmpshots";
const fit = JSON.parse(fs.readFileSync(`/tmp/gen/work/${id}.bones.json`, "utf8"));
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--no-sandbox", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 200)));
page.on("console", (m) => m.type() === "error" && console.log("console.error", m.text().slice(0, 160)));
await page.goto("http://127.0.0.1:5174/create.html", { waitUntil: "load", timeout: 90000 });
await page.waitForTimeout(4500);
await page.setInputFiles("#model-upload", `/tmp/gen/work/${id}.prepped.glb`);
await page.waitForTimeout(5000);
await page.selectOption("#skeleton-selection", { label: rigLabel });
await page.waitForTimeout(1500);
if (rigLabel === "Human") await page.selectOption("#hand-skeleton-selection", { label: "Single Hand Bone" }).catch(() => {});
await page.click("#load-skeleton-button");
await page.waitForTimeout(4500);

// Place chaque os à sa position monde cible (parents d'abord)
const res = await page.evaluate((fit) => {
  const e = window.__m2m;
  const arm = e.edit_skeleton_step.armature();
  const THREE_V = arm.position.constructor;
  arm.updateWorldMatrix(true, true);
  const bones = {};
  arm.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  let moved = 0, missing = [];
  for (const name of fit.order) {
    const b = bones[name];
    if (!b) { missing.push(name); continue; }
    const t = fit.bones[name];
    const v = new THREE_V(t[0], t[1], t[2]);
    if (b.parent) { b.parent.updateWorldMatrix(true, false); b.parent.worldToLocal(v); }
    b.position.copy(v);
    b.updateMatrixWorld(true);
    moved++;
  }
  arm.updateWorldMatrix(true, true);
  return { moved, missing };
}, fit);
console.log("os déplacés:", res.moved, "manquants:", res.missing.join(",") || "aucun");
await page.waitForTimeout(1500);
await page.screenshot({ path: `${shots}/rig-${id}-fit.png` });
if (step === "fit") { await browser.close(); process.exit(0); }
await page.click('#action_bind_pose');
await page.waitForTimeout(9000);
const ANIMS = {
  Human: ['idle-a', 'walk-happy', 'jog', 'victory', 'greeting', 'jump-air'],
  Fox: ['idle', 'walk', 'trot', 'run', 'bite', 'death', 'jump'],
  Horse: ['idle', 'walk', 'trot', 'run', 'kick', 'death'],
}[rigLabel];
let picked = 0;
for (const a of ANIMS) {
  const ok = await page.evaluate((name) => { const el = [...document.querySelectorAll('input[type=checkbox]')].find((e) => (e.value || '').endsWith('/' + name + '.glb')); if (!el) return false; if (!el.checked) el.click(); return true; }, a);
  if (ok) picked++; else console.log('animation introuvable:', a);
  await page.waitForTimeout(250);
}
console.log('animations cochées:', picked, '/', ANIMS.length);
await page.waitForTimeout(1500);
const dlInfo = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /download/i.test(b.innerText + b.id)).map((b) => b.id + ':' + b.innerText.trim().replace(/\s+/g, ' ') + ':' + b.disabled));
console.log('boutons download:', dlInfo.join(' | '));
const out = '/tmp/gen/work/' + id + '.rigged.glb';
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /^\s*download/i.test(x.innerText) && !x.disabled); b.click(); })]);
await dl.saveAs(out);
console.log('exporté:', dl.suggestedFilename(), fs.statSync(out).size, 'octets');
await page.screenshot({ path: shots + '/rig-' + id + '-export.png' });
await browser.close();
