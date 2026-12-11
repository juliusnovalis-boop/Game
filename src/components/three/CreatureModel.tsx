"use client";

import { Suspense, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getSpecies } from "@/game/data";
import type { CreatureDesign, EarKind } from "@/game/types";
import { GENERATED, useGeneratedEnabled } from "@/game/models";
import { RiggedCreature } from "./RiggedModel";
import { BlobShadow, Part, geo, glow, toon } from "./toon";

type V3 = [number, number, number];

export interface CreatureModelProps {
  speciesId: string;
  walkRef?: MutableRefObject<number>;
  phase?: number;
  shadow?: boolean;
}

function EarShape({ kind, color, inner = "#ffffff", size }: { kind: EarKind; color: string; inner?: string; size: number }) {
  switch (kind) {
    case "point":
      return (
        <>
          <Part shape="cone" args={[size * 0.4, size, 5]} color={color} position={[0, size / 2, 0]} />
          <Part shape="cone" args={[size * 0.22, size * 0.7, 5]} color={inner} position={[0, size * 0.35, size * 0.07]} outlined={false} cast={false} />
        </>
      );
    case "round":
      return (
        <>
          <Part shape="sphere" args={[size]} color={color} position={[0, size * 0.5, 0]} />
          <Part shape="sphere" args={[size * 0.6]} color={inner} position={[0, size * 0.5, size * 0.55]} outlined={false} cast={false} />
        </>
      );
    case "bat":
      return (
        <>
          <Part shape="cone" args={[size * 0.45, size * 1.25, 3]} color={color} position={[0, size * 0.62, 0]} scale={[1, 1, 0.28]} />
          <Part shape="cone" args={[size * 0.25, size * 0.8, 3]} color={inner} position={[0, size * 0.42, size * 0.05]} scale={[1, 1, 0.2]} outlined={false} cast={false} />
        </>
      );
    case "leaf":
      return (
        <>
          <Part shape="cone" args={[size * 0.3, size * 1.2, 4]} color={color} position={[0, size * 0.6, 0]} scale={[1, 1, 0.22]} />
          <Part shape="cone" args={[size * 0.1, size * 1.0, 4]} color={inner} position={[0, size * 0.52, size * 0.04]} scale={[1, 1, 0.2]} outlined={false} cast={false} />
        </>
      );
    default:
      return (
        <>
          <Part shape="sphere" args={[1]} color={color} position={[0, size * 0.45, 0]} scale={[size * 0.17, size * 0.5, size * 0.09]} />
          <Part shape="sphere" args={[1]} color={inner} position={[0, size * 0.45, size * 0.06]} scale={[size * 0.09, size * 0.36, size * 0.05]} outlined={false} cast={false} />
        </>
      );
  }
}

const EAR_TILT: Record<EarKind, number> = { point: 0.25, long: 0.28, round: 0.1, bat: 0.5, leaf: 0.75, ribbon: 0.2 };

