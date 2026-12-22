import React, { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Glow, V3 } from "../../lib/three/core";
import { C, steel } from "./kit";

/**
 * Anchor-handling tug, about 26 m long (metres). Bow +X, y = 0 is the waterline, port = +Z.
 * Low working deck aft (winch, stern roller), forecastle and three-storey house forward.
 */
export const TUG = { L: 26, B: 8.4, aft: 1.35, fore: 3.0, keel: -3.1 } as const;
const L = TUG.L;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** height of the deck edge at u (0 stern … 1 bow) */
const deckY = (u: number) => TUG.aft + (TUG.fore - TUG.aft) * smooth(0.4, 0.47, u) + 0.9 * Math.pow(Math.max(0, (u - 0.6) / 0.4), 2);
const railY = (u: number) => deckY(u) + 0.85;
const half = (u: number) => (TUG.B / 2) * (u < 0.08 ? 0.93 + 0.07 * smooth(0, 0.08, u) : 1) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.6) / 0.4), 2.4)), 0.62);
const keelY = (u: number) => TUG.keel * (0.42 + 0.58 * smooth(0.0, 0.28, u)) * (1 - 0.16 * smooth(0.85, 1, u));

/** a point of the hull skin: v 0 = keel, 1 = rail */
const hullP = (u: number, v: number, side: number): V3 => {
  const th = (v * Math.PI) / 2;
  const K = keelY(u);
  const R = railY(u);
  const c = Math.pow(Math.max(0, Math.cos(th)), 0.55);
  const s = Math.pow(Math.max(0, Math.sin(th)), 0.5);
  const y = R - (R - K) * c;
  const rel = (y - K) / (R - K);
  const flare = 1 - 0.42 * smooth(0.62, 0.95, u) * Math.pow(1 - rel, 1.2);
  const rake = 2.4 * smooth(0.72, 1, u) * (rel - 0.45);
  return [-L / 2 + u * L + rake, y, side * half(u) * s * flare];
};

const hullGeometry = () => {
  const N = 120;
  const M = 40;
  const pos: number[] = [];
  const col: number[] = []; // distance below the rail (the paint scheme is done per pixel, see hullPaint)
  const idx: number[] = [];
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= M; j++) {
        const u = i / N;
        const p = hullP(u, j / M, side);
        pos.push(...p);
        col.push(railY(u) - p[1]);
      }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const a = base + i * (M + 1) + j;
        const b = a + M + 1;
        if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1);
        else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
  }
  // transom
  const base = pos.length / 3;
  for (let j = 0; j <= M; j++) {
    const p = hullP(0, j / M, 1);
    for (const z of [p[2], -p[2]]) {
      pos.push(p[0], p[1], z);
      col.push(railY(0) - p[1]);
    }
  }
  for (let j = 0; j < M; j++) {
    const a = base + j * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aTop", new THREE.Float32BufferAttribute(col, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

/** deck plate between the rails for u0…u1 */
const deckGeometry = (u0: number, u1: number, lift = 0) => {
  const N = 60;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = u0 + ((u1 - u0) * i) / N;
    const y = deckY(u) + lift;
    // half-width of the skin at this height
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 18; k++) {
      const m = (lo + hi) / 2;
      if (hullP(u, m, 1)[1] < y) lo = m;
      else hi = m;
    }
    const p = hullP(u, lo, 1);
    pos.push(p[0], y, p[2], p[0], y, -p[2]);
  }
  for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

// batches: many boxes / tubes / rings merged into one geometry each
type B = { p: V3; s: V3; r?: number; rot?: V3 };
const at = (g: THREE.BufferGeometry, p: V3, rot: V3 = [0, 0, 0]) => {
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1)));
  return g;
};
const clean = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (!["position", "normal", "uv"].includes(k)) n.deleteAttribute(k);
  return n;
};
export const boxes = (b: B[]) => mergeGeometries(b.map((q) => clean(at(new RoundedBoxGeometry(q.s[0], q.s[1], q.s[2], 2, Math.min(q.r ?? 0.05, Math.min(...q.s) / 2 - 0.001)), q.p, q.rot))))!;
export const tubes = (t: { a: V3; b: V3; r: number }[], seg = 8) =>
  mergeGeometries(
    t.map(({ a, b, r }) => {
      const A = new THREE.Vector3(...a);
      const D = new THREE.Vector3(...b).sub(A);
      const g = new THREE.CylinderGeometry(r, r, D.length(), seg);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize()));
      g.translate(A.x + D.x / 2, A.y + D.y / 2, A.z + D.z / 2);
      return clean(g);
    }),
  )!;
