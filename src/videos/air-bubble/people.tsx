import React, { useMemo } from "react";
import * as THREE from "three";
import { Glow, V3 } from "../../lib/three/core";
import { Cyl, RB } from "../../lib/three/diorama";
import { Grip, Model, Mood, Outfit } from "../../lib/three/gltf";
import { C } from "./kit";

type Pose = Record<string, [number, number, number]>;
const SKIN = "#8b7a72";
const COOK_BOXERS: Outfit = { top: "#000", pants: "#a8272f", shoes: "#000", boxers: true, wet: 0.75, skin: SKIN, belly: 0.055 };
const COOK_DRY: Outfit = { ...COOK_BOXERS, wet: 0 };
const HAIR = { Hair_1: "#120d0b", Eyes: "#a9a29b" }; // eyes a little darker, or the wet highlights make them glow

type P = {
  p?: V3; ry?: number; clip?: string; lib?: 1 | 2; t?: number; bonePose?: Pose; aim?: Pose; twist?: Record<string, number>; grip?: { l?: Grip; r?: Grip }; inPlace?: boolean; scale?: number; mood?: Mood;
  attach?: { bone: string; node: React.ReactNode }[];
};
/** The ship's cook: a generic man (CC0 body), not a likeness of a real person. */
export const WORRIED: Mood = { brow: 0.002, worry: 0.009, lids: 0.002 };
export const SHOCKED: Mood = { brow: 0.011, worry: 0.006, lids: 0.0045 };
export const CALM: Mood = { brow: 0.002, worry: 0.002 };
export const Cook: React.FC<P & { dry?: boolean; outfit?: Outfit }> = ({ p, ry, clip = "Idle_Loop", lib = 1, t = 0, bonePose, aim, twist, grip, inPlace, scale, attach, dry, outfit, mood = WORRIED }) => (
  <Model mood={mood} file="man_b.glb" anims={lib === 1 ? "ual/ual1_ue.glb" : "ual/ual2.glb"} clip={clip} t={t} p={p} ry={ry} scale={scale} outfit={outfit ?? (dry ? COOK_DRY : COOK_BOXERS)} tint={HAIR} bonePose={bonePose} aim={aim} twist={twist} grip={grip} inPlace={inPlace} attach={attach} />
);
export const COOK_SKIN = SKIN;

const shellCache = new Map<string, THREE.MeshPhysicalMaterial>();
/** glossy fibreglass with a real opening behind the face port */
const shellMat = (color: string) => {
  const hit = shellCache.get(color);
  if (hit) return hit;
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vS;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvS = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vS;")
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vS.z > 0.05 && pow(vS.x / 0.1, 2.0) + pow((vS.y - 0.022) / 0.08, 2.0) < 1.0) discard;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(0.02, 0.022, 0.025);");
  };
  m.customProgramCacheKey = () => "helmet-shell";
  shellCache.set(color, m);
  return m;
};