function Tail({ d, flameRef }: { d: CreatureDesign; flameRef: MutableRefObject<THREE.Group | null> }) {
  const t = d.tail!;
  const s = t.size;
  const tip = t.tip ?? t.color;
  switch (t.kind) {
    case "flame":
      return (
        <>
          <Part shape="sphere" args={[1]} color={t.color} position={[0, 0.06 * s, -0.2 * s]} rotation={[0.5, 0, 0]} scale={[0.09 * s, 0.09 * s, 0.3 * s]} />
          <group ref={flameRef} position={[0, 0.3 * s, -0.42 * s]}>
            <mesh geometry={geo("cone", [0.2 * s, 0.64 * s, 9])} material={glow(d.accent, 1.5)} position={[0, 0.3 * s, 0]} />
            <mesh geometry={geo("cone", [0.11 * s, 0.4 * s, 9])} material={glow(tip, 1.9)} position={[0, 0.17 * s, 0.01]} />
          </group>
        </>
      );
    case "leaf":
      return (
        <>
          <Part shape="cone" args={[0.14 * s, 0.75 * s, 4]} color={t.color} position={[0, 0.3 * s, -0.3 * s]} rotation={[-1.0, 0, 0.35]} scale={[1, 1, 0.22]} />
          <Part shape="cone" args={[0.12 * s, 0.6 * s, 4]} color={tip} position={[0.05 * s, 0.22 * s, -0.22 * s]} rotation={[-0.8, 0, -0.5]} scale={[1, 1, 0.22]} />
        </>
      );
    case "bolt":
      return (
        <>
          <Part shape="box" args={[0.1 * s, 0.32 * s, 0.07]} color={t.color} position={[0.05 * s, 0.14 * s, -0.12 * s]} rotation={[0, 0, 0.5]} />
          <Part shape="box" args={[0.1 * s, 0.32 * s, 0.07]} color={t.color} position={[-0.02 * s, 0.4 * s, -0.16 * s]} rotation={[0, 0, -0.5]} />
          <mesh geometry={geo("box", [0.2 * s, 0.2 * s, 0.07])} material={glow("#ffe04a", 1.7)} position={[0.06 * s, 0.66 * s, -0.2 * s]} rotation={[0, 0, 0.78]} />
        </>
      );
    case "fin":
      return (
        <>
          <Part shape="sphere" args={[1]} color={t.color} position={[0, 0.06, -0.3 * s]} rotation={[-0.3, 0, 0]} scale={[0.26 * s, 0.05, 0.32 * s]} />
          <Part shape="sphere" args={[1]} color={tip} position={[0, 0.14, -0.55 * s]} rotation={[-0.3, 0, 0]} scale={[0.2 * s, 0.055, 0.12 * s]} />
        </>
      );
    case "long":
      return (
        <>
          {[0, 1, 2, 3].map((i) => (
            <Part key={i} shape="sphere" args={[(0.12 - i * 0.022) * s]} color={t.color} position={[0, 0.02 + i * 0.06 * s, -(0.15 + i * 0.25) * s]} />
          ))}
          {t.tip && <mesh geometry={geo("cone", [0.08 * s, 0.26 * s, 6])} material={glow(t.tip, 1.6)} position={[0, 0.32 * s, -0.95 * s]} rotation={[-1.9, 0, 0]} />}
        </>
      );
    default:
      return <Part shape="sphere" args={[0.16 * s]} color={t.color} position={[0, 0.05 * s, -0.1 * s]} />;
  }
}

