import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { Cam, project, V3 } from "../../lib/three/core";
import { KeyLight, tex } from "../../lib/three/diorama";
import { usePbr } from "../../lib/three/pbr";
import { easeInOut, easeOut, keys, ramp } from "../../lib/timing";
import { ROOM, WATER } from "./cabin";
import { CabinScene } from "./cabinScene";
import { ClaspScene } from "./clasp";
import { Umbilical } from "./corridor";
import { c } from "./cues";
import { fade, HelmetCam, Pin, Tag } from "./hud";
import { Beam, Bubbles, C, Caustics, Glow, Motes, SeaCanvas, Spot } from "./kit";
import { CALM, Cook, DiveHelmet, Diver } from "./people";
import { hit, jolt, Set, T, WRECK_R } from "./setsA";
import { Chamber, chefClothes, diveFeet, Roadside, Deck, Hut, Palm, SeaSign } from "./topside";
const FINS = diveFeet(true);
import { Tug } from "./tug";
import { Shafts, Spray, StormSea, StormSky } from "./world";

const Ring: React.FC<{ p: V3; rot: V3; r: number; o: number; w?: number; color?: string }> = ({ p, rot, r, o, w = 0.03, color = "#ffd9a0" }) =>
  o > 0.02 ? (
    <mesh position={p} rotation={rot} renderOrder={7}>
      <ringGeometry args={[Math.max(0.001, r - w), r, 90]} />
      <meshBasicMaterial color={color} transparent opacity={o} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  ) : null;

