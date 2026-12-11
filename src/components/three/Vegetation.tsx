"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WORLD } from "@/game/data";
import { getWorldData } from "@/game/world";
import { live, useGame } from "@/game/store";
import { getGradientMap } from "./toon";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function bake(
  source: THREE.BufferGeometry,
  position: [number, number, number],
  scale: [number, number, number],
  base: string,
  top: string,
  y0: number,
  y1: number,
) {
  let g = source.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...position), new THREE.Quaternion(), new THREE.Vector3(...scale)));
  if (g.index) g = g.toNonIndexed();
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cb = new THREE.Color(base);
  const ct = new THREE.Color(top);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    tmp.copy(cb).lerp(ct, clamp01((pos.getY(i) - y0) / (y1 - y0)));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  for (const key of Object.keys(g.attributes)) {
    if (!["position", "normal", "uv", "color"].includes(key)) g.deleteAttribute(key);
  }
  return g;
}

function buildBroadleaf() {
  const parts = [
    bake(new THREE.CylinderGeometry(0.12, 0.2, 1.4, 7), [0, 0.7, 0], [1, 1, 1], "#5e4029", "#7d5a3a", 0, 1.4),
    bake(new THREE.IcosahedronGeometry(1.0, 1), [0, 1.95, 0], [1, 0.86, 1], "#3a923a", "#9ad95c", 1.1, 2.8),
    bake(new THREE.IcosahedronGeometry(0.72, 1), [0.62, 1.55, 0.22], [1, 0.9, 1], "#3a923a", "#8fd458", 0.9, 2.3),
    bake(new THREE.IcosahedronGeometry(0.66, 1), [-0.55, 2.3, -0.28], [1, 0.9, 1], "#3f9a3c", "#a6e062", 1.6, 3.0),
  ];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function buildPine() {
  const parts = [
    bake(new THREE.CylinderGeometry(0.1, 0.17, 1.1, 7), [0, 0.55, 0], [1, 1, 1], "#5a3d28", "#755236", 0, 1.1),
    bake(new THREE.ConeGeometry(1.18, 1.5, 9), [0, 1.55, 0], [1, 1, 1], "#25704f", "#5cae7a", 0.8, 2.3),
    bake(new THREE.ConeGeometry(0.92, 1.4, 9), [0, 2.35, 0], [1, 1, 1], "#2a7a55", "#68ba84", 1.6, 3.1),
    bake(new THREE.ConeGeometry(0.64, 1.3, 9), [0, 3.1, 0], [1, 1, 1], "#2f865c", "#79c892", 2.4, 3.8),
  ];
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function buildBaobab() {
  const parts = [
    bake(new THREE.CylinderGeometry(0.5, 0.78, 2.4, 9), [0, 1.2, 0], [1, 1, 1], "#7a6048", "#a08a6a", 0, 2.4),
    bake(new THREE.IcosahedronGeometry(1.2, 1), [0, 2.9, 0], [1.7, 0.5, 1.7], "#6a7a30", "#b4bc4a", 2.5, 3.5),
    bake(new THREE.IcosahedronGeometry(0.8, 1), [0.9, 2.6, 0.4], [1.2, 0.45, 1.2], "#6a7a30", "#a8b444", 2.3, 3.0),
  ];
  const m = mergeGeometries(parts, false);
  parts.forEach((x) => x.dispose());
  return m;
}
function buildAcacia() {
  const parts = [
    bake(new THREE.CylinderGeometry(0.09, 0.17, 2.0, 6), [0, 1.0, 0], [1, 1, 1], "#5e4029", "#8a6a44", 0, 2.0),
    bake(new THREE.IcosahedronGeometry(1.3, 1), [0, 2.2, 0], [1.6, 0.28, 1.6], "#6e8c34", "#b0c858", 1.9, 2.6),
  ];
  const m = mergeGeometries(parts, false);
  parts.forEach((x) => x.dispose());
  return m;
}
function buildPalm() {
  const parts = [bake(new THREE.CylinderGeometry(0.1, 0.19, 2.8, 7), [0, 1.4, 0], [1, 1, 1], "#7a5a38", "#a8865a", 0, 2.8)];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.ConeGeometry(0.3, 1.6, 4);
    g.rotateZ(1.2);
    g.rotateY((i * Math.PI) / 3);
    parts.push(bake(g, [0, 2.85, 0], [1, 1, 1], "#2a7448", "#62c47a", 2.2, 3.5));
    g.dispose();
  }
  const m = mergeGeometries(parts, false);
  parts.forEach((x) => x.dispose());
  return m;
}
function buildCactus() {
  const parts = [
    bake(new THREE.CylinderGeometry(0.2, 0.23, 2.1, 8), [0, 1.05, 0], [1, 1, 1], "#3f8040", "#6ab05a", 0, 2.1),
    bake(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 6).rotateZ(Math.PI / 2), [0.35, 1.0, 0], [1, 1, 1], "#3f8040", "#5aa04e", 0.9, 1.1),
    bake(new THREE.CylinderGeometry(0.11, 0.11, 0.75, 6), [0.58, 1.35, 0], [1, 1, 1], "#3f8040", "#6ab05a", 1.0, 1.7),
    bake(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 6).rotateZ(Math.PI / 2), [-0.35, 1.3, 0], [1, 1, 1], "#3f8040", "#5aa04e", 1.2, 1.4),
    bake(new THREE.CylinderGeometry(0.11, 0.11, 0.6, 6), [-0.58, 1.6, 0], [1, 1, 1], "#3f8040", "#6ab05a", 1.3, 1.9),
  ];
  const m = mergeGeometries(parts, false);
  parts.forEach((x) => x.dispose());
  return m;
}
function buildSakura() {
  const parts = [
    bake(new THREE.CylinderGeometry(0.1, 0.19, 1.6, 7), [0, 0.8, 0], [1, 1, 1], "#4a3226", "#6a4a38", 0, 1.6),
    bake(new THREE.IcosahedronGeometry(1.1, 1), [0, 2.2, 0], [1.25, 0.85, 1.25], "#e888ac", "#ffd6e6", 1.4, 3.0),
    bake(new THREE.IcosahedronGeometry(0.7, 1), [0.8, 1.8, 0.2], [1, 0.9, 1], "#e888ac", "#ffcadd", 1.2, 2.5),
    bake(new THREE.IcosahedronGeometry(0.65, 1), [-0.7, 2.5, -0.3], [1, 0.9, 1], "#ee98b8", "#ffe0ec", 1.8, 3.2),
  ];
  const m = mergeGeometries(parts, false);
  parts.forEach((x) => x.dispose());
  return m;
}
function buildBamboo() {
  const parts: THREE.BufferGeometry[] = [];
  const spots: Array<[number, number, number]> = [[0, 0, 4.2], [0.3, 0.12, 3.5], [-0.28, 0.1, 3.8], [0.08, -0.3, 3.2], [-0.12, 0.3, 4.0], [0.34, -0.22, 3.0]];
  for (const [x, z, h] of spots) {
    parts.push(bake(new THREE.CylinderGeometry(0.055, 0.07, h, 6), [x, h / 2, z], [1, 1, 1], "#4e8e4a", "#9ad07a", 0, h));
    parts.push(bake(new THREE.IcosahedronGeometry(0.34, 0), [x, h, z], [1, 0.45, 1], "#5ea84e", "#a8dc84", h - 0.2, h + 0.2));
  }
  const m = mergeGeometries(parts, false);
  parts.forEach((x) => x.dispose());
  return m;
}
const TREE_BUILDERS: Record<string, [() => THREE.BufferGeometry, () => THREE.BufferGeometry]> = {
  baobab: [buildBaobab, buildAcacia],
  jungle: [buildPalm, buildCactus],
  bambou: [buildSakura, buildBamboo],
  chene: [buildBroadleaf, buildPine],
};

