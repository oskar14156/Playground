import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { Cam, project, V3 } from "../../lib/three/core";
import { KeyLight } from "../../lib/three/diorama";
import { easeInOut, easeOut, keys, keys3, ramp } from "../../lib/timing";
import { ViewMode } from "../../lib/ViewMode";
import { Bathroom } from "./bathroom";
import { Cola, Crayfish, ROOM, WATER } from "./cabin";
import { CabinScene } from "./cabinScene";
import { ClaspScene } from "./clasp";
import { Corridor, LifeJacket } from "./corridor";
import { c } from "./cues";
import { Bracket, Tag } from "./hud";
import { Beam, Bubbles, C, drift, Glow, Motes, SeaCanvas, Spot } from "./kit";
import { CALM, Cook, Diver, TERRIFIED } from "./people";
import { HullSection } from "./section";
import { Tug } from "./tug";
import { Debris, Rain, Seabed, seaH, Shafts, Silt, Spray, StormSea, StormSky } from "./world";

export type Set = React.FC<{ f: number }>;
export const T = (f: number) => f / 30;
/** short hit: 1 at `at`, gone after n frames */
export const hit = (f: number, at: number, n = 10) => (f < at ? 0 : Math.max(0, 1 - (f - at) / n) ** 2);
export const shake = (f: number, a: number): V3 => [a * Math.sin(f * 2.3), a * Math.sin(f * 3.1 + 1), 0];
export const jolt = (cam: Cam, f: number, a: number): Cam => {
  // smooth shake (about 5 swings a second): random jumps on every frame look like flicker
  const s = [a * (0.75 * Math.sin(f * 1.02) + 0.35 * Math.sin(f * 1.71 + 1.3)), a * (0.75 * Math.sin(f * 0.87 + 2.1) + 0.35 * Math.sin(f * 1.53 + 0.4))];
  return { ...cam, pos: [cam.pos[0] + s[0], cam.pos[1] + s[1], cam.pos[2]], look: [cam.look[0] - s[0], cam.look[1] - s[1], cam.look[2]] };
};

