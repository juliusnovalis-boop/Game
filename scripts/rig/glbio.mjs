// Lecture / écriture minimales de GLB (maillage Hunyuan : POSITION + indices, un seul primitive).
import fs from "node:fs";
export function readGlb(file) {
  const b = fs.readFileSync(file);
  if (b.toString("ascii", 0, 4) !== "glTF") throw new Error(`${file} : pas un GLB`);
  const jl = b.readUInt32LE(12);
  const json = JSON.parse(b.slice(20, 20 + jl).toString());
  const bin = Buffer.from(b.slice(20 + jl + 8));
  const prim = json.meshes[0].primitives[0];
  const pa = json.accessors[prim.attributes.POSITION];
  const ia = json.accessors[prim.indices];
  const pv = json.bufferViews[pa.bufferView];
  const iv = json.bufferViews[ia.bufferView];
  const pOff = (pv.byteOffset ?? 0) + (pa.byteOffset ?? 0);
  const iOff = (iv.byteOffset ?? 0) + (ia.byteOffset ?? 0);
  const pos = new Float32Array(bin.buffer.slice(bin.byteOffset + pOff, bin.byteOffset + pOff + pa.count * 12));
  const idx = ia.componentType === 5125 ? new Uint32Array(bin.buffer.slice(bin.byteOffset + iOff, bin.byteOffset + iOff + ia.count * 4)) : new Uint16Array(bin.buffer.slice(bin.byteOffset + iOff, bin.byteOffset + iOff + ia.count * 2));
  return { json, bin, pos, idx, pOff, pa };
}
export function writeGlb(file, g, newPos) {
  const { json, bin, pOff, pa } = g;
  Buffer.from(newPos.buffer, newPos.byteOffset, newPos.byteLength).copy(bin, pOff);
  const mn = [Infinity, Infinity, Infinity];
  const mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < newPos.length; i += 3) for (let k = 0; k < 3; k++) (mn[k] = Math.min(mn[k], newPos[i + k]), (mx[k] = Math.max(mx[k], newPos[i + k])));
  pa.min = mn;
  pa.max = mx;
  let js = Buffer.from(JSON.stringify(json));
  while (js.length % 4) js = Buffer.concat([js, Buffer.from(" ")]);
  let bb = bin;
  while (bb.length % 4) bb = Buffer.concat([bb, Buffer.from([0])]);
  const total = 12 + 8 + js.length + 8 + bb.length;
  const out = Buffer.alloc(total);
  out.write("glTF", 0, "ascii");
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(total, 8);
  out.writeUInt32LE(js.length, 12);
  out.write("JSON", 16, "ascii");
  js.copy(out, 20);
  out.writeUInt32LE(bb.length, 20 + js.length);
  out.write("BIN\0", 24 + js.length, "ascii");
  bb.copy(out, 28 + js.length);
  fs.writeFileSync(file, out);
}
