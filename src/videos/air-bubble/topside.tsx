import React, { useMemo } from "react";
import * as THREE from "three";
import { V3 } from "../../lib/three/core";
import { Cyl, RB, Slab, tex } from "../../lib/three/diorama";
import { seeded } from "../../lib/timing";
import { steel } from "./kit";
import { boxes, tubes } from "./tug";

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** Deck decompression chamber, front third of the shell cut away. Axis along x, centre at y = 1.25. `press` 0–1 needle. */
export const Chamber: React.FC<{ press: number }> = ({ press }) => {
  const shell = steel({ color: "#e8e6db", rust: 0.1, rough: 0.35, metal: 0.1, scale: 1.4, seed: 81, side: THREE.DoubleSide });
  const dark = steel({ color: "#5b6b70", rust: 0.18, rough: 0.45, metal: 0.4, scale: 2, seed: 82 });
  const yellow = steel({ color: "#e3ab1b", rust: 0.14, rough: 0.4, metal: 0.1, scale: 2, seed: 83 });
  const g = useMemo(() => {
    const open = 1.75;
    const mk = (r: number) => {
      const q = new THREE.CylinderGeometry(r, r, 3.3, 72, 1, true, open / 2, Math.PI * 2 - open);
      q.rotateZ(Math.PI / 2);
      return q;
    };
    const cap = (k: number) => {
      const q = new THREE.SphereGeometry(1.12, 56, 24, 0, Math.PI * 2, 0, Math.PI / 2);
      q.scale(1, 0.42, 1);
      q.rotateZ((-k * Math.PI) / 2);
      return q;
    };
    const ring = (r: number, t: number) => {
      const q = new THREE.TorusGeometry(r, t, 14, 80, Math.PI * 2 - open);
      return q;
    };
    return {
      outer: mk(1.12),
      inner: mk(1.06),
      caps: [cap(1), cap(-1)],
      ring: ring(1.14, 0.045),
      legs: boxes([
        ...[-1.2, 1.2].flatMap((x) => [
          { p: [x, 0.13, 0] as V3, s: [0.16, 0.26, 1.7] as V3, r: 0.02 },
          { p: [x, 0.4, -0.62] as V3, s: [0.14, 0.5, 0.2] as V3, r: 0.02, rot: [0.5, 0, 0] as V3 },
          { p: [x, 0.4, 0.62] as V3, s: [0.14, 0.5, 0.2] as V3, r: 0.02, rot: [-0.5, 0, 0] as V3 },
        ]),
      ]),
      pipes: tubes(
        [
          { a: [-1.6, 2.45, -0.4], b: [1.6, 2.45, -0.4], r: 0.035 },
          { a: [-1.6, 2.38, -0.55], b: [1.6, 2.38, -0.55], r: 0.022 },
          { a: [0.4, 2.3, -0.1], b: [0.4, 2.62, -0.1], r: 0.03 },
          { a: [-0.6, 2.3, -0.1], b: [-0.6, 2.55, -0.1], r: 0.024 },
        ],
        14,
      ),
    };
  }, []);
  const openA = 1.75;
  return (
    <group>
      <group position={[0, 1.25, 0]}>
        {/* cylinder theta 0 is +z after the turn: the opening faces the camera */}
        <mesh geometry={g.outer} material={shell} castShadow receiveShadow />
        <mesh geometry={g.inner} material={shell} receiveShadow />
        {g.caps.map((q, i) => (
          <mesh key={i} geometry={q} position={[i ? -1.65 : 1.65, 0, 0]} material={shell} castShadow receiveShadow />
        ))}
        {[-1.63, -0.55, 0.55, 1.63].map((x) => (
          <mesh key={x} geometry={g.ring} position={[x, 0, 0]} rotation={[0, -Math.PI / 2, openA / 2]} material={yellow} castShadow />
        ))}
        {/* cut edges */}
        {[-1, 1].map((k) => (
          <mesh key={k} position={[0, k * 1.09 * Math.sin(openA / 2), 1.09 * Math.cos(openA / 2)]} rotation={[-k * (openA / 2), 0, 0]}>
            <boxGeometry args={[3.3, 0.03, 0.075]} />
            <meshStandardMaterial color="#d9682a" emissive="#b5430f" emissiveIntensity={0.5} roughness={0.6} />
          </mesh>
        ))}
        {/* bunk, mattress, pillow, water */}
        <RB p={[0, -0.62, -0.25]} s={[2.9, 0.06, 0.85]} r={0.02} color="#77858a" metal={0.4} rough={0.5} />
        <RB p={[0, -0.53, -0.25]} s={[2.75, 0.14, 0.78]} r={0.06} color="#3f6f9c" rough={0.95} />
        <RB p={[-1.12, -0.41, -0.28]} s={[0.4, 0.13, 0.56]} r={0.06} color="#f1efe6" rough={0.95} />
        <RB p={[0.95, -0.42, -0.25]} s={[0.7, 0.1, 0.62]} r={0.05} color="#b9c4c7" rough={0.98} />
        {/* back porthole + lamp + oxygen mask */}
        <mesh position={[0.75, 0.35, -0.98]} rotation={[0.35, 0, 0]}>
          <torusGeometry args={[0.17, 0.03, 12, 40]} />
          <meshStandardMaterial color="#c6cdd0" metalness={0.9} roughness={0.25} />
        </mesh>
        <mesh position={[0.75, 0.35, -0.975]} rotation={[0.35, 0, 0]}>
          <circleGeometry args={[0.165, 32]} />
          <meshStandardMaterial color="#123" emissive="#9fd3ea" emissiveIntensity={0.7} />
        </mesh>
        <RB p={[0, 0.98, -0.1]} s={[0.7, 0.05, 0.14]} r={0.02} color="#fff" emissive="#fff0d0" ei={3} />
        <Cyl p={[-0.8, 0.28, -0.9]} r={0.01} h={0.6} color="#2c8f5a" />
        <mesh position={[-0.8, -0.05, -0.82]} scale={[1, 1.25, 0.7]}>
          <sphereGeometry args={[0.075, 20, 14]} />
          <meshStandardMaterial color="#56b586" transparent opacity={0.85} roughness={0.3} />
        </mesh>
      </group>
      <mesh geometry={g.legs} material={dark} castShadow receiveShadow />
      <mesh geometry={g.pipes} material={dark} castShadow />
      {/* pressure gauge on a post */}
      <group position={[1.72, 2.62, 0.35]}>
        <Cyl p={[0, 0, 0]} r={0.36} h={0.12} rot={[Math.PI / 2, 0, 0]} color="#2a3034" metal={0.5} rough={0.4} seg={48} />
        <mesh position={[0, 0, 0.065]}>
          <circleGeometry args={[0.32, 48]} />
          <meshStandardMaterial map={gaugeTex()} roughness={0.4} emissive="#fff" emissiveMap={gaugeTex()} emissiveIntensity={0.25} />
        </mesh>
        <group rotation={[0, 0, -Math.PI * 0.75 * (press * 2 - 1)]} position={[0, 0, 0.075]}>
          <RB p={[0, 0.11, 0]} s={[0.022, 0.27, 0.012]} r={0.005} color="#d92c1f" />
        </group>
        <Cyl p={[0, 0, 0.08]} r={0.03} h={0.03} rot={[Math.PI / 2, 0, 0]} color="#222" />
        <Cyl p={[0, -0.55, 0]} r={0.035} h={0.75} color="#5b6b70" metal={0.5} rough={0.4} />
      </group>
    </group>
  );
};
let gt: THREE.Texture | null = null;
const gaugeTex = () =>
  (gt ??= canvas(512, 512, (g) => {
    g.fillStyle = "#f7f6ef";
    g.fillRect(0, 0, 512, 512);
    g.translate(256, 256);
    g.fillStyle = "#1b2326";
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI * 0.75 + (i / 12) * Math.PI * 1.5;
      g.save();
      g.rotate(a);
      g.fillRect(-4, -236, i % 4 ? 5 : 9, i % 4 ? 26 : 44);
      g.restore();
      if (i % 4 === 0) {
        g.font = "900 58px Arial";
        g.fillText(String((i / 4) * 10), Math.sin(a) * 158, -Math.cos(a) * 158);
      }
    }
    g.font = "700 40px Arial";
    g.fillText("metres", 0, 96);
  }));