interface Occlusion {
  xz: Float32Array; // x,z par instance
  scale: Float32Array; // échelle par instance
}

interface FieldProps {
  /** Apparition en fondu d'échelle (arbres, rochers) : pas de « pop » brutal quand une scène se monte. */
  grow?: boolean;
  occlude?: Occlusion;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  count: number;
  active?: number;
  cast?: boolean;
  receive?: boolean;
  fill: (i: number, dummy: THREE.Object3D, color: THREE.Color) => void;
}

function Field({ geometry, material, count, active, cast = true, receive = true, fill, occlude, grow }: FieldProps) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const base = useRef<Float32Array | null>(null);
  const hidden = useRef<Uint8Array | null>(null);
  const tick = useRef(0);
  const born = useRef(0);
  const grown = useRef(false);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      fill(i, dummy, color);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    base.current = occlude || grow ? new Float32Array(mesh.instanceMatrix.array as Float32Array) : null;
    born.current = performance.now();
    grown.current = false;
    hidden.current = occlude ? new Uint8Array(count) : null;
  }, [count, fill, occlude]);

  // Fondu d'apparition : les instances grandissent depuis leur base (rotation/translation inchangées).
  useFrame(() => {
    const mesh = ref.current;
    const b = base.current;
    if (!grow || grown.current || !mesh || !b) return;
    const t = Math.min(1, (performance.now() - born.current) / 350);
    const s = 0.25 + 0.75 * (1 - Math.pow(1 - t, 3));
    const arr = mesh.instanceMatrix.array as Float32Array;
    const h = hidden.current;
    for (let i = 0; i < count; i++) {
      if (h && h[i]) continue;
      const o = i * 16;
      for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) arr[o + k] = b[o + k] * s;
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (t >= 1) grown.current = true;
  });

  // Cutaway : les arbres entre la caméra et le joueur disparaissent (comme dans la plupart des jeux 3D).
  useFrame(() => {
    const mesh = ref.current;
    const b = base.current;
    const h = hidden.current;
    if (!occlude || !mesh || !b || !h || ++tick.current % 3 !== 0) return;
    const ax = live.cam.x;
    const az = live.cam.z;
    const bx = live.px;
    const bz = live.pz;
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    const arr = mesh.instanceMatrix.array as Float32Array;
    let changed = false;
    for (let i = 0; i < count; i++) {
      const x = occlude.xz[i * 2];
      const z = occlude.xz[i * 2 + 1];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
      const ex = ax + dx * t - x;
      const ez = az + dz * t - z;
      const r = 1.5 * occlude.scale[i] + 0.9;
      const hide = t < 0.88 && ex * ex + ez * ez < r * r ? 1 : 0;
      if (hide !== h[i]) {
        h[i] = hide;
        const o = i * 16;
        for (let k = 0; k < 16; k++) arr[o + k] = b[o + k];
        if (hide) for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) arr[o + k] = 0;
        changed = true;
      }
    }
    if (changed) mesh.instanceMatrix.needsUpdate = true;
  });
  useLayoutEffect(() => {
    if (ref.current) ref.current.count = Math.min(count, active ?? count);
  }, [active, count]);
  return <instancedMesh ref={ref} args={[geometry, material, Math.max(1, count)]} castShadow={cast} receiveShadow={receive} frustumCulled={false} />;
}