// ───────────────────────── rescue ─────────────────────────
export const SetHear: Set = ({ f }) => {
  const t = T(f - c.day3) + 3;
  const hits = [c.hammering, c.hammering + 9, c.hammering + 18];
  const sh = hits.reduce((m, h) => Math.max(m, hit(f, h, 7)), 0);
  const up = ramp(f, c.hears, c.hammering + 5, easeOut);
  const cam = jolt({ pos: [0.52, 1.5, 2.25 - 0.2 * ramp(f, c.day3, c.first)], look: [0.04, 1.86, 0], fov: 42 }, f, 0.016 * sh);
  return (
    <AbsoluteFill>
      <CabinScene cam={cam} t={t} lamp={0.16} rest={1.7} pool={0.3} cook={{ aim: { head: [0.1 * up, 1, 0.45 - 0.95 * up], neck_01: [0, 1, 0.25 - 0.3 * up] } }}>
        <pointLight position={[0.6, 2.2, 0.6]} intensity={0.7 + 1.6 * sh} color="#8fd8ff" distance={3} />
        {hits.map((h, i) => {
          const a = T(f - h);
          return a >= 0 ? <Ring key={i} p={[0.5, ROOM.h - 0.012, 0.25]} rot={[Math.PI / 2, 0, 0]} r={0.1 + a * 4.2} o={Math.max(0, 1 - a / 0.55)} w={0.07} /> : null;
        })}
        {hits.map((h, i) => {
          const a = T(f - h);
          return a >= 0 ? <Ring key={`w${i}`} p={[0.3, WATER + 0.02, 0.4]} rot={[-Math.PI / 2, 0, 0]} r={0.05 + a * 2.2} o={0.6 * Math.max(0, 1 - a / 0.7)} w={0.025} color="#bff4ff" /> : null;
        })}
        {hits.map((h, i) => (
          <Spray key={`s${i}`} p={[0.4, ROOM.h - 0.04, 0.3]} w={[1.4, 0.01, 1.0]} v={[0, -0.4, 0]} t={T(f - h)} n={120} spread={0.5} size={0.011} life={0.7} o={0.8} seed={20 + i} color="#d8c7ad" g={7} />
        ))}
      </CabinScene>
      <Tag f={f} from={c.day3 - 1} to={c.hammering - 1} big="DAY 3" y={200} size={150} color="#fff" />
      {hits.map((h, i) => (
        <div key={i} style={{ position: "absolute", left: [150, 610, 330][i], top: [330, 230, 500][i], fontFamily: "Barlow Condensed, sans-serif", fontWeight: 800, fontSize: 150, color: C.warm, opacity: Math.max(0, 1 - Math.max(0, f - h - 5) / 9) * (f >= h ? 1 : 0), transform: `rotate(${[-10, 8, -4][i]}deg) scale(${1 + 0.5 * hit(f, h, 5)})`, textShadow: "0 4px 22px rgba(0,0,0,0.7)" }}>
          BANG
        </div>
      ))}
    </AbsoluteFill>
  );
};
export const SetMiss: Set = ({ f }) => {
  const t = T(f - c.first) + 1;
  // he is out of the doorway for as short as possible: slow in the middle, quick at both ends
  const x = keys(f, [[c.first - 4, -1.25], [c.first + 12, -0.42], [c.past + 2, 0.3], [c.second + 2, 1.7]], (q) => q);
  const k = ramp(f, c.first - 4, c.second + 2, (q) => q);
  const cam: Cam = { pos: [-0.06 + 0.04 * k, 1.16, 3.05 - 0.3 * k], look: [-0.1 + 0.05 * k, 0.98, -0.6], fov: 45 };
  const L: V3 = [x + 0.5, 0.86, -1.83];
  const wave = ramp(f, c.past - 14, c.past, easeInOut);
  return (
    <CabinScene
      cam={cam}
      t={t}
      lamp={0.12}
      rest={1.5}
      pool={0.2}
      raft={false}
      crates={false}
      floaters={false}
      cook={{
        clip: "Swim_Idle_Loop",
        t: t * 1.2,
        p: [-0.47 + 0.05 * k, WATER - 1.36 + 0.02 * Math.sin(t * 3), 0.0 - 0.15 * k],
        ry: Math.PI + keys(f, [[c.first, 0.25], [c.second, -0.75]]),
        aim: { head: [0, 1, 0.1], upperarm_r: [0.25 + 0.5 * wave, 0.1 - 0.35 * wave, -1], lowerarm_r: [0.3 + 0.4 * wave, 0.15 - 0.45 * wave, -1] },
      }}
    >
      <Diver clip="Swim_Fwd_Loop" t={t} p={[x, -0.44, -1.86]} ry={Math.PI / 2} attach={FINS} />
      <Spot p={L} to={[x + 3, 0.7, -1.7]} i={40} angle={0.7} pen={0.9} />
      <pointLight position={[x + 0.1, 1.2, -1.45]} intensity={2.8} color="#bff2ff" distance={2.6} />
      <pointLight position={[x + 0.7, 1.0, -1.75]} intensity={3.2} color={C.lamp} distance={3.2} />
      <pointLight position={[-0.95, 1.75, 0.55]} intensity={1.5} color="#ffcf94" distance={2.2} />
      <pointLight position={[-0.75, 0.75, 0.6]} intensity={0.7} color="#6fe0dc" distance={1.8} />
      <Beam p={L} to={[x + 3, 0.72, -1.8]} len={2.6} r={0.7} o={0.55} t={t} />
      <Bubbles p={[x, 1.0, -1.9]} born={t + 2} n={40} rate={22} spread={0.15} size={0.05} speed={0.8} life={1.4} top={ROOM.h} />
    </CabinScene>
  );
};
export const SetReach: Set = ({ f }) => {
  const t = T(f - c.second) + 2;
  const come = ramp(f, c.second - 6, c.thinks + 6, (x) => x);
  const down = ramp(f, c.reaches - 6, c.dark + 4, easeInOut);
  const x = -1.7 + 0.72 * come;
  const cam: Cam = { pos: [0.02, 1.32, 3.0 - 0.3 * come], look: [-0.1, 1.27 - 0.08 * down, 0.3], fov: 46 };
  const L: V3 = [x + 0.55, 0.6, 0.62];
  return (
    <CabinScene
      cam={cam}
      t={t}
      lamp={0.05}
      rest={1.5}
      floaters={false}
      pool={0.25}
      cook={{
        p: [0.2, WATER - 0.53, 0.42],
        ry: -0.42,
        aim: {
          spine_01: [-0.08 * down, 1, 0.1 + 0.5 * down],
          head: [-0.25 * down, 0.9, 0.35 + 0.5 * down],
          upperarm_r: [-0.35 - 0.1 * down, -1 + 0.25 * down, 0.35 + 0.65 * down],
          lowerarm_r: [-0.05, -0.35 - 0.65 * down, 1 - 0.65 * down],
          hand_r: [0.05, -0.1 - 0.9 * down, 1 - 0.7 * down],
        },
        grip: { r: { k: [0.1, 0.14, 0.2, 0.26], thumb: 0.1 } },
      }}
    >
      <Diver clip="Swim_Fwd_Loop" t={t} p={[x, -0.6, 0.62]} ry={Math.PI / 2} />
      <Spot p={L} to={[0.6, 0.8, 0.6]} i={14} angle={0.6} pen={0.9} shadow />
      <pointLight position={[x + 0.8, 0.95, 0.95]} intensity={1.5} color={C.lamp} distance={2.6} />
      <pointLight position={[-0.75, 1.75, 1.5]} intensity={2.6} color="#8fd6e6" distance={4} />
      <Beam p={L} to={[1.5, 0.9, 0.6]} len={2.2} r={0.55} o={0.4} t={t} />
      <Bubbles p={[x + 0.2, 0.8, 0.75]} born={t + 2} n={34} rate={22} spread={0.1} size={0.035} speed={0.6} life={1.0} top={WATER - 0.02} />
    </CabinScene>
  );
};
/** through the second diver's helmet camera */
export const SetCorpse: Set = ({ f }) => {
  const t = T(f);
  const sq = c.until + 8;
  const g = f < sq ? 0 : ramp(f, sq, sq + 5, easeOut);
  const reach = keys(f, [[c.thinks - 4, 0.12], [c.corpse, 0.62], [sq, 1]], easeInOut);
  const k = hit(f, sq, 16);
const cam = jolt({ pos: [0.0 + 0.02 * Math.sin(t * 2), 1.64 + 0.02 * Math.sin(t * 1.6), 1.42 - 0.12 * reach], look: [0.14, 1.41, 0.5], fov: 46, roll: 0.05 * Math.sin(t * 1.3) + 0.06 * k }, f, 0.02 * k);
  return (
    <AbsoluteFill>
      <ClaspScene cam={cam} reach={reach} grip={g} t={t} pull={0.05 * k} burst={T(f - sq)} fog={0.3} veil />
      <HelmetCam f={f} line={f >= c.back - 2 ? "“HE'S ALIVE!”" : "“CORPSE… A CORPSE.”"} lineFrom={f >= c.back - 2 ? c.back - 2 : c.corpse - 4} color={f >= c.back - 2 ? C.ok : "#fff"} />
    </AbsoluteFill>
  );
};

