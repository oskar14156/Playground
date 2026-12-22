import React from "react";
import * as THREE from "three";
import { Cam, V3 } from "../../lib/three/core";
import { Beam, Bubbles, C, Motes, SeaCanvas, Spot } from "./kit";
import { Cook, Diver } from "./people";
import { Corridor } from "./corridor";

/**
 * The two hands. Both bodies hang on x (cook right, facing −x; diver left, facing +x); the hands meet near the origin
 * of the corridor doorway. `reach` 0–1 brings the glove in, `grip` 0–1 closes the cook's fingers round it.
 */
export const HANDS: V3 = [0.16, 1.42, 0.5];
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const Hands: React.FC<{ reach: number; grip: number; t: number; pull?: number; lamp?: number }> = ({ reach, grip, t, pull = 0, lamp = 1 }) => {
  const g = 0.8 * grip;
  const tw = -1.5 * grip;
  const sway = 0.02 * Math.sin(t * 1.3) * (1 - grip);
  const td = -1.5 * (0.35 + 0.65 * grip);
  return (
    <>
      <Cook
        clip="A_TPose"
        t={0}
        p={[mix(0.8, 0.7, grip) - pull, sway + 0.035 * grip, 0.36 + 0.02 * grip]}
        ry={-Math.PI / 2}
        aim={{ upperarm_l: [0.14, -0.1, 1], lowerarm_l: [-0.12, 0.05 + 0.1 * g, 1], hand_l: [0, -0.55 * (1 - g) - 0.02, 1] }}
        twist={{ upperarm_l: tw * 0.35, lowerarm_l: tw * 0.35, hand_l: tw * 0.3 }}
        grip={{ l: { k: [0.12 + 0.5 * g, 0.16 + 0.48 * g, 0.22 + 0.44 * g, 0.28 + 0.4 * g], thumb: 0.15 + 0.75 * g } }}
      />
      <Diver
        clip="A_TPose"
        t={0}
        p={[mix(-0.98, -0.48, reach) - pull * 0.6 + 0.09 * grip, 0.02 * grip + 0.015 * Math.sin(t * 1.1) * (1 - grip), 0.64]}
        ry={Math.PI / 2}
        lamp={lamp}
        aim={{ upperarm_l: [0.1, -0.16, 1], lowerarm_l: [-0.14, 0.1, 1], hand_l: [-0.06, 0.05, 1] }}
        twist={{ upperarm_l: td * 0.35, lowerarm_l: td * 0.35, hand_l: td * 0.3 }}
        grip={{ l: { k: 0.12 + 0.4 * g, thumb: 0.1 + 0.6 * g } }}
      />
    </>
  );
};

export const ClaspScene: React.FC<{ cam: Cam; reach: number; grip: number; t: number; pull?: number; burst?: number; dof?: number; corridor?: boolean; fog?: number; veil?: boolean }> = ({ cam, reach, grip, t, pull = 0, burst = -1, dof = 0, corridor = true, fog = 0.16, veil = false }) => {
  const lampP: V3 = [-0.95, 1.86, 1.0];
  const to: V3 = [0.1, 1.4, 0.45];
  return (
    <SeaCanvas cam={cam} bg="#02141a" fogColor="#04222a" fog={fog} env={0.12} ao={1.6} aoR={0.12} bloom={0.55} dof={dof ? { at: dof, range: 0.5, k: 2.2 } : undefined}>
      <hemisphereLight args={["#4fb0b8", "#06222a", 0.9]} />
      <Spot p={lampP} to={to} i={17} angle={0.55} pen={0.8} shadow color="#e6f6ff" />
      <pointLight position={[0.3, 1.75, 1.05]} intensity={0.7} color="#cfeff5" distance={1.6} />
      <pointLight position={[0.5, 2.0, 0.2]} intensity={1.6} color={C.warm} distance={2.4} />
      <directionalLight position={[2, 2.5, -2]} intensity={0.9} color="#3fd0d4" />
      {corridor ? <Corridor /> : null}
      {veil ? (
        <mesh position={[0.52, 1.2, 0.5]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[1.6, 2.6]} />
          <meshBasicMaterial color="#010a0d" fog={false} side={THREE.DoubleSide} />
        </mesh>
      ) : null}
      <Hands reach={reach} grip={grip} t={t} pull={pull} lamp={0.8} />
      <Beam p={lampP} to={to} len={2.6} r={0.75} o={0.32} t={t} />
      <Motes c={[0, 1.4, 0.6]} box={[2.4, 1.8, 1.6]} n={900} t={t} size={0.0055} lamps={[{ p: lampP, to, angle: 0.6, i: 1.2 }]} amb={0.25} />
      {burst >= 0 ? <Bubbles p={[0.16, 1.4, 0.5]} born={burst} burst n={46} spread={0.24} size={0.03} speed={0.5} life={1.4} /> : null}
    </SeaCanvas>
  );
};
