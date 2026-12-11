"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WORLD } from "@/game/data";
import { useGame } from "@/game/store";
import { heightAt, slopeAt, terrainColor, TERRAIN_SIZE, WATER_LEVEL } from "@/game/world";

export function Terrain() {
  const geometry = useMemo(() => {
    const seg = 220;
    const g = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, seg, seg);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = heightAt(x, z);
      pos.setY(i, h);
      const [r, gr, b] = terrainColor(x, z, h, slopeAt(x, z));
      tmp.setRGB(r, gr, b, THREE.SRGBColorSpace);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={1} metalness={0} />
    </mesh>
  );
}

const WATER_RES = 256;

function buildDepthTexture(): THREE.DataTexture {
  const data = new Uint8Array(WATER_RES * WATER_RES);
  for (let j = 0; j < WATER_RES; j++) {
    for (let i = 0; i < WATER_RES; i++) {
      const x = (i / (WATER_RES - 1) - 0.5) * TERRAIN_SIZE;
      const z = (j / (WATER_RES - 1) - 0.5) * TERRAIN_SIZE;
      const depth = Math.max(0, Math.min(1, (WATER_LEVEL - heightAt(x, z)) / 2.6));
      data[j * WATER_RES + i] = Math.round(depth * 255);
    }
  }
  const tex = new THREE.DataTexture(data, WATER_RES, WATER_RES, THREE.RedFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function Water() {
  const region = useGame((s) => s.region);
  const material = useMemo(() => {
    const wc = WORLD.regions[region].theme.water;
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uDepth: { value: buildDepthTexture() },
          uSize: { value: TERRAIN_SIZE },
          uDeep: { value: new THREE.Color(wc.deep) },
          uShallow: { value: new THREE.Color(wc.shallow) },
          uFoam: { value: new THREE.Color("#f4ffff") },
        },
      ]),
      vertexShader: /* glsl */ `
        varying vec2 vXZ;
        #include <fog_pars_vertex>
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vXZ = wp.xz;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform sampler2D uDepth;
        uniform float uSize;
        uniform vec3 uDeep;
        uniform vec3 uShallow;
        uniform vec3 uFoam;
        varying vec2 vXZ;
        #include <fog_pars_fragment>
        void main() {
          vec2 uv = vXZ / uSize + 0.5;
          float depth = texture2D(uDepth, uv).r;
          float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
          depth = mix(1.0, depth, inside);
          vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 0.75, depth));
          float r1 = sin(vXZ.x * 0.7 + uTime * 0.9) * sin(vXZ.y * 0.6 - uTime * 0.7);
          col += 0.05 * r1;
          float glint = sin(vXZ.x * 2.3 + uTime * 1.6) * sin(vXZ.y * 2.1 + uTime * 1.3) + 0.35 * sin((vXZ.x + vXZ.y) * 4.7 + uTime * 2.0);
          col += uFoam * smoothstep(0.92, 1.18, glint) * 0.35;
          float wobble = 0.035 * sin(uTime * 1.4 + vXZ.x * 1.7 + vXZ.y * 1.3);
          float shore = smoothstep(0.1, 0.0, depth + wobble);
          float band = smoothstep(0.5, 0.56, fract(depth * 7.0 - uTime * 0.12)) * smoothstep(0.34, 0.12, depth) * 0.45;
          float foam = clamp(shore + band, 0.0, 1.0);
          col = mix(col, uFoam, foam);
          float alpha = mix(0.6, 0.95, smoothstep(0.0, 0.45, depth));
          alpha = mix(alpha, 1.0, foam);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }
      `,
    });
  }, [region]);

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, WATER_LEVEL, 0]} material={material}>
      <planeGeometry args={[900, 900]} />
    </mesh>
  );
}
