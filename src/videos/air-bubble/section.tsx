import React, { useMemo } from "react";
import * as THREE from "three";
import { V3 } from "../../lib/three/core";
import { ROOM } from "./cabin";
import { boxes, tubes } from "./tug";
import { NOISE, steel, WaterFace } from "./kit";

/** Outside of the hull with one porthole in it (centre x, y), for looking in from the sea. */
export const PortholePlate: React.FC<{ x: number; y: number; z: number; r?: number }> = ({ x, y, z, r = 0.36 }) => {
  const g = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-4, -4);
    s.lineTo(4, -4);
    s.lineTo(4, 4);
    s.lineTo(-4, 4);
    s.lineTo(-4, -4);
    const h = new THREE.Path();
    h.absarc(0, 0, r, 0, Math.PI * 2, true);
    s.holes.push(h);
    const q = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 48 });
    const seams = boxes([
      { p: [0, 1.15, 0.055], s: [8, 0.03, 0.02], r: 0.006 },
      { p: [0, -1.05, 0.055], s: [8, 0.03, 0.02], r: 0.006 },
      { p: [-0.95, 0, 0.055], s: [0.03, 8, 0.02], r: 0.006 },
      { p: [1.1, 0, 0.055], s: [0.03, 8, 0.02], r: 0.006 },
    ]);
    return { q, seams };
  }, [r]);
  const plate = steel({ color: "#dfe2d8", rust: 0.42, algae: 0.3, rough: 0.5, metal: 0.1, scale: 1.1, seed: 101 });
  const ring = steel({ color: "#8f7a45", rust: 0.3, algae: 0.12, rough: 0.35, metal: 0.6, scale: 4, seed: 102 });
  return (
    <group position={[x, y, z]}>
      <mesh geometry={g.q} material={plate} receiveShadow />
      <mesh geometry={g.seams} material={plate} castShadow />
      <mesh position={[0, 0, 0.06]} material={ring} castShadow>
        <torusGeometry args={[r + 0.045, 0.055, 18, 72]} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} position={[Math.cos((i / 12) * 6.283) * (r + 0.05), Math.sin((i / 12) * 6.283) * (r + 0.05), 0.115]} rotation={[Math.PI / 2, i, 0]} material={ring} castShadow>
          <cylinderGeometry args={[0.018, 0.018, 0.03, 6]} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.03]} renderOrder={9}>
        <circleGeometry args={[r, 64]} />
        <meshBasicMaterial color="#7fd6da" transparent opacity={0.07} depthWrite={false} />
      </mesh>
    </group>
  );
};