// ───────────────────────── 1 HOOK ─────────────────────────
/** 1a: a still hand hangs in the doorway, a diver comes down the flooded corridor. Frame 0 of the loop. */
const HookHall: Set = ({ f }) => {
  const t = T(f);
  const z = keys(f, [[0, -3.1], [c.oneOf, -0.95]], (x) => x);
  const y = 0.38 + 0.03 * Math.sin(t * 1.7);
  const L: V3 = [0.02 + 0.05 * Math.sin(t), 1.55 + y - 0.38, z + 0.5];
  const aim: V3 = [0.25 + 0.3 * Math.sin(t * 0.9), 1.35, 2];
  const cam = drift({ pos: [0.03, 1.36, 1.72 - 0.1 * ramp(f, 0, c.oneOf)], look: [0.1, 1.36, 0], fov: 50 }, t, 0.6);
  const twitch = hit(f, c.bodies + 6, 9);
  return (
    <SeaCanvas cam={cam} bg="#02141a" fogColor="#05262e" fog={0.17} env={0.1} ao={1.6} aoR={0.2} bloom={0.8}>
      <hemisphereLight args={["#62c4cb", "#0a3038", 1.15]} />
      <pointLight position={[0, 1.9, z + 1.1]} intensity={1.6} color="#7fdfe6" distance={3} />
      <Spot p={L} to={aim} i={34} angle={0.6} pen={0.8} shadow />
      <pointLight position={[0.0, 1.75, 1.2]} intensity={1.5} color="#a9ecf0" distance={2.4} />
      <pointLight position={[0.42, 1.75, 0.15]} intensity={1.1} color="#dff8ff" distance={1.5} />
      <Corridor />
      <Cook clip="A_TPose" t={0} p={[0.74, 0.02 + 0.012 * Math.sin(t * 1.2), 0.36]} ry={-Math.PI / 2} aim={{ upperarm_l: [0.14, -0.1, 1], lowerarm_l: [-0.12, 0.05, 1], hand_l: [0, -0.62 + 0.05 * Math.sin(t * 1.4), 1] }} grip={{ l: { k: [0.12 + 0.25 * twitch, 0.18 + 0.15 * twitch, 0.24, 0.3], thumb: 0.2 } }} />
      <Diver clip="Swim_Fwd_Loop" t={1.2 + t * 0.9} p={[-0.06, y, z]} />
      <Beam p={[-0.12, L[1] + 0.07, z + 0.4]} to={[aim[0] - 0.5, 1.15, 2]} len={3.4} r={0.8} o={0.3} t={t} />
      <Beam p={[0.2, L[1] + 0.07, z + 0.4]} to={[aim[0] + 0.15, 1.3, 2]} len={3.4} r={0.8} o={0.3} t={t} />
      <Bubbles p={[-0.05, L[1] + 0.05, z + 0.25]} born={t + 2} n={26} rate={13} spread={0.12} size={0.035} speed={0.7} life={1.1} />
      <LifeJacket p={[-0.45, 1.86 + 0.02 * Math.sin(t), -0.9]} rot={[0.5, 0.6 + 0.1 * t, 0.9]} />
      <Motes c={[0, 1.2, 0]} box={[1.5, 2.2, 5]} n={1300} t={t} size={0.006} lamps={[{ p: L, to: aim, angle: 0.6, i: 1.3 }]} amb={0.2} />
    </SeaCanvas>
  );
};
/** 1b/c: the glove reaches out — and the hand snaps shut. */
const HookGrab: Set = ({ f }) => {
  const t = T(f);
  const g = ramp(f, c.grabs - 1, c.grabs + 4, easeOut);
  const reach = ramp(f, c.oneOf - 8, c.grabs, easeInOut);
  const k = hit(f, c.grabs, 16);
  const cam = jolt({ pos: [0.16 - 0.03 * g, 1.56, 1.62 - 0.18 * reach - 0.12 * g], look: [0.15, 1.43, 0.5], fov: 42, roll: -0.05 * g }, f, 0.014 * k);
  return <ClaspScene cam={cam} reach={reach} grip={g} t={t} pull={0.03 * k} burst={T(f - c.grabs)} />;
};
/** 1d: inside the helmet: he jerks back. */
const HookFace: Set = ({ f }) => {
  const a = f - (c.handEnd - 6);
  const t = T(f);
  const back = ramp(a, 0, 8, easeOut);
  const cam = jolt({ pos: [0.08, 1.66, 0.98], look: [0, 1.66, 0], fov: 36, roll: 0.05 * Math.sin(a * 0.5) * (1 - back) }, f, 0.012 * hit(a, 0, 14));
  return (
    <SeaCanvas cam={cam} bg="#02141a" fogColor="#05262e" fog={0.3} env={0.3} ao={1.2} aoR={0.1} bloom={0.6}>
      <hemisphereLight args={["#7fdbe0", "#06222a", 0.9]} />
      <directionalLight position={[2, 3, 3]} intensity={1.8} color="#d6f3ff" />
      <directionalLight position={[-3, 1, -1]} intensity={1.2} color="#2fb8c0" />
      <pointLight position={[0.02, 1.68, 0.2 - 0.1 * back]} intensity={0.16} color="#ffe2c0" distance={0.5} />
      <group position={[0, 0.02 * back, -0.12 * back]} rotation={[-0.12 * back, 0, 0]}>
        <Diver mood={TERRIFIED} clip="Idle_Loop" t={0.4} lamp={0.9} glass={0.12} aim={{ upperarm_l: [0.5, 0.1, 0.8], lowerarm_l: [0.1, 0.5, 1], upperarm_r: [-0.5, 0.0, 0.8], lowerarm_r: [-0.1, 0.6, 1] }} />
      </group>
      <Bubbles p={[0.0, 1.5, 0.2]} born={T(a + 4)} burst n={60} spread={0.3} size={0.045} speed={1.1} life={1.2} />
      <Motes c={[0, 1.6, 0.2]} box={[1.4, 1.6, 1.4]} n={500} t={t} size={0.006} amb={0.5} />
    </SeaCanvas>
  );
};
export const SetHook: Set = ({ f }) => (f < c.oneOf ? <><HookHall f={f} /><Tag f={f} from={-20} to={c.oneOf - 8} big="TRUE STORY" y={180} size={104} color={C.warm} /></> : f < c.handEnd - 6 ? <HookGrab f={f} /> : <HookFace f={f} />);

