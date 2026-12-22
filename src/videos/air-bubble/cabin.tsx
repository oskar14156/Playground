import React, { useMemo } from "react";
import * as THREE from "three";
import { V3 } from "../../lib/three/core";
import { Cyl, labelTex, RB, Slab, tex } from "../../lib/three/diorama";
import { boxes, tubes } from "./tug";
import { steel } from "./kit";

/**
 * The officer's cabin, upside down (metres). y = 0 is the old ceiling (now the floor), y = H the old floor (now the
 * ceiling). Everything that was bolted down hangs from above; everything loose floats or lies on the old ceiling.
 * Open towards +z. The air pocket is the top 1.2 m.
 */
export const ROOM = { x0: -1.65, x1: 1.65, z0: -1.35, z1: 1.15, h: 2.45 } as const;
export const WATER = ROOM.h - 1.2;

const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const memo = <T,>(f: () => T) => {
  let v: T | null = null;
  return () => (v ??= f());
};
const signNoSmoking = memo(() =>
  canvasTex(384, 512, (g) => {
    g.fillStyle = "#f5f3ec";
    g.fillRect(0, 0, 384, 512);
    g.strokeStyle = "#c22a22";
    g.lineWidth = 34;
    g.beginPath();
    g.arc(192, 190, 122, 0, 7);
    g.stroke();
    g.fillStyle = "#222";
    g.fillRect(100, 176, 170, 28);
    g.fillStyle = "#e58a3a";
    g.fillRect(270, 176, 22, 28);
    g.beginPath();
    g.moveTo(108, 104);
    g.lineTo(276, 276);
    g.stroke();
    g.fillStyle = "#222";
    g.font = "900 58px Arial";
    g.textAlign = "center";
    g.fillText("NO SMOKING", 192, 400, 350);
    g.font = "700 34px Arial";
    g.fillText("IN CABINS", 192, 450);
  }),
);
const signMuster = memo(() =>
  canvasTex(512, 384, (g) => {
    g.fillStyle = "#0d7a48";
    g.fillRect(0, 0, 512, 384);
    g.fillStyle = "#fff";
    g.font = "900 62px Arial";
    g.textAlign = "center";
    g.fillText("MUSTER", 330, 160);
    g.fillText("STATION", 330, 232);
    g.fillRect(60, 178, 90, 30);
    g.beginPath();
    g.moveTo(140, 140);
    g.lineTo(205, 193);
    g.lineTo(140, 246);
    g.fill();
    g.strokeStyle = "#fff";
    g.lineWidth = 10;
    g.strokeRect(14, 14, 484, 356);
  }),
);
const calendar = memo(() =>
  canvasTex(384, 512, (g) => {
    g.fillStyle = "#fbfaf5";
    g.fillRect(0, 0, 384, 512);
    const grd = g.createLinearGradient(0, 0, 0, 230);
    grd.addColorStop(0, "#f7b25a");
    grd.addColorStop(0.55, "#ee7c57");
    grd.addColorStop(1, "#275d7d");
    g.fillStyle = grd;
    g.fillRect(0, 0, 384, 230);
    g.fillStyle = "#fff0c4";
    g.beginPath();
    g.arc(250, 130, 30, 0, 7);
    g.fill();
    g.fillStyle = "#1c2c28";
    g.beginPath();
    g.moveTo(80, 230);
    g.quadraticCurveTo(96, 130, 84, 74);
    g.lineTo(94, 74);
    g.quadraticCurveTo(112, 140, 104, 230);
    g.fill();
    for (let i = 0; i < 6; i++) {
      g.save();
      g.translate(88, 74);
      g.rotate((i / 6) * 6.28);
      g.beginPath();
      g.ellipse(32, 6, 34, 9, 0.3, 0, 7);
      g.fill();
      g.restore();
    }
    g.fillStyle = "#c0392b";
    g.font = "900 40px Arial";
    g.fillText("MAY 2013", 26, 282);
    g.fillStyle = "#333";
    g.font = "700 24px Arial";
    for (let d = 1; d <= 31; d++) {
      const k = d + 1; // 1 May 2013 was a Wednesday (Monday first)
      g.fillText(String(d), 26 + (k % 7) * 50, 326 + Math.floor(k / 7) * 38);
    }
    g.strokeStyle = "#c0392b";
    g.lineWidth = 5;
    g.beginPath();
    const k = 26 + 1;
    g.arc(38 + (k % 7) * 50, 318 + Math.floor(k / 7) * 38, 21, 0, 7);
    g.stroke();
  }),
);