export function Trees() {
  const data = useMemo(() => getWorldData(), []);
  const quality = useGame((s) => s.quality);
  const region = useGame((s) => s.region);
  const { broad, pine, material } = useMemo(() => {
    const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: getGradientMap() });
    const [b0, b1] = TREE_BUILDERS[WORLD.regions[region].theme.props.arbres] ?? TREE_BUILDERS.chene;
    return { broad: b0(), pine: b1(), material: m };
  }, [region]);

  const indices = useMemo(() => {
    const a: number[] = [];
    const b: number[] = [];
    for (let i = 0; i < data.treeCount; i++) (data.trees[i * 7 + 5] === 1 ? b : a).push(i);
    return { broad: a, pine: b };
  }, [data]);

  const makeFill = (list: number[]) => (i: number, dummy: THREE.Object3D, color: THREE.Color) => {
    const k = list[i] * 7;
    const t = data.trees;
    dummy.position.set(t[k], t[k + 1], t[k + 2]);
    dummy.rotation.set(0, t[k + 4], 0);
    const s = t[k + 3];
    dummy.scale.set(s, s * (0.9 + t[k + 6] * 0.3), s);
    color.setRGB(0.82 + t[k + 6] * 0.18, 0.86 + t[k + 6] * 0.14, 0.8 + (1 - t[k + 6]) * 0.2);
  };
  const fillBroad = useMemo(() => makeFill(indices.broad), [indices]); // eslint-disable-line react-hooks/exhaustive-deps
  const fillPine = useMemo(() => makeFill(indices.pine), [indices]); // eslint-disable-line react-hooks/exhaustive-deps
  const cast = quality !== "low";
  const occ = useMemo(() => {
    const mk = (list: number[]): Occlusion => ({
      xz: Float32Array.from(list.flatMap((i) => [data.trees[i * 7], data.trees[i * 7 + 2]])),
      scale: Float32Array.from(list.map((i) => data.trees[i * 7 + 3])),
    });
    return { broad: mk(indices.broad), pine: mk(indices.pine) };
  }, [data, indices]);

  return (
    <>
      <Field geometry={broad} material={material} count={indices.broad.length} fill={fillBroad} cast={cast} occlude={occ.broad} grow />
      <Field geometry={pine} material={material} count={indices.pine.length} fill={fillPine} cast={cast} occlude={occ.pine} grow />
    </>
  );
}