/** Steel work deck with planks, railing and crane post; top at y = 0, camera side +z. */
export const Deck: React.FC<{ rail?: boolean; color?: string }> = ({ rail = true, color = "#3f6f63" }) => {
  const plate = steel({ color, rust: 0.28, rough: 0.55, metal: 0.15, scale: 0.9, seed: 91 });
  const yel = steel({ color: "#e8b21c", rust: 0.14, rough: 0.4, metal: 0.1, scale: 2, seed: 92 });
  const g = useMemo(() => {
    const t: { a: V3; b: V3; r: number }[] = [];
    for (const y of [0.38, 0.72, 1.08]) t.push({ a: [-9, y, -2.6], b: [9, y, -2.6], r: y > 1 ? 0.035 : 0.022 });
    for (let x = -9; x <= 9; x += 1.5) t.push({ a: [x, 0, -2.6], b: [x, 1.08, -2.6], r: 0.03 });
    return tubes(t, 12);
  }, []);
  return (
    <group>
      <mesh position={[0, -0.06, 2]} material={plate} receiveShadow>
        <boxGeometry args={[20, 0.12, 9.6]} />
      </mesh>
      <RB p={[0, 0.06, -2.62]} s={[20, 0.14, 0.12]} r={0.03} color="#d8672a" rough={0.6} />
      {rail ? <mesh geometry={g} material={yel} castShadow /> : null}
    </group>
  );
};