// ───────────────────────── can't go up ─────────────────────────
export const SetUp: Set = ({ f }) => {
  const t = T(f - c.cantGo);
  const { width, height } = useVideoConfig();
  const k = ramp(f, c.cantGo - 2, c.after60, easeOut);
  const cam: Cam = { pos: [3.6, 6.2, 11.5], look: [0.3 - 0.2 * k, 11.2 + 1.6 * k, 0], fov: 64 };
  const a = project([0.75, 11.7, 5.4], cam, width, height)!;
  const b = project([1.6, 19.5, 3], cam, width, height)!;
  const o = fade(f, c.up1 - 6);
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  return (
    <AbsoluteFill>
      <SeaCanvas cam={cam} bg="#0a4a56" fogColor="#0a4450" fog={0.017} ao={1.2} aoR={0.5} env={0.15} bloom={0.9}>
        <hemisphereLight args={["#aef4f2", "#0d3c42", 1.6]} />
        <directionalLight position={[-6, 40, 8]} intensity={3} color="#d9fff8" />
        <Tug p={[0, 9.7 - 3.8, -3.5]} rot={WRECK_R} wreck={1} lights={0} mast={false} />
        <group position={[0, 31, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[600, 600]} />
            <meshBasicMaterial color="#8fe3dc" />
          </mesh>
          <Caustics p={[0, -0.2, 0]} rot={[Math.PI / 2, 0, 0]} s={[70, 70]} t={t * 2} o={1.3} rep={5} color="#eafffb" />
          <Glow position={[-3, -1, 0]} size={26} color="#eafffb" opacity={0.45} fog={false} />
        </group>
        <Shafts p={[-2, 18, -6]} t={t} o={0.7} w={50} h={34} color="#a5fff2" />
        <Diver clip="Swim_Idle_Loop" t={t + 0.4} p={[-0.05, 9.2, 5.4]} ry={0.35} attach={FINS} />
        <Cook clip="Swim_Idle_Loop" t={t + 1.4} p={[1.25, 9.2, 5.4]} ry={-0.25} attach={[{ bone: "Head", node: <DiveHelmet p={[0, 0.095, 0.02]} s={1.06} lamp={0.6} glass={0.15} /> }]} aim={{ head: [0, 1, -0.35] }} />
        <Umbilical pts={[[-0.13, 10.7, 5.1], [-1.2, 12.5, 4], [-2.2, 17, 1], [-2.6, 24, 0], [-2.7, 31, 0]]} r={0.03} />
        <Bubbles p={[0.1, 11.2, 5.4]} born={t + 3} n={44} rate={20} spread={0.3} size={0.14} speed={4} life={2.2} />
        <Motes c={[1, 11, 7]} box={[10, 12, 8]} n={600} t={t} size={0.016} amb={0.4} />
      </SeaCanvas>
      <svg width={1080} height={1920} style={{ position: "absolute", opacity: o }}>
        <line x1={a.x} y1={a.y - 20} x2={b.x} y2={b.y + 60} stroke="rgba(0,0,0,0.35)" strokeWidth={18} strokeDasharray="34 26" />
        <line x1={a.x} y1={a.y - 20} x2={b.x} y2={b.y + 60} stroke="#fff" strokeWidth={9} strokeDasharray="34 26" />
        <g transform={`translate(${m.x} ${m.y}) scale(${1 + 0.4 * hit(f, c.up1 - 6, 8)})`}>
          <circle r={104} fill="rgba(2,16,20,0.55)" />
          <circle r={92} fill="none" stroke={C.danger} strokeWidth={24} />
          <line x1={-64} y1={-64} x2={64} y2={64} stroke={C.danger} strokeWidth={24} />
        </g>
      </svg>
      <Pin f={f} from={c.up1 - 4} at={{ x: b.x, y: b.y + 60 }} dx={120} dy={30} text="30 m" sub="100 ft up" size={72} plate />
    </AbsoluteFill>
  );
};
export const SetChamber: Set = ({ f }) => {
  const t = T(f - c.soLock);
  const k = ramp(f, c.soLock - 2, c.swore, (x) => x);
  const day = f >= c.days - 4 ? 2 : 1;
  const press = 1 - ramp(f, c.chamber, c.swore + 6, (x) => x) * 0.9;
  return (
    <AbsoluteFill>
      <SeaCanvas cam={{ pos: [2.5 - 0.9 * k, 2.1, 7.4 - 1.2 * k], look: [0.72, 1.86, 0], fov: 45 }} bg="#8fb7c6" fogColor="#9cc0cb" fog={0.006} env={0.45} ao={1.7} aoR={0.4} bloom={0.55} far={700}>
        <StormSky t={t} flash={0} day={1} />
        <hemisphereLight args={["#e7f3ff", "#5a5140", 0.8]} />
        <KeyLight p={[-5, 9, 7]} target={[0, 1, 0]} intensity={2.6} color="#fff0d6" size={7} />
        <pointLight position={[0, 1.9, 0.1]} intensity={1.8} color="#ffe6bd" distance={3.2} />
        <Deck />
        <Chamber press={press} />
        <Cook mood={CALM} dry clip="Sitting_Idle_Loop" t={t + 1} p={[0.05, 0.32, -0.3]} />
        <StormSea t={t} rogue={{ z: -200, h: 0 }} flash={0} day={1} lift={-3.6} amp={0.5} />
      </SeaCanvas>
      <Tag f={f} from={c.chamber - 2} top="PRESSURE CHAMBER" big={`DAY ${day}`} y={185} size={140} ink />
    </AbsoluteFill>
  );
};

// ───────────────────────── never again ─────────────────────────
const LAND = { top: "#f1efe8", pants: "#34465c", shoes: "#3a2a20", sleeves: 0.42, skin: "#8b7a72", neckY: 1.5 };
export const SetLand: Set = ({ f }) => {
  const t = T(f - c.swore);
  const sand = usePbr("coast_sand_rocks_02", [16, 16]);
  const z = -3.2 + 1.25 * t;
  const grass = "#6f8a3c";
  const clothes = useMemo(() => chefClothes(), []);
  return (
    <SeaCanvas cam={{ pos: [0.62, 1.32, 4.15 + 0.3 * t], look: [-0.03, 1.56, -1], fov: 43 }} bg="#a9cfe0" fogColor="#c3dfe8" fog={0.009} env={0.55} ao={1.7} aoR={0.5} bloom={0.55} far={700} vignette={0.3}>
      <StormSky t={t} flash={0} day={1} noon={1} />
      <hemisphereLight args={["#eaf5ff", "#8a6a3c", 0.95]} />
      <KeyLight p={[7, 11, 7]} target={[0, 0, -2]} intensity={3.4} color="#fff0cf" size={13} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial map={tex("plaster", "#dcb27a", [30, 30], 5)} normalMap={sand.normalMap} roughness={1} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} rotation={[-Math.PI / 2, 0, 0]} position={[k * 13.2, 0.02, -20]} receiveShadow>
          <planeGeometry args={[20, 90]} />
          <meshStandardMaterial map={sand.map} normalMap={sand.normalMap} color={grass} roughness={1} />
        </mesh>
      ))}
      <Hut p={[-6.2, 0, -11]} ry={0.55} />
      <Hut p={[7.2, 0, -16]} ry={-0.5} color="#7fb0a6" roof="#6f7478" />
      <Palm p={[-3.3, 0, -5.5]} h={6.4} lean={1.0} t={t} />
      <Palm p={[4.2, 0, -8]} h={7.6} lean={-1.1} seed={2} t={t} />
      <Palm p={[-5.2, 0, -17]} h={8.2} lean={0.6} seed={3} t={t} />
      <Palm p={[3.0, 0, -22]} h={7.4} lean={0.9} seed={4} t={t} />
      <SeaSign p={[0.66, 0, -2.7]} ry={-0.05} />
      <Cook mood={CALM} dry outfit={LAND} clip="Walk_Loop" t={t} inPlace p={[-0.5, 0, z]} ry={0.05} attach={clothes} aim={{ head: [0, 1, 0.1] }} />
      <Roadside />
    </SeaCanvas>
  );
};
export const SetDeck: Set = ({ f }) => {
  const dive = c.became - 3;
  return f < dive ? <DeckShot f={f} /> : <DiveShot f={f} from={dive} />;
};
const DeckShot: Set = ({ f }) => {
  const t = T(f - c.years2);
  const down = ramp(f, c.years2 + 3, c.became - 9, easeInOut);
  const y = 2.07 - 0.465 * down;
  const lock = ramp(f, c.became - 9, c.became - 5);
  const cam: Cam = { pos: [0.55 - 0.3 * down, 1.72, 2.5 - 0.35 * down], look: [0, 1.78, 0], fov: 44 };
  // two-bone reach: the palms stay on the sides of the helmet all the way down
  const arm = (k: number) => {
    const S = new THREE.Vector3(k * 0.212, 1.45, -0.05);
    const W = new THREE.Vector3(k * (0.2 + 0.02 * down), y - 0.115, 0.05 + 0.03 * down);
    const d = W.clone().sub(S);
    const [L1, L2, D] = [0.251, 0.243, Math.min(0.49, d.length())];
    const x = (L1 * L1 - L2 * L2 + D * D) / (2 * D);
    const u = d.clone().normalize();
    const pole = new THREE.Vector3(k * 1, -0.25, 0.35);
    pole.addScaledVector(u, -pole.dot(u)).normalize();
    const E = S.clone().addScaledVector(u, x).addScaledVector(pole, Math.sqrt(Math.max(0, L1 * L1 - x * x)));
    return { up: E.clone().sub(S).toArray() as V3, lo: W.clone().sub(E).toArray() as V3 };
  };
  return (
    <AbsoluteFill>
      <SeaCanvas cam={cam} bg="#f0b27a" fogColor="#f0b27a" fog={0.004} env={0.5} ao={1.5} aoR={0.25} bloom={0.75} far={700} vignette={0.35}>
        <StormSky t={t} flash={0} day={1} />
        <Glow position={[-5, 5.5, -60]} size={34} color="#ffd9a0" opacity={0.9} fog={false} />
        <hemisphereLight args={["#ffe9d0", "#3a4650", 0.8]} />
        <directionalLight position={[-4, 3.2, -6]} intensity={4.2} color="#ffb869" />
        <KeyLight p={[4, 5, 6]} target={[0, 1.4, 0]} intensity={2.4} color="#ffe2bd" size={4} />
        <Deck />
        <StormSea t={t} rogue={{ z: -200, h: 0 }} flash={0} day={1} lift={-3.6} amp={0.5} />
        <Diver mood={CALM} cook helmet={false} clip="Idle_Loop" t={t + 0.3} p={[0, 0, 0]} aim={{ upperarm_l: arm(1).up, lowerarm_l: arm(1).lo, hand_l: [-0.12, 1, 0.05], upperarm_r: arm(-1).up, lowerarm_r: arm(-1).lo, hand_r: [0.12, 1, 0.05] }} grip={{ l: { k: 0.25, thumb: 0.2 }, r: { k: 0.25, thumb: 0.2 } }} />
        <DiveHelmet p={[0, y, 0.02]} s={1.06} lamp={lock} glass={0.14} />
      </SeaCanvas>
      <Tag f={f} from={c.years2 - 1} big="2 YEARS LATER" y={195} size={118} color="#fff" ink />
    </AbsoluteFill>
  );
};
/** he drops into the sea — a white burst that clears onto the first frame of the video */
const DiveShot: React.FC<{ f: number; from: number }> = ({ f, from }) => {
  const a = T(f - from);
  const y = 1.25 - 2.45 * (1 - Math.exp(-a * 2.4)) - 0.5 * a;
  return (
    <SeaCanvas cam={{ pos: [0.5, -0.55 - 0.9 * a, 3.3], look: [0, -0.35 - 1.2 * a, 0], fov: 50 }} bg="#0a4450" fogColor="#0a4450" fog={0.09} env={0.2} ao={1} bloom={0.8}>
      <hemisphereLight args={["#c9fff8", "#0a3038", 1.5]} />
      <directionalLight position={[-2, 8, 3]} intensity={3} color="#ffe9c8" />
      <mesh position={[0, 2.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[200, 200]} />
        <meshBasicMaterial color="#d8fff4" />
      </mesh>
      <Diver mood={CALM} cook clip="Swim_Idle_Loop" t={a + 0.5} p={[0, y - 0.9, 0]} glass={0.14} attach={FINS} />
      <Bubbles p={[0, y + 0.1, 0]} born={a + 0.12} burst n={150} spread={0.85} size={0.12} speed={1.6} life={1.6} />
      <Bubbles p={[0, y - 0.6, 0.4]} born={a + 0.12} burst n={90} spread={0.6} size={0.07} speed={1.2} life={1.4} seed={9} />
      <Shafts p={[0, -1, -4]} w={16} h={14} t={a} o={0.6} color="#ffe9c0" />
      <Motes c={[0, -1, 1]} box={[5, 5, 4]} n={300} t={a} size={0.01} amb={0.5} />
    </SeaCanvas>
  );
};