const rings = (r: { p: V3; R: number; r: number; rot?: V3 }[]) => mergeGeometries(r.map((q) => clean(at(new THREE.TorusGeometry(q.R, q.r, 12, 28), q.p, q.rot))))!;

const railRun = (pts: V3[], h = 1.0, every = 1.1): { a: V3; b: V3; r: number }[] => {
  const out: { a: V3; b: V3; r: number }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    for (const k of [1, 0.55]) out.push({ a: [a[0], a[1] + h * k, a[2]], b: [b[0], b[1] + h * k, b[2]], r: k === 1 ? 0.028 : 0.018 });
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(len / every));
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      out.push({ a: [x, y, z], b: [x, y + h, z], r: 0.024 });
    }
  }
  return out;
};

const nameTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 160;
    const g = c.getContext("2d")!;
    g.fillStyle = "#f4f1e8";
    g.font = "800 128px Arial";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("J A S C O N   4", 512, 86);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
})();

// house: [x centre, y floor, half length, height, half width]
const H1 = { x: 3.6, y: TUG.fore, l: 9.0, h: 2.5, w: 6.4 };
const H2 = { x: 4.0, y: TUG.fore + 2.5, l: 7.0, h: 2.45, w: 5.6 };
const H3 = { x: 4.6, y: TUG.fore + 4.95, l: 4.6, h: 2.5, w: 5.0 };

type WinQ = { p: V3; ry: number; w: number; h: number; round?: boolean };
const WINDOWS: WinQ[] = [];
for (const s of [1, -1]) {
  for (let i = 0; i < 5; i++) WINDOWS.push({ p: [H1.x - 3.4 + i * 1.7, H1.y + 1.45, (s * H1.w) / 2], ry: s > 0 ? 0 : Math.PI, w: 0.56, h: 0.56, round: true });
  for (let i = 0; i < 4; i++) WINDOWS.push({ p: [H2.x - 2.4 + i * 1.6, H2.y + 1.4, (s * H2.w) / 2], ry: s > 0 ? 0 : Math.PI, w: 0.8, h: 0.62 });
  for (let i = 0; i < 3; i++) WINDOWS.push({ p: [H3.x - 1.35 + i * 1.35, H3.y + 1.5, (s * H3.w) / 2], ry: s > 0 ? 0 : Math.PI, w: 1.15, h: 0.95 });
}
for (let i = 0; i < 4; i++) WINDOWS.push({ p: [H3.x + H3.l / 2, H3.y + 1.5, -1.65 + i * 1.1], ry: Math.PI / 2, w: 0.95, h: 0.95 });
for (let i = 0; i < 3; i++) WINDOWS.push({ p: [H3.x - H3.l / 2, H3.y + 1.5, -1.3 + i * 1.3], ry: -Math.PI / 2, w: 1.0, h: 0.8 });
for (let i = 0; i < 3; i++) WINDOWS.push({ p: [H2.x + H2.l / 2, H2.y + 1.4, -1.6 + i * 1.6], ry: Math.PI / 2, w: 0.8, h: 0.62 });

/** The cook's cabin inside the house (centre), used by the cut-away shots. */
export const CABIN: V3 = [H1.x - 2.6, H1.y + 1.25, 1.6];