const Decal: React.FC<{ p: V3; ry?: number; s: [number, number]; map: THREE.Texture; flip?: boolean }> = ({ p, ry = 0, s, map, flip = true }) => (
  <group position={p} rotation={[0, ry, 0]}>
    <mesh rotation={[0, 0, flip ? Math.PI : 0]} receiveShadow>
      <planeGeometry args={s} />
      <meshStandardMaterial map={map} roughness={0.55} />
    </mesh>
  </group>
);

/** Upside-down cabin. `door` = leave the doorway in the back wall open to the dark corridor. */
export const Cabin: React.FC<{ furniture?: boolean; rightWall?: boolean }> = ({ furniture = true, rightWall = true }) => {
  const { x0, x1, z0, z1, h } = ROOM;
  const W = x1 - x0;
  const D = z1 - z0;
  const wall = steel({ color: "#cfd0c2", rust: 0.34, rough: 0.42, metal: 0.05, scale: 2.2, seed: 21, algae: 0.05 });
  const trim = steel({ color: "#8c9a98", rust: 0.42, rough: 0.45, metal: 0.2, scale: 2.4, seed: 22 });
  const dark = steel({ color: "#4b5659", rust: 0.45, rough: 0.5, metal: 0.35, scale: 2.4, seed: 23 });
  const pipe = steel({ color: "#b9bfba", rust: 0.4, rough: 0.4, metal: 0.4, scale: 3, seed: 24 });
  // doorway (upside down): opening x −0.42…0.42, y 0.32…2.2 with rounded corners
  const back = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(x0, 0);
    s.lineTo(x1, 0);
    s.lineTo(x1, h);
    s.lineTo(x0, h);
    s.lineTo(x0, 0);
    const hole = new THREE.Path();
    const [a, b, c, d, r] = [-0.42, 0.4, 0.3, 2.18, 0.16];
    hole.moveTo(a + r, c);
    hole.lineTo(b - r, c);
    hole.quadraticCurveTo(b, c, b, c + r);
    hole.lineTo(b, d - r);
    hole.quadraticCurveTo(b, d, b - r, d);
    hole.lineTo(a + r, d);
    hole.quadraticCurveTo(a, d, a, d - r);
    hole.lineTo(a, c + r);
    hole.quadraticCurveTo(a, c, a + r, c);
    s.holes.push(hole);
    return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false, curveSegments: 10 });
  }, [x0, x1, h]);
  const frame = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const [a, b, c, d, r] = [-0.42, 0.4, 0.3, 2.18, 0.16];
    const arc = (cx: number, cy: number, from: number) => {
      for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector3(cx + r * Math.cos(from + (i / 6) * (Math.PI / 2)), cy + r * Math.sin(from + (i / 6) * (Math.PI / 2)), 0));
    };
    arc(b - r, d - r, 0);
    arc(a + r, d - r, Math.PI / 2);
    arc(a + r, c + r, Math.PI);
    arc(b - r, c + r, Math.PI * 1.5);
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.1), 160, 0.035, 10, true);
  }, []);
  const g = useMemo(() => {
    const stiff = boxes([
      // wall battens + coving where the walls meet floor and ceiling
      ...[-1.2, -0.72, 0.72, 1.2].map((x) => ({ p: [x, h / 2, z0 + 0.075] as V3, s: [0.035, h, 0.03] as V3, r: 0.008 })),
      { p: [0, h - 0.05, z0 + 0.09], s: [W, 0.1, 0.05], r: 0.015 },
      { p: [0, 0.05, z0 + 0.09], s: [W, 0.1, 0.05], r: 0.015 },
      { p: [x0 + 0.04, h - 0.05, 0], s: [0.05, 0.1, D], r: 0.015 },
      { p: [x1 - 0.04, h - 0.05, 0], s: [0.05, 0.1, D], r: 0.015 },
    ]);
    const pipes = tubes(
      [
        { a: [x0, 0.13, -0.55], b: [x1, 0.13, -0.55], r: 0.045 },
        { a: [x0, 0.1, -0.78], b: [x1, 0.1, -0.78], r: 0.03 },
        { a: [x0, 0.15, 0.32], b: [x1, 0.15, 0.32], r: 0.05 },
        { a: [x1 - 0.13, 0, -1.12], b: [x1 - 0.13, h, -1.12], r: 0.04 },
        { a: [x1 - 0.25, 0, -1.2], b: [x1 - 0.25, h, -1.2], r: 0.025 },
      ],
      14,
    );
    // bunk bed frame, bolted to the old floor (hangs from the top), seen upside down on the left wall
    const bunk = boxes([
      { p: [x0 + 0.42, h - 0.32, -0.35], s: [0.8, 0.1, 1.9], r: 0.02 },
      { p: [x0 + 0.42, h - 1.32, -0.35], s: [0.8, 0.1, 1.9], r: 0.02 },
      ...[-1.26, 0.56].flatMap((z) => [0.05, 0.79].map((x) => ({ p: [x0 + x, h - 0.86, z] as V3, s: [0.06, 1.72, 0.06] as V3, r: 0.012 }))),
      { p: [x0 + 0.8, h - 1.5, -0.35], s: [0.03, 0.24, 1.2], r: 0.01 },
    ]);
    // desk bolted to the old floor on the right: legs up, top down
    const desk = boxes([
      { p: [x1 - 0.32, h - 0.74, -0.25], s: [0.6, 0.045, 1.15], r: 0.012 },
      { p: [x1 - 0.32, h - 0.37, 0.27], s: [0.56, 0.72, 0.04], r: 0.01 },
      { p: [x1 - 0.32, h - 0.37, -0.6], s: [0.54, 0.7, 0.4], r: 0.015 },
      { p: [x1 - 0.62, h - 0.2, -0.6], s: [0.03, 0.2, 0.34], r: 0.008 },
      { p: [x1 - 0.68, h - 0.43, -0.6], s: [0.16, 0.2, 0.34], r: 0.008 },
      { p: [x1 - 0.62, h - 0.63, -0.6], s: [0.03, 0.16, 0.34], r: 0.008 },
    ]);
    // drawer fronts hang open: a bevelled face and a steel handle on each
    const handles = boxes([
      ...([[-0.62, 0.2], [-0.76, 0.43], [-0.62, 0.63]] as const).flatMap(([dx, dy]) => [
        { p: [x1 + dx - 0.045, h - dy, -0.6] as V3, s: [0.016, 0.022, 0.13] as V3, r: 0.006 },
        { p: [x1 + dx - 0.03, h - dy, -0.655] as V3, s: [0.035, 0.014, 0.014] as V3, r: 0.004 },
        { p: [x1 + dx - 0.03, h - dy, -0.545] as V3, s: [0.035, 0.014, 0.014] as V3, r: 0.004 },
      ]),
      { p: [x1 - 0.62, h - 0.74, 0.0], s: [0.015, 0.05, 0.62], r: 0.005 },
    ]);
    return { stiff, pipes, bunk, desk, handles };
  }, [x0, x1, z0, h, W, D]);
  const vinyl = tex("tiles", "#5f7f86", [1.6, 1.3], 6);
  return (
    <group>
      {/* old floor = ceiling of the pocket, old ceiling = ground */}
      <mesh position={[0, h + 0.03, (z0 + z1) / 2]} receiveShadow castShadow>
        <boxGeometry args={[W + 0.2, 0.06, D]} />
        <meshStandardMaterial map={vinyl} roughness={0.35} />
      </mesh>
      <mesh position={[0, -0.03, (z0 + z1) / 2]} receiveShadow material={wall}>
        <boxGeometry args={[W + 0.2, 0.06, D]} />
      </mesh>
      <mesh geometry={back} position={[0, 0, z0]} material={wall} receiveShadow castShadow />
      <mesh geometry={frame} position={[0, 0, z0 + 0.07]} material={trim} castShadow />
      <mesh position={[x0 - 0.03, h / 2, (z0 + z1) / 2]} material={wall} receiveShadow castShadow>
        <boxGeometry args={[0.06, h, D]} />
      </mesh>
      {rightWall ? (
        <mesh position={[x1 + 0.03, h / 2, (z0 + z1) / 2]} material={wall} receiveShadow castShadow>
          <boxGeometry args={[0.06, h, D]} />
        </mesh>
      ) : null}
      {/* the corridor behind the door */}
      <group position={[0, 0, z0 - 1.1]}>
        <Slab p={[0, h / 2, -0.35]} s={[5, h, 0.05]} color="#39484a" rough={0.7} />
        <Slab p={[0, h + 0.03, 0.4]} s={[5, 0.06, 1.6]} color="#2a3436" rough={0.7} />
        <Slab p={[0, -0.03, 0.4]} s={[5, 0.06, 1.6]} color="#39484a" rough={0.7} />
        <Cyl p={[0, 1.5, -0.27]} r={0.022} h={5} rot={[0, 0, Math.PI / 2]} color="#a98a4a" metal={0.6} rough={0.35} />
      </group>
      <mesh geometry={g.stiff} material={trim} castShadow receiveShadow />
      <mesh geometry={g.pipes} material={pipe} castShadow receiveShadow />
      {/* porthole in the back wall */}
      <group position={[1.08, 1.02, z0 + 0.075]}>
        <mesh material={trim}>
          <torusGeometry args={[0.19, 0.035, 14, 40]} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.18, 36]} />
          <meshStandardMaterial color="#04161b" roughness={0.08} metalness={0.3} />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <Cyl key={i} p={[Math.cos((i / 8) * 6.283) * 0.19, Math.sin((i / 8) * 6.283) * 0.19, 0.035]} r={0.013} h={0.02} rot={[Math.PI / 2, 0, 0]} seg={6} color="#c9ced0" metal={0.8} rough={0.3} />
        ))}
      </group>
      {/* signs, all upside down */}
      <Decal p={[-0.6, 1.62, z0 + 0.068]} s={[0.24, 0.32]} map={signNoSmoking()} />
      <Decal p={[0.66, 1.86, z0 + 0.068]} s={[0.36, 0.27]} map={signMuster()} />
      <Decal p={[x1 - 0.006, 1.52, 0.2]} ry={-Math.PI / 2} s={[0.34, 0.45]} map={calendar()} />
      {/* ceiling lamp, now on the ground */}
      <RB p={[0.25, 0.035, 0.75]} s={[0.9, 0.07, 0.2]} r={0.02} color="#dfe6e4" rough={0.3} />
      {furniture ? (
        <>
          <mesh geometry={g.bunk} material={dark} castShadow receiveShadow />
          <mesh geometry={g.desk} castShadow receiveShadow>
            <meshStandardMaterial map={tex("planks", "#7a4f30", [1, 1], 7)} roughness={0.55} />
          </mesh>
          <mesh geometry={g.handles} castShadow>
            <meshStandardMaterial color="#c9ced0" metalness={0.85} roughness={0.3} />
          </mesh>
          {/* curtain rail and a hanging curtain on the bunk */}
          <RB p={[x0 + 0.86, h - 0.62, -1.02]} s={[0.03, 0.72, 0.42]} r={0.014} color="#3d5f7a" rough={0.95} />
          {/* fire extinguisher in its bracket */}
          <group position={[0.62, 0.82, z0 + 0.17]} rotation={[Math.PI, 0, 0]}>
            <mesh castShadow>
              <capsuleGeometry args={[0.065, 0.28, 10, 24]} />
              <meshStandardMaterial color="#c4241c" roughness={0.3} />
            </mesh>
            <Cyl p={[0, 0.23, 0]} r={0.02} h={0.06} color="#1b1b1b" />
            <RB p={[0.03, 0.27, 0]} s={[0.1, 0.02, 0.025]} r={0.006} color="#1b1b1b" />
          </group>
        </>
      ) : null}
    </group>
  );
};