// ───────────────────────── 2 STORM ─────────────────────────
const flashAt = (f: number, at: number[]) => at.reduce((m, a) => Math.max(m, f < a ? 0 : f - a < 2 ? 0.55 : f - a < 4 ? 0.15 : Math.exp(-(f - a - 4) / 7)), 0);
export const SetNight: Set = ({ f }) => {
  const t = T(f - c.h60) + 1;
  const rogue = { z: -90, h: 0 };
  const y = seaH(0, 0, t, rogue);
  const fl = flashAt(f, [c.h60 + 16, c.t430 + 22]);
  const k = ramp(f, c.h60, c.shipsCook, (x) => x);
  return (
    <AbsoluteFill>
      <SeaCanvas cam={{ pos: [26 - 6 * k, 5.2, 34 - 8 * k], look: [2, 6.4, 0], fov: 50, roll: 0.03 * Math.sin(t * 1.4) }} bg="#060a0e" far={700} ao={0} env={0.12} bloom={0.9}>
        <StormSky t={t} flash={fl} />
        <hemisphereLight args={["#6f8ba0", "#0a1216", 0.75 + 2.2 * fl]} />
        <directionalLight position={[-12, 26, -20]} intensity={0.7 + 4 * fl} color="#b9d3ea" />
        <directionalLight position={[20, 14, 30]} intensity={0.55} color="#7f9db3" />
        <Tug p={[0, y * 0.8, 0]} rot={[0.14 * Math.sin(t * 1.5), 0.5, 0.07 * Math.sin(t * 1.2 + 1)]} />
        <StormSea t={t} rogue={rogue} flash={fl} lampAt={[2, y + 9, 5]} />
        <Rain c={[12, 8, 18]} t={t} />
      </SeaCanvas>
      <Tag f={f} from={c.h60 - 2} to={c.t430 - 2} big="60 HOURS" sub="EARLIER" y={210} />
      <Tag f={f} from={c.t430} big="4:30 AM" sub="26 May 2013 · off Nigeria" y={210} color={C.warm} />
    </AbsoluteFill>
  );
};
export const SetToilet: Set = ({ f }) => {
  const t = T(f - c.shipsCook);
  const heel = 0.1 * Math.sin(t * 2.6) + 0.22 * ramp(f, c.thenWave - 10, c.thenWave + 6);
  const fl = flashAt(f, [c.toilet + 2]);
  const k = ramp(f, c.shipsCook, c.thenWave, easeOut);
  return (
    <SeaCanvas cam={{ pos: [0.1, 1.28, 3.0 - 0.4 * k], look: [0, 1.06, -0.2], fov: 42, roll: heel }} bg="#05090b" env={0.22} ao={1.8} aoR={0.3} bloom={0.6}>
      <hemisphereLight args={["#fff0d8", "#3d4a50", 0.55]} />
      <pointLight position={[0.12 + 0.25 * Math.sin(-heel * 2.2), 2.0, 0.12]} intensity={3.4} color="#ffd9a3" distance={5} decay={1.5} />
      <Spot p={[0.9, 2.15, 1.7]} to={[0, 0.8, -0.3]} i={9} color="#ffe9cc" angle={0.7} pen={0.9} shadow />
      <pointLight position={[0, 1.6, -0.4]} intensity={5 * fl} color="#a9c6ff" distance={3} />
      <Bathroom swing={-heel * 2.2} flash={fl} roll={ramp(f, c.toilet - 4, c.thenWave + 4)} t={t} />
      <Cook mood={CALM} dry clip="Sitting_Idle_Loop" t={t + 0.4} p={[0, -0.02, -0.38]} aim={{ head: [0.25 * Math.sin(t * 2.2), 1, 0.12] }} />
    </SeaCanvas>
  );
};
export const SetWave: Set = ({ f }) => {
  const t = T(f - c.thenWave) + 2;
  const k = ramp(f, c.thenWave, c.hits + 6, (x) => x);
  const rogue = { z: -70 + 52 * k, h: 15 + 12 * k };
  const y = seaH(0, 0, t, rogue);
  const fl = flashAt(f, [c.thenWave + 4, c.wave + 1]);
  return (
    <SeaCanvas cam={jolt({ pos: [9, 3.6, 31 - 3 * k], look: [1, 9.5 + 3.5 * k, 0], fov: 60, roll: 0.05 - 0.09 * k }, f, 0.05 * k)} bg="#060a0e" far={700} ao={0} env={0.12} bloom={0.9}>
      <StormSky t={t} flash={fl} />
      <hemisphereLight args={["#6f8ba0", "#0a1216", 0.7 + 2.2 * fl]} />
      <directionalLight position={[-12, 26, -20]} intensity={0.8 + 4 * fl} color="#b9d3ea" />
      <directionalLight position={[20, 14, 30]} intensity={0.55} color="#7f9db3" />
      <Tug p={[0, y * 0.8, 0]} rot={[-0.12 + 0.34 * k * k, 0.2, 0.03]} />
      <StormSea t={t} rogue={rogue} flash={Math.max(fl, 0.18 + 0.2 * k)} lampAt={[2, y + 9, 5]} />
      <Rain c={[6, 8, 16]} t={t} />
      <Spray p={[0, rogue.h * 0.95, rogue.z + 3]} w={[60, 1.5, 2]} v={[0, 3, 8]} t={0.35 + 0.5 * k} n={700} spread={3} size={0.3} life={3} o={0.4} />
    </SeaCanvas>
  );
};
export const SetFlip: Set = ({ f }) => {
  const a = f - (c.hits + 6);
  const t = T(a) + 3.2;
  const end = c.sinks - c.hits - 6;
  const k = a / end;
  const roll = keys(a, [[0, 0.3], [end * 0.62, 2.6], [end, Math.PI + 0.04]], easeInOut);
  const rogue = { z: -15 + 13 * k, h: 24 * Math.pow(1 - k, 1.3) + 1 };
  const fl = flashAt(f, [c.flips + 2]);
  const y = seaH(0, 0, t, rogue) * 0.55 - 1.2 * ramp(a, end * 0.4, end);
  return (
    <SeaCanvas cam={jolt({ pos: [12, 8.5 + 2 * k, 31], look: [0, 4.5, 0], fov: 54, roll: -0.05 + 0.06 * k }, f, 0.16 * (1 - k))} bg="#060a0e" far={700} ao={0} env={0.12} bloom={0.8}>
      <StormSky t={t} flash={fl} />
      <hemisphereLight args={["#7f9bb0", "#0a1216", 1.0 + 2.2 * fl]} />
      <directionalLight position={[-12, 26, -20]} intensity={1.0 + 4 * fl} color="#b9d3ea" />
      <directionalLight position={[20, 14, 30]} intensity={0.9} color="#8fb0c6" />
      <group position={[0, y + 1.6 * Math.sin(Math.min(1, k * 1.3) * Math.PI), 0]}>
        <Tug rot={[roll, 0.2, 0.04]} lights={f > c.over + 4 && f % 5 < 2 ? 0.2 : ramp(f, c.over + 12, c.over + 14) ? 0 : 1} />
      </group>
      <StormSea t={t} rogue={rogue} flash={Math.max(fl, 0.25)} lampAt={[2, 6, 5]} />
      <Rain c={[8, 8, 16]} t={t} />
      <Spray p={[0, 7, -2]} w={[26, 5, 3]} v={[0, 11, 8]} t={T(a + 3)} n={1500} spread={7} size={0.32} life={1.9} o={0.7} />
      <Spray p={[0, 1, 4]} w={[24, 1, 3]} v={[0, 14, 5]} t={T(f - c.flips - 8)} n={1300} spread={6} size={0.34} life={1.7} o={0.75} seed={9} />
    </SeaCanvas>
  );
};

