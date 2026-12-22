import React, { useMemo } from "react";
import * as THREE from "three";
import { V3 } from "../../lib/three/core";
import { Cyl } from "../../lib/three/diorama";
import { Model } from "../../lib/three/gltf";
import { seeded } from "../../lib/timing";
import { bubbleTexture, NOISE } from "./kit";

/** Glass box with glowing edges; `dots` air molecules inside keep their number when the box shrinks. */
export const AirBox: React.FC<{ p: V3; s: number | V3; t: number; color?: string; o?: number; dots?: number; seed?: number; size?: number; edge?: number; fill?: number }> = ({ p, s, t, color = "#8fe9ff", o = 1, dots = 14, seed = 1, size = 0.03, edge = 0.012, fill = 0.1 }) => {
  const S: V3 = Array.isArray(s) ? s : [s, s, s];
  const q = useMemo(() => {
    const r = seeded(seed * 97 + 3);
    return Array.from({ length: dots }, () => [r(), r(), r(), r() * 6.28, r() * 6.28, 0.6 + r() * 0.8]);
  }, [dots, seed]);
  const bars = useMemo(() => {
    const b: { p: V3; ax: 0 | 1 | 2 }[] = [];
    for (const a of [-0.5, 0.5]) for (const c of [-0.5, 0.5]) b.push({ p: [0, a, c], ax: 0 }, { p: [a, 0, c], ax: 1 }, { p: [a, c, 0], ax: 2 });
    return b;
  }, []);
  if (o <= 0.01) return null;
  return (
    <group position={p}>
      <mesh renderOrder={3} scale={S}>
        <boxGeometry args={[1, 1, 1]} />
        <meshPhysicalMaterial color={color} transparent opacity={fill * o} roughness={0.05} clearcoat={1} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {bars.map((b, i) => (
        <mesh key={i} position={[b.p[0] * S[0], b.p[1] * S[1], b.p[2] * S[2]]} scale={[b.ax === 0 ? S[0] : edge, b.ax === 1 ? S[1] : edge, b.ax === 2 ? S[2] : edge]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color={color} transparent opacity={o} toneMapped={false} />
        </mesh>
      ))}
      {q.map(([x, y, z, a, b, v], i) => (
        <mesh key={`d${i}`} position={[(x - 0.5) * 0.86 * S[0] + 0.05 * Math.sin(t * v * 2 + a) * S[0], (y - 0.5) * 0.86 * S[1] + 0.05 * Math.sin(t * v * 1.7 + b) * S[1], (z - 0.5) * 0.86 * S[2] + 0.05 * Math.cos(t * v * 1.9 + a) * S[2]]}>
          <sphereGeometry args={[size, 12, 8]} />
          <meshBasicMaterial color={color} transparent opacity={0.9 * o} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
};

// ───────────────────────── x-ray body ─────────────────────────
const xrayMat = (() => {
  let m: THREE.ShaderMaterial | null = null;
  return () =>
    (m ??= new THREE.ShaderMaterial({
      vertexShader: `#include <common>
        #include <skinning_pars_vertex>
        varying vec3 vN; varying vec3 vE; varying float vY;
        void main(){
          #include <beginnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vN = normalize(normalMatrix * objectNormal); vE = normalize(-mv.xyz); vY = (modelMatrix * vec4(transformed, 1.0)).y; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vE; varying float vY; void main(){ float r = 1.0 - max(0.0, abs(dot(normalize(vN), normalize(vE)))); float a = 0.05 + 0.85 * pow(max(r, 0.0001), 2.4); a *= 0.92 + 0.08 * sin(vY * 260.0); gl_FragColor = vec4(vec3(0.2, 0.72, 0.85) * a, a); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    }));
})();
/** Arms hang slightly away from the body so the vessels stay readable. */
export const XrayBody: React.FC = () => (
  <Model
    file="man_b.glb"
    anims="ual/ual1_ue.glb"
    clip="A_TPose"
    t={0}
    shadows={false}
    material={xrayMat()}
    aim={{ upperarm_l: [0.42, -1, 0.02], lowerarm_l: [0.3, -1, 0.14], hand_l: [0.18, -1, 0.1], upperarm_r: [-0.42, -1, 0.02], lowerarm_r: [-0.3, -1, 0.14], hand_r: [-0.18, -1, 0.1] }}
  />
);
const PATHS: V3[][] = [
  [[0.015, 1.33, 0.03], [0.03, 1.44, 0.0], [0.045, 1.52, -0.01], [0.05, 1.63, 0.02], [0.042, 1.7, 0.04]],
  [[-0.015, 1.33, 0.03], [-0.03, 1.44, 0.0], [-0.045, 1.52, -0.01], [-0.05, 1.63, 0.02], [-0.042, 1.7, 0.04]],
  [[0.02, 1.33, 0.03], [0.015, 1.2, -0.01], [0.01, 1.04, 0.0], [0.09, 0.9, 0.02], [0.105, 0.7, 0.03], [0.105, 0.5, 0.01], [0.105, 0.28, -0.02], [0.105, 0.1, -0.02]],
  [[-0.02, 1.33, 0.03], [-0.015, 1.2, -0.01], [-0.01, 1.04, 0.0], [-0.09, 0.9, 0.02], [-0.105, 0.7, 0.03], [-0.105, 0.5, 0.01], [-0.105, 0.28, -0.02], [-0.105, 0.1, -0.02]],
  [[0.03, 1.4, 0.02], [0.13, 1.45, -0.01], [0.2, 1.4, -0.03], [0.255, 1.26, -0.03], [0.305, 1.14, -0.02], [0.345, 1.02, 0.0], [0.38, 0.9, 0.03], [0.395, 0.82, 0.04]],
  [[-0.03, 1.4, 0.02], [-0.13, 1.45, -0.01], [-0.2, 1.4, -0.03], [-0.255, 1.26, -0.03], [-0.305, 1.14, -0.02], [-0.345, 1.02, 0.0], [-0.38, 0.9, 0.03], [-0.395, 0.82, 0.04]],
];
/** thinner side branches [points, start radius] so the net reads as blood vessels, not as pipes */
const BRANCHES: [V3[], number][] = [1, -1].flatMap((k) => {
  const m = (v: V3): V3 => [v[0] * k, v[1], v[2]];
  const b = (r: number, ...v: V3[]): [V3[], number] => [v.map(m), r];
  return [
    // head
    b(0.0055, [0.05, 1.64, 0.02], [0.06, 1.675, 0.02], [0.055, 1.71, 0.01], [0.035, 1.742, 0.0]),
    b(0.005, [0.046, 1.67, 0.03], [0.03, 1.71, 0.055], [0.012, 1.738, 0.04]),
    b(0.0045, [0.05, 1.62, 0.02], [0.05, 1.62, 0.06], [0.03, 1.64, 0.085]),
    // chest and ribs
    b(0.006, [0.03, 1.38, 0.03], [0.08, 1.37, 0.05], [0.125, 1.32, 0.05], [0.145, 1.25, 0.03]),
    b(0.005, [0.015, 1.26, 0.0], [0.07, 1.27, 0.05], [0.12, 1.22, 0.05], [0.13, 1.16, 0.03]),
    b(0.005, [0.013, 1.17, 0.0], [0.06, 1.18, 0.05], [0.1, 1.13, 0.05], [0.11, 1.07, 0.03]),
    b(0.0045, [0.08, 1.37, 0.05], [0.1, 1.41, 0.05], [0.13, 1.42, 0.03]),
    // arm and fingers
    b(0.0055, [0.24, 1.3, -0.03], [0.225, 1.2, -0.02], [0.26, 1.1, -0.01], [0.315, 0.98, 0.01]),
    ...[-0.022, -0.006, 0.01, 0.026].map((d) => b(0.0042, [0.393, 0.83, 0.038], [0.405 + d * 0.25, 0.77, 0.05 + d], [0.417 + d * 0.3, 0.7, 0.062 + d * 1.2])),
    // leg and foot
    b(0.0065, [0.098, 0.8, 0.025], [0.14, 0.7, 0.03], [0.145, 0.56, 0.01], [0.125, 0.44, 0.0]),
    b(0.0055, [0.105, 0.5, 0.01], [0.08, 0.4, -0.03], [0.085, 0.28, -0.04], [0.095, 0.16, -0.04]),
    b(0.006, [0.105, 0.1, -0.02], [0.112, 0.06, 0.03], [0.118, 0.035, 0.09]),
  ];
});
const taper = (pts: V3[], r0: number, r1: number) => {
  const cv = new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v)));
  const n = 48;
  const m = 10;
  const g = new THREE.TubeGeometry(cv, n, 1, m);
  const a = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= n; i++) {
    const c = cv.getPointAt(i / n);
    const r = r0 + (r1 - r0) * (i / n);
    for (let j = 0; j <= m; j++) {
      const q = i * (m + 1) + j;
      a.setXYZ(q, c.x + (a.getX(q) - c.x) * r, c.y + (a.getY(q) - c.y) * r, c.z + (a.getZ(q) - c.z) * r);
    }
  }
  return g;
};
/** heart: pointed ventricles, two atria, aortic arch */
const heartGeo = () => {
  const g = new THREE.SphereGeometry(1, 48, 36);
  const a = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < a.count; i++) {
    const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)];
    const w = y < 0.2 ? 1 - 0.62 * Math.pow((0.2 - y) / 1.2, 1.5) : 1;
    const groove = 1 - 0.1 * Math.exp(-(((x * 0.8 + y * 0.45) / 0.16) ** 2)) * (z > 0 ? 1 : 0);
    a.setXYZ(i, x * w * groove, y * 1.18, z * w * 0.85 * groove);
  }
  g.computeVertexNormals();
  return g;
};
/** Red vessels, a beating heart, and nitrogen dots filling the blood (`load` 0–1). */
export const Vessels: React.FC<{ t: number; load: number; fizz?: number }> = ({ t, load, fizz = 0 }) => {
  const { geos, curves, dots, heart } = useMemo(() => {
    const all = [...PATHS.map((p, i): [V3[], number, number] => [p, i < 2 ? 0.0085 : i < 4 ? 0.0125 : 0.0095, i < 2 ? 0.005 : 0.006]), ...BRANCHES.map(([p, r]): [V3[], number, number] => [p, r, 0.0016])];
    const cs = all.map(([p]) => new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...v))));
    const r = seeded(55);
    return {
      curves: cs,
      heart: heartGeo(),
      geos: all.map(([p, a, b]) => taper(p, a, b)),
      dots: Array.from({ length: 230 }, () => ({ c: r() < 0.68 ? Math.floor(r() * 6) : 6 + Math.floor(r() * BRANCHES.length), u: r(), a: r() * 6.28, d: r(), v: 0.03 + 0.05 * r(), at: r(), s: r() })),
    };
  }, []);
  const beat = 1 + 0.12 * Math.max(0, Math.sin(t * 8)) ** 3;
  const flesh = <meshStandardMaterial color="#ff3b40" emissive="#c8141c" emissiveIntensity={0.85} roughness={0.32} />;
  return (
    <group>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#d3202a" emissive="#c0141f" emissiveIntensity={1.1} roughness={0.4} />
        </mesh>
      ))}
      <group position={[0.022, 1.32, 0.05]} scale={beat} rotation={[0, 0, 0.42]}>
        <mesh geometry={heart} scale={[0.048, 0.054, 0.046]}>{flesh}</mesh>
        <mesh position={[-0.03, 0.045, 0.004]} scale={[0.028, 0.03, 0.026]}><sphereGeometry args={[1, 24, 18]} />{flesh}</mesh>
        <mesh position={[0.026, 0.052, 0.0]} scale={[0.024, 0.024, 0.024]}><sphereGeometry args={[1, 24, 18]} />{flesh}</mesh>
        <mesh position={[0.012, 0.062, 0.004]} rotation={[0, 0.3, -0.42]}><torusGeometry args={[0.024, 0.0095, 12, 28, Math.PI]} />{flesh}</mesh>
      </group>
      {dots.map((d, i) => {
        if (d.at > load) return null;
        const u = (d.u + t * d.v) % 1;
        const p = curves[d.c].getPointAt(u);
        const o = 0.012 + 0.012 * d.d;
        const sz = (0.0065 + 0.003 * d.s) * Math.min(1, (load - d.at) * 12) * (1 + fizz * 1.6 * d.s);
        return (
          <mesh key={i} position={[p.x + Math.cos(d.a) * o, p.y, p.z + 0.014 + Math.sin(d.a) * o * 0.4]}>
            <sphereGeometry args={[sz, 12, 9]} />
            <meshBasicMaterial color="#dff8ff" toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
};

// ───────────────────────── inside a vein ─────────────────────────
const cellGeo = (() => {
  let g: THREE.BufferGeometry | null = null;
  return () => {
    if (g) return g;
    const pr: [number, number][] = [[0, 0.03], [0.05, 0.032], [0.1, 0.05], [0.14, 0.06], [0.175, 0.045], [0.185, 0], [0.175, -0.045], [0.14, -0.06], [0.1, -0.05], [0.05, -0.032], [0, -0.03]];
    g = new THREE.LatheGeometry(new THREE.CatmullRomCurve3(pr.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(40).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), 36);
    return g;
  };
})();
/** Look along x into a cut-open vein: red cells streaming, gas coming out of the blood (`fizz` 0–1) until it jams. */
export const Vein: React.FC<{ t: number; flow: number; fizz: number }> = ({ t, flow, fizz }) => {
  const cells = useMemo(() => {
    const r = seeded(21);
    return Array.from({ length: 58 }, () => ({ x: r() * 5, y: (r() - 0.5) * 1.15, z: (r() - 0.5) * 0.9 - 0.15, a: r() * 6.28, b: r() * 6.28, v: 0.85 + r() * 0.4 }));
  }, []);
  const gas = useMemo(() => {
    const r = seeded(64);
    return Array.from({ length: 46 }, () => ({ x: (r() - 0.5) * 3.2, y: (r() - 0.5) * 1.2, z: (r() - 0.5) * 0.7 + 0.1, at: r() * 0.7, s: 0.05 + Math.pow(r(), 2) * 0.24, a: r() * 6.28 }));
  }, []);
  const wall = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vE; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `${NOISE} varying vec3 vP; varying vec3 vN; varying vec3 vE; void main(){ float n = fbm(vP * vec3(2.2, 5.0, 5.0)); float r = pow(max(1.0 - abs(dot(normalize(vN), normalize(vE))), 0.0001), 1.5); vec3 c = mix(vec3(0.2, 0.012, 0.018), vec3(0.62, 0.09, 0.09), n) * (0.45 + 0.7 * r); gl_FragColor = vec4(c, 1.0); }`,
        side: THREE.BackSide,
      }),
    [],
  );
  return (
    <group>
      <mesh rotation={[0, 0, Math.PI / 2]} material={wall}>
        <cylinderGeometry args={[0.86, 0.86, 7, 72, 1, true]} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[0, k * 0.93, 0.1]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.1, 7, 8, 24]} />
          <meshStandardMaterial color="#c9565a" roughness={0.45} />
        </mesh>
      ))}
      {cells.map((c, i) => {
        const x = ((c.x + flow * c.v) % 5) - 2.5;
        return (
          <mesh key={i} geometry={cellGeo()} position={[x, c.y + 0.03 * Math.sin(t * 2 + c.a), c.z]} rotation={[c.a + 0.4 * flow, c.b, 0.6 * Math.sin(t + c.a)]}>
            <meshStandardMaterial color="#d8232b" emissive="#5a0508" roughness={0.38} />
          </mesh>
        );
      })}
      {gas.map((b, i) => {
        const k = Math.max(0, Math.min(1, (fizz - b.at) / 0.3));
        if (k <= 0) return null;
        const s = b.s * k * (1 + 0.04 * Math.sin(t * 9 + b.a));
        return (
          <group key={i} position={[b.x + 0.12 * flow * 0.1, b.y + 0.05 * Math.sin(t * 3 + b.a), b.z + 0.25]}>
            {/* glassy gas: a pale body, then the rim and highlight of a real bubble */}
            <sprite scale={s * 1.9} renderOrder={4}>
              <spriteMaterial map={discTexture()} color="#e6fbff" transparent opacity={0.2} depthWrite={false} />
            </sprite>
            <sprite scale={s * 2.05} renderOrder={5}>
              <spriteMaterial map={bubbleTexture()} color="#ffffff" transparent opacity={1} depthWrite={false} toneMapped={false} />
            </sprite>
          </group>
        );
      })}
    </group>
  );
};

let disc: THREE.CanvasTexture | null = null;
const discTexture = () => {
  if (disc) return disc;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(64, 64, 62, 0, 7);
  g.fill();
  return (disc = new THREE.CanvasTexture(c));
};

/** Red breath: CO₂ puffs from the mouth, fills the pocket, and is taken up by the water (`soak` 0–1). */
export const Breath: React.FC<{ from: V3; t: number; water: number; soak: number; box: { x: [number, number]; top: number; z: [number, number] }; n?: number }> = ({ from, t, water, soak, box, n = 150 }) => {
  const q = useMemo(() => {
    const r = seeded(314);
    return Array.from({ length: n }, () => ({ x: r(), y: r(), z: r(), a: r() * 6.28, at: r() * 2.2, v: 0.6 + r() * 0.9, s: 0.7 + r() * 0.7, k: r() }));
  }, [n]);
  return (
    <>
      {q.map((d, i) => {
        const age = t - d.at;
        if (age < 0) return null;
        const m = 1 - Math.exp(-age * 1.9);
        const tx = box.x[0] + d.x * (box.x[1] - box.x[0]);
        const ty = water + 0.08 + d.y * (box.top - water - 0.14);
        const tz = box.z[0] + d.z * (box.z[1] - box.z[0]);
        let y = from[1] + (ty - from[1]) * m + 0.02 * Math.sin(t * 2 * d.v + d.a);
        const x = from[0] + (tx - from[0]) * m + 0.03 * Math.sin(t * d.v + d.a);
        const z = from[2] + (tz - from[2]) * m;
        const s = Math.max(0, Math.min(1, soak * 1.6 - d.k * 0.75));
        y = y + (water - 0.45 - 0.35 * d.y - y) * s;
        const wet = y < water;
        return (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[0.0105 * d.s, 10, 8]} />
            <meshBasicMaterial color={wet ? "#3fe0c8" : "#ff5a3c"} transparent opacity={wet ? 0.85 * (1 - 0.5 * s) : 0.95} toneMapped={false} />
          </mesh>
        );
      })}
    </>
  );
};

/** Arrows pressing onto a box from all sides. */
export const Squeeze: React.FC<{ p: V3; r: number; o: number; t: number; s?: number; color?: string }> = ({ p, r, o, t, s = 1, color = "#ff5a48" }) =>
  o > 0.02 ? (
    <group position={p}>
      {([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]] as V3[]).map((d, i) => {
        const push = r + (0.35 + 0.18 * Math.sin(t * 7)) * s;
        const a = Math.atan2(d[1], d[0]);
        return (
          <group key={i} position={[d[0] * push, d[1] * push, 0]} rotation={[0, 0, a + Math.PI / 2]}>
            <mesh position={[0, 0.0, 0]} rotation={[Math.PI, 0, 0]} scale={[s, s, s]}>
              <coneGeometry args={[0.32, 0.5, 24]} />
              <meshBasicMaterial color={color} transparent opacity={o} toneMapped={false} />
            </mesh>
            <Cyl p={[0, -0.62 * s, 0]} r={0.12 * s} h={0.75 * s} color={color} emissive={color} ei={1.2} />
          </group>
        );
      })}
    </group>
  ) : null;