function ProceduralCreature({ speciesId, walkRef, phase = 0, shadow = true }: CreatureModelProps) {
  const sp = getSpecies(speciesId);
  const d = sp.design;
  const isFlame = sp.types.includes("feu");
  const smallBird = d.legs.count === 2 && !!d.head.snout;
  const { body, head, legs } = d;

  const bobber = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const flameRef = useRef<THREE.Group | null>(null);
  const earL = useRef<THREE.Group>(null);
  const earR = useRef<THREE.Group>(null);
  const wingL = useRef<THREE.Group>(null);
  const wingR = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);
  const legRefs = useRef<Array<THREE.Group | null>>([]);

  const bodyY = legs.len + body.h * 0.85;
  const headY = bodyY + head.y;
  const hr = head.r;
  const eyeX = d.eyes.gap;
  const eyeZ = Math.sqrt(Math.max(0.01, hr * hr - eyeX * eyeX - 0.015)) * 0.98;
  const extras = d.extras ?? [];
  const wingSpan = smallBird ? body.w * 1.1 : body.w * 2.0;
  const wingColor = smallBird ? d.body.color : d.accent;

  useFrame((state) => {
    const t = state.clock.elapsedTime + phase;
    const walk = walkRef?.current ?? 0;
    if (bobber.current) {
      bobber.current.position.y = Math.abs(Math.sin(t * 9)) * 0.07 * walk + Math.sin(t * 2) * 0.008;
      const br = Math.sin(t * 2.2);
      bobber.current.scale.set(1 - br * 0.012, 1 + br * 0.022, 1 - br * 0.012);
    }
    if (headRef.current) {
      headRef.current.rotation.x = Math.sin(t * 1.3) * 0.04;
      headRef.current.rotation.y = Math.sin(t * 0.8) * 0.12 * (1 - walk);
    }
    if (tailRef.current) tailRef.current.rotation.y = Math.sin(t * 3.2) * (0.3 + walk * 0.2);
    if (flameRef.current) {
      const f = 1 + Math.sin(t * 18) * 0.07 + Math.sin(t * 11.3) * 0.05;
      flameRef.current.scale.set(1 / Math.sqrt(f), f, 1 / Math.sqrt(f));
    }
    if (earL.current) earL.current.rotation.z = Math.sin(t * 1.9) * 0.07;
    if (earR.current) earR.current.rotation.z = -Math.sin(t * 1.9 + 0.6) * 0.07;
    const flap = smallBird ? 0.1 : 0.16;
    if (wingR.current) wingR.current.rotation.z = 0.28 + Math.sin(t * 5) * flap;
    if (wingL.current) wingL.current.rotation.z = -(0.28 + Math.sin(t * 5) * flap);
    if (eyesRef.current) eyesRef.current.scale.y = t % 4.3 < 0.13 ? 0.1 : 1;
    legRefs.current.forEach((g, i) => {
      if (!g) return;
      const sign = (i % 2 === 0 ? 1 : -1) * (i >= 2 && legs.count === 4 ? -1 : 1);
      g.rotation.x = Math.sin(t * 10) * 0.7 * walk * sign;
    });
  });

  const legPositions: V3[] =
    legs.count === 4
      ? [
          [-body.w * 0.62, legs.len + 0.02, body.d * 0.5],
          [body.w * 0.62, legs.len + 0.02, body.d * 0.5],
          [-body.w * 0.62, legs.len + 0.02, -body.d * 0.5],
          [body.w * 0.62, legs.len + 0.02, -body.d * 0.5],
        ]
      : [
          [-body.w * 0.45, legs.len + 0.02, body.d * 0.15],
          [body.w * 0.45, legs.len + 0.02, body.d * 0.15],
        ];

  const ears = d.ears;
  const snout = head.snout;

  return (
    <group scale={d.scale}>
      {shadow && <BlobShadow size={body.d * 2.6 + 0.7} />}
      <group ref={bobber}>
        {/* legs */}
        {legPositions.map((p, i) => (
          <group
            key={i}
            position={p}
            ref={(el) => {
              legRefs.current[i] = el;
            }}
          >
            <Part shape="cyl" args={[legs.thick, legs.thick * 0.85, legs.len + 0.04, 10]} color={legs.color} position={[0, -legs.len / 2, 0]} />
            <Part
              shape="sphere"
              args={[1]}
              color={legs.foot ?? legs.color}
              position={[0, -legs.len + legs.thick * 0.35, legs.thick * 0.55]}
              scale={[legs.thick * 1.2, legs.thick * 0.7, legs.thick * 1.7]}
            />
          </group>
        ))}

        {/* body */}
        <Part shape="sphere" args={[1]} color={body.color} position={[0, bodyY, 0]} scale={[body.w, body.h, body.d]} />
        <Part
          shape="sphere"
          args={[1]}
          color={body.belly}
          position={[0, bodyY - body.h * 0.18, body.d * 0.28]}
          scale={[body.w * 0.84, body.h * 0.82, body.d * 0.78]}
          outlined={false}
          cast={false}
        />

        {/* tail */}
        {d.tail && (
          <group position={[0, bodyY + body.h * 0.05, -body.d * 0.88]}>
            <group ref={tailRef}>
              <Tail d={d} flameRef={flameRef} />
            </group>
          </group>
        )}

        {/* extras on the body */}
        {extras.includes("shell") && (
          <group position={[0, bodyY + body.h * 0.52, -body.d * 0.1]}>
            <Part shape="sphere" args={[1]} color={d.accent} scale={[body.w * 0.98, body.h * 0.75, body.d * 0.88]} />
            {[-0.4, 0, 0.4].map((z, i) => (
              <Part key={i} shape="sphere" args={[body.w * 0.28]} color={body.belly} position={[0, body.h * 0.62 - Math.abs(z) * 0.2, z * body.d]} outlined={false} />
            ))}
          </group>
        )}
        {extras.includes("crystals") &&
          [
            [0, 0.95, -0.15, 0.3, 0.1],
            [-0.5, 0.8, 0.05, 0.22, -0.4],
            [0.5, 0.82, -0.3, 0.26, 0.45],
            [0.15, 0.85, 0.35, 0.18, 0.2],
            [-0.3, 0.8, -0.55, 0.2, -0.3],
          ].map(([x, y, z, s, r], i) => (
            <group key={i} position={[x * body.w, bodyY + y * body.h, z * body.d]} rotation={[0, 0, r]}>
              <mesh geometry={geo("octa", [s * 0.7])} material={glow(d.accent, 1.4)} scale={[0.7, 1.7, 0.7]} position={[0, s * 0.5, 0]} />
            </group>
          ))}
        {extras.includes("spikes") &&
          [0.62, 0.38, 0.12, -0.14, -0.4, -0.65].flatMap((z, i) =>
            [-1, 0, 1].map((x) => {
              if (x !== 0 && i % 2 === 0) return null;
              return (
                <Part
                  key={`${i}${x}`}
                  shape="cone"
                  args={[0.075, d.scale > 1.5 ? 0.34 : 0.27, 5]}
                  color={d.accent}
                  position={[x * body.w * 0.55, bodyY + body.h * (0.88 - Math.abs(x) * 0.25) - Math.abs(z) * 0.05, z * body.d]}
                  rotation={[-0.35 * Math.sign(z + 0.01) * 0, 0, -x * 0.45]}
                  outlined={0.02}
                />
              );
            }),
          )}
        {extras.includes("bulb") && (
          <group position={[0, bodyY + body.h * 0.92, -body.d * 0.05]}>
            <Part shape="sphere" args={[1]} color="#3f9a3c" scale={[0.14, 0.16, 0.14]} position={[0, 0.05, 0]} />
            {[0, 1, 2, 3, 4].map((i) => {
              const a = (i / 5) * Math.PI * 2;
              const big = d.scale > 1.2 ? 1.5 : 1;
              return (
                <Part
                  key={i}
                  shape="sphere"
                  args={[1]}
                  color={d.accent}
                  position={[Math.sin(a) * 0.1 * big, 0.14 * big, Math.cos(a) * 0.1 * big]}
                  rotation={[Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9]}
                  scale={[0.09 * big, 0.2 * big, 0.06 * big]}
                  outlined={0.018}
                />
              );
            })}
            <mesh geometry={geo("sphere", [0.06, 12, 8])} material={glow("#fff3a0", 1.3)} position={[0, 0.16 * (d.scale > 1.2 ? 1.5 : 1), 0]} />
          </group>
        )}
        {extras.includes("mane") && (
          <group position={[0, bodyY + body.h * 0.25, body.d * 0.62]}>
            {Array.from({ length: 11 }).map((_, i) => {
              const a = (i / 11) * Math.PI * 2;
              const R = body.h * 1.02;
              const material = isFlame ? glow(d.accent, 1.3) : undefined;
              return (
                <Part
                  key={i}
                  shape="cone"
                  args={[0.1, 0.34, 5]}
                  color={d.accent}
                  material={material}
                  position={[Math.sin(a) * R * 0.95, Math.cos(a) * R * 0.95, -0.08]}
                  rotation={[-0.45, 0, -a]}
                  outlined={isFlame ? false : 0.02}
                />
              );
            })}
          </group>
        )}
        {extras.includes("wings") &&
          [-1, 1].map((side) => (
            <group key={side} position={[side * body.w * 0.78, bodyY + body.h * 0.35, -body.d * 0.1]} rotation={[0, -side * 0.35, 0]}>
              <group ref={side === 1 ? wingR : wingL}>
                <Part shape="sphere" args={[1]} color={wingColor} position={[side * wingSpan * 0.85, 0, 0]} scale={[wingSpan, 0.03, wingSpan * 0.5]} outlined={0.02} />
                {!smallBird && (
                  <Part shape="cone" args={[0.05, wingSpan * 0.9, 5]} color={body.color} position={[side * wingSpan * 0.8, 0.02, wingSpan * 0.25]} rotation={[0, 0, -side * 1.45]} outlined={0.015} />
                )}
              </group>
            </group>
          ))}

        {/* head */}
        <group ref={headRef} position={[0, headY, head.z]}>
          <Part shape="sphere" args={[1]} color={body.color} scale={[hr * (head.wide ?? 1), hr * 0.93, hr]} />
          {snout && (
            <>
              <Part
                shape="sphere"
                args={[1]}
                color={snout.color}
                position={[0, -hr * 0.2, hr * 0.78 + snout.len * 0.35]}
                scale={[snout.size, snout.size * 0.8, snout.len]}
              />
              <Part shape="sphere" args={[0.028]} color="#2a1a22" position={[0, -hr * 0.2 + snout.size * 0.25, hr * 0.78 + snout.len * 1.32]} outlined={false} />
            </>
          )}
          {/* eyes */}
          <group ref={eyesRef} position={[0, hr * 0.1, 0]}>
            {[-1, 1].map((side) => (
              <group key={side} position={[side * eyeX, 0, eyeZ]}>
                <mesh
                  geometry={geo("sphere", [1, 16, 12])}
                  material={d.eyes.glow ? glow(d.eyes.color, 1.5) : toon(d.eyes.color)}
                  scale={[d.eyes.size, d.eyes.size * 1.25, d.eyes.size * 0.55]}
                />
                <mesh
                  geometry={geo("sphere", [d.eyes.size * 0.32, 8, 8])}
                  material={glow("#ffffff", 1)}
                  position={[side * -d.eyes.size * 0.1 + d.eyes.size * 0.25, d.eyes.size * 0.45, d.eyes.size * 0.38]}
                />
              </group>
            ))}
          </group>
          {/* ears */}
          {ears &&
            [-1, 1].map((side) => (
              <group key={side} position={[side * ears.gap, hr * 0.72, -hr * 0.05]}>
                <group ref={side === -1 ? earL : earR}>
                  <group rotation={[-0.1, 0, -side * EAR_TILT[ears.kind]]}>
                    <EarShape kind={ears.kind} color={ears.color} inner={ears.inner} size={ears.size} />
                  </group>
                </group>
              </group>
            ))}
          {extras.includes("horns") &&
            [-1, 1].map((side) => (
              <Part key={side} shape="cone" args={[0.07, 0.36, 6]} color="#e8e0d0" position={[side * hr * 0.45, hr * 0.85, -hr * 0.15]} rotation={[-0.6, 0, -side * 0.35]} outlined={0.02} />
            ))}
          {extras.includes("tuft") &&
            [-0.12, 0, 0.12].map((x, i) => (
              <Part
                key={i}
                shape="cone"
                args={[0.05, 0.2 - Math.abs(x) * 0.5, 5]}
                color={isFlame ? "#ffe6bd" : d.accent}
                position={[x, hr * 0.95, hr * 0.12]}
                rotation={[0.5, 0, -x * 3]}
                outlined={0.016}
              />
            ))}
          {extras.includes("fins") && (
            <>
              <Part shape="cone" args={[0.13, 0.32, 3]} color={d.accent} position={[0, hr * 1.0, -hr * 0.1]} rotation={[-0.3, 0, 0]} scale={[1, 1, 0.3]} outlined={0.02} />
              {[-1, 1].map((side) => (
                <Part key={side} shape="cone" args={[0.1, 0.26, 3]} color={d.accent} position={[side * hr * 0.98, -hr * 0.05, -hr * 0.1]} rotation={[0, 0, -side * 1.45]} scale={[1, 1, 0.3]} outlined={0.018} />
              ))}
            </>
          )}
          {extras.includes("ribbon") && (
            <group position={[hr * 0.55, hr * 0.8, hr * 0.18]}>
              <Part shape="cone" args={[0.1, 0.22, 3]} color={d.accent} position={[0.1, 0, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[1, 1, 0.3]} outlined={0.016} />
              <Part shape="cone" args={[0.1, 0.22, 3]} color={d.accent} position={[-0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.3]} outlined={0.016} />
              <Part shape="sphere" args={[0.06]} color="#7c3fd0" outlined={0.014} />
            </group>
          )}
        </group>
      </group>
    </group>
  );
}

/** Modèle 3D généré s'il existe, est activé et chargé ; sinon (ou pendant le chargement) créature procédurale. */
export function CreatureModel(props: CreatureModelProps) {
  const enabled = useGeneratedEnabled();
  if (!enabled || !GENERATED[props.speciesId]) return <ProceduralCreature {...props} />;
  return (
    <Suspense fallback={<ProceduralCreature {...props} />}>
      <RiggedCreature {...props} fallback={<ProceduralCreature {...props} />} />
    </Suspense>
  );
}