// ───────────────────────── commercial diving helmet ─────────────────────────
/** Surface-supplied helmet, origin at the centre of the head, facing +z. `lamp` 0–1. */
export const DiveHelmet: React.FC<{ p?: V3; rot?: V3; s?: number; lamp?: number; color?: string; glass?: number }> = ({ p = [0, 0, 0], rot, s = 1, lamp = 1, color = C.hat, glass = 0.35 }) => {
  const shell = useMemo(() => {
    const g = new THREE.SphereGeometry(0.168, 56, 40);
    const a = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      let [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)];
      if (y < 0) y *= 1.12; // longer towards the neck
      if (z > 0.1) z = 0.1 + (z - 0.1) * 0.55; // flat face
      x *= 0.96;
      a.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const steelM = { color: "#c3cace", metal: 0.95, rough: 0.24 };
  return (
    <group position={p} rotation={rot} scale={s}>
      <mesh geometry={shell} castShadow receiveShadow>
        <primitive object={shellMat(color)} attach="material" />
      </mesh>
      {/* ridge along the top + handle */}
      <mesh rotation={[0, Math.PI / 2, 0]} position={[0, 0.0, -0.01]}>
        <torusGeometry args={[0.17, 0.012, 12, 48, Math.PI * 0.8]} />
        <meshStandardMaterial color={color} roughness={0.35} />
      </mesh>
      {/* face port: steel bezel, bolts, glass */}
      <group position={[0, 0.022, 0.128]} scale={[1, 0.8, 1]}>
        <mesh>
          <torusGeometry args={[0.104, 0.017, 16, 48]} />
          <meshStandardMaterial {...{ color: steelM.color, metalness: steelM.metal, roughness: steelM.rough }} />
        </mesh>
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2 + 0.3;
          return <Cyl key={i} p={[Math.cos(a) * 0.104, Math.sin(a) * 0.104, 0.016]} r={0.0055} h={0.012} rot={[Math.PI / 2, 0, 0]} seg={8} color="#8a9297" metal={0.9} rough={0.3} />;
        })}
        <mesh position={[0, 0, 0.002]} renderOrder={2}>
          <circleGeometry args={[0.1, 48]} />
          <meshPhysicalMaterial color="#0c2228" roughness={0.04} clearcoat={1} clearcoatRoughness={0.02} transparent opacity={glass} depthWrite={false} />
        </mesh>
      </group>
      {/* nose-block knob and regulator */}
      <Cyl p={[0, -0.072, 0.158]} r={0.016} h={0.05} rot={[Math.PI / 2, 0, 0]} color="#22262a" rough={0.5} />
      <Cyl p={[0, -0.118, 0.142]} r={0.052} h={0.052} rot={[Math.PI / 2 - 0.25, 0, 0]} {...steelM} />
      <Cyl p={[0, -0.112, 0.17]} r={0.044} h={0.014} rot={[Math.PI / 2 - 0.25, 0, 0]} color="#15181b" rough={0.45} />
      {[-1, 1].map((k) => (
        <group key={k}>
          {/* exhaust whiskers */}
          <mesh position={[k * 0.062, -0.145, 0.118]} rotation={[0.4, k * 0.8, k * 0.35]}>
            <capsuleGeometry args={[0.021, 0.075, 8, 16]} />
            <meshStandardMaterial color="#17191c" roughness={0.6} />
          </mesh>
          {/* lamps on brackets */}
          <group position={[k * 0.158, 0.122, 0.07]}>
            <RB p={[-k * 0.016, -0.03, -0.02]} s={[0.014, 0.06, 0.03]} r={0.004} color="#2a2e33" metal={0.6} rough={0.4} />
            <Cyl p={[0, 0, 0]} r={0.027} r2={0.034} h={0.095} rot={[Math.PI / 2, 0, 0]} color="#1b1e22" metal={0.5} rough={0.4} />
            <Cyl p={[0, 0, 0.049]} r={0.036} h={0.012} rot={[Math.PI / 2, 0, 0]} {...steelM} />
            <mesh position={[0, 0, 0.0565]}>
              <circleGeometry args={[0.029, 28]} />
              <meshStandardMaterial color="#eaf8ff" emissive="#dff5ff" emissiveIntensity={6 * lamp + 0.05} />
            </mesh>
            {lamp > 0.02 ? <Glow position={[0, 0, 0.1]} size={0.34} color={C.lamp} opacity={0.55 * lamp} fog={false} /> : null}
          </group>
        </group>
      ))}
      {/* side block with valves + gas hose */}
      <Cyl p={[-0.172, -0.02, 0.03]} r={0.02} h={0.1} rot={[0, 0, 0.15]} {...steelM} />
      <Cyl p={[-0.196, 0.0, 0.05]} r={0.017} h={0.03} rot={[0, 0, Math.PI / 2]} color="#c22b22" rough={0.5} />
      <Cyl p={[-0.194, -0.052, 0.045]} r={0.015} h={0.028} rot={[0, 0, Math.PI / 2]} color="#1f5fae" rough={0.5} />
      <mesh position={[-0.105, -0.085, 0.115]} rotation={[0.3, 0.6, 0.9]}>
        <torusGeometry args={[0.07, 0.011, 10, 24, 2.2]} />
        <meshStandardMaterial color="#cfd6da" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* neck ring */}
      <mesh position={[0, -0.172, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.112, 0.02, 14, 48]} />
        <meshStandardMaterial color={steelM.color} metalness={0.9} roughness={0.3} />
      </mesh>
      <Cyl p={[0, -0.215, 0]} r={0.13} r2={0.106} h={0.08} color="#101316" rough={0.85} />
    </group>
  );
};

