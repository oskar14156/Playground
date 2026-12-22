import React, { useMemo } from "react";
import * as THREE from "three";
import { V3 } from "../../lib/three/core";
import { Cyl, RB, tex } from "../../lib/three/diorama";
import { steel } from "./kit";
import { boxes, tubes } from "./tug";

/** The ship's toilet: 1.7 m wide, 2.3 m high, open towards +z, back wall at z = -0.75. */
export const Bathroom: React.FC<{ swing: number; flash: number; roll: number; t: number }> = ({ swing, flash, roll, t }) => {
  const wall = steel({ color: "#dfe3da", rust: 0.16, rough: 0.35, metal: 0.05, scale: 2, seed: 61 });
  const frame = steel({ color: "#9fb0af", rust: 0.25, rough: 0.4, metal: 0.3, scale: 2.2, seed: 62 });
  const bowl = useMemo(() => {
    const pr: [number, number][] = [[0.11, 0], [0.12, 0.03], [0.1, 0.1], [0.12, 0.2], [0.18, 0.3], [0.205, 0.38], [0.2, 0.395], [0.15, 0.39], [0.12, 0.33], [0.05, 0.27], [0, 0.26]];
    const g = new THREE.LatheGeometry(new THREE.CatmullRomCurve3(pr.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(60).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), 48);
    return g;
  }, []);
  const g = useMemo(
    () => ({
      bars: boxes([
        ...[-0.55, 0.55].map((x) => ({ p: [x, 1.15, -0.72] as V3, s: [0.03, 2.3, 0.03] as V3, r: 0.008 })),
        { p: [0, 0.05, -0.72], s: [1.7, 0.1, 0.04], r: 0.01 },
        { p: [0, 2.26, -0.72], s: [1.7, 0.08, 0.04], r: 0.01 },
      ]),
      pipes: tubes([{ a: [0.62, 0, -0.66], b: [0.62, 2.3, -0.66], r: 0.03 }, { a: [0.7, 0, -0.68], b: [0.7, 2.3, -0.68], r: 0.018 }, { a: [-0.85, 2.12, -0.55], b: [0.85, 2.12, -0.55], r: 0.035 }, { a: [0, 0.8, -0.66], b: [0.62, 0.8, -0.66], r: 0.014 }], 12),
    }),
    [],
  );
  const paperL = 0.12 + 0.75 * roll;
  return (
    <group>
      <mesh position={[0, 1.15, -0.78]} material={wall} receiveShadow>
        <boxGeometry args={[1.76, 2.3, 0.06]} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.88, 1.15, 0]} material={wall} receiveShadow castShadow>
          <boxGeometry args={[0.06, 2.3, 1.6]} />
        </mesh>
      ))}
      <mesh position={[0, 2.33, 0]} material={wall} receiveShadow castShadow>
        <boxGeometry args={[1.82, 0.06, 1.6]} />
      </mesh>
      <mesh position={[0, -0.03, 0]} receiveShadow>
        <boxGeometry args={[1.82, 0.06, 1.6]} />
        <meshStandardMaterial map={tex("tiles", "#5d7c84", [1.4, 1.2], 6)} roughness={0.3} />
      </mesh>
      <mesh geometry={g.bars} material={frame} castShadow receiveShadow />
      <mesh geometry={g.pipes} material={frame} castShadow receiveShadow />
      {/* toilet: bowl, seat, lid, tank */}
      <mesh geometry={bowl} position={[0, 0, -0.36]} scale={[1, 1, 1.18]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#f2f3ef" roughness={0.12} clearcoat={0.8} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.405, -0.36]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1.18, 0.55]} castShadow>
        <torusGeometry args={[0.172, 0.034, 14, 48]} />
        <meshStandardMaterial color="#e9eae4" roughness={0.3} />
      </mesh>
      <RB p={[0, 0.6, -0.625]} s={[0.4, 0.42, 0.045]} r={0.022} rot={[-0.1, 0, 0]} color="#eceee9" rough={0.3} />
      <RB p={[0, 0.66, -0.69]} s={[0.46, 0.34, 0.15]} r={0.035} color="#f2f3ef" rough={0.2} />
      <Cyl p={[0, 0.845, -0.69]} r={0.022} h={0.02} color="#d0d6d9" metal={0.9} rough={0.2} />
      {/* wash basin + mirror on the right */}
      <RB p={[-0.66, 0.84, -0.3]} s={[0.36, 0.1, 0.42]} r={0.04} color="#f2f3ef" rough={0.15} />
      <mesh position={[-0.65, 0.885, -0.3]} scale={[1, 0.35, 1.15]}>
        <sphereGeometry args={[0.13, 28, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial color="#c9d0d0" roughness={0.2} side={THREE.DoubleSide} />
      </mesh>
      <Cyl p={[-0.8, 0.96, -0.3]} r={0.012} h={0.14} color="#d0d6d9" metal={0.95} rough={0.15} />
      <Cyl p={[-0.75, 1.03, -0.3]} r={0.01} h={0.1} rot={[0, 0, Math.PI / 2]} color="#d0d6d9" metal={0.95} rough={0.15} />
      <RB p={[-0.845, 1.45, -0.3]} s={[0.015, 0.5, 0.4]} r={0.006} color="#9fc1cc" metal={0.95} rough={0.06} />
      {/* porthole with the storm outside */}
      <group position={[-0.02, 1.62, -0.74]}>
        <mesh>
          <circleGeometry args={[0.17, 40]} />
          <meshStandardMaterial color="#071018" emissive="#a9c6ff" emissiveIntensity={0.05 + 2.4 * flash} roughness={0.1} />
        </mesh>
        <mesh material={frame}>
          <torusGeometry args={[0.185, 0.032, 14, 44]} />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => (
          <Cyl key={i} p={[Math.cos((i / 8) * 6.283) * 0.185, Math.sin((i / 8) * 6.283) * 0.185, 0.032]} r={0.012} h={0.02} rot={[Math.PI / 2, 0, 0]} seg={6} color="#d0d6d9" metal={0.9} rough={0.25} />
        ))}
      </group>
      {/* paper holder: the roll unwinds as the ship heels */}
      <group position={[0.5, 0.78, -0.56]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.11, 28]} />
          <meshStandardMaterial color="#f7f6f1" roughness={0.95} />
        </mesh>
        <mesh position={[0, -paperL / 2, 0.055]} rotation={[0.04 * Math.sin(t * 5), 0, swing * 0.4]} castShadow>
          <boxGeometry args={[0.1, paperL, 0.003]} />
          <meshStandardMaterial color="#f7f6f1" roughness={0.95} />
        </mesh>
      </group>
      {/* caged lamp swinging from the ceiling */}
      <group position={[0.12, 2.28, 0.12]} rotation={[0, 0, swing]}>
        <Cyl p={[0, -0.09, 0]} r={0.006} h={0.18} color="#222" />
        <mesh position={[0, -0.23, 0]}>
          <sphereGeometry args={[0.045, 20, 16]} />
          <meshStandardMaterial color="#fff3d6" emissive="#ffd592" emissiveIntensity={5} />
        </mesh>
        <Cyl p={[0, -0.17, 0]} r={0.055} h={0.03} color="#3a4247" metal={0.5} rough={0.5} />
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, -0.23, 0]} rotation={[0, (i * Math.PI) / 3, 0]}>
            <torusGeometry args={[0.062, 0.004, 8, 28]} />
            <meshStandardMaterial color="#3a4247" metalness={0.5} roughness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
