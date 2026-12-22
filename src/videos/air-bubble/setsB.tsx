import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { Cam, project, V3 } from "../../lib/three/core";
import { fonts } from "../../lib/theme";
import { easeInOut, easeOut, keys, ramp, seeded } from "../../lib/timing";
import { Cola, CrownCap, ROOM, WATER } from "./cabin";
import { CabinScene } from "./cabinScene";
import { c } from "./cues";
import { fade, Pin, Tag, Wash } from "./hud";
import { Beam, Bubbles, C, Motes, SeaCanvas, Spot } from "./kit";
import { Cook } from "./people";
import { AirBox, Breath, Squeeze, Vein, Vessels, XrayBody } from "./science";
import { HullSection, PortholePlate } from "./section";
import { hit, jolt, SeaLight, Set, T, WRECK_P, WRECK_R } from "./setsA";
import { Tug } from "./tug";
import { Debris, Seabed, Shafts, Spray } from "./world";

// ───────────────────────── how much air ─────────────────────────
const CUBES: V3[] = [];
for (let y = 0; y < 5; y++) for (const x of [0, 1]) CUBES.push([x - 0.02, y, 0]);
export const SetMath: Set = ({ f }) => {
  const t = T(f - c.person);
  const k = ramp(f, c.person, c.soDead, (x) => x);
  const q = ramp(f, c.person + 3, c.ten + 6, easeInOut);
  const mix = (a: number, b: number) => a + (b - a) * q;
  const cam: Cam = { pos: [mix(0.1, 2.3 - 1.0 * k), mix(1.5, 2.0), mix(4.7, 11.2 - 0.5 * k)], look: [mix(-0.62, 0.06), mix(1.42, 2.95), 0], fov: 42 };
  const his = f >= c.hisBubble;
  return (
    <AbsoluteFill>
      <SeaCanvas cam={cam} bg="#06181e" fogColor="#06181e" fog={0.035} env={0.3} ao={1.6} aoR={0.4} bloom={0.75}>
        <hemisphereLight args={["#a9e4ea", "#0d2228", 0.75]} />
        <Spot p={[-3, 6, 4]} to={[-0.8, 0.9, 0]} i={90} color="#ffe6c6" angle={0.5} pen={0.8} dist={20} shadow />
        <pointLight position={[1.2, 1.6, 2.2]} intensity={his ? 5 : 6} color={his ? C.warm : "#6fe0f0"} distance={6} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[40, 40]} />
          <meshStandardMaterial color="#10313a" roughness={0.28} metalness={0.35} />
        </mesh>
        <gridHelper args={[40, 40, "#1d5a66", "#15424d"]} position={[0, 0.004, 0]} />
        <Cook dry clip="Idle_Loop" t={t + 1} p={[-1.12, 0, 0.35]} ry={0.45} aim={{ head: [0.25 * ramp(f, c.ten, c.ten + 12), 1, 0.05] }} />
        {CUBES.map((p, i) => {
          const on = ramp(f, c.person + 4 + i * 2.6, c.person + 11 + i * 2.6, easeOut);
          const gone = i >= 6 ? ramp(f, c.six - 4 + (9 - i) * 2.5, c.six + 4 + (9 - i) * 2.5) : 0;
          // the day passes: he uses the air up cube by cube
          const use = Math.exp(-(((f - (c.ten + 16 + i * 3.6)) / 4) ** 2)) * (his ? 0 : 1);
          return <AirBox key={i} p={[p[0] + 0.02 + gone * 0.5, p[1] + 0.52 + (1 - on) * 0.12 - gone * 0.1, p[2] - gone * 2.2 + (1 - on) * 1.1]} s={0.95 * (0.6 + 0.4 * on) * (1 - 0.45 * gone) * (1 - 0.05 * use)} t={t} seed={i + 1} color={gone > 0.02 ? "#ff6a55" : his ? "#ffc27a" : "#8fe9ff"} o={on * (1 - gone)} dots={11} size={0.022} edge={0.016 + 0.012 * use} fill={0.09 + 0.3 * use} />;
        })}
        <Motes c={[0, 2, 2]} box={[8, 5, 6]} n={300} t={t} size={0.012} amb={0.3} />
      </SeaCanvas>
      <Tag f={f} from={c.ten - 2} to={c.hisBubble - 1} top="ONE PERSON, ONE DAY" big="10 m³" sub="350 cubic feet of air" y={190} color="#bdf3ff" />
      <Tag f={f} from={c.hisBubble} top="HIS BUBBLE" big={f >= c.six - 2 ? "~6 m³" : "?"} sub={f >= c.six - 2 ? "210 cubic feet" : " "} y={190} color={C.warm} />
    </AbsoluteFill>
  );
};