const Harness: React.FC = () => (
  <group>
    {/* bailout bottle on the back */}
    <mesh position={[0, 0.02, -0.21]} castShadow>
      <capsuleGeometry args={[0.078, 0.36, 12, 28]} />
      <meshStandardMaterial color="#d9b51c" roughness={0.4} />
    </mesh>
    <Cyl p={[0, -0.2, -0.21]} r={0.03} h={0.08} color="#b9c0c5" metal={0.9} rough={0.3} />
    {[-0.08, 0.1].map((y) => (
      <mesh key={y} position={[0, y, -0.21]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.082, 0.009, 8, 32]} />
        <meshStandardMaterial color="#1b1e22" roughness={0.7} />
      </mesh>
    ))}
    {[-1, 1].map((k) => (
      <group key={k}>
        <RB p={[k * 0.105, 0.03, 0.128]} s={[0.05, 0.4, 0.014]} r={0.006} rot={[-0.12, 0, k * 0.08]} color="#c23a1d" rough={0.8} />
        <RB p={[k * 0.105, 0.2, 0.0]} s={[0.05, 0.02, 0.26]} r={0.008} color="#c23a1d" rough={0.8} />
      </group>
    ))}
    <RB p={[0, 0.02, 0.148]} s={[0.26, 0.04, 0.014]} r={0.006} color="#c23a1d" rough={0.8} />
    <mesh position={[0, 0.02, 0.16]}>
      <torusGeometry args={[0.022, 0.005, 8, 24]} />
      <meshStandardMaterial color="#d5dbdf" metalness={0.95} roughness={0.2} />
    </mesh>
  </group>
);

const SUIT: Outfit = { top: "#20262d", pants: "#20262d", shoes: "#0e1013", sleeves: 1.4, gloves: "#1f6fb5", wet: 0.25, neckY: 1.56 };
/** Commercial diver. `helmet={false}` shows the face (after training: the cook himself, skin/hair as Cook). */
export const Diver: React.FC<P & { helmet?: boolean; lamp?: number; cook?: boolean; glass?: number; helmetNode?: React.ReactNode }> = ({ p, ry, clip = "Swim_Fwd_Loop", lib = 1, t = 0, bonePose, aim, twist, grip, inPlace = true, helmet = true, lamp = 1, cook = false, glass = 0.35, attach = [], mood }) => (
  <Model
    mood={mood}
    file={cook ? "man_b.glb" : "man_c.glb"}
    anims={lib === 1 ? "ual/ual1_ue.glb" : "ual/ual2.glb"}
    clip={clip}
    t={t}
    p={p}
    ry={ry}
    outfit={cook ? SUIT_COOK : SUIT}
    tint={cook ? HAIR : HAIR2}
    bonePose={bonePose}
    aim={aim}
    twist={twist}
    grip={grip}
    inPlace={inPlace}
    attach={[...(helmet ? [{ bone: "Head", node: <DiveHelmet p={[0, 0.095, 0.02]} s={1.06} lamp={lamp} glass={glass} /> }] : []), { bone: "spine_03", node: <Harness /> }, ...attach]}
  />
);
const SUIT_COOK: Outfit = { ...SUIT, skin: SKIN };
const HAIR2 = { Hair_1: "#3b2a1e" };
export { HAIR as COOK_HAIR };