/** Slatted crate: corner posts with planks and dark gaps between them. */
const SlatCrate: React.FC<{ p: V3; s: V3; color: string }> = ({ p, s: [w, hh, d], color }) => {
  const g = useMemo(() => {
    const n = 4;
    const step = hh / n;
    return boxes([
      ...[-1, 1].flatMap((a) => [-1, 1].map((b) => ({ p: [a * (w / 2 - 0.02), 0, b * (d / 2 - 0.02)] as V3, s: [0.035, hh, 0.035] as V3, r: 0.005 }))),
      ...Array.from({ length: n }, (_, i) => -hh / 2 + step * (i + 0.5)).flatMap((y) => [
        ...[-1, 1].map((b) => ({ p: [0, y, b * (d / 2)] as V3, s: [w, step * 0.76, 0.016] as V3, r: 0.004 })),
        ...[-1, 1].map((a) => ({ p: [a * (w / 2), y, 0] as V3, s: [0.016, step * 0.76, d] as V3, r: 0.004 })),
      ]),
    ]);
  }, [w, hh, d]);
  return (
    <group position={p}>
      <mesh geometry={g} castShadow receiveShadow>
        <meshStandardMaterial map={tex("planks", color, [1, 0.4], 9)} roughness={0.8} />
      </mesh>
      <mesh>
        <boxGeometry args={[w - 0.06, hh - 0.04, d - 0.06]} />
        <meshStandardMaterial color="#0c1212" roughness={1} />
      </mesh>
    </group>
  );
};
/** The raft he sits on: a mattress on a wedged locker door. Top at y. */
export const Raft: React.FC<{ y: number; p?: [number, number]; ry?: number; boxes?: boolean }> = ({ y, p = [0, 0], ry = 0, boxes: crates = true }) => (
  <group position={[p[0], y, p[1]]} rotation={[0.02, ry, -0.03]}>
    <RB p={[0, -0.07, 0]} s={[1.5, 0.14, 0.72]} r={0.06} map={tex("wallpaper", "#7d93a8", [5, 1], 4)} rough={0.95} />
    <RB p={[0.05, -0.17, 0]} s={[1.65, 0.05, 0.6]} r={0.012} color="#77838a" metal={0.4} rough={0.5} />
    {crates ? (
      <>
        <SlatCrate p={[-0.55, -0.41, 0.1]} s={[0.36, 0.42, 0.42]} color="#8a6238" />
        <SlatCrate p={[0.55, -0.42, -0.05]} s={[0.36, 0.44, 0.44]} color="#3f7185" />
      </>
    ) : null}
  </group>
);

