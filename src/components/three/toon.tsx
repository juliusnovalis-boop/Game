"use client";

import * as THREE from "three";
import type { ReactNode } from "react";

/* Shared toon (cel-shading) toolkit: stepped lighting, inverted-hull outlines,
   cached geometries / materials and a soft blob shadow. */

let gradientMap: THREE.DataTexture | null = null;
export function getGradientMap(): THREE.DataTexture {
  if (!gradientMap) {
    const data = new Uint8Array([95, 160, 215, 255]);
    gradientMap = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
    gradientMap.minFilter = THREE.NearestFilter;
    gradientMap.magFilter = THREE.NearestFilter;
    gradientMap.generateMipmaps = false;
    gradientMap.needsUpdate = true;
  }
  return gradientMap;
}

const toonCache = new Map<string, THREE.MeshToonMaterial>();
export function toon(color: string): THREE.MeshToonMaterial {
  let mat = toonCache.get(color);
  if (!mat) {
    mat = new THREE.MeshToonMaterial({ color, gradientMap: getGradientMap() });
    toonCache.set(color, mat);
  }
  return mat;
}

const glowCache = new Map<string, THREE.MeshBasicMaterial>();
export function glow(color: string, boost = 1.7): THREE.MeshBasicMaterial {
  const key = `${color}:${boost}`;
  let mat = glowCache.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(boost), toneMapped: false });
    glowCache.set(key, mat);
  }
  return mat;
}

const outlineCache = new Map<number, THREE.ShaderMaterial>();
export function outline(thickness = 0.028): THREE.ShaderMaterial {
  let mat = outlineCache.get(thickness);
  if (!mat) {
    mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uThick: { value: thickness }, uColor: { value: new THREE.Color("#1b1326") } },
      vertexShader: /* glsl */ `
        uniform float uThick;
        void main() {
          vec4 p = vec4(position, 1.0);
          vec3 n = normal;
          #ifdef USE_INSTANCING
            p = instanceMatrix * p;
            n = mat3(instanceMatrix) * n;
          #endif
          vec4 mv = modelViewMatrix * p;
          vec3 vn = normalize(normalMatrix * n);
          mv.xyz += vn * uThick;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        void main() { gl_FragColor = vec4(uColor, 1.0); }
      `,
    });
    outlineCache.set(thickness, mat);
  }
  return mat;
}

export type GeoKind = "sphere" | "box" | "cone" | "cyl" | "capsule" | "octa" | "dodeca" | "ico" | "dome" | "torus" | "plane";

const geoCache = new Map<string, THREE.BufferGeometry>();
export function geo(kind: GeoKind, a: number[] = [1]): THREE.BufferGeometry {
  const key = `${kind}:${a.join(",")}`;
  let g = geoCache.get(key);
  if (!g) {
    switch (kind) {
      case "sphere":
        g = new THREE.SphereGeometry(a[0], a[1] ?? 24, a[2] ?? 16);
        break;
      case "dome":
        g = new THREE.SphereGeometry(a[0], 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
        break;
      case "box":
        g = new THREE.BoxGeometry(a[0], a[1], a[2]);
        break;
      case "cone":
        g = new THREE.ConeGeometry(a[0], a[1], a[2] ?? 8);
        break;
      case "cyl":
        g = new THREE.CylinderGeometry(a[0], a[1], a[2], a[3] ?? 10);
        break;
      case "capsule":
        g = new THREE.CapsuleGeometry(a[0], a[1], 6, 12);
        break;
      case "octa":
        g = new THREE.OctahedronGeometry(a[0], a[1] ?? 0);
        break;
      case "dodeca":
        g = new THREE.DodecahedronGeometry(a[0], a[1] ?? 0);
        break;
      case "ico":
        g = new THREE.IcosahedronGeometry(a[0], a[1] ?? 1);
        break;
      case "torus":
        g = new THREE.TorusGeometry(a[0], a[1], 8, 28);
        break;
      default:
        g = new THREE.PlaneGeometry(a[0], a[1] ?? a[0]);
    }
    geoCache.set(key, g);
  }
  return g;
}

type V3 = [number, number, number];

export interface PartProps {
  shape: GeoKind;
  args?: number[];
  color?: string;
  material?: THREE.Material;
  position?: V3;
  rotation?: V3;
  scale?: V3 | number;
  outlined?: boolean | number;
  cast?: boolean;
  children?: ReactNode;
}

/** A toon-shaded mesh with an optional inverted-hull outline. Children live in unscaled local space. */
export function Part({
  shape,
  args,
  color = "#ffffff",
  material,
  position,
  rotation,
  scale = 1,
  outlined = true,
  cast = true,
  children,
}: PartProps) {
  const g = geo(shape, args);
  const mat = material ?? toon(color);
  const sc: V3 = typeof scale === "number" ? [scale, scale, scale] : scale;
  const thick = typeof outlined === "number" ? outlined : 0.028;
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={g} material={mat} scale={sc} castShadow={cast} />
      {outlined !== false && <mesh geometry={g} material={outline(thick)} scale={sc} />}
      {children}
    </group>
  );
}

let blobTexture: THREE.CanvasTexture | null = null;
export function getBlobTexture(): THREE.CanvasTexture {
  if (!blobTexture) {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    grad.addColorStop(0, "rgba(10,20,10,0.55)");
    grad.addColorStop(0.6, "rgba(10,20,10,0.28)");
    grad.addColorStop(1, "rgba(10,20,10,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    blobTexture = new THREE.CanvasTexture(canvas);
  }
  return blobTexture;
}

let blobMaterial: THREE.MeshBasicMaterial | null = null;
export function BlobShadow({ size = 1.4, y = 0.03 }: { size?: number; y?: number }) {
  if (!blobMaterial) {
    blobMaterial = new THREE.MeshBasicMaterial({
      map: getBlobTexture(),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  }
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} geometry={geo("plane", [size, size])} material={blobMaterial} />
  );
}
