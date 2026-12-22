import React, { useMemo } from "react";
import { staticFile } from "remotion";
import { createPortal, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { GLTF, GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import type { V3 } from "./core";

/**
 * glTF/GLB models in Remotion: loads once per file (render waits via delayRender), clones per
 * instance (skinned meshes need SkeletonUtils.clone), and poses animations from the frame —
 * `mixer.setTime(t)` every render, so parallel render tabs agree and frames are deterministic.
 * Files live in public/models/ (CC0 sources listed in public/models/CREDITS.md).
 */
// r3f's useLoader suspends; @remotion/three's ThreeCanvas wraps its children in Suspense +
// delayRender, so the frame is only captured once the model is in the scene (a manual
// useState/delayRender loader resolved after the canvas had already drawn → empty frames).
export const useGltf = (file: string) => useLoader(GLTFLoader, staticFile(`models/${file}`)) as GLTF;

type ModelProps = {
  /** facial expression; pass a constant object, not a new one every frame */
  mood?: Mood;
  file: string;
  /** take animation clips from another file with the same skeleton (e.g. an animation library) */
  anims?: string;
  /** animation clip name (or index); omit for a static model */
  clip?: string | number;
  /** seconds into the clip (loops) */
  t?: number;
  p?: V3;
  ry?: number;
  scale?: number;
  /** recolour materials whose name contains a key, e.g. { Hair: "#3a2a1a" } */
  tint?: Record<string, string>;
  /** paint clothes onto a base body (bind-pose regions): top, pants, shoes */
  outfit?: Outfit;
  shadows?: boolean;
  /** hang something on a bone so it follows the animation, e.g. a mask on "Head" (bone space, metres); a list for several */
  attach?: { bone: string; node: React.ReactNode } | { bone: string; node: React.ReactNode }[];
  /** drop the root motion of "_RM" clips (e.g. ClimbUp_1m_RM loops on the spot; move the model with `p` instead) */
  inPlace?: boolean;
  /** extra bone rotations (radians, applied on top of the clip), e.g. { upperarm_l: [0, 0, 1.2] } for arms swept back */
  bonePose?: Record<string, [number, number, number]>;
  /** point bones along a direction in model space (+Z = facing, +Y = up), e.g. arms swept back for a "Naruto run":
   * { upperarm_l: [0.3, -0.5, -1], lowerarm_l: [0.3, -0.5, -1] } — applied in this order, after the clip */
  aim?: Record<string, [number, number, number]>;
  /** one material for the whole body (x-ray, hologram); create it with useMemo */
  material?: THREE.Material;
  /** radians each bone is rolled about its own length, after `aim` (forearm/hand roll) */
  twist?: Record<string, number>;
  /** finger grip towards the real palm, after `aim`: k = curl per finger (index…pinky) 0 flat … 1 fist, thumb 0…1 */
  grip?: { l?: Grip; r?: Grip };
};

export type Outfit = {
  top: string;
  pants: string;
  shoes: string;
  sleeves?: number;
  /** a loose knit top: the torso is pulled onto a smooth sweater shape (no anatomy under the fabric); "female" | "male" body */
  loose?: "female" | "male";
  /** bare skin with only boxer shorts painted on (colour = pants); top and shoes are ignored */
  boxers?: boolean;
  /** glove colour from the wrist outwards (needs sleeves ≥ 0.7) */
  gloves?: string;
  /** where the top ends at the neck (metres, default 1.45) */
  neckY?: number;
  /** multiply the skin texture (outside cloth) with this colour, e.g. "#7a5a48" for darker skin */
  skin?: string;
  /** soft belly in metres (the base body is a superhero, most people are not) */
  belly?: number;
  /** wet look: lower roughness of skin and cloth (0–1) */
  wet?: number;
};

/** sweater per body (bind pose, metres): envelope rows [y, half-width, front z, back z] from the hips up to the chest,
 *  where it fades out towards the neck (fadeY) and the arms (fadeX), and where the knit ends at the neck (neck) */
type SweaterBody = { rows: [number, number, number, number][]; fadeY: [number, number]; fadeX: [number, number]; neck: [number, number] };
const SWEATER: Record<"female" | "male", SweaterBody> = {
  female: {
    rows: [
      [0.97, 0.19, 0.105, -0.165],
      [1.08, 0.16, 0.125, -0.115],
      [1.2, 0.155, 0.145, -0.115],
      [1.3, 0.16, 0.152, -0.135],
      [1.4, 0.17, 0.11, -0.14],
    ],
    fadeY: [1.36, 1.46],
    fadeX: [0.15, 0.2],
    neck: [1.43, 1.47],
  },
  male: {
    rows: [
      [0.97, 0.175, 0.105, -0.155],
      [1.1, 0.165, 0.12, -0.11],
      [1.25, 0.19, 0.128, -0.15],
      [1.35, 0.212, 0.126, -0.167],
      [1.45, 0.215, 0.085, -0.162],
    ],
    fadeY: [1.42, 1.53],
    fadeX: [0.17, 0.23],
    neck: [1.51, 1.55],
  },
};
const sweaterGlsl = (sw: SweaterBody) => {
  const rows = sw.rows;
  const f = (v: number) => v.toFixed(3);
  const pick = (k: number) =>
    rows
      .slice(1)
      .map((r, i) => `if (y <= ${f(r[0])}) return mix(${f(rows[i][k])}, ${f(r[k])}, smoothstep(${f(rows[i][0])}, ${f(r[0])}, y));`)
      .join("\n  ") + `\n  return ${f(rows[rows.length - 1][k])};`;
  return `
float swA(float y){ ${pick(1)} }
float swF(float y){ ${pick(2)} }
float swB(float y){ ${pick(3)} }
// weight of the sweater at a bind-pose point: torso between hips and shoulders, fading out towards neck, arms and legs
float swW(vec3 p){
  return smoothstep(0.93, 1.0, p.y) * (1.0 - smoothstep(${f(sw.fadeY[0])}, ${f(sw.fadeY[1])}, p.y)) * (1.0 - smoothstep(${f(sw.fadeX[0])}, ${f(sw.fadeX[1])}, abs(p.x)));
}
vec3 swPos(vec3 p){
  float a = swA(p.y), f = swF(p.y), b = swB(p.y);
  float zc = 0.5 * (f + b);
  float hz = 0.5 * (f - b);
  float th = atan(p.z - zc, p.x / a * hz);
  return vec3(a * cos(th), p.y, zc + hz * sin(th));
}
vec3 swNormal(vec3 p){
  float a = swA(p.y), f = swF(p.y), b = swB(p.y);
  float zc = 0.5 * (f + b);
  float hz = 0.5 * (f - b);
  float th = atan(p.z - zc, p.x / a * hz);
  return normalize(vec3(cos(th) / a, 0.0, sin(th) / hz));
}`;
};

/** Clothes on the Quaternius base bodies: colours chosen per fragment from the bind-pose position
 * (before skinning), so they stick to the body while it animates. Heights in metres. */
const dress = (mat: THREE.Material, o: Outfit) => {
  const m = (mat as THREE.MeshStandardMaterial).clone();
  m.normalScale = new THREE.Vector2(0.35, 0.35); // soften the muscle detail under the "fabric"
  const u = { uTop: { value: new THREE.Color(o.top) }, uPants: { value: new THREE.Color(o.pants) }, uShoes: { value: new THREE.Color(o.shoes) }, uSleeve: { value: o.sleeves ?? 0.7 }, uGlove: { value: new THREE.Color(o.gloves ?? o.top) }, uWet: { value: o.wet ?? 0 }, uSkin: { value: new THREE.Color(o.skin ?? "#ffffff") } };
  const neck = o.loose ? SWEATER[o.loose].neck : o.neckY ? [o.neckY - 0.01, o.neckY + 0.01] : [1.43, 1.47];
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBind;" + (o.loose ? sweaterGlsl(SWEATER[o.loose]) : "")).replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = position;" + (o.loose ? "\ntransformed = mix(transformed, swPos(position), swW(position));" : ""));
    if (o.loose) sh.vertexShader = sh.vertexShader.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, swNormal(position), swW(position)));");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBind;\nuniform vec3 uTop; uniform vec3 uPants; uniform vec3 uShoes; uniform float uSleeve; uniform vec3 uGlove; uniform float uWet; uniform vec3 uSkin;\nfloat cloth;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float shoe = 1.0 - smoothstep(0.085, 0.11, vBind.y);
        float pants = (1.0 - smoothstep(0.97, 1.0, vBind.y)) * (1.0 - shoe);
        float torso = smoothstep(0.97, 1.0, vBind.y) * (1.0 - smoothstep(${neck[0].toFixed(3)}, ${neck[1].toFixed(3)}, vBind.y)) * (1.0 - smoothstep(uSleeve - 0.02, uSleeve, abs(vBind.x)));
        // T-pose arms lie sideways around shoulder height: sleeves from the shoulder out to uSleeve
        float arm = smoothstep(0.16, 0.2, abs(vBind.x)) * (1.0 - smoothstep(uSleeve - 0.02, uSleeve, abs(vBind.x))) * smoothstep(1.28, 1.32, vBind.y) * (1.0 - smoothstep(1.56, 1.6, vBind.y));
        float top = max(torso, arm);
        ${o.boxers ? "shoe = 0.0; top = 0.0; pants = (1.0 - smoothstep(1.0, 1.008, vBind.y)) * smoothstep(0.655, 0.662, vBind.y) * (1.0 - smoothstep(0.3, 0.32, abs(vBind.x)));" : ""}
        cloth = clamp(shoe + pants + top, 0.0, 1.0);
        float weave = 0.92 + 0.08 * sin(vBind.y * 900.0) * sin(vBind.x * 900.0);
        diffuseColor.rgb = mix(diffuseColor.rgb * uSkin, diffuseColor.rgb, cloth);
        diffuseColor.rgb = mix(diffuseColor.rgb, uShoes, shoe);
        diffuseColor.rgb = mix(diffuseColor.rgb, uPants * weave, pants);
        diffuseColor.rgb = mix(diffuseColor.rgb, uTop * weave, top);
        ${o.gloves ? "diffuseColor.rgb = mix(diffuseColor.rgb, uGlove, smoothstep(0.655, 0.66, abs(vBind.x)) * smoothstep(1.2, 1.25, vBind.y));" : ""}`,
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, cloth);\nroughnessFactor = mix(roughnessFactor, 0.28, uWet);");
  };
  if (o.belly || o.boxers) {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      prev.call(m, sh, r);
      sh.vertexShader = sh.vertexShader.replace(
        "vBind = position;",
        `vBind = position;
        ${o.belly ? `{ float by = exp(-pow((position.y - 1.1) / 0.11, 2.0)) * smoothstep(0.0, 0.05, position.z) * (1.0 - smoothstep(0.1, 0.2, abs(position.x))); transformed.z += ${(o.belly ?? 0).toFixed(3)} * by; }` : ""}
        ${o.boxers ? `{ float bx = smoothstep(0.65, 0.67, position.y) * (1.0 - smoothstep(0.99, 1.012, position.y)) * (1.0 - smoothstep(0.3, 0.32, abs(position.x)));
          transformed += normal * bx * (0.008 + 0.014 * (1.0 - smoothstep(0.68, 0.95, position.y)));
          float fr = bx * smoothstep(0.0, 0.04, position.z) * (1.0 - smoothstep(0.07, 0.13, abs(position.x))) * smoothstep(0.76, 0.82, position.y);
          transformed.z = mix(transformed.z, 0.125, fr); }` : ""}`,
      );
    };
  }
  if (o.loose) m.normalScale = new THREE.Vector2(0.12, 0.12); // knit, not muscles
  m.customProgramCacheKey = () => `dress-${o.top}-${o.pants}-${o.shoes}-${o.sleeves}-${o.loose ?? ""}-${o.boxers ? 1 : 0}-${o.gloves ?? ""}-${o.wet ?? 0}-${o.skin ?? ""}-${o.belly ?? 0}-${o.neckY ?? 0}`;
  return m;
};

export type Grip = { k: number | [number, number, number, number]; thumb?: number; spread?: number };
const FINGER = ["index", "middle", "ring", "pinky"] as const;
/** Everything below works on world matrices with the root parked at the origin. */
const turnWorld = (b: THREE.Object3D, axis: THREE.Vector3, ang: number) => {
  const q = new THREE.Quaternion().setFromAxisAngle(axis, ang).multiply(b.getWorldQuaternion(new THREE.Quaternion()));
  b.quaternion.copy(b.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
  b.updateMatrixWorld(true);
};
const wpos = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3());
const applyGrip = (root: THREE.Object3D, side: "l" | "r", g: Grip) => {
  const get = (n: string) => root.getObjectByName(`${n}_${side}`);
  const hand = get("hand");
  const i1 = get("index_01");
  const p1 = get("pinky_01");
  if (!hand || !i1 || !p1) return;
  const h = wpos(hand);
  const across = wpos(p1).sub(wpos(i1)).normalize(); // index → pinky
  const fwd = wpos(i1).add(wpos(p1)).multiplyScalar(0.5).sub(h).normalize();
  const palm = new THREE.Vector3().crossVectors(fwd, across).multiplyScalar(side === "l" ? -1 : 1).normalize();
  const axis = new THREE.Vector3().crossVectors(fwd, palm).normalize();
  const ks = Array.isArray(g.k) ? g.k : [g.k, g.k, g.k, g.k];
  FINGER.forEach((n, i) => {
    [1.2, 1.5, 0.95].forEach((a, j) => {
      const b = get(`${n}_0${j + 1}`);
      if (b) turnWorld(b, axis, a * ks[i]);
    });
  });
  const th = g.thumb ?? 0;
  if (th) {
    const t1 = get("thumb_01");
    const t2 = get("thumb_02");
    const t3 = get("thumb_03");
    if (t1 && t2 && t3) {
      const to = palm.clone().multiplyScalar(1).addScaledVector(across, 0.7).normalize();
      for (const [b, c, a] of [[t1, t2, 0.55], [t2, t3, 0.45], [t3, t3, 0.6]] as const) {
        const d = b === c ? wpos(t3).sub(wpos(t2)) : wpos(c).sub(wpos(b));
        turnWorld(b, new THREE.Vector3().crossVectors(d.normalize(), to).normalize(), a * th);
      }
    }
  }
};
/** Facial expression, in metres: `brow` lifts the eyebrows, `worry` lifts their inner ends more, `lids` opens the eyes wider. */
export type Mood = { brow?: number; worry?: number; lids?: number };
const moodCache = new Map<string, THREE.BufferGeometry>();
const moodGeometry = (geo: THREE.BufferGeometry, part: "brows" | "body", eyes: THREE.BufferGeometry, m: Mood) => {
  const key = `${geo.uuid}-${m.brow ?? 0}-${m.worry ?? 0}-${m.lids ?? 0}`;
  const hit = moodCache.get(key);
  if (hit) return hit;
  const e = eyes.attributes.position;
  const b = { x: 0, y: 0, z: -1e9, n: 0, y0: 1e9, y1: -1e9 };
  for (let i = 0; i < e.count; i++) {
    b.y += e.getY(i);
    b.z = Math.max(b.z, e.getZ(i));
    b.x += Math.abs(e.getX(i));
    b.y0 = Math.min(b.y0, e.getY(i));
    b.y1 = Math.max(b.y1, e.getY(i));
    b.n++;
  }
  const ex = b.x / b.n;
  const ey = (b.y0 + b.y1) / 2;
  const r = (b.y1 - b.y0) / 2;
  const g = geo.clone();
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = Math.abs(pos.getX(i));
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (z < b.z - 0.06 || Math.abs(y - ey) > 0.08 || x > 0.09) continue;
    const inner = Math.max(0, 1 - x / (ex * 1.9));
    const lift = (m.brow ?? 0) + (m.worry ?? 0) * inner;
    if (part === "brows") pos.setY(i, y + lift);
    else {
      // brow ridge follows the eyebrows, the upper lid opens, the lower lid drops a little
      const ridge = Math.exp(-Math.pow((y - ey - r * 2.1) / (r * 1.1), 2)) * Math.exp(-Math.pow(Math.max(0, x - ex * 1.5) / 0.02, 2));
      const nearX = Math.exp(-Math.pow((x - ex) / (r * 1.15), 4));
      const dy = (y - ey) / r;
      const upper = dy > 0.1 ? Math.exp(-Math.pow((dy - 0.55) / 0.5, 2)) : 0;
      const lower = dy < -0.1 ? -0.35 * Math.exp(-Math.pow((dy + 0.55) / 0.45, 2)) : 0;
      pos.setY(i, y + lift * 0.8 * ridge + (m.lids ?? 0) * nearX * (upper + lower));
    }
  }
  g.computeVertexNormals();
  moodCache.set(key, g);
  return g;
};
export const Model: React.FC<ModelProps> = ({ mood, file, anims, clip, t = 0, p = [0, 0, 0], ry = 0, scale = 1, tint, outfit, shadows = true, attach, inPlace = false, bonePose, aim, twist, grip, material }) => {
  const gltf = useGltf(file);
  const lib = useGltf(anims ?? file);
  const inst = useMemo(() => {
    if (!gltf || !lib) return null;
    const root = SkeletonUtils.clone(gltf.scene) as THREE.Object3D;
    if (mood) {
      const eyes = root.getObjectByName("Eyes") as THREE.Mesh | undefined;
      if (eyes?.geometry)
        root.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.name === "Eyebrows") m.geometry = moodGeometry(m.geometry, "brows", eyes.geometry, mood);
          else if (m.isMesh && /superhero/i.test(m.name)) m.geometry = moodGeometry(m.geometry, "body", eyes.geometry, mood);
        });
    }
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = shadows;
        m.receiveShadow = true;
        m.frustumCulled = false; // skinned meshes move outside their bind-pose bounds
        if (outfit && !Array.isArray(m.material) && /superhero|body|regular|teen/i.test(m.material.name)) m.material = dress(m.material, outfit);
        if (tint) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          m.material = mats.map((mat) => {
            const key = Object.keys(tint).find((k) => mat.name.toLowerCase().includes(k.toLowerCase()));
            if (!key) return mat;
            const c = (mat as THREE.MeshStandardMaterial).clone();
            c.color = new THREE.Color(tint[key]);
            if (/eye/i.test(key) && !/brow/i.test(key)) {
              c.roughness = 0.6; // glossy eyes light up like lamps under a close light
              c.envMapIntensity = 0.3;
            }
            return c;
          }) as unknown as THREE.Material;
          if ((m.material as unknown as THREE.Material[]).length === 1) m.material = (m.material as unknown as THREE.Material[])[0];
        }
        if (material) {
          m.material = material;
          m.castShadow = false;
        }
      }
    });
    const mixer = new THREE.AnimationMixer(root);
    let action: THREE.AnimationAction | null = null;
    const clips = lib.animations;
    if (clip !== undefined && clips.length) {
      const want = String(clip).toLowerCase();
      const c = typeof clip === "number" ? clips[clip] : clips.find((a) => a.name.toLowerCase().split("|").pop() === want) ?? clips.find((a) => a.name.toLowerCase().includes(want)) ?? clips[0];
      action = mixer.clipAction(c);
      action.play();
    }
    return { root, mixer, action };
  }, [gltf, lib, clip, tint, outfit, shadows, material, mood]);
  if (!inst) return null;
  if (inst.action) inst.mixer.setTime(t % inst.action.getClip().duration);
  if (inPlace) inst.root.getObjectByName("root")?.position.set(0, 0, 0);
  // The mixer only writes bones whose clip value changed since the last call, so with a still `t` our extra rotations
  // would pile up on every re-render: put back the clip pose first.
  const gripped = (["l", "r"] as const).flatMap((sd) => (grip?.[sd] ? [...FINGER, "thumb"].flatMap((n) => [1, 2, 3].map((j) => `${n}_0${j}_${sd}`)) : []));
  const touched = [...new Set([...Object.keys(bonePose ?? {}), ...Object.keys(aim ?? {}), ...Object.keys(twist ?? {}), ...gripped])].map((n) => inst.root.getObjectByName(n)).filter(Boolean) as THREE.Object3D[];
  for (const b of touched) {
    const { q0, q1 } = b.userData as { q0?: THREE.Quaternion; q1?: THREE.Quaternion };
    if (q0 && q1 && b.quaternion.equals(q1)) b.quaternion.copy(q0);
    b.userData.q0 = b.quaternion.clone();
  }
  if (bonePose)
    for (const [name, [x, y, z]] of Object.entries(bonePose)) {
      const b = inst.root.getObjectByName(name);
      if (b) {
        b.rotation.x += x;
        b.rotation.y += y;
        b.rotation.z += z;
      }
    }
  if (aim || twist || grip) {
    // work in model space: park the root at the origin, aim, then put it back (r3f only re-applies changed props)
    const r = inst.root;
    const sp = r.position.clone();
    const sq = r.quaternion.clone();
    const ss = r.scale.clone();
    r.position.set(0, 0, 0);
    r.quaternion.identity();
    r.scale.set(1, 1, 1);
    r.updateMatrixWorld(true);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (const [name, d] of Object.entries(aim ?? {})) {
      const bone = r.getObjectByName(name);
      const child = bone?.children.find((c) => (c as THREE.Bone).isBone);
      if (!bone || !bone.parent) continue;
      bone.getWorldPosition(a);
      if (child) child.getWorldPosition(b);
      // end bones (the head) point the way their parent points
      else b.copy(a).multiplyScalar(2).sub(bone.parent.getWorldPosition(new THREE.Vector3()));
      const cur = b.sub(a).normalize();
      const want = new THREE.Vector3(...d).normalize();
      const turn = new THREE.Quaternion().setFromUnitVectors(cur, want);
      const world = turn.multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
      bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
      bone.updateMatrixWorld(true);
      if (twist?.[name]) turnWorld(bone, want, twist[name]);
    }
    for (const [name, ang] of Object.entries(twist ?? {})) {
      if (aim?.[name]) continue;
      const bone = r.getObjectByName(name);
      const child = bone?.children.find((c) => (c as THREE.Bone).isBone);
      if (bone?.parent) turnWorld(bone, (child ? wpos(child).sub(wpos(bone)) : wpos(bone).sub(wpos(bone.parent))).normalize(), ang);
    }
    if (grip?.l) applyGrip(r, "l", grip.l);
    if (grip?.r) applyGrip(r, "r", grip.r);
    r.position.copy(sp);
    r.quaternion.copy(sq);
    r.scale.copy(ss);
    r.updateMatrixWorld(true);
  }
  for (const b of touched) b.userData.q1 = b.quaternion.clone();
  const attached = (attach ? (Array.isArray(attach) ? attach : [attach]) : []).map((a) => ({ a, bone: inst.root.getObjectByName(a.bone) }));
  return (
    <>
      <primitive object={inst.root} position={p} rotation={[0, ry, 0]} scale={scale} />
      {/* keyed by the bone: when the clip changes the rig is re-cloned, and the portal must move to the new bone */}
      {attached.map(({ a, bone }, i) => (bone ? <React.Fragment key={`${bone.uuid}${i}`}>{createPortal(a.node, bone)}</React.Fragment> : null))}
    </>
  );
};