// ───────────────────────── on land ─────────────────────────
export const Palm: React.FC<{ p: V3; h?: number; lean?: number; seed?: number; t?: number }> = ({ p, h = 6, lean = 0.8, seed = 1, t = 0 }) => {
  const g = useMemo(() => {
    const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.25, h * 0.35, 0), new THREE.Vector3(lean * 0.6, h * 0.7, 0), new THREE.Vector3(lean, h, 0)]);
    const trunk = new THREE.TubeGeometry(cv, 60, 0.13, 14);
    const pa = trunk.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i);
      const u = v.y / h;
      const c = cv.getPoint(Math.min(1, Math.max(0, u)));
      const k = (1.35 - 0.6 * u) * (1 + 0.1 * Math.sin(v.y * 22));
      pa.setXYZ(i, c.x + (v.x - c.x) * k, v.y, c.z + (v.z - c.z) * k);
    }
    trunk.computeVertexNormals();
    // one frond: a drooping rib with many leaflets
    const pos: number[] = [];
    const idx: number[] = [];
    const n = 30;
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1]) {
        const u = 0.08 + (i / n) * 0.92;
        const L = 2.6;
        const x = u * L;
        const y = 0.75 * Math.sin(u * 2.0) - 1.15 * u * u * u;
        const len = 0.62 * Math.sin(Math.min(1, u * 1.15) * 2.7 + 0.25);
        const b = pos.length / 3;
        pos.push(x, y, 0, x + 0.075, y, 0, x + 0.24 + 0.2 * u, y - 0.22 * len - 0.2 * u, s * len);
        idx.push(b, b + 1, b + 2);
      }
    const frond = new THREE.BufferGeometry();
    frond.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    frond.setIndex(idx);
    frond.computeVertexNormals();
    const r = seeded(seed * 31);
    const fr = Array.from({ length: 13 }, (_, i) => ({ a: (i / 13) * 6.283 + r() * 0.3, z: -0.35 + r() * 0.75, s: 0.85 + r() * 0.35, ph: r() * 6 }));
    return { trunk, frond, fr };
  }, [h, lean, seed]);
  return (
    <group position={p}>
      <mesh geometry={g.trunk} castShadow receiveShadow>
        <meshStandardMaterial map={tex("planks", "#8b6f4c", [1, 5], 3)} roughness={0.95} />
      </mesh>
      <group position={[lean, h, 0]}>
        {g.fr.map((q, i) => (
          <mesh key={i} geometry={g.frond} rotation={[0, q.a, q.z + 0.04 * Math.sin(t * 1.6 + q.ph)]} scale={q.s} castShadow receiveShadow>
            <meshStandardMaterial color={i % 3 ? "#4d8a35" : "#6ba23f"} roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
        ))}
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[0.17 * Math.cos(i * 1.6), -0.16, 0.17 * Math.sin(i * 1.6)]} castShadow>
            <sphereGeometry args={[0.13, 18, 14]} />
            <meshStandardMaterial color="#6b5a2a" roughness={0.7} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
