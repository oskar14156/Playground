import React, { useMemo } from "react";
import * as THREE from "three";
import { V3 } from "../../lib/three/core";
import { Cyl, RB, tex } from "../../lib/three/diorama";
import { steel } from "./kit";
import { boxes, tubes } from "./tug";

/**
 * Flooded companionway, upside down, running along z (camera at +z looks to −z). x −0.78…0.78, y 0…2.3.
 * Old floor (tiles, handrail feet) is on top, old ceiling with pipes, cable tray and dead lamps is below.
 * `doorR` opens a doorway in the right wall at z 0.15…1.0 into a black cabin.
 */
export const COR = { w: 1.56, h: 2.3, z0: -7, z1: 3 } as const;
export const Corridor: React.FC<{ doorR?: boolean }> = ({ doorR = true }) => {
  const { w, h, z0, z1 } = COR;
  const X = w / 2;
  const wall = steel({ color: "#c4c8ba", rust: 0.36, rough: 0.45, metal: 0.05, scale: 2.0, seed: 41, algae: 0.05 });
  const trim = steel({ color: "#7f918f", rust: 0.45, rough: 0.45, metal: 0.2, scale: 2.3, seed: 42 });
  const door = steel({ color: "#3f6c74", rust: 0.34, rough: 0.4, metal: 0.15, scale: 2.2, seed: 43 });
  const pipe = steel({ color: "#b4bab2", rust: 0.42, rough: 0.4, metal: 0.4, scale: 3, seed: 44 });
  const L = z1 - z0;
  const g = useMemo(() => {
    const panel = (x: number, a: number, b: number) => ({ p: [x, h / 2, (a + b) / 2] as V3, s: [0.06, h, b - a] as V3, r: 0.004 });
    const walls = boxes([
      panel(-X - 0.03, z0, z1),
      ...(doorR ? [panel(X + 0.03, z0, 0.05), panel(X + 0.03, 0.95, z1), { p: [X + 0.03, 0.14, 0.5] as V3, s: [0.06, 0.28, 0.92] as V3, r: 0.004 }, { p: [X + 0.03, h - 0.06, 0.5] as V3, s: [0.06, 0.12, 0.92] as V3, r: 0.004 }] : [panel(X + 0.03, z0, z1)]),
      { p: [0, h / 2, z0 - 0.03], s: [w + 0.2, h, 0.06], r: 0.004 },
    ]);
    const bars: { p: V3; s: V3; r: number }[] = [];
    for (let z = z0 + 0.4; z < z1; z += 1.15) {
      for (const s of [-1, 1]) if (!(doorR && s > 0 && z > -0.05 && z < 1.05)) bars.push({ p: [s * (X - 0.02), h / 2, z], s: [0.04, h, 0.05], r: 0.01 });
      bars.push({ p: [0, 0.02, z], s: [w, 0.04, 0.05], r: 0.01 }, { p: [0, h - 0.02, z], s: [w, 0.04, 0.05], r: 0.01 });
    }
    // cable tray + skirting
    bars.push({ p: [-X + 0.17, 0.12, (z0 + z1) / 2], s: [0.2, 0.03, L], r: 0.006 }, { p: [-X + 0.03, h - 0.07, (z0 + z1) / 2], s: [0.03, 0.14, L], r: 0.006 });
    if (doorR) bars.push({ p: [X - 0.02, h / 2 + 0.08, 0.06], s: [0.07, 1.9, 0.06], r: 0.02 }, { p: [X - 0.02, h / 2 + 0.08, 0.94], s: [0.07, 1.9, 0.06], r: 0.02 }, { p: [X - 0.02, 0.27, 0.5], s: [0.07, 0.06, 0.92], r: 0.02 }, { p: [X - 0.02, h - 0.12, 0.5], s: [0.07, 0.06, 0.92], r: 0.02 });
    const pipes = tubes(
      [
        { a: [0.3, 0.14, z0], b: [0.3, 0.14, z1], r: 0.05 },
        { a: [0.44, 0.1, z0], b: [0.44, 0.1, z1], r: 0.03 },
        { a: [0.12, 0.09, z0], b: [0.12, 0.09, z1], r: 0.022 },
        ...[-0.24, -0.18, -0.12].map((dx) => ({ a: [-X + 0.35 + dx, 0.155, z0] as V3, b: [-X + 0.35 + dx, 0.155, z1] as V3, r: 0.016 })),
      ],
      12,
    );
    const rails = tubes([{ a: [-X + 0.09, h - 0.95, z0], b: [-X + 0.09, h - 0.95, z1], r: 0.022 }, ...Array.from({ length: 8 }, (_, i) => ({ a: [-X, h - 0.95, z0 + 0.6 + i * 1.2] as V3, b: [-X + 0.09, h - 0.95, z0 + 0.6 + i * 1.2] as V3, r: 0.014 }))], 12);
    return { walls, bars: boxes(bars), pipes, rails };
  }, [doorR, X, h, w, z0, z1, L]);
  const doors: [number, number][] = [[-1, -0.9], [-1, -3.6], [1, -2.2], [1, -4.9]];
  return (
    <group>
      <mesh geometry={g.walls} material={wall} receiveShadow castShadow />
      <mesh geometry={g.bars} material={trim} receiveShadow castShadow />
      <mesh geometry={g.pipes} material={pipe} receiveShadow castShadow />
      <mesh geometry={g.rails} castShadow>
        <meshStandardMaterial color="#b08a48" metalness={0.75} roughness={0.32} />
      </mesh>
      <mesh position={[0, h + 0.03, (z0 + z1) / 2]} receiveShadow>
        <boxGeometry args={[w + 0.2, 0.06, L]} />
        <meshStandardMaterial map={tex("tiles", "#4d7278", [0.9, 5.6], 9)} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.03, (z0 + z1) / 2]} receiveShadow material={wall}>
        <boxGeometry args={[w + 0.2, 0.06, L]} />
      </mesh>
      {doors.map(([s, z], i) => (
        <group key={i} position={[s * (X - 0.035), h / 2 + 0.08, z]} rotation={[0, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
          <RB p={[0, 0, 0]} s={[0.8, 1.86, 0.05]} r={0.024} color="#39484a" rough={0.5} metal={0.3} />
          <mesh material={door} position={[0, 0, 0.03]} castShadow receiveShadow>
            <boxGeometry args={[0.68, 1.74, 0.045]} />
          </mesh>
          <Cyl p={[0.26, 0.05, 0.08]} r={0.014} h={0.14} rot={[0, 0, Math.PI / 2]} color="#c8cccd" metal={0.9} rough={0.25} />
          <mesh position={[0, -0.42, 0.056]}>
            <circleGeometry args={[0.1, 28]} />
            <meshStandardMaterial color="#061216" roughness={0.08} />
          </mesh>
          <mesh position={[0, -0.42, 0.056]}>
            <torusGeometry args={[0.105, 0.014, 10, 32]} />
            <meshStandardMaterial color="#b08a48" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      ))}
      {/* dead ceiling lamps, now on the ground */}
      {[-0.4, -2.7, -5].map((z) => (
        <RB key={z} p={[-0.12, 0.05, z]} s={[0.16, 0.09, 0.7]} r={0.03} color="#cfdad8" rough={0.3} />
      ))}
      {doorR ? (
        <group position={[X + 0.9, h / 2, 0.5]}>
          {/* black room behind the open door */}
          <mesh>
            <boxGeometry args={[1.66, h, 2.4]} />
            <meshStandardMaterial color="#0a1c20" roughness={0.9} side={THREE.BackSide} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
};

/** Orange life jacket (floating). */
export const LifeJacket: React.FC<{ p: V3; rot?: V3; s?: number }> = ({ p, rot = [0, 0, 0], s = 1 }) => (
  <group position={p} rotation={rot} scale={s}>
    {[-1, 1].map((k) => (
      <group key={k}>
        <RB p={[k * 0.11, 0, 0.05]} s={[0.18, 0.46, 0.09]} r={0.04} color="#ee5a14" rough={0.85} />
        <RB p={[k * 0.11, 0.12, 0.098]} s={[0.17, 0.035, 0.01]} r={0.004} color="#e9eef0" rough={0.3} emissive="#cfe6ea" ei={0.35} />
        <RB p={[k * 0.11, 0.3, 0.0]} s={[0.12, 0.2, 0.08]} r={0.035} rot={[-0.5, 0, k * 0.3]} color="#ee5a14" rough={0.85} />
      </group>
    ))}
    <RB p={[0, 0.02, -0.06]} s={[0.4, 0.42, 0.08]} r={0.035} color="#d94f10" rough={0.85} />
    <RB p={[0, -0.1, 0.1]} s={[0.42, 0.035, 0.016]} r={0.006} color="#1c1f22" rough={0.8} />
    <RB p={[0, -0.1, 0.112]} s={[0.06, 0.05, 0.016]} r={0.006} color="#30353a" rough={0.5} />
  </group>
);

/** Yellow-red umbilical trailing behind a diver. */
export const Umbilical: React.FC<{ pts: V3[]; r?: number }> = ({ pts, r = 0.018 }) => {
  const key = pts.flat().map((v) => v.toFixed(2)).join();
  const [a, b] = useMemo(() => {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const n = 120;
    const fr = cv.computeFrenetFrames(n, false);
    const mk = (ph: number) => {
      const q: THREE.Vector3[] = [];
      for (let i = 0; i <= n; i++) {
        const an = i * 0.55 + ph;
        q.push(cv.getPointAt(i / n).addScaledVector(fr.normals[i], Math.cos(an) * r * 0.8).addScaledVector(fr.binormals[i], Math.sin(an) * r * 0.8));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), n * 2, r * 0.75, 7);
    };
    return [mk(0), mk(Math.PI)];
  }, [key, r]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <mesh geometry={a} castShadow>
        <meshStandardMaterial color="#e8b81a" roughness={0.5} />
      </mesh>
      <mesh geometry={b} castShadow>
        <meshStandardMaterial color="#c4362a" roughness={0.5} />
      </mesh>
    </>
  );
};