/** clear bottle glass: only the rim and two window reflections are visible */
const glassMat = memo(
  () =>
    new THREE.ShaderMaterial({
      vertexShader: `varying vec3 vN; varying vec3 vE; varying vec3 vP; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vE; varying vec3 vP; void main(){ vec3 n = normalize(vN); float r = 1.0 - max(dot(n, normalize(vE)), 0.0); float a = 0.03 + 0.7 * pow(max(r, 0.0001), 3.0);
        float s1 = smoothstep(0.10, 0.04, abs(n.x + 0.52)) * smoothstep(0.02, 0.05, vP.y) * (1.0 - smoothstep(0.17, 0.2, vP.y)); float s2 = 0.45 * smoothstep(0.05, 0.02, abs(n.x - 0.68));
        float k = a + 0.55 * s1 + 0.4 * s2; gl_FragColor = vec4(vec3(0.72, 0.95, 0.88) * a + vec3(0.9, 0.97, 1.0) * (0.55 * s1 + 0.4 * s2), min(k, 1.0)); }`.replace("smoothstep(0.10, 0.04, abs(n.x + 0.52))", "(1.0 - smoothstep(0.04, 0.10, abs(n.x + 0.52)))").replace("smoothstep(0.05, 0.02, abs(n.x - 0.68))", "(1.0 - smoothstep(0.02, 0.05, abs(n.x - 0.68)))"),
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
    }),
);
// ───────────────────────── loose things ─────────────────────────
/** Half-litre glass bottle of cola, origin at the base, 0.23 m tall. */
let crown: THREE.BufferGeometry | undefined;
/** crown cork: red lid with 21 crimped teeth, silver inside */
export const CrownCap: React.FC<{ p?: V3; rot?: V3 }> = ({ p, rot }) => {
  if (!crown) {
    const g = new THREE.CylinderGeometry(0.0142, 0.0165, 0.009, 126, 3, true);
    const a = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)];
      const k = 1 + 0.075 * Math.cos(Math.atan2(z, x) * 21) * Math.min(1, Math.max(0, 0.6 - y / 0.0075));
      a.setXYZ(i, x * k, y, z * k);
    }
    g.computeVertexNormals();
    crown = g;
  }
  return (
    <group position={p} rotation={rot}>
      <mesh geometry={crown}>
        <meshStandardMaterial color="#c81d1d" metalness={0.45} roughness={0.32} side={THREE.DoubleSide} />
      </mesh>
      <Cyl p={[0, 0.0042, 0]} r={0.0143} h={0.0014} color="#c81d1d" metal={0.45} rough={0.32} />
      <Cyl p={[0, 0.0051, 0]} r={0.0098} h={0.0006} color="#f3ece0" rough={0.5} />
      <Cyl p={[0, 0.0032, 0]} r={0.0138} h={0.0006} color="#c9ced1" metal={0.8} rough={0.35} />
    </group>
  );
};
export const Cola: React.FC<{ p?: V3; rot?: V3; s?: number; fill?: number; cap?: boolean; part?: number }> = ({ p = [0, 0, 0], rot = [0, 0, 0], s = 1, fill = 0.85, cap = true, part = 0 }) => {
  const { glass, liquid } = useMemo(() => {
    const prof: [number, number][] = [[0.0, 0.002], [0.028, 0.002], [0.032, 0.012], [0.031, 0.05], [0.0265, 0.085], [0.03, 0.12], [0.031, 0.14], [0.026, 0.168], [0.0155, 0.198], [0.0125, 0.212], [0.0145, 0.222], [0.0145, 0.23]];
    const curve = new THREE.CatmullRomCurve3(prof.map(([x, y]) => new THREE.Vector3(x, y, 0)));
    const pts = curve.getPoints(70).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
    const top = 0.02 + 0.19 * fill;
    const inner = pts.filter((v) => v.y < top).map((v) => new THREE.Vector2(Math.max(0, v.x - 0.0022), v.y + 0.002));
    inner.push(new THREE.Vector2(0, inner[inner.length - 1].y));
    return { glass: new THREE.LatheGeometry(pts, 48), liquid: new THREE.LatheGeometry(inner, 40) };
  }, [fill]);
  const lab = labelTex("#c81d1d", "#f7f1e6", "COLA", "ice cold", 1024, 256);
  return (
    <group position={p} rotation={rot} scale={s}>
      <mesh geometry={liquid} castShadow visible={part !== 2}>
        <meshStandardMaterial color="#220a04" roughness={0.3} envMapIntensity={0.3} side={THREE.DoubleSide} emissive="#3a1206" emissiveIntensity={0.3} />
      </mesh>
      <mesh geometry={glass} renderOrder={4} visible={part !== 1}>
        <primitive object={glassMat()} attach="material" />
      </mesh>
      <mesh position={[0, 0.13, 0]} rotation={[0, Math.PI, 0]} renderOrder={5}>
        <cylinderGeometry args={[0.0325, 0.032, 0.042, 48, 1, true]} />
        <meshStandardMaterial map={lab} roughness={0.5} />
      </mesh>
      {cap ? <CrownCap p={[0, 0.233, 0]} /> : null}
    </group>
  );
};