/** Ring that shows hours of air left. */
const HourRing: React.FC<{ f: number; from: number; to?: number; h: number; max?: number; color: string; label: string; y?: number; pulse?: number }> = ({ f, from, to = 1e9, h, max = 60, color, label, y = 200, pulse = 0 }) => {
  const o = fade(f, from, to);
  if (o <= 0) return null;
  const R = 150;
  const L = 2 * Math.PI * R;
  return (
    <div style={{ position: "absolute", left: 540 - 190, top: y, width: 380, height: 380, opacity: o, transform: `scale(${1 + 0.06 * pulse})`, fontFamily: fonts.hud, textAlign: "center" }}>
      <svg width={380} height={380} style={{ position: "absolute", left: 0, top: 0 }}>
        <circle cx={190} cy={190} r={R + 14} fill="rgba(2,16,20,0.62)" />
        <circle cx={190} cy={190} r={R} stroke="rgba(255,255,255,0.18)" strokeWidth={22} fill="none" />
        <circle cx={190} cy={190} r={R} stroke={color} strokeWidth={22} fill="none" strokeLinecap="round" strokeDasharray={`${(L * h) / max} ${L}`} transform="rotate(-90 190 190)" />
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: 96, fontSize: 138, lineHeight: 1, fontWeight: 700, color, fontVariantNumeric: "tabular-nums" }}>{Math.round(h)}</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 238, fontSize: 36, fontWeight: 600, letterSpacing: 0.5, color: "#fff" }}>{label}</div>
    </div>
  );
};
export const SetDead: Set = ({ f }) => {
  const t = T(f - c.soDead) + 4;
  const k = ramp(f, c.soDead, c.butOcean, (x) => x);
  const cam: Cam = { pos: [-0.36 + 0.1 * k, 1.98, 1.5 - 0.22 * k], look: [0, 2.03 - 0.02 * k, 0.05], fov: 38, roll: 0.03 };
  return (
    <AbsoluteFill>
      <CabinScene cam={cam} t={t} lamp={0.42 - 0.22 * k} rest={1.1} front={false} pool={0.2} cook={{ aim: { head: [0.06 * Math.sin(t * 2), 1, 0.35 + 0.25 * k] } }} />
      <Wash o={0.35 + 0.4 * k + 0.12 * Math.sin(f * 0.5)} />
      <HourRing f={f} from={c.soDead} h={keys(f, [[c.soDead, 60], [c.h14 + 4, 14]], easeOut)} color={C.danger} label="HOURS OF AIR" pulse={hit(f, c.h14 + 4, 10)} y={210} />
    </AbsoluteFill>
  );
};