let st: THREE.Texture | null = null;
const signTex = () =>
  (st ??= canvas(1024, 384, (g) => {
    g.fillStyle = "#1c63a8";
    g.fillRect(0, 0, 1024, 384);
    g.strokeStyle = "#fff";
    g.lineWidth = 16;
    g.strokeRect(22, 22, 980, 340);
    g.fillStyle = "#fff";
    g.font = "900 190px Arial";
    g.textBaseline = "middle";
    g.fillText("SEA", 330, 158);
    g.font = "700 74px Arial";
    g.fillText("5 km · 3 mi", 336, 292);
    g.beginPath();
    g.moveTo(70, 190);
    g.lineTo(190, 90);
    g.lineTo(190, 150);
    g.lineTo(285, 150);
    g.lineTo(285, 230);
    g.lineTo(190, 230);
    g.lineTo(190, 290);
    g.fill();
  }));
export const SeaSign: React.FC<{ p: V3; ry?: number }> = ({ p, ry = 0 }) => (
  <group position={p} rotation={[0, ry, 0]}>
    {[-0.62, 0.62].map((x) => (
      <Cyl key={x} p={[x, 1.2, -0.04]} r={0.045} h={2.4} color="#aeb6b9" metal={0.7} rough={0.35} />
    ))}
    <RB p={[0, 2.05, 0]} s={[1.9, 0.74, 0.05]} r={0.02} color="#dfe4e6" rough={0.4} />
    <mesh position={[0, 2.05, 0.028]} receiveShadow>
      <planeGeometry args={[1.84, 0.69]} />
      <meshStandardMaterial map={signTex()} roughness={0.35} />
    </mesh>
  </group>
);
export const Hut: React.FC<{ p: V3; ry?: number; color?: string; roof?: string }> = ({ p, ry = 0, color = "#d9a15a", roof = "#8a3f2c" }) => {
  const r = steel({ color: roof, rust: 0.45, rough: 0.5, metal: 0.25, scale: 1.4, seed: 95 });
  return (
    <group position={p} rotation={[0, ry, 0]}>
      <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.6, 2.8, 3.6]} />
        <meshStandardMaterial map={tex("plaster", color, [2, 1.4], 4)} roughness={0.95} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[0, 3.25, k * 1.05]} rotation={[k * 0.45, 0, 0]} material={r} castShadow>
          <boxGeometry args={[5.3, 0.07, 2.6]} />
        </mesh>
      ))}
      <Slab p={[-1.1, 1.0, 1.82]} s={[0.95, 2.0, 0.06]} color="#2f6f73" rough={0.6} />
      <Slab p={[1.0, 1.55, 1.82]} s={[1.2, 0.95, 0.05]} color="#22333a" rough={0.2} />
      <Slab p={[1.0, 1.02, 1.86]} s={[1.4, 0.08, 0.14]} color="#efe5d2" />
      <Slab p={[1.0, 1.55, 1.86]} s={[0.06, 0.95, 0.03]} color="#efe5d2" />
    </group>
  );
};
export const ChefHat: React.FC = () => (
  <group position={[0, 0.2, -0.005]} rotation={[-0.08, 0, 0]}>
    <Cyl p={[0, 0, 0]} r={0.098} r2={0.102} h={0.09} color="#fbfaf6" rough={0.95} />
    {Array.from({ length: 9 }, (_, i) => (
      <mesh key={i} position={[Math.cos((i / 9) * 6.283) * 0.075, 0.1 + 0.012 * (i % 2), Math.sin((i / 9) * 6.283) * 0.075]} castShadow>
        <sphereGeometry args={[0.064, 18, 14]} />
        <meshStandardMaterial color="#fdfcf8" roughness={0.95} />
      </mesh>
    ))}
    <mesh position={[0, 0.125, 0]} castShadow>
      <sphereGeometry args={[0.09, 20, 14]} />
      <meshStandardMaterial color="#fdfcf8" roughness={0.95} />
    </mesh>
  </group>
);