export type TugProps = {
  p?: V3;
  rot?: V3;
  /** 0–1 lights in windows and on the mast */
  lights?: number;
  /** wreck: more rust and growth, no lamps */
  wreck?: number;
  /** translucent hologram of the ship (x-ray shot) */
  ghost?: number;
  prop?: number;
  mast?: boolean;
  children?: React.ReactNode;
};
export const Tug: React.FC<TugProps> = ({ p = [0, 0, 0], rot = [0, 0, 0], lights = 1, wreck = 0, ghost = 0, prop = 0, mast = true, children }) => {
  const g = useMemo(() => {
    const deckMain = deckGeometry(0.004, 0.42);
    const deckFore = deckGeometry(0.455, 0.985);
    const bulk = boxes([{ p: [-L / 2 + 0.437 * L, (TUG.aft + TUG.fore) / 2, 0], s: [0.12, TUG.fore - TUG.aft + 0.1, TUG.B * 0.985], r: 0.02 }]);
    const house = boxes([
      { p: [H1.x, H1.y + H1.h / 2, 0], s: [H1.l, H1.h, H1.w], r: 0.16 },
      { p: [H2.x, H2.y + H2.h / 2, 0], s: [H2.l, H2.h, H2.w], r: 0.16 },
      { p: [H3.x, H3.y + H3.h / 2, 0], s: [H3.l, H3.h, H3.w], r: 0.18 },
    ]);
    const decks = boxes([
      { p: [H1.x + 0.1, H1.y + H1.h + 0.02, 0], s: [H1.l + 1.0, 0.12, H1.w + 1.1], r: 0.04 },
      { p: [H2.x + 0.1, H2.y + H2.h + 0.02, 0], s: [H2.l + 0.9, 0.12, H2.w + 1.0], r: 0.04 },
      { p: [H3.x + 0.1, H3.y + H3.h + 0.04, 0], s: [H3.l + 0.7, 0.16, H3.w + 0.7], r: 0.06 },
    ]);
    const y2 = H1.y + H1.h + 0.08;
    const y3 = H2.y + H2.h + 0.08;
    const y4 = H3.y + H3.h + 0.12;
    const rl: { a: V3; b: V3; r: number }[] = [];
    const loop = (x0: number, x1: number, w: number, y: number, h: number) => {
      rl.push(...railRun([[x0, y, w], [x1, y, w]], h), ...railRun([[x0, y, -w], [x1, y, -w]], h), ...railRun([[x0, y, -w], [x0, y, w]], h), ...railRun([[x1, y, -w], [x1, y, w]], h));
    };
    loop(H1.x - H1.l / 2 - 0.3, H1.x + H1.l / 2 + 0.5, H1.w / 2 + 0.48, y2, 1.0);
    loop(H2.x - H2.l / 2 - 0.25, H2.x + H2.l / 2 + 0.45, H2.w / 2 + 0.42, y3, 1.0);
    loop(H3.x - H3.l / 2 + 0.05, H3.x + H3.l / 2 + 0.3, H3.w / 2 + 0.22, y4, 0.75);
    // ladders on the aft side of the house
    for (const [x, y0, y1, z] of [[H1.x - H1.l / 2 - 0.12, H1.y, y2, -1.9], [H2.x - H2.l / 2 - 0.12, y2, y3, 1.6], [H3.x - H3.l / 2 - 0.12, y3, y4, -1.4]] as [number, number, number, number][]) {
      for (const dz of [-0.24, 0.24]) rl.push({ a: [x, y0, z + dz], b: [x, y1 + 0.9, z + dz], r: 0.03 });
      for (let k = 1; k < (y1 - y0) / 0.3; k++) rl.push({ a: [x, y0 + k * 0.3, z - 0.24], b: [x, y0 + k * 0.3, z + 0.24], r: 0.018 });
    }
    const rails = tubes(rl, 7);
    // tyres along the sides + big bow fender
    const ty: { p: V3; R: number; r: number; rot?: V3 }[] = [];
    for (const s of [1, -1])
      for (const u of [0.05, 0.13, 0.21, 0.29, 0.37, 0.5, 0.58, 0.66, 0.74]) {
        const q = hullP(u, 0.86, s);
        const q2 = hullP(u + 0.01, 0.86, s);
        ty.push({ p: [q[0], q[1] - 0.25, q[2] + s * 0.14], R: 0.42, r: 0.17, rot: [0, -Math.atan2(q2[2] - q[2], q2[0] - q[0]), 0] });
      }
    const tyres = rings(ty);
    const fenderPts = Array.from({ length: 41 }, (_, i) => {
      const k = (i - 20) / 20;
      const u = 0.995 - Math.pow(Math.abs(k), 1.5) * 0.3;
      const q = hullP(u, 0.93, k >= 0 ? 1 : -1);
      return new THREE.Vector3(q[0] + 0.1, q[1] - 0.1, q[2] + Math.sign(k) * 0.12);
    });
    const fender = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fenderPts), 80, 0.3, 14);
    const black = boxes([
      // engine-room vents and lockers on the working deck
      { p: [-1.75, TUG.aft + 0.55, 2.7], s: [1.1, 1.1, 1.3] },
      { p: [-1.75, TUG.aft + 0.55, -2.7], s: [1.1, 1.1, 1.3] },
      { p: [-10.9, TUG.aft + 0.3, 3.1], s: [0.5, 0.6, 0.5] },
      { p: [-10.9, TUG.aft + 0.3, -3.1], s: [0.5, 0.6, 0.5] },
    ]);
    const yellow = tubes([
      // crane on the aft deck
      { a: [-3.2, TUG.aft, 2.9], b: [-3.2, TUG.aft + 3.4, 2.9], r: 0.24 },
      { a: [-3.2, TUG.aft + 3.2, 2.9], b: [-7.6, TUG.aft + 4.6, 2.5], r: 0.16 },
      { a: [-3.2, TUG.aft + 1.6, 2.9], b: [-5.6, TUG.aft + 3.75, 2.7], r: 0.09 },
      { a: [-7.6, TUG.aft + 4.6, 2.5], b: [-7.6, TUG.aft + 2.6, 2.5], r: 0.03 },
      // mast
      ...(mast
        ? ([
            { a: [H3.x - 0.4, y4, 0.35], b: [H3.x - 0.6, y4 + 4.2, 0], r: 0.08 },
            { a: [H3.x - 0.4, y4, -0.35], b: [H3.x - 0.6, y4 + 4.2, 0], r: 0.08 },
            { a: [H3.x - 1.3, y4, 0], b: [H3.x - 0.6, y4 + 4.2, 0], r: 0.08 },
            { a: [H3.x - 0.55, y4 + 2.6, -1.1], b: [H3.x - 0.55, y4 + 2.6, 1.1], r: 0.05 },
            { a: [H3.x - 0.6, y4 + 3.5, -0.7], b: [H3.x - 0.6, y4 + 3.5, 0.7], r: 0.04 },
          ] as { a: V3; b: V3; r: number }[])
        : []),
    ], 12);
    const funnels = mergeGeometries(
      [1, -1].flatMap((s) => {
        const f = new THREE.CylinderGeometry(0.62, 0.74, 3.4, 28);
        f.scale(1.25, 1, 0.8);
        f.translate(-0.4, H1.y + H1.h + 1.7, s * 2.1);
        const c = new THREE.CylinderGeometry(0.17, 0.17, 0.9, 16);
        c.translate(-0.2, H1.y + H1.h + 3.7, s * 2.1);
        return [clean(f), clean(c)];
      }),
    )!;
    // towing winch
    const winch = mergeGeometries([
      clean(at(new THREE.CylinderGeometry(0.95, 0.95, 2.6, 32), [-3.6, TUG.aft + 1.2, 0], [Math.PI / 2, 0, 0])),
      ...[-1.4, 1.4].map((z) => clean(at(new THREE.CylinderGeometry(1.35, 1.35, 0.14, 36), [-3.6, TUG.aft + 1.35, z], [Math.PI / 2, 0, 0]))),
      clean(boxes([{ p: [-3.6, TUG.aft + 0.2, 0], s: [2.6, 0.4, 3.4] }, { p: [-3.6, TUG.aft + 0.9, 1.75], s: [1.2, 1.6, 0.4] }, { p: [-3.6, TUG.aft + 0.9, -1.75], s: [1.2, 1.6, 0.4] }])),
      clean(at(new THREE.CylinderGeometry(0.4, 0.4, 3.6, 28), [-L / 2 + 0.25, TUG.aft + 0.12, 0], [Math.PI / 2, 0, 0])),
    ])!;
    // life rafts (white canisters) and the orange rescue boat
    const rafts = mergeGeometries([1, -1].map((s) => clean(at(new THREE.CapsuleGeometry(0.36, 0.95, 10, 24), [H2.x - 1.8, y3 + 0.45, s * 2.55], [0, 0, Math.PI / 2]))))!;
    const boat = new THREE.CapsuleGeometry(0.72, 2.3, 14, 32);
    boat.rotateZ(Math.PI / 2);
    boat.scale(1, 0.72, 1);
    boat.translate(H1.x - 2.9, y2 + 0.85, 0);
    // winframes
    const frames = boxes(WINDOWS.filter((w) => !w.round).map((w) => ({ p: w.p, s: [w.w + 0.14, w.h + 0.14, 0.07] as V3, r: 0.03, rot: [0, w.ry, 0] as V3 })));
    const portR = rings(WINDOWS.filter((w) => w.round).map((w) => ({ p: w.p, R: w.w / 2 + 0.03, r: 0.045, rot: [0, w.ry, 0] as V3 })));
    // screws, nozzles, rudders under the stern
    const nozzles = mergeGeometries([1, -1].map((s) => { const n = new THREE.CylinderGeometry(1.02, 0.94, 0.95, 40, 1, true); return clean(at(n, [-L / 2 + 1.85, -1.75, s * 1.95], [0, 0, Math.PI / 2])); }))!;
    const nozzRim = rings([1, -1].flatMap((s) => [-0.48, 0.48].map((dx) => ({ p: [-L / 2 + 1.85 + dx, -1.75, s * 1.95] as V3, R: dx > 0 ? 0.94 : 1.0, r: 0.07, rot: [0, Math.PI / 2, 0] as V3 }))));
    const rudders = boxes([1, -1].map((s) => ({ p: [-L / 2 + 0.75, -1.7, s * 1.95] as V3, s: [0.9, 1.9, 0.14] as V3, r: 0.06 })));
    const shafts = tubes([1, -1].map((s) => ({ a: [-L / 2 + 1.8, -1.75, s * 1.95] as V3, b: [-L / 2 + 6.2, -1.95, s * 1.7] as V3, r: 0.12 })), 12);
    return { hull: hullGeometry(), deckMain, deckFore, bulk, house, decks, rails, tyres, fender, black, yellow, funnels, winch, rafts, boat, frames, portR, nozzles, nozzRim, rudders, shafts, y4 };
  }, [mast]);
  const blade = useMemo(() => {
    const b: THREE.BufferGeometry[] = [clean(at(new THREE.SphereGeometry(0.2, 20, 14), [0, 0, 0]))];
    for (let k = 0; k < 4; k++) {
      const s = new THREE.SphereGeometry(0.44, 20, 12);
      s.scale(0.12, 1, 0.55);
      s.rotateY(0.65);
      s.translate(0, 0.47, 0);
      s.rotateX((k * Math.PI) / 2);
      b.push(clean(s));
    }
    return mergeGeometries(b)!;
  }, []);
  const R = 0.3 + 0.12 * wreck; // three days under water: scraped and silty, not overgrown
  const A = 0.12 * wreck;
  const M = ghost > 0 ? ghostMat(ghost) : null;
  const m = {
    hull: M ?? steel({ color: "#ffffff", hull: true, rust: R, algae: A, rough: 0.5, metal: 0.15, scale: 0.8, side: THREE.DoubleSide }),
    house: M ?? steel({ color: "#e6e0d1", rust: R * 0.85, algae: A * 0.8, rough: 0.5, metal: 0.05, scale: 0.9, seed: 4 }),
    deck: M ?? steel({ color: "#3f6a55", rust: R + 0.12, algae: A, rough: 0.8, metal: 0.1, scale: 1.1, seed: 8, side: THREE.DoubleSide }),
    rail: M ?? steel({ color: "#ded9cc", rust: R, algae: A * 0.7, rough: 0.5, metal: 0.2, scale: 1.4, seed: 2 }),
    rubber: M ?? steel({ color: "#17191b", rust: 0, algae: A, rough: 0.92, metal: 0, scale: 1.5, seed: 5 }),
    yellow: M ?? steel({ color: "#e2a11b", rust: R, algae: A * 0.7, rough: 0.5, metal: 0.15, scale: 1.4, seed: 6 }),
    dark: M ?? steel({ color: "#4a545c", rust: R + 0.15, algae: A, rough: 0.6, metal: 0.4, scale: 1.2, seed: 7 }),
    orange: M ?? steel({ color: "#e65a1c", rust: 0.05, algae: A * 0.8, rough: 0.45, metal: 0, scale: 1.2, seed: 9 }),
    white: M ?? steel({ color: "#f1efe8", rust: 0.1, algae: A * 0.8, rough: 0.45, metal: 0, scale: 1.2, seed: 10 }),
    bronze: M ?? steel({ color: "#b07c3a", rust: 0.05, algae: A * 0.8, rough: 0.35, metal: 0.85, scale: 1.2, seed: 11 }),
  };
  const win = lights > 0.02 ? "#ffcf8a" : "#0c161b";
  return (
    <group position={p} rotation={rot}>
      {(
        [
          ["hull", m.hull], ["deckMain", m.deck], ["deckFore", m.deck], ["bulk", m.house], ["house", m.house], ["decks", m.deck], ["rails", m.rail], ["tyres", m.rubber], ["fender", m.rubber],
          ["black", m.dark], ["yellow", m.yellow], ["funnels", m.orange], ["winch", m.dark], ["rafts", m.white], ["boat", m.orange], ["frames", m.dark], ["portR", m.bronze], ["nozzles", m.dark], ["nozzRim", m.dark], ["rudders", m.dark], ["shafts", m.bronze],
        ] as [keyof typeof g, THREE.Material][]
      ).map(([k, mat]) => (
        <mesh key={k} geometry={g[k] as THREE.BufferGeometry} material={mat} castShadow={ghost === 0} receiveShadow={ghost === 0} />
      ))}
      {ghost === 0
        ? WINDOWS.map((w, i) => {
            const on = lights * (((i * 7) % 5) < 3 ? 1 : 0.12);
            return (
              <mesh key={i} position={[w.p[0] + Math.sin(w.ry) * 0.045, w.p[1], w.p[2] + Math.cos(w.ry) * 0.045]} rotation={[0, w.ry, 0]}>
                {w.round ? <circleGeometry args={[w.w / 2, 28]} /> : <planeGeometry args={[w.w, w.h]} />}
                <meshStandardMaterial color={win} emissive="#ffb765" emissiveIntensity={2.2 * on} roughness={0.12} metalness={0.2} />
              </mesh>
            );
          })
        : null}
      {/* doors */}
      {ghost === 0
        ? [1, -1].map((s) => (
            <mesh key={s} position={[H1.x - H1.l / 2 - 0.02, H1.y + 1.05, s * 1.3]} rotation={[0, -Math.PI / 2, 0]} material={m.dark}>
              <boxGeometry args={[0.85, 1.95, 0.08]} />
            </mesh>
          ))
        : null}
      {ghost === 0 ? (
        <>
          {[1, -1].map((s) => {
            const q = hullP(0.83, 0.8, s);
            const q2 = hullP(0.88, 0.8, s);
            return (
              <mesh key={s} position={[q[0], q[1] - 0.1, q[2] + s * 0.07]} rotation={[s * -0.16, -Math.atan2(q2[2] - q[2], q2[0] - q[0]) + (s > 0 ? 0 : Math.PI), 0]}>
                <planeGeometry args={[3.0, 0.46]} />
                <meshStandardMaterial map={nameTex()} transparent roughness={0.6} depthWrite={false} opacity={1 - 0.45 * wreck} />
              </mesh>
            );
          })}
        </>
      ) : null}
      {[1, -1].map((s) => (
        <mesh key={s} geometry={blade} material={m.bronze} position={[-L / 2 + 1.85, -1.75, s * 1.95]} rotation={[prop * s, 0, 0]} />
      ))}
      {lights > 0.02 && mast ? (
        <>
          <Glow position={[H3.x - 0.6, g.y4 + 4.3, 0]} size={2.6} color="#fff3d8" opacity={0.9 * lights} fog={false} />
          <Glow position={[H3.x + 0.6, H3.y + 2.9, 2.6]} size={1.5} color="#38ff6a" opacity={0.8 * lights} fog={false} />
          <Glow position={[H3.x + 0.6, H3.y + 2.9, -2.6]} size={1.5} color="#ff3a2a" opacity={0.8 * lights} fog={false} />
          <Glow position={[H1.x - H1.l / 2 - 0.4, H2.y + 2.2, 0]} size={3.0} color={C.warm} opacity={0.6 * lights} fog={false} />
        </>
      ) : null}
      {children}
    </group>
  );
};

const ghosts = new Map<number, THREE.ShaderMaterial>();
/** x-ray hologram: bright at grazing angles, faint in the middle */
const ghostMat = (o: number) => {
  const k = 1;
  let m = ghosts.get(k);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { uO: { value: o }, uC: { value: new THREE.Color("#58d7ea") } },
      vertexShader: `varying vec3 vN; varying vec3 vE; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vE; uniform vec3 uC; uniform float uO; void main(){ float f = clamp(1.0 - abs(dot(normalize(vN), normalize(vE))), 0.0001, 1.0); float a = uO * (0.035 + 0.5 * pow(f, 2.6)); gl_FragColor = vec4(uC * a, a); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    ghosts.set(k, m);
  }
  m.uniforms.uO.value = o;
  return m;
};