const ROCK_COLORS: Record<string, string> = { gres: "#c8905a", mesa: "#c0603a", granit: "#9aa0a8", ardoise: "#6a727c" };

export function Rocks() {
  const data = useMemo(() => getWorldData(), []);
  const region = useGame((s) => s.region);
  const kind = WORLD.regions[region].theme.props.rochers;
  const { geometry, material } = useMemo(
    () => ({
      geometry: new THREE.DodecahedronGeometry(1, 0),
      material: new THREE.MeshStandardMaterial({ color: ROCK_COLORS[kind] ?? "#a39d92", roughness: 0.95, metalness: 0, flatShading: true }),
    }),
    [kind],
  );
  const fill = useMemo(
    () => (i: number, dummy: THREE.Object3D, color: THREE.Color) => {
      const k = i * 7;
      const r = data.rocks;
      dummy.position.set(r[k], r[k + 1], r[k + 2]);
      dummy.rotation.set(r[k + 5], r[k + 4], 0);
      const s = r[k + 3];
      dummy.scale.set(s, s * (kind === "mesa" ? 1.9 : 0.72), s * (0.85 + r[k + 6] * 0.3));
      color.setRGB(0.75 + r[k + 6] * 0.25, 0.74 + r[k + 6] * 0.22, 0.7 + (1 - r[k + 6]) * 0.25);
    },
    [data, kind],
  );
  return <Field geometry={geometry} material={material} count={data.rockCount} fill={fill} grow />;
}