// ───────────────────────── the sea keeps him alive ─────────────────────────
export const SetOcean: Set = ({ f }) => (f < c.keeping - 8 ? <Kill f={f} /> : <Porthole f={f} />);
const Kill: Set = ({ f }) => {
  const t = T(f - c.butOcean);
  const k = ramp(f, c.butOcean - 2, c.keeping - 8, easeInOut);
  const cam: Cam = { pos: [-17 + 6 * k, 2.6 + 0.8 * k, 21 - 3 * k], look: [1.5, 7.6 - 0.4 * k, 0], fov: 54 };
  return (
    <SeaCanvas cam={cam} bg="#052029" fogColor="#051f27" fog={0.026} ao={1.4} aoR={1.2} env={0.07} bloom={0.9}>
      <SeaLight k={0.95} />
      <Tug p={WRECK_P} rot={WRECK_R} wreck={1} lights={0} mast={false} />
      <Seabed />
      <Debris />
      <Shafts p={[0, 19, -9]} t={t} o={0.45} h={44} />
      <Bubbles p={[3, 8, 4]} born={t + 3} n={24} rate={8} spread={0.6} size={0.16} speed={3} life={3} />
      <Motes c={[cam.pos[0] * 0.5, 6, 13]} box={[26, 14, 18]} n={1500} t={t} size={0.03} amb={0.4} />
    </SeaCanvas>
  );
};
/** from the black sea through a porthole into the warm bubble */
const Porthole: Set = ({ f }) => {
  const t = T(f - c.keeping) + 2;
  const k = ramp(f, c.keeping - 8, c.d30, easeOut);
  const cam: Cam = { pos: [-0.5 + 0.42 * k, 1.78, 4.1 - 1.35 * k], look: [0.0, 1.84, 1.2], fov: 40 };
  return (
    <CabinScene cam={cam} t={t} lamp={1.15} front={false} floaters={false} cook={{ aim: { head: [0.12 * Math.sin(t * 1.6), 1, 0.08] } }}>
      <PortholePlate x={0} y={1.86} z={ROOM.z1 + 0.22} />
      <Spot p={[-1.6, 3.6, 3.6]} to={[0, 1.7, 1.4]} i={11} color="#6fd6dc" angle={0.8} pen={1} />
      <Beam p={[0, 1.9, 1.35]} to={[-0.25, 1.75, 3.6]} len={2.0} r={0.75} color="#ffbf73" o={0.22} t={t} />
      <Motes c={[0, 1.8, 2.3]} box={[2.4, 2.8, 1.6]} n={700} t={t} size={0.006} amb={0.5} lamps={[{ p: [0, 1.9, 1.3], to: [-0.2, 1.8, 3.6], angle: 0.45, i: 1.2, color: "#ffcf94" }]} />
      <Bubbles p={[0.55, 1.0, 1.6]} born={t + 2} n={22} rate={9} spread={0.12} size={0.035} speed={0.7} life={2.2} />
    </CabinScene>
  );
};
/** the same air at 0, 10, 20, 30 m: 24 → 12 → 8 → 6 m³ (Boyle) */
const COL = { top: 10.6, bot: -2.95 };
const yAt = (d: number) => COL.top + ((COL.bot - COL.top) * d) / 30;
export const SetSqueeze: Set = ({ f }) => {
  const t = T(f - c.d30);
  const { width, height } = useVideoConfig();
  const cam: Cam = { pos: [0, 1.2, 40], look: [0, 1.2, 0], fov: 46 };
  const d = keys(f, [[c.d30 + 6, 0], [c.squeezes + 2, 9], [c.into + 2, 30]], easeInOut);
  const vol = 24 / (1 + d / 10);
  const s = Math.cbrt(vol) * 2.5;
  const y = yAt(d) - s * 0.0;
  const done = ramp(f, c.into, c.into + 8);
  const at = project([s / 2 + 0.2, y, 0], cam, width, height)!;
  return (
    <AbsoluteFill>
      <SeaCanvas cam={cam} bg="#0a3944" fogColor="#0a3944" fog={0.004} env={0.2} ao={0} bloom={0.8} far={200}>
        <hemisphereLight args={["#9fe6ea", "#0a2a30", 1.4]} />
        <directionalLight position={[4, 14, 10]} intensity={2.2} color="#dffcff" />
        <Shafts p={[0, 3, -14]} w={60} h={44} t={t} o={0.6} />
        {/* water surface */}
        <mesh position={[0, yAt(0) + 4.4, -6]} rotation={[-Math.PI / 2 + 0.06, 0, 0]}>
          <planeGeometry args={[70, 24]} />
          <meshBasicMaterial color="#8feaf0" transparent opacity={0.4} />
        </mesh>
        <group position={[0, yAt(30) - 4.4, 0]} scale={0.55}>
          <Seabed size={90} />
        </group>
        <AirBox p={[0, y, 0]} s={s} t={t * 1.4} dots={150} size={0.16} edge={0.13} fill={0.12} color={done > 0.5 ? "#ffc27a" : "#8fe9ff"} />
        <Squeeze p={[0, y, 0]} r={s / 2} t={t} s={1.4} o={ramp(f, c.squeezes - 3, c.squeezes + 5)} />
        <Motes c={[0, 0, 8]} box={[26, 44, 10]} n={700} t={t} size={0.05} amb={0.35} />
      </SeaCanvas>
      {/* depth ruler */}
      {[0, 10, 20, 30].map((m) => {
        const q = project([0, yAt(m), 0], cam, width, height)!;
        const lit = d >= m - 0.6;
        return (
          <div key={m} style={{ position: "absolute", left: 70, top: q.y - 40, width: 300, fontFamily: fonts.hud, color: lit ? "#fff" : "rgba(255,255,255,0.45)", textShadow: "0 2px 10px rgba(0,0,0,0.7)" }}>
            <div style={{ position: "absolute", left: 0, top: 37, width: 60, height: 6, background: lit ? C.cyan : "rgba(255,255,255,0.35)" }} />
            <div style={{ position: "absolute", left: 74, top: 0, fontSize: 56, fontWeight: 700, lineHeight: 1 }}>{m} m</div>
            <div style={{ position: "absolute", left: 74, top: 54, fontSize: 38, fontWeight: 600, lineHeight: 1 }}>{["0", "33", "66", "100"][m / 10]} ft</div>
          </div>
        );
      })}
      <Pin f={f} from={c.d30 + 4} at={at} dx={70} dy={-90} text={`${vol >= 10 ? Math.round(vol) : vol.toFixed(vol > 6.05 ? 1 : 0)} m³`} sub={`${Math.round((vol * 35.3147) / 10) * 10} cu ft`} color={done > 0.5 ? C.warm : "#bdf3ff"} size={76} />
      <Tag f={f} from={c.four - 2} big="4× THE AIR" sub="in the same bubble" y={175} color={C.warm} size={124} />
    </AbsoluteFill>
  );
};
export const SetClock: Set = ({ f }) => {
  const t = T(f - c.turns) + 2;
  const k = ramp(f, c.turns, c.poison, easeOut);
  const go = ramp(f, c.h58 + 2, c.h58 + 14, easeOut);
  const cam: Cam = { pos: [0.1 - 0.3 * k, 1.72 + 0.06 * go, 4.6 - 0.6 * k - 0.95 * go], look: [0, 1.62 + 0.13 * go, 0], fov: 46 };
  const h = keys(f, [[c.turns + 14, 14], [c.h58 + 3, 57.6]], easeInOut);
  return (
    <AbsoluteFill>
      <CabinScene cam={cam} t={t} lamp={0.8 + 0.5 * ramp(f, c.h58 - 6, c.h58 + 6)} cook={{ clip: "Sitting_Talking_Loop" }}>
        <HullSection t={t} />
      </CabinScene>
      <HourRing f={f} from={c.turns} h={h} color={h > 40 ? C.ok : h > 22 ? C.warm : C.danger} label="HOURS OF AIR" pulse={hit(f, c.h58 + 3, 12)} y={196} />
    </AbsoluteFill>
  );
};
export const SetBreath: Set = ({ f }) => {
  const t = T(f - c.poison);
  const soak = ramp(f, c.seawater, c.day3 + 6, (x) => x);
  const k = ramp(f, c.poison, c.day3, (x) => x);
  const cam: Cam = { pos: [-0.75 + 0.25 * k, 1.72, 2.55 + 0.35 * soak], look: [0.12, 1.68 - 0.24 * soak, 0.1], fov: 42 };
  const co2 = 0.35 + 0.5 * ramp(f, c.poison, c.seawater) - 0.38 * soak;
  return (
    <AbsoluteFill>
      <CabinScene cam={cam} t={t + 2} lamp={0.6} floaters={false} cook={{ ry: 0.75, aim: { head: [0, 1, 0.12] } }}>
        <Breath from={[0.11, 1.99, 0.16]} t={t} water={WATER} soak={soak} box={{ x: [-0.6, 1.1], top: ROOM.h, z: [0.15, 0.95] }} />
      </CabinScene>
      <Wash o={0.5 * (co2 - 0.3)} />
      {/* CO₂ gauge */}
      <div style={{ position: "absolute", left: 110, right: 110, top: 200, opacity: fade(f, c.poison + 6), fontFamily: fonts.hud, textShadow: "0 2px 12px rgba(0,0,0,0.7)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 54, fontWeight: 700, color: "#fff" }}>
          <span>CO<span style={{ fontSize: 36, position: "relative", top: 10 }}>2</span> HE BREATHES OUT</span>
          <span style={{ color: C.danger }}>5% DEADLY</span>
        </div>
        <div style={{ position: "relative", height: 34, marginTop: 14, background: "rgba(2,16,20,0.7)", borderRadius: 17, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${co2 * 100}%`, background: soak > 0.25 ? "#3fe0c8" : "#ff5a3c", borderRadius: 17 }} />
          <div style={{ position: "absolute", left: "93%", top: 0, bottom: 0, width: 8, background: "#fff" }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ───────────────────────── the bends ─────────────────────────
export const SetBlood: Set = ({ f }) => {
  const t = T(f - c.after60);
  const k = ramp(f, c.blood - 8, c.swim, easeInOut);
  // half a turn around him first, then in to the heart
  const q = 1 - ramp(f, c.after60 - 2, c.blood + 14, easeOut);
  const cam: Cam = { pos: [0.7 - 0.9 * k + 1.5 * q, 1.3 + 0.08 * k + 0.25 * q, 3.6 - 1.35 * k - 0.75 * q], look: [0.0, 1.16 + 0.24 * k, 0], fov: 38 };
  const load = keys(f, [[c.after60 - 2, 0.06], [c.blood, 0.42], [c.nitrogen + 16, 1]], (x) => x);
  return (
    <AbsoluteFill>
      <SeaCanvas cam={cam} bg="#020c12" env={0.15} ao={0} bloom={0.9}>
        <hemisphereLight args={["#bfefff", "#10222a", 1.0]} />
        <directionalLight position={[2, 3, 3]} intensity={1.6} />
        <Vessels t={t} load={load} />
        <XrayBody />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <ringGeometry args={[0.5, 0.515, 80]} />
          <meshBasicMaterial color="#2fa9b8" transparent opacity={0.7} />
        </mesh>
        <Motes c={[0, 1.1, 0.6]} box={[2, 2.4, 1.6]} n={240} t={t} size={0.005} amb={0.4} />
      </SeaCanvas>
      <Tag f={f} from={c.after60} to={c.nitrogen - 2} big="60 HOURS" sub="at 4× pressure" y={190} />
      <Tag f={f} from={c.nitrogen - 1} big="NITROGEN" sub="dissolved in his blood" y={190} color="#dff8ff" />
    </AbsoluteFill>
  );
};
export const SetFizz: Set = ({ f }) => {
  const t = T(f - c.swim);
  const a = T(f - c.fizzes + 3);
  const flow = 1.5 * (t < 1.1 ? t : 1.1 + (1 - Math.exp(-(t - 1.1) * 1.6)) / 1.6);
  const fizz = ramp(f, c.fizzes - 12, c.soLock, (x) => x);
  const popK = Math.max(0, a);
  const up = Math.round(30 * (1 - ramp(f, c.swim, c.fizzes, (x) => x)));
  const H = 954;
  return (
    <AbsoluteFill style={{ background: "#e9fbff" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: H, overflow: "hidden" }}>
        <SeaCanvas h={H} cam={jolt({ pos: [0.2, 0.1, 3.0], look: [0, 0, 0], fov: 38 }, f, 0.02 * hit(f, c.fizzes - 2, 14))} bg="#2a0508" env={0.35} ao={0.8} aoR={0.2} bloom={0.5}>
          <hemisphereLight args={["#ffd9d2", "#5a1010", 1.3]} />
          <directionalLight position={[1.5, 2.5, 3]} intensity={3} color="#fff1ea" />
          <Vein t={t} flow={flow} fizz={fizz} />
        </SeaCanvas>
      </div>
      <div style={{ position: "absolute", left: 0, top: 1920 - H, width: 1080, height: H, overflow: "hidden" }}>
        <SeaCanvas h={H} cam={jolt({ pos: [0.05, 0.2, 0.5], look: [0, 0.172, 0], fov: 32 }, f, 0.004 * hit(f, c.fizzes - 2, 14))} bg="#0c1d22" env={0.45} ao={0.8} aoR={0.03} bloom={0.6}>
          <hemisphereLight args={["#d9f6ff", "#20343a", 1.1]} />
          <directionalLight position={[1, 2, 2]} intensity={2.4} color="#fff0dc" />
          <pointLight position={[-0.3, 0.2, -0.25]} intensity={0.6} color="#ff9a4a" />
          <Cola cap={popK <= 0} fill={0.86} rot={[0, 0.15, 0]} />
          {popK > 0 ? (
            <CrownCap p={[0.35 * popK, 0.235 + 0.9 * popK - 2.4 * popK * popK, 0.05 * popK]} rot={[0.5 + popK * 17, 0, 0.4 + popK * 11]} />
          ) : null}
          <Bubbles p={[0, 0.03, 0.02]} born={popK > 0 ? popK + 1.2 : T(f - c.swim) * 0.4} n={popK > 0 ? 90 : 12} rate={popK > 0 ? 75 : 12} spread={0.02} size={0.006} speed={0.16} life={1.1} top={0.2} />
          <Foam k={popK} t={t} />
          <Spray p={[0, 0.235, 0]} w={[0.015, 0.004, 0.015]} v={[0, 1.9, 0.1]} t={popK % 0.5} n={500} spread={0.5} size={0.005} life={0.62} color="#e9c9a4" o={0.9} g={6} />
        </SeaCanvas>
      </div>
      <Tag f={f} from={c.swim} to={c.fizzes - 2} top="GOING UP" big={`${up} m`} sub={`${up === 30 ? 100 : Math.round(up * 3.28084)} ft`} y={190} size={120} dim={0.6} />
      <Tag f={f} from={c.fizzes} big="GAS BUBBLES" sub="block the blood" y={190} size={118} color="#fff" dim={0.75} />
    </AbsoluteFill>
  );
};
/** foam welling out of the neck and running down the glass */
const Foam: React.FC<{ k: number; t: number }> = ({ k, t }) => {
  const n = 420;
  const m = 900;
  const rnd = useMemo(() => {
    const r = seeded(71);
    return Array.from({ length: n + m }, () => [r(), r() * 6.283, r(), r(), r()]);
  }, []);
  const mesh = useMemo(() => {
    const q = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshStandardMaterial({ roughness: 0.55 }), n + m);
    const cream = new THREE.Color("#f6e3c8");
    const cola = new THREE.Color("#8a4a24");
    for (let i = 0; i < n + m; i++) q.setColorAt(i, i < n ? cream.clone().multiplyScalar(0.82 + 0.18 * (((i * 7) % 13) / 13)) : cream.clone().lerp(cola, i % 4 === 0 ? 0.85 : 0.12 * (i % 3)));
    q.frustumCulled = false;
    q.castShadow = true;
    return q;
  }, []);
  if (k <= 0) return null;
  const M = new THREE.Matrix4();
  const put = (i: number, x: number, y: number, z: number, r: number) => mesh.setMatrixAt(i, M.makeScale(r, r, r).setPosition(x, y, z));
  // running down the glass, following its outline
  for (let i = 0; i < n; i++) {
    const age = k - (i / n) * 1.1;
    const a = rnd[i][1];
    const run = (0.45 + 0.55 * (((i * 7) % 10) / 10)) * Math.max(0, age) * 0.13;
    const h = 0.236 - Math.min(0.2, run);
    const r = 0.0155 + (h < 0.2 ? 0.0215 * Math.min(1, (0.2 - h) / 0.075) : 0);
    put(i, Math.cos(a) * r, h + 0.0015 * Math.sin(t * 7 + i), Math.sin(a) * r, age <= 0 ? 0 : Math.min(1, age * 6) * (0.0018 + 0.003 * rnd[i][4]));
  }
  // the fountain out of the neck: strong at the pop, then it dies down to a simmer
  for (let i = 0; i < m; i++) {
    const L = 0.55;
    const [q0, q1, q2, q3, q4] = rnd[n + i];
    const u = q0 * L;
    const born = Math.floor((k - u) / L) * L + u;
    const age = k - born;
    const f0 = 0.28 + 0.72 * Math.exp(-born * 1.5);
    const a = q1 + born * 9;
    const w = Math.sqrt(q2);
    const v = (0.7 + 0.6 * q3) * f0;
    const out = 0.006 * w + (0.05 + 0.13 * w) * f0 * age;
    put(n + i, Math.cos(a) * out, 0.232 + v * age - 2.6 * age * age, Math.sin(a) * out, born < 0 || i > m * (0.35 + 0.65 * f0) ? 0 : Math.min(1, age * 14) * (0.0009 + 0.0027 * q4 * q4) * (1 + age));
  }
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} />;
};