/** Cut faces: bright steel edge with the classic section hatching. */
const cutMat = (() => {
  let m: THREE.ShaderMaterial | null = null;
  return () =>
    (m ??= new THREE.ShaderMaterial({
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${NOISE} varying vec3 vW; void main(){ float h = smoothstep(0.42, 0.5, abs(fract((vW.x + vW.y) * 11.0) - 0.5)); vec3 c = mix(vec3(0.34, 0.12, 0.05), vec3(0.62, 0.24, 0.09), h); c *= 0.8 + 0.4 * fbm(vW * 9.0); gl_FragColor = vec4(c, 1.0); }`,
    }));
})();

/**
 * What lies round the cabin once the wreck is cut open: above it the ship's bottom (frames, tanks, engine pipes, red
 * plating) and then the sea; below it the next deck, flooded, down to the seabed. Same coordinates as <Cabin>.
 */
export const HullSection: React.FC<{ t: number }> = ({ t }) => {
  const zf = ROOM.z1;
  const g = useMemo(() => {
    const X = 3.4;
    const cut = boxes([
      { p: [0, ROOM.h + 0.05, zf], s: [X * 2, 0.1, 0.05], r: 0.004 },
      { p: [0, -0.05, zf], s: [X * 2, 0.1, 0.05], r: 0.004 },
      ...[-1, 1].map((k) => ({ p: [k * (ROOM.x1 + 0.04), ROOM.h / 2, zf] as V3, s: [0.08, ROOM.h, 0.05] as V3, r: 0.004 })),
      { p: [0, ROOM.h + 1.2, zf], s: [X * 2, 0.09, 0.05], r: 0.004 },
      { p: [0, -2.05, zf], s: [X * 2, 0.09, 0.05], r: 0.004 },
      ...[-2.2, -1.1, 0, 1.1, 2.2].map((x) => ({ p: [x, ROOM.h + 0.62, zf] as V3, s: [0.045, 1.08, 0.05] as V3, r: 0.004 })),
    ]);
    const ribs = boxes([
      ...[-2.2, -1.1, 0, 1.1, 2.2].flatMap((x) => [
        { p: [x, ROOM.h + 0.98, 0] as V3, s: [0.03, 0.34, 2.4] as V3, r: 0.004 },
        { p: [x, ROOM.h + 0.18, 0] as V3, s: [0.03, 0.18, 2.4] as V3, r: 0.004 },
      ]),
      { p: [0, ROOM.h + 0.62, -1.3], s: [X * 2, 1.1, 0.05], r: 0.004 },
      { p: [0, -1.05, -1.3], s: [X * 2, 2.0, 0.05], r: 0.004 },
      { p: [0, -2.02, 0], s: [X * 2, 0.06, 2.5], r: 0.004 },
      ...[-1, 1].map((k) => ({ p: [k * 3.2, 0.6, -0.1] as V3, s: [0.05, 5.4, 2.5] as V3, r: 0.004 })),
      // mess room below: tables bolted to what is now the ceiling, benches, a locker lying on its side
      { p: [-0.75, -0.72, -0.2], s: [1.0, 0.05, 0.7], r: 0.015 },
      { p: [-0.75, -0.42, -0.2], s: [0.08, 0.6, 0.08], r: 0.015 },
      { p: [0.95, -0.55, -0.3], s: [1.1, 0.05, 0.34], r: 0.015 },
      { p: [0.55, -0.33, -0.3], s: [0.06, 0.45, 0.3], r: 0.015 },
      { p: [1.35, -0.33, -0.3], s: [0.06, 0.45, 0.3], r: 0.015 },
      { p: [0.75, -1.72, 0.1], rot: [0, 0.2, 0.06], s: [1.5, 0.5, 0.55], r: 0.02 },
      { p: [-1.15, -1.83, 0.4], rot: [0.1, 0.5, 0.35], s: [0.42, 0.3, 0.4], r: 0.02 },
    ]);
    const pipes = tubes(
      [
        { a: [-X, ROOM.h + 0.42, 0.55], b: [X, ROOM.h + 0.42, 0.55], r: 0.11 },
        { a: [-X, ROOM.h + 0.72, 0.2], b: [X, ROOM.h + 0.72, 0.2], r: 0.07 },
        { a: [-X, ROOM.h + 0.3, 0.1], b: [X, ROOM.h + 0.3, 0.1], r: 0.05 },
        { a: [-X, ROOM.h + 0.9, 0.7], b: [X, ROOM.h + 0.9, 0.7], r: 0.035 },
        { a: [-X, -0.2, -1.05], b: [X, -0.2, -1.05], r: 0.05 },
        { a: [-X, -0.18, -0.85], b: [X, -0.18, -0.85], r: 0.03 },
      ],
      16,
    );
    return { cut, ribs, pipes };
  }, [zf]);
  const rib = steel({ color: "#3e5a5e", rust: 0.45, rough: 0.5, metal: 0.3, scale: 2, seed: 71 });
  const pipe = steel({ color: "#8d6f3c", rust: 0.45, rough: 0.4, metal: 0.4, scale: 3, seed: 72 });
  const red = steel({ color: "#8d1f1a", rust: 0.3, algae: 0.25, rough: 0.5, metal: 0.1, scale: 1.5, seed: 73 });
  const sea = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `${NOISE} varying vec2 vUv; uniform float uT; void main(){ float r = smoothstep(0.4, 0.8, fbm(vec3((vUv.x - 0.5) * (9.0 - 3.0 * vUv.y), uT * 0.12, 1.0))); vec3 c = mix(vec3(0.004, 0.05, 0.062), vec3(0.012, 0.13, 0.15), vUv.y) + vec3(0.03, 0.17, 0.18) * r * vUv.y; gl_FragColor = vec4(c, 1.0); }`,
      }),
    [],
  );
  sea.uniforms.uT.value = t;
  return (
    <group>
      <mesh geometry={g.cut} material={cutMat()} />
      <mesh geometry={g.ribs} material={rib} receiveShadow castShadow />
      <mesh geometry={g.pipes} material={pipe} receiveShadow />
      {/* bottom plating (top of the picture) and the sea behind everything */}
      <mesh position={[0, ROOM.h + 1.3, -0.1]} material={red}>
        <boxGeometry args={[6.8, 0.1, 2.5]} />
      </mesh>
      <mesh position={[0, 1.2, -6]} material={sea}>
        <planeGeometry args={[26, 17]} />
      </mesh>
      <pointLight position={[-0.2, ROOM.h + 0.75, 1.0]} intensity={1.3} color="#4fc6cf" distance={3.6} />
      <pointLight position={[0.4, -0.9, 0.9]} intensity={1.2} color="#2fa9b0" distance={3.4} />
      <WaterFace x={[-3.3, 3.3]} y={[-2.0, -0.1]} z={zf - 0.03} line={0} o={0.42} />
      <WaterFace x={[-3.3, 3.3]} y={[ROOM.h + 0.1, ROOM.h + 1.16]} z={zf - 0.03} line={0} o={0.3} />
    </group>
  );
};
