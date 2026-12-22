import React from "react";
import { useCurrentFrame } from "remotion";
import { Cam, V3 } from "../../lib/three/core";
import { KeyLight, Slab } from "../../lib/three/diorama";
import { Tug } from "../air-bubble/tug";
import { Debris, Rain, Seabed, seaH, Shafts, Silt, Spray, StormSea, StormSky } from "../air-bubble/world";
import { ClaspScene } from "../air-bubble/clasp";
import { Corridor, LifeJacket } from "../air-bubble/corridor";
import { Cabin, Cola, Crayfish, Floaters, Raft, ROOM, WATER } from "../air-bubble/cabin";
import { Beam, Caustics, Motes, Pool, SeaCanvas, Spot, WaterFace } from "../air-bubble/kit";
import { Cook, Diver, DiveHelmet } from "../air-bubble/people";

export const BUBBLE_LAB_DURATION = 200;
const CAMS: Cam[] = [
  { pos: [0, 1.2, 5.6], look: [0, 1.0, 0], fov: 40 },
  { pos: [0.35, 1.75, 1.5], look: [0, 1.72, 0], fov: 32 },
  { pos: [-0.72, 1.55, 1.0], look: [-0.72, 1.45, 0], fov: 32 },
  { pos: [1.3, 1.3, -3.0], look: [0.3, 1.1, 0], fov: 40 },
];
const Studio: React.FC<{ cam: Cam; children: React.ReactNode }> = ({ cam, children }) => (
  <SeaCanvas cam={cam} bg="#565c66" env={0.5} vignette={0.2}>
    <hemisphereLight args={["#dfefff", "#4a3626", 0.8]} />
    <KeyLight p={[3, 5, 4]} target={[0, 1, 0]} intensity={2.6} color="#fff1d8" size={5} />
    <Slab p={[0, -0.05, 0]} s={[30, 0.1, 30]} color="#777" />
    {children}
  </SeaCanvas>
);
const People: React.FC<{ k: number }> = ({ k }) => (
  <Studio cam={CAMS[k % 4]}>
    <Cook clip="A_TPose" t={0} p={[-1.35, 0, 0]} grip={{ l: { k: 0.8, thumb: 1 }, r: { k: 0.5, thumb: 0.5 } }} />
    <Diver clip="Idle_Loop" t={0.4} p={[0, 0, 0]} />
    <Diver cook helmet={false} clip="Idle_FoldArms_Loop" lib={2} t={0.4} p={[1.0, 0, 0]} />
    <DiveHelmet p={[0.55, 2.2, 0]} rot={[0, 0.6, 0]} />
  </Studio>
);
const Axis: React.FC<{ k: number }> = ({ k }) => (
  <Studio cam={{ pos: [k < 2 ? 0.95 : 0.8, 1.75, 0.55], look: [0.8, 1.44, 0.02], fov: 34 }}>
    <Cook clip="A_TPose" t={0} grip={{ l: { k: [0.3, 0.6, 1, 0][k], thumb: [0.3, 0.6, 1, 1][k] } }} />
  </Studio>
);

const TCAMS: Cam[] = [
  { pos: [20, 9, 26], look: [0, 3, 0], fov: 50 },
  { pos: [-24, 8, 18], look: [0, 3, 0], fov: 50 },
  { pos: [-20, 5, 16], look: [-4, 1, 0], fov: 50 },
  { pos: [16, 10, 30], look: [0, 4, 0], fov: 50 },
];
const Ship: React.FC<{ k: number }> = ({ k }) => (
  <SeaCanvas cam={TCAMS[k]} bg="#565c66" env={0.5} vignette={0.2}>
    <hemisphereLight args={["#dfefff", "#4a3626", 0.8]} />
    <KeyLight p={[20, 30, 24]} target={[0, 1, 0]} intensity={2.6} color="#fff1d8" size={22} />
    <Tug wreck={k === 2 ? 1 : 0} lights={k === 2 ? 0 : 1} ghost={k === 3 ? 1 : 0} rot={k === 2 ? [Math.PI, 0, 0] : [0, 0, 0]} />
  </SeaCanvas>
);