// ───────────────────────── 3 SEABED ─────────────────────────
export const SeaLight: React.FC<{ k?: number }> = ({ k = 1 }) => (
  <>
    <hemisphereLight args={["#7fd0d2", "#0d3034", 1.35 * k]} />
    <directionalLight position={[-14, 40, -10]} intensity={2.4 * k} color="#9ff0e6" />
    <KeyLight p={[12, 36, 22]} target={[0, 4, 0]} intensity={2.0 * k} color="#8fd9d6" size={24} />
  </>
);
export const WRECK_P: V3 = [0, 9.7, 0];
export const WRECK_R: V3 = [Math.PI + 0.07, 0, 0.03];
export const SetSink: Set = ({ f }) => {
  const t = T(f - c.sinks);
  const land = c.seabed + 4;
  const k = ramp(f, c.sinks - 6, land, (x) => 1 - Math.pow(1 - x, 1.25));
  const h = 26 * (1 - k);
  const sh = hit(f, land, 14);
  const cam = jolt({ pos: [15, 7 + h * 0.86, 37], look: [0, 6.5 + h * 0.96, 0], fov: 50 }, f, 0.35 * sh);
  const depth = Math.round(30 * Math.min(1, k));
  return (
    <AbsoluteFill>
      <SeaCanvas cam={cam} bg="#08343e" fogColor="#07303a" fog={0.019} ao={1.4} aoR={1.2} env={0.08} bloom={0.8}>
        <SeaLight k={1.5 - 0.5 * k} />
        <Tug p={[WRECK_P[0], WRECK_P[1] + h, 0]} rot={[WRECK_R[0] + 0.22 * (1 - k), 0.12 * (1 - k), 0.03 - 0.16 * (1 - k)]} wreck={1} lights={0} mast={false} />
        <Seabed />
        <Debris />
        <Shafts p={[0, 19 + h * 0.4, -9]} t={t} o={0.55} h={46} />
        <Bubbles p={[4, 5 + h, 3]} born={t + 3} n={90} rate={34} spread={4.5} size={0.42} speed={5} life={2.6} />
        <Bubbles p={[-7, 7 + h, 3]} born={t + 3} n={60} rate={24} spread={2.5} size={0.34} speed={5.5} life={2.4} seed={8} />
        <Motes c={[6, 8 + h * 0.9, 16]} box={[34, 24, 30]} n={1300} t={t} size={0.04} amb={0.4} drift={[0.05, 1.6 * (1 - k), 0]} />
        <Silt p={[2, 0, 1]} w={[24, 7, 10]} t={T(f - land)} />
      </SeaCanvas>
      <Tag f={f} from={c.sinks + 3} top="DEPTH" big={`${depth} m`} sub={`${depth === 30 ? 100 : Math.round(depth * 3.28084)} ft`} y={190} size={140} />
    </AbsoluteFill>
  );
};
const CREW: V3[] = [
  [1.0, 4.3, 1.6], // the cook
  [6.6, 9.4, 0.8], [4.2, 9.4, -0.9], [2.2, 6.9, 1.6], [5.0, 6.9, -1.2], [6.8, 6.9, 1.4], [3.4, 6.9, 0.2], [3.6, 4.3, -1.6], [5.4, 4.3, 1.8], [7.2, 4.3, -0.4], [-2.6, 0.6, 0.9], [-5.4, 0.6, -0.8],
];
export const SetGhost: Set = ({ f }) => {
  const t = T(f - c.p12);
  const { width, height } = useVideoConfig();
  const k = ramp(f, c.p12, c.butCook, easeInOut);
  const cam: Cam = { pos: [12 - 6 * k, 7.5, 31 - 8 * k], look: [2.2, 6.2, 0], fov: 46 };
  const out = (i: number) => (i === 0 ? 1 : 1 - ramp(f, c.p11 + (i - 1) * 1.7, c.p11 + (i - 1) * 1.7 + 5));
  const alive = CREW.filter((_, i) => out(i) > 0.5).length;
  // ship frame → world (rolled 180° about x)
  const me = project([CREW[0][0], WRECK_P[1] - CREW[0][1], -CREW[0][2]], cam, width, height);
  return (
    <AbsoluteFill>
      <SeaCanvas cam={cam} bg="#021419" fogColor="#021419" fog={0.012} ao={0} env={0.05} bloom={1.0}>
        <hemisphereLight args={["#3f8f9a", "#04181d", 0.6]} />
        <Tug p={WRECK_P} rot={[Math.PI, 0, 0]} ghost={1} lights={0} mast={false}>
          {CREW.map((p, i) => {
            const on = ramp(f, c.p12 + i, c.p12 + i + 5) * out(i);
            const pop = i ? hit(f, c.p11 + (i - 1) * 1.7, 5) : 0;
            return on + pop > 0.01 ? (
              <React.Fragment key={i}>
                <Glow position={p} size={2.6 * (0.8 + 0.12 * Math.sin(t * 5 + i)) + 1.5 * pop} color={pop > 0.3 ? C.danger : C.warm} opacity={on} fog={false} />
                <mesh position={p}>
                  <sphereGeometry args={[0.2, 16, 12]} />
                  <meshBasicMaterial color={pop > 0.3 ? "#ff7a66" : "#fff0d2"} transparent opacity={on} toneMapped={false} />
                </mesh>
              </React.Fragment>
            ) : null;
          })}
        </Tug>
        <Seabed color="#5d8f92" rocks={false} />
        <Motes c={[4, 8, 12]} box={[30, 18, 26]} n={800} t={t} size={0.035} amb={0.3} />
      </SeaCanvas>
      <Tag f={f} from={c.p12} big={f < c.p11 ? "12 ON BOARD" : `${alive} ALIVE`} y={210} color={f < c.p11 ? C.warm : alive > 1 ? "#fff" : C.warm} size={118} />
      {me && f > c.die ? (
        <svg width={1080} height={1920} style={{ position: "absolute" }}>
          <circle cx={me.x} cy={me.y} r={60 + 90 * ((f - c.die) / 20)} stroke={C.warm} strokeWidth={6} fill="none" opacity={Math.max(0, 1 - (f - c.die) / 22)} />
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};

// ───────────────────────── 4 THE BUBBLE ─────────────────────────
export const SetSwept: Set = ({ f }) => {
  const a = f - c.butCook;
  const n = c.lastBubble - 8 - c.butCook;
  const t = T(a);
  const k = ramp(f, c.swept - 6, c.cabin + 8, easeOut);
  const lvl = keys(a, [[0, 0.5], [n, WATER]], easeInOut);
  const z = -2.6 + 2.75 * k;
  const cam = jolt({ pos: [0.35, 1.75, 3.5 - 0.3 * k], look: [0, 1.05, -0.4], fov: 48, roll: 0.16 * Math.sin(t * 3) * (1 - k * 0.6) }, f, 0.03 * (1 - 0.6 * k));
  return (
    <CabinScene cam={cam} t={t * 1.6} water={lvl} raft={false} cook={{ clip: "Swim_Idle_Loop", t: t * 1.6, p: [0.06 * Math.sin(t * 6), lvl - 1.42 + 0.12 * Math.sin(t * 7), z], ry: 0.5 * Math.sin(t * 4) }} lamp={0.9}>
      <pointLight position={[0.5, lvl + 0.75, z + 1.1]} intensity={2.4} color="#ffe3bd" distance={2.6} />
      <Spray p={[0, lvl + 0.05, ROOM.z0 + 0.2]} w={[0.8, 0.4, 0.3]} v={[0, 1.6, 4.2]} t={0.12 + (t % 0.55)} n={700} size={0.028} spread={2.2} life={0.75} o={0.75} g={6} />
      <Spray p={[0, lvl + 0.02, z + 0.2]} w={[0.9, 0.2, 0.6]} v={[0, 2.2, 1.4]} t={0.1 + ((t + 0.27) % 0.5)} n={600} size={0.026} spread={2.4} life={0.7} o={0.75} g={6} seed={7} />
      <Bubbles p={[0, 0.25, -0.5]} born={t + 1.2} n={80} rate={60} spread={0.9} size={0.055} speed={1.0} life={1.1} top={lvl - 0.05} />
    </CabinScene>
  );
};
export const SetBubble: Set = ({ f }) => {
  const t = T(f - c.lastBubble) + 1;
  const { width, height } = useVideoConfig();
  const k = ramp(f, c.lastBubble - 8, c.pitch + 8, easeOut);
  const cam: Cam = { pos: [0.1 - 0.06 * t, 1.6, 6.0 - 0.6 * k - 0.16 * t], look: [0, 1.3, 0], fov: 46 };
  const a = project([1.72, ROOM.h, ROOM.z1], cam, width, height)!;
  const b = project([1.72, WATER, ROOM.z1], cam, width, height)!;
  return (
    <AbsoluteFill>
      <CabinScene cam={cam} t={t} bg="#021a20">
        <HullSection t={t} />
      </CabinScene>
      <Bracket f={f} from={c.lastBubble + 4} x={Math.min(a.x, 1010) - 22} y0={a.y + 6} y1={b.y - 4} side={-1} dy={-190} text="1.2 m" sub="4 ft of air" />
    </AbsoluteFill>
  );
};
export const SetDark: Set = ({ f }) => {
  const t = T(f - c.pitch) + 2;
  const seq = f < c.pitch + 5 ? 1 : f < c.pitch + 7 ? 0.15 : f < c.pitch + 10 ? 0.9 : f < c.black - 1 ? 0.35 : 0;
  const cam: Cam = { pos: [0.42 - 0.05 * T(f - c.pitch), 2.0, 1.42], look: [0.0, 1.96, 0.05], fov: 34 };
  return <CabinScene cam={cam} t={t} lamp={seq} rest={0.7} front={false} pool={0.15} cook={{ aim: { head: [0.1 * Math.sin(t * 3), 1, 0.1] } }} />;
};
/** night-vision macro: crayfish on his shin, under water */
export const SetCrayfish: Set = ({ f }) => {
  const t = T(f - c.crayfish) + 1;
  const k = T(f - c.crayfish);
  const cam: Cam = { pos: [0.6 - 0.05 * k, 1.02, 1.4 - 0.16 * k], look: [0.2, 0.92 - 0.015 * k, 0.36], fov: 23 };
  // the leg jerks at every bite
  const jerk = Math.pow(Math.max(0, Math.sin(t * 10 - 0.5)), 6);
  return (
    <ViewMode mode="nightvision" id="cray">
      <SeaCanvas cam={cam} bg="#0a1a1d" fogColor="#0a1a1d" fog={0.25} env={0.35} ao={1.6} aoR={0.06} bloom={0.5}>
        <hemisphereLight args={["#ffffff", "#889", 4.5]} />
        <directionalLight position={[1.4, 2.5, 2.4]} intensity={8} />
        <Cook
          clip="Sitting_Idle_Loop"
          t={0.6}
          p={[0.004 * jerk, 0.62 + 0.004 * jerk, 0.007 * jerk]}
          attach={[
            { bone: "calf_l", node: <Crayfish p={[0.012, 0.185 + 0.05 * k, -0.052]} rot={[-Math.PI / 2, -1.9 + 0.12 * Math.sin(t * 2), 0]} t={t} s={1.0} pinch={1} /> },
            { bone: "calf_l", node: <Crayfish p={[0.004 * Math.sin(k * 2), 0.055 - 0.03 * k, -0.062]} rot={[-Math.PI / 2, 1.2 + 0.1 * Math.sin(t * 1.7), 0]} t={t + 1.3} s={0.85} pinch={1} color="#a8553a" /> },
            { bone: "calf_r", node: <Crayfish p={[0, 0.1 + 0.045 * k, -0.055]} rot={[-Math.PI / 2, 1.7, 0]} t={t + 2} s={0.95} pinch={0.8} /> },
          ]}
        />
        <Motes c={[0.1, 0.95, 0.4]} box={[1.0, 1.0, 0.9]} n={320} t={t} size={0.0035} amb={0.8} />
        <Bubbles p={[0.3, 0.6, 0.3]} born={t + 2} n={16} rate={6} spread={0.2} size={0.012} speed={0.35} life={2.4} />
      </SeaCanvas>
    </ViewMode>
  );
};
export const SetCoke: Set = ({ f }) => {
  const t = T(f - c.allHeHas) + 3;
  const k = ramp(f, c.allHeHas, c.person, easeOut);
  const on = ramp(f, c.allHeHas + 2, c.allHeHas + 10);
  const pop = ramp(f, c.coke - 2, c.coke + 10, easeOut);
  const cam: Cam = { pos: [0.52, 1.36, 1.36 - 0.16 * k], look: [0.2, 1.56, 0.2], fov: 46 };
  return (
    <CabinScene cam={cam} t={t} lamp={0.85 * on} front={false} floaters={false} dof={{ at: 0.9 - 0.16 * k, range: 0.6, k: 2.2 }} cook={{ aim: { head: [0.35, 0.9, 0.5] } }}>
      <group position={[0.3, WATER - 0.075 + 0.008 * Math.sin(t * 1.6), 0.42]} rotation={[0.02, 0.1 + 0.25 * pop, -0.04 + 0.02 * Math.sin(t * 1.5)]}>
        <Cola fill={0.8} />
      </group>
      <pointLight position={[0.55, 1.55, 0.75]} intensity={0.5 * on} color="#ffe0b0" distance={1.2} />
      <pointLight position={[0.12, 1.45, 0.25]} intensity={0.35 * on} color="#ff9a4a" distance={0.8} />
    </CabinScene>
  );
};
export const ZOOM = keys3;