export function Flowers() {
  const data = useMemo(() => getWorldData(), []);
  const { head, stem, headMat, stemMat } = useMemo(
    () => ({
      head: new THREE.OctahedronGeometry(0.1, 0),
      stem: new THREE.CylinderGeometry(0.012, 0.012, 0.26, 4),
      headMat: new THREE.MeshToonMaterial({ gradientMap: getGradientMap() }),
      stemMat: new THREE.MeshToonMaterial({ color: "#3f9a3c", gradientMap: getGradientMap() }),
    }),
    [],
  );
  const palette = useMemo(() => ["#ff8fcf", "#ffe14a", "#ffffff", "#a698ff", "#ff9a4a"].map((c) => new THREE.Color(c)), []);
  const fillHead = useMemo(
    () => (i: number, dummy: THREE.Object3D, color: THREE.Color) => {
      const k = i * 5;
      const f = data.flowers;
      dummy.position.set(f[k], f[k + 1] + 0.27 * f[k + 3], f[k + 2]);
      dummy.rotation.set(0, i, 0);
      dummy.scale.setScalar(f[k + 3]);
      color.copy(palette[f[k + 4]]);
    },
    [data, palette],
  );
  const fillStem = useMemo(
    () => (i: number, dummy: THREE.Object3D, color: THREE.Color) => {
      const k = i * 5;
      const f = data.flowers;
      dummy.position.set(f[k], f[k + 1] + 0.12 * f[k + 3], f[k + 2]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(f[k + 3]);
      color.set("#ffffff");
    },
    [data],
  );
  return (
    <>
      <Field geometry={head} material={headMat} count={data.flowerCount} fill={fillHead} cast={false} receive={false} />
      <Field geometry={stem} material={stemMat} count={data.flowerCount} fill={fillStem} cast={false} receive={false} />
    </>
  );
}

function buildTuftGeometry() {
  const positions: number[] = [];
  const normals: number[] = [];
  const blades = 6;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + b * 0.37;
    const ox = Math.cos(a * 1.7) * 0.11;
    const oz = Math.sin(a * 1.3) * 0.11;
    const h = 0.38 + ((b * 37) % 11) / 11 * 0.3;
    const w = 0.045;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const lean = 0.07;
    // triangle: base-left, base-right, tip (leaning outwards)
    positions.push(ox - cz * w, 0, oz + cx * w, ox + cz * w, 0, oz - cx * w, ox + cx * lean, h, oz + cz * lean);
    for (let n = 0; n < 3; n++) normals.push(0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return g;
}

export function Grass({ custom }: { custom?: { data: Float32Array; count: number } }) {
  const world = useMemo(() => getWorldData(), []);
  const data = useMemo(
    () => (custom ? { grass: custom.data, grassCount: custom.count } : { grass: world.grass, grassCount: world.grassCount }),
    [custom, world],
  );
  const quality = useGame((s) => s.quality);
  const geometry = useMemo(() => buildTuftGeometry(), []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        fog: true,
        uniforms: THREE.UniformsUtils.merge([
          THREE.UniformsLib.fog,
          { uTime: { value: 0 }, uPlayer: { value: new THREE.Vector3() } },
        ]),
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uPlayer;
          varying vec3 vColor;
          #include <fog_pars_vertex>
          void main() {
            float h = clamp(position.y / 0.6, 0.0, 1.0);
            vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
            float sway = sin(uTime * 1.7 + wp.x * 0.33 + wp.z * 0.27) * 0.13 + sin(uTime * 3.1 + wp.x * 0.9 + wp.z * 0.4) * 0.04;
            wp.x += sway * h * h;
            wp.z += sway * 0.6 * h * h;
            vec2 d = wp.xz - uPlayer.xz;
            float f = smoothstep(1.5, 0.0, length(d));
            wp.xz += normalize(d + vec2(0.0001)) * f * 0.38 * h;
            wp.y -= f * 0.16 * h;
            vec3 tint = vec3(1.0);
            #ifdef USE_INSTANCING_COLOR
              tint = instanceColor;
            #endif
            vColor = mix(tint * 0.5, tint * 1.28, h);
            vec4 mvPosition = viewMatrix * wp;
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vColor;
          #include <fog_pars_fragment>
          void main() {
            gl_FragColor = vec4(vColor, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            #include <fog_fragment>
          }
        `,
      }),
    [],
  );

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
    material.uniforms.uPlayer.value.set(custom ? 9999 : live.px, 0, custom ? 9999 : live.pz);
  });

  const fill = useMemo(() => {
    const t = WORLD.regions[useGame.getState().region].theme.terrain;
    const a = new THREE.Color(t.grassB);
    const b = new THREE.Color(t.grassA).offsetHSL(0, 0.05, 0.06);
    return (i: number, dummy: THREE.Object3D, color: THREE.Color) => {
      const k = i * 6;
      const g = data.grass;
      dummy.position.set(g[k], g[k + 1], g[k + 2]);
      dummy.rotation.set(0, g[k + 4], 0);
      dummy.scale.set(g[k + 3], g[k + 3] * (0.8 + g[k + 5] * 0.6), g[k + 3]);
      color.copy(a).lerp(b, g[k + 5]);
    };
  }, [data]);

  const active = Math.floor(data.grassCount * (quality === "low" ? 0.3 : quality === "medium" ? 0.7 : 1));
  return <Field geometry={geometry} material={material} count={data.grassCount} active={active} cast={false} receive={false} fill={fill} />;
}