const Storm: React.FC<{ k: number }> = ({ k }) => {
  const t = 2 + k * 0.4;
  const rogue = { z: [-60, -30, -16, -8][k], h: [9, 14, 15, 15][k] };
  const y = seaH(0, 0, t, rogue);
  const fl = [0, 0.8, 1, 0.3][k];
  return (
    <SeaCanvas cam={{ pos: [15, 4.5, 30], look: [2, 7, 0], fov: 52 }} bg="#060a0e" far={700} ao={0} env={0.12} bloom={0.9}>
      <StormSky t={t} flash={fl} />
      <hemisphereLight args={["#6f8ba0", "#0a1216", 0.5 + 2.2 * fl]} />
      <directionalLight position={[-12, 26, -20]} intensity={0.6 + 4 * fl} color="#b9d3ea" />
      <directionalLight position={[20, 14, 30]} intensity={0.45} color="#7f9db3" />
      <Tug p={[0, y * 0.8, 0]} rot={[0.18, 0.35, 0.05]} />
      <StormSea t={t} rogue={rogue} flash={fl} lampAt={[2, y + 9, 5]} />
      <Rain c={[8, 8, 16]} t={t} />
      {k === 3 ? <Spray p={[0, 5, -3]} w={[24, 6, 2]} v={[0, 14, 9]} t={0.5} /> : null}
    </SeaCanvas>
  );
};
const Wreck: React.FC<{ k: number }> = ({ k }) => {
  const t = 2 + k * 0.4;
  const cams: Cam[] = [
    { pos: [18, 5, 34], look: [0, 7.5, 0], fov: 50 },
    { pos: [-16, 2.2, 17], look: [1, 6.5, 0], fov: 55 },
    { pos: [24, 14, 20], look: [2, 6, 0], fov: 50 },
    { pos: [18, 5, 34], look: [0, 7.5, 0], fov: 50 },
  ];
  return (
    <SeaCanvas cam={cams[k]} bg="#062a33" fogColor="#07303a" fog={0.021} ao={1.6} aoR={1.2} env={0.08} bloom={0.8}>
      <hemisphereLight args={["#7fd0d2", "#0d3034", 1.15]} />
      <directionalLight position={[-14, 40, -10]} intensity={2.2} color="#9ff0e6" />
      <KeyLight p={[12, 36, 22]} target={[0, 4, 0]} intensity={1.6} color="#8fd9d6" size={24} />
      <Tug p={[0, 9.7, 0]} rot={[Math.PI + 0.07, 0, 0.03]} wreck={1} lights={0} mast={false} />
      <Seabed />
      <Debris />
      <Shafts p={[0, 17, -9]} t={t} o={0.4} />
      <Motes c={cams[k].look.map((v, i) => (v + cams[k].pos[i]) / 2) as never} box={[30, 18, 30]} n={1500} t={t} size={0.04} amb={0.4} />
      {k === 3 ? <Silt p={[1, 0, 1]} w={[24, 7, 10]} t={1.1} /> : null}
    </SeaCanvas>
  );
};

const Room: React.FC<{ k: number }> = ({ k }) => {
  const t = 2 + k * 0.4;
  const cams: Cam[] = [
    { pos: [0.1, 1.55, 5.4], look: [0, 1.25, 0], fov: 46 },
    { pos: [0.75, 1.75, 2.0], look: [-0.05, 1.72, 0], fov: 44 },
    { pos: [-0.15, 0.62, 1.7], look: [0.05, 0.75, 0.2], fov: 50 },
    { pos: [0.32, 0.22, 0.42], look: [0.2, 0.1, 0.1], fov: 34 },
  ];
  return (
    <SeaCanvas cam={cams[k]} bg="#03191f" fogColor="#04222a" fog={0.05} env={0.1} ao={2} aoR={0.35} bloom={0.6}>
      <hemisphereLight args={["#5fb3b8", "#0a2a30", 0.55]} />
      <pointLight position={[0.15, 2.1, 0.75]} intensity={3.2} color="#ffb463" distance={6} decay={1.7} />
      <Spot p={[0.32, 1.72, 0.55]} to={[-0.6, 0.7, 0.2]} i={18} color="#ffd9a0" angle={0.5} shadow />
      <pointLight position={[-0.4, 0.6, 0.6]} intensity={1.0} color="#37b7b4" distance={3} />
      <Cabin />
      <Raft y={1.17} p={[0, 0.12]} />
      <Cook clip="Sitting_Idle_Loop" t={t} p={[0, 0.7, 0.02]} />
      <Pool y={WATER} s={[ROOM.x1 - ROOM.x0, ROOM.z1 - ROOM.z0]} c={[0, (ROOM.z0 + ROOM.z1) / 2]} t={t} gi={0.4} glowAt={[-0.6, 0.2]} />
      <WaterFace x={[ROOM.x0, ROOM.x1]} y={[0, WATER]} z={ROOM.z1} />
      <Caustics p={[0, ROOM.h - 0.006, 0]} rot={[Math.PI / 2, 0, 0]} s={[3.2, 2.4]} t={t} o={0.5} color="#ffcf94" />
      <Caustics p={[0, 1.8, ROOM.z0 + 0.1]} s={[3.2, 1.2]} t={t} o={0.35} color="#ffcf94" />
      <Floaters y={WATER} t={t} />
      <Cola p={[0.55, 1.2, 0.3]} />
      <Crayfish p={[0.2, 0.09, 0.1]} t={t} ry={0.5} />
      <Motes c={[0, 0.6, 0.2]} box={[3.2, 1.2, 2.4]} n={500} t={t} size={0.007} amb={0.4} />
    </SeaCanvas>
  );
};