export const Flashlight: React.FC<{ p?: V3; rot?: V3; on?: number }> = ({ p = [0, 0, 0], rot = [0, 0, 0], on = 1 }) => (
  <group position={p} rotation={rot}>
    <Cyl p={[0, 0, -0.05]} r={0.017} h={0.13} rot={[Math.PI / 2, 0, 0]} color="#f0a81e" rough={0.4} />
    <Cyl p={[0, 0, 0.03]} r={0.019} r2={0.028} h={0.05} rot={[Math.PI / 2, 0, 0]} color="#22262a" rough={0.4} />
    <mesh position={[0, 0, 0.0565]}>
      <circleGeometry args={[0.024, 24]} />
      <meshStandardMaterial color="#fff2d8" emissive="#ffdca0" emissiveIntensity={7 * on} />
    </mesh>
  </group>
);

/** Crayfish / spiny crawler, about 0.16 m long, facing +x. */
export const Crayfish: React.FC<{ p: V3; ry?: number; rot?: V3; s?: number; t: number; pinch?: number; color?: string }> = ({ p, ry = 0, rot, s = 1, t, pinch = 0.5, color = "#b5492a" }) => {
  const m = steel({ color, rust: 0.0, rough: 0.32, metal: 0, scale: 16, seed: 31, wet: 0.35 });
  // nibbling: a quick lunge, both claws snap shut on the skin
  const snap = pinch * Math.pow(Math.max(0, Math.sin(t * 10)), 3);
  const tail = Array.from({ length: 6 }, (_, i) => i);
  return (
    <group position={p} rotation={rot ?? [0, ry, 0]} scale={s}>
      <group position={[0.009 * snap, 0.002 * Math.sin(t * 5), 0]} rotation={[0.05 * Math.sin(t * 5.5), 0.06 * Math.sin(t * 3.7), -0.1 * snap]}>
      {/* carapace */}
      <mesh material={m} position={[0.012, 0.022, 0]} scale={[1.75, 0.88, 0.95]} castShadow receiveShadow>
        <sphereGeometry args={[0.02, 28, 20]} />
      </mesh>
      <mesh material={m} position={[0.046, 0.026, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
        <coneGeometry args={[0.008, 0.028, 14]} />
      </mesh>
      {/* tail segments curling down */}
      {tail.map((i) => (
        <mesh key={i} material={m} position={[-0.026 - i * 0.0115, 0.021 - i * i * 0.0006 + 0.0035 * (i / 5) * Math.sin(t * 6 - i * 0.7), 0]} rotation={[0, 0, 0.14 * i]} scale={[0.62, 0.8 - i * 0.05, 0.95 - i * 0.07]} castShadow>
          <sphereGeometry args={[0.0165, 20, 14]} />
        </mesh>
      ))}
      {[-0.5, 0, 0.5].map((a) => (
        <mesh key={a} material={m} position={[-0.098, 0.002, a * 0.022]} rotation={[0, a, 0.5]} scale={[1, 0.22, 0.62]} castShadow>
          <sphereGeometry args={[0.013, 16, 10]} />
        </mesh>
      ))}
      {[-1, 1].map((k) => (
        <group key={k}>
          {/* eyes */}
          <Cyl p={[0.038, 0.034, k * 0.009]} r={0.0016} h={0.01} rot={[0, 0, -0.5]} color="#6a2a18" />
          <mesh position={[0.041, 0.039, k * 0.0095]}>
            <sphereGeometry args={[0.0036, 14, 10]} />
            <meshStandardMaterial color="#070707" roughness={0.1} />
          </mesh>
          {/* legs: two segments each, walking */}
          {[0, 1, 2, 3].map((i) => {
            const w = Math.sin(t * 13 + i * 1.6 + (k > 0 ? 0 : 1.5));
            const a = (i - 1.4) * 0.34 + 0.27 * w;
            return (
              <group key={i} position={[0.024 - i * 0.012, 0.016, k * 0.014]} rotation={[0, k * -a, 0]}>
                <mesh material={m} position={[0, 0.008, k * 0.013]} rotation={[k * 1.05, 0, 0]} castShadow>
                  <capsuleGeometry args={[0.0022, 0.026, 4, 8]} />
                </mesh>
                <mesh material={m} position={[0, 0.002 + 0.004 * w, k * 0.032]} rotation={[k * -0.42, 0, 0]} castShadow>
                  <capsuleGeometry args={[0.0015, 0.028, 4, 8]} />
                </mesh>
              </group>
            );
          })}
          {/* claws */}
          <group position={[0.034, 0.015, k * 0.016]} rotation={[0, k * -0.55, 0.1 + 0.1 * Math.sin(t * 2.3 + k) - 0.34 * snap]}>
            <mesh material={m} position={[0.014, 0.002, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <capsuleGeometry args={[0.0042, 0.02, 6, 12]} />
            </mesh>
            <group position={[0.036, 0.003, 0]} rotation={[0, k * 0.55, 0]}>
              <mesh material={m} scale={[1.5, 0.7, 0.85]} castShadow>
                <sphereGeometry args={[0.0105, 20, 14]} />
              </mesh>
              {[-1, 1].map((j) => (
                <mesh key={j} material={m} position={[0.02, 0, j * 0.0048]} rotation={[0, -j * (0.05 + 0.5 * pinch * (1 - snap / Math.max(0.01, pinch))), -Math.PI / 2]} castShadow>
                  <coneGeometry args={[0.0046, 0.024, 12]} />
                </mesh>
              ))}
            </group>
          </group>
          {/* antennae */}
          <mesh position={[0.082, 0.045 + 0.006 * Math.sin(t * 2 + k), k * 0.026]} rotation={[k * 0.4, 0, -1.15 + 0.26 * Math.sin(t * 4.4 + k * 1.3)]}>
            <cylinderGeometry args={[0.0003, 0.0011, 0.085, 6]} />
            <meshStandardMaterial color="#c9643a" roughness={0.5} />
          </mesh>
        </group>
      ))}
      </group>
    </group>
  );
};

/** Loose stuff bobbing on the water: papers, a boot, a mug, a hard hat. */
export const Floaters: React.FC<{ y: number; t: number; items?: [("paper" | "mug" | "boot" | "hat" | "ball"), number, number, number][] }> = ({ y, t, items = [["paper", -0.95, 0.72, 0.4], ["hat", 1.15, 0.6, 1.3], ["paper", 0.7, -0.7, 2.1], ["mug", 0.75, 0.88, 0.2]] }) => (
  <>
    {items.map(([k, x, z, a], i) => {
      const b = 0.012 * Math.sin(t * 1.9 + i * 2);
      const r: V3 = [0.09 * Math.sin(t * 1.4 + i), a + 0.05 * Math.sin(t * 0.5 + i), 0.09 * Math.cos(t * 1.2 + i * 2)];
      return (
        <group key={i} position={[x, y + b, z]} rotation={r}>
          {k === "paper" ? (
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[0.21, 0.297]} />
              <meshStandardMaterial map={paperTex()} roughness={0.9} side={THREE.DoubleSide} />
            </mesh>
          ) : k === "hat" ? (
            <group>
              <mesh castShadow>
                <sphereGeometry args={[0.14, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#f2c21b" roughness={0.4} side={THREE.DoubleSide} />
              </mesh>
              <RB p={[0, 0.01, 0.12]} s={[0.2, 0.014, 0.12]} r={0.006} color="#f2c21b" rough={0.4} />
            </group>
          ) : k === "mug" ? (
            <group rotation={[0, 0, 1.35]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.04, 0.036, 0.095, 28, 1, true]} />
                <meshStandardMaterial color="#e8e5da" roughness={0.3} side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0.045, 0, 0]}>
                <torusGeometry args={[0.024, 0.006, 8, 20]} />
                <meshStandardMaterial color="#e8e5da" roughness={0.3} />
              </mesh>
            </group>
          ) : null}
        </group>
      );
    })}
  </>
);
const paperTex = memo(() =>
  canvasTex(256, 362, (g) => {
    g.fillStyle = "#e9e6d8";
    g.fillRect(0, 0, 256, 362);
    g.fillStyle = "#3a4650";
    g.fillRect(24, 26, 130, 12);
    for (let i = 0; i < 17; i++) g.fillRect(24, 62 + i * 16, 120 + ((i * 47) % 88), 4);
  }),
);