// ───────────────────────── real clothes over the body (attached to the bones) ─────────────────────────
/** rows of [y, half width, half depth, z] → an elliptical garment with soft folds */
const garment = (rows: [number, number, number, number][], fold = 0.004, seed = 1) => {
  const nu = 64;
  const cv = new THREE.CatmullRomCurve3(rows.map((r) => new THREE.Vector3(r[1], r[0], r[2])));
  const zs = new THREE.CatmullRomCurve3(rows.map((r) => new THREE.Vector3(r[3], r[0], 0)));
  const nv = 40;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nv; j++) {
    const a = cv.getPoint(j / nv);
    const z = zs.getPoint(j / nv).x;
    for (let i = 0; i <= nu; i++) {
      const u = (i / nu) * Math.PI * 2;
      const k = 1 + (fold / 0.15) * (Math.sin(u * 5 + a.y * 9 + seed) * 0.6 + Math.sin(u * 9 - a.y * 23 + seed * 2) * 0.4) * (1 - j / nv);
      const sx = Math.sign(Math.cos(u)) * Math.pow(Math.abs(Math.cos(u)), 0.86);
      const sz = Math.sign(Math.sin(u)) * Math.pow(Math.abs(Math.sin(u)), 0.86);
      pos.push(sx * a.x * k, a.y, z + sz * a.z * k);
    }
  }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const b = j * (nu + 1) + i;
      idx.push(b, b + nu + 1, b + 1, b + 1, b + nu + 1, b + nu + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
const Cloth: React.FC<{ g: THREE.BufferGeometry; color: string }> = ({ g, color }) => (
  <mesh geometry={g} castShadow receiveShadow>
    <meshStandardMaterial color={color} roughness={0.92} side={THREE.DoubleSide} />
  </mesh>
);
/** double-breasted jacket; world-aligned around spine_03 (bind pose, 1.311 m up) */
const Jacket: React.FC<{ color?: string }> = ({ color = "#f1efe8" }) => {
  const g = useMemo(() => garment([[0.79, 0.222, 0.215, 0.01], [0.86, 0.21, 0.192, 0.006], [0.98, 0.182, 0.155, 0.0], [1.1, 0.178, 0.15, 0.008], [1.24, 0.2, 0.155, 0.01], [1.35, 0.222, 0.155, 0.0], [1.43, 0.222, 0.128, -0.02], [1.485, 0.15, 0.1, -0.035], [1.52, 0.088, 0.085, -0.035], [1.55, 0.078, 0.078, -0.03]]), []);
  return (
    <group rotation={[0.222, 0, 0]}>
      <group position={[0, -1.311, 0]}>
        <Cloth g={g} color={color} />
        {[1.0, 1.09, 1.18, 1.27, 1.36].map((y, i) => [-1, 1].map((k) => <Cyl key={`${y}${k}`} p={[k * 0.052, y, [0.151, 0.153, 0.16, 0.162, 0.15][i]]} r={0.0105} h={0.012} rot={[Math.PI / 2, 0, 0]} seg={14} color="#23262a" rough={0.4} />))}
        <mesh position={[0, 1.532, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.079, 0.011, 10, 40]} />
          <meshStandardMaterial color="#c8402c" roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
};
/** a tube along a limb bone (+y) */
const Tube: React.FC<{ r: [number, number, number]; y0: number; y1: number; color: string; seed?: number }> = ({ r, y0, y1, color, seed = 1 }) => {
  const g = useMemo(() => garment([[y0, r[0], r[0], 0], [(y0 + y1) / 2, r[1], r[1], 0], [y1, r[2], r[2], 0]].map((q) => q as [number, number, number, number]), 0.005, seed), [r[0], r[1], r[2], y0, y1, seed]);
  return <Cloth g={g} color={color} />;
};
const Ball: React.FC<{ r: number; color: string; y?: number }> = ({ r, color, y = 0 }) => (
  <mesh position={[0, y, 0]} castShadow receiveShadow>
    <sphereGeometry args={[r, 28, 20]} />
    <meshStandardMaterial color={color} roughness={0.92} />
  </mesh>
);
/** foot bone → world axes (bind pose), origin at the ankle, sole at y = -0.086 */
const FOOT: V3 = [-2.04, 0, 0];
const Shoe: React.FC<{ color: string; sole?: string }> = ({ color, sole = "#e9e4d8" }) => (
  <group rotation={FOOT}>
    <RB p={[0, -0.036, 0.068]} s={[0.112, 0.088, 0.285]} r={0.042} color={color} rough={0.7} />
    <RB p={[0, -0.079, 0.068]} s={[0.118, 0.026, 0.297]} r={0.012} color={sole} rough={0.8} />
    <Cyl p={[0, 0.03, -0.004]} r={0.062} r2={0.058} h={0.09} color={color} rough={0.75} />
  </group>
);
export const chefClothes = (trousers = "#34465c") =>
  [
    { bone: "Head", node: <ChefHat /> },
    { bone: "spine_03", node: <Jacket /> },
    ...["l", "r"].flatMap((k, i) => [
      { bone: `upperarm_${k}`, node: <><Ball r={0.098} color="#f1efe8" y={0.0} /><Tube r={[0.097, 0.092, 0.088]} y0={0} y1={0.2} color="#f1efe8" seed={i + 2} /></> },
      { bone: `thigh_${k}`, node: <Tube r={[0.09, 0.1, 0.083]} y0={0.04} y1={0.43} color={trousers} seed={i + 4} /> },
      { bone: `calf_${k}`, node: <><Ball r={0.083} color={trousers} /><Tube r={[0.083, 0.082, 0.078]} y0={0} y1={0.4} color={trousers} seed={i + 6} /></> },
      { bone: `foot_${k}`, node: <Shoe color="#23262b" /> },
    ]),
  ];
/** neoprene boots, optional fins — for `<Diver attach>` */
export const diveFeet = (fins = false) =>
  ["l", "r"].map((k) => ({
    bone: `foot_${k}`,
    node: (
      <>
        <Shoe color="#1a1f25" sole="#0d1013" />
        {fins ? (
          <group rotation={FOOT}>
            <RB p={[0, -0.05, 0.1]} s={[0.15, 0.085, 0.24]} r={0.036} color="#c79a12" rough={0.8} />
            <mesh geometry={finGeo()} position={[0, -0.06, 0.16]} castShadow>
              <meshStandardMaterial color="#c79a12" roughness={0.85} envMapIntensity={0.4} side={THREE.DoubleSide} />
            </mesh>
            {[-1, 1].map((s) => (
              <RB key={s} p={[s * 0.092, -0.055, 0.4]} s={[0.014, 0.034, 0.5]} r={0.006} rot={[0, s * 0.07, 0]} color="#22262b" rough={0.6} />
            ))}
          </group>
        ) : null}
      </>
    ),
  }));
let fin: THREE.BufferGeometry | undefined;
const finGeo = () => {
  if (fin) return fin;
  const sh = new THREE.Shape([[-0.07, 0], [-0.115, 0.47], [-0.05, 0.5], [0, 0.47], [0.05, 0.5], [0.115, 0.47], [0.07, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  fin = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  fin.rotateX(Math.PI / 2);
  return fin;
};

// ───────────────────────── roadside greenery ─────────────────────────
/** grass tufts along the sandy road + a far line of trees that closes the horizon */
export const Roadside: React.FC = () => {
  const { tufts, bushes } = useMemo(() => {
    const rnd = seeded(77);
    const blade = new THREE.BufferGeometry();
    const p: number[] = [];
    const ix: number[] = [];
    for (let i = 0; i < 22; i++) {
      const a = rnd() * 6.283;
      const lean = 0.08 + rnd() * 0.3;
      const h = 0.16 + rnd() * 0.3;
      const x = Math.cos(a) * 0.05 * rnd();
      const z = Math.sin(a) * 0.05 * rnd();
      const w = 0.012;
      const b = p.length / 3;
      const [dx, dz] = [-Math.sin(a) * w, Math.cos(a) * w];
      p.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + Math.cos(a) * lean * 0.4 + dx * 0.7, h * 0.62, z + Math.sin(a) * lean * 0.4 + dz * 0.7, x + Math.cos(a) * lean * 0.4 - dx * 0.7, h * 0.62, z + Math.sin(a) * lean * 0.4 - dz * 0.7, x + Math.cos(a) * lean, h, z + Math.sin(a) * lean);
      ix.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 3, b + 2, b + 4);
    }
    blade.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    blade.setIndex(ix);
    blade.computeVertexNormals();
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    const mk = (g: THREE.BufferGeometry, n: number, m: THREE.Material, put: (i: number) => void, hue: () => THREE.Color) => {
      const im = new THREE.InstancedMesh(g, m, n);
      for (let i = 0; i < n; i++) {
        put(i);
        o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
        im.setColorAt(i, hue());
      }
      im.castShadow = true;
      im.receiveShadow = true;
      im.frustumCulled = false;
      return im;
    };
    const tufts = mk(
      blade,
      900,
      new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }),
      () => {
        const s = rnd() < 0.5 ? -1 : 1;
        const near = rnd() < 0.6;
        o.position.set(s * (near ? 1.15 + rnd() * rnd() * 3.4 : 3 + rnd() * 9), 0, near ? 2.6 - rnd() * 12 : -2 - rnd() * 26);
        o.rotation.set(0, rnd() * 6.283, 0);
        o.scale.setScalar(0.6 + rnd() * 0.9);
      },
      () => col.setHSL(0.2 + rnd() * 0.07, 0.5 + rnd() * 0.15, 0.13 + rnd() * 0.1)
    );
    const leaf = new THREE.SphereGeometry(1, 44, 30);
    const a = leaf.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)];
      const k = 0.8 + 0.1 * Math.sin(x * 7 + y * 5) + 0.09 * Math.sin(z * 9 - y * 6 + x * 3) + 0.07 * Math.sin(x * 19 + z * 15) * Math.sin(y * 21 + x * 5);
      a.setXYZ(i, x * k, y * k, z * k);
    }
    leaf.computeVertexNormals();
    const bushes = mk(
      leaf,
      150,
      new THREE.MeshStandardMaterial({ roughness: 1 }),
      (i) => {
        const far = i < 110;
        const r = far ? 1.6 + rnd() * 2.4 : 0.35 + rnd() * 0.5;
        const s = rnd() < 0.5 ? -1 : 1;
        o.position.set(far ? (rnd() - 0.5) * 90 : s * (3.6 + rnd() * 6), r * 0.45, far ? -46 - rnd() * 16 : -6 - rnd() * 20);
        o.rotation.set(rnd() * 0.4, rnd() * 6.283, 0);
        o.scale.set(r * 1.25, r, r * 1.1);
      },
      () => col.setHSL(0.24 + rnd() * 0.06, 0.38 + rnd() * 0.12, 0.17 + rnd() * 0.09)
    );
    return { tufts, bushes };
  }, []);
  return (
    <>
      <primitive object={tufts} />
      <primitive object={bushes} />
    </>
  );
};