const Clasp: React.FC<{ k: number }> = ({ k }) => {
  const cams: Cam[] = [
    { pos: [0.16, 1.55, 2.3], look: [0.1, 1.4, 0.5], fov: 44 },
    { pos: [0.16, 1.52, 1.4], look: [0.16, 1.41, 0.5], fov: 40 },
    { pos: [0.16, 1.52, 1.4], look: [0.16, 1.41, 0.5], fov: 40 },
    { pos: [-0.1, 1.85, 1.1], look: [0.16, 1.41, 0.5], fov: 40 },
    { pos: [0.16, 1.1, 1.3], look: [0.16, 1.41, 0.5], fov: 40 },
  ];
  return <ClaspScene cam={cams[k]} reach={[0, 0.7, 1, 1, 1][k]} grip={[0, 0, 1, 1, 0.5][k]} t={1 + k} burst={-1} />;
};
const Hall: React.FC<{ k: number }> = ({ k }) => {
  const z = [-3.2, -1.8, -1.2, -3.2][k];
  const L: V3 = [0.1, 1.55, z + 0.5];
  return (
    <SeaCanvas cam={{ pos: [0.02, 1.35, 2.1], look: [0.06, 1.38, 0], fov: 50 }} bg="#02141a" fogColor="#05262e" fog={0.17} env={0.1} ao={1.6} aoR={0.2} bloom={0.8}>
      <hemisphereLight args={["#4fb0b8", "#06222a", 0.5]} />
      <Spot p={L} to={[0.2, 1.4, 2]} i={26} angle={0.6} pen={0.8} shadow />
      <pointLight position={[0.0, 1.4, 1.4]} intensity={0.5} color="#69d6dc" distance={2.5} />
      <Corridor />
      <Cook clip="A_TPose" t={0} p={[1.02, 0.02, 0.36]} ry={-Math.PI / 2} aim={{ upperarm_l: [0.14, -0.1, 1], lowerarm_l: [-0.12, 0.05, 1], hand_l: [0, -0.55, 1] }} grip={{ l: { k: [0.12, 0.16, 0.22, 0.28], thumb: 0.15 } }} />
      <Diver clip={k === 3 ? "Swim_Idle_Loop" : "Swim_Fwd_Loop"} t={0.8 + k * 0.4} p={[0, k === 3 ? 0 : 0.4, z]} />
      <Beam p={[-0.1, 1.62, z + 0.4]} to={[-0.25, 1.2, 2]} len={3.4} r={0.8} o={0.3} t={k} />
      <Beam p={[0.22, 1.62, z + 0.4]} to={[0.4, 1.3, 2]} len={3.4} r={0.8} o={0.3} t={k} />
      <LifeJacket p={[-0.45, 1.9, -0.9]} rot={[0.5, 0.6, 0.9]} />
      <Motes c={[0, 1.2, 0]} box={[1.5, 2.2, 5]} n={1400} t={k} size={0.007} lamps={[{ p: L, to: [0.2, 1.4, 2], angle: 0.6, i: 1.3 }]} amb={0.2} />
    </SeaCanvas>
  );
};

export const BubbleLab: React.FC = () => {
  const f = useCurrentFrame();
  if (f < 10) return <People k={f} />;
  if (f < 20) return <Axis k={f - 10} />;
  if (f < 30) return <Ship k={f - 20} />;
  if (f < 40) return <Storm k={f - 30} />;
  if (f < 50) return <Wreck k={f - 40} />;
  if (f < 60) return <Room k={f - 50} />;
  if (f < 70) return <Clasp k={f - 60} />;
  if (f < 80) return <Hall k={f - 70} />;
  if (f < 90)
    return (
      <SeaCanvas cam={{ pos: [0.06, 0.24, 0.62], look: [0, 0.13, 0], fov: 32 }} bg="#0c1d22" env={0.45} ao={0}>
        <hemisphereLight args={["#d9f6ff", "#20343a", 1.1]} />
        <directionalLight position={[1, 2, 2]} intensity={2.4} />
        <Cola part={f - 80} />
      </SeaCanvas>
    );
  return null;
};
