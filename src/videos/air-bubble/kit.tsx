import React, { useMemo } from "react";
import { AbsoluteFill, useVideoConfig, cancelRender } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { ShaderPass } from "postprocessing";
import { Bloom, DepthOfField, EffectComposer, N8AO, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { Cam, CameraRig, Glow, V3 } from "../../lib/three/core";
import { Env } from "../../lib/three/diorama";
import { seeded } from "../../lib/timing";

/** Look of the reel: black-teal ocean, one warm light (the living man), yellow for the divers. */
export const C = {
  deep: "#021016",
  sea: "#0a3a45",
  seaLight: "#2f8f97",
  warm: "#ffb15e",
  lamp: "#d8f3ff",
  hat: "#f5b301",
  danger: "#ff4334",
  ok: "#62f0a4",
  cyan: "#6fe9ff",
} as const;

export const NOISE = `
float h31(vec3 p){ p = fract(p * 0.3183099 + vec3(0.1, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*vn(p); p = p*2.03 + 7.1; a *= 0.5; } return s; }
`;

// ───────────────────────── canvas ─────────────────────────
export type SeaCanvasProps = {
  cam: Cam;
  bg?: string;
  /** exponential fog density (0 = none) */
  fog?: number;
  fogColor?: string;
  env?: number;
  ao?: number;
  aoR?: number;
  bloom?: number;
  vignette?: number;
  /** depth of field: focus distance in metres from the camera, blur strength 0–6 */
  dof?: { at: number; range: number; k: number };
  near?: number;
  far?: number;
  exposure?: number;
  /** canvas height in px (default: the whole frame) — for split screens */
  h?: number;
  children: React.ReactNode;
};
/** One invalid pixel (NaN) is spread by the bloom over the whole picture and makes it black. The software GPU on
 *  Playground produces such pixels now and then: replace them by their valid neighbours before the bloom. */
const Sanitize: React.FC = () => {
  const pass = useMemo(
    () =>
      new ShaderPass(
        new THREE.ShaderMaterial({
          uniforms: { inputBuffer: { value: null } },
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          vertexShader: "varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }",
          fragmentShader: `uniform highp sampler2D inputBuffer; varying vec2 vUv;
            bool ok(vec4 c){ return !(any(isnan(c)) || any(isinf(c))) && all(lessThan(abs(c), vec4(60000.0))); }
            void main(){
              ivec2 p = ivec2(gl_FragCoord.xy), m = textureSize(inputBuffer, 0) - 1;
              vec4 c = texelFetch(inputBuffer, p, 0);
              if (!ok(c)) {
                vec4 s = vec4(0.0); float n = 0.0;
                for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
                  vec4 q = texelFetch(inputBuffer, clamp(p + ivec2(x, y), ivec2(0), m), 0);
                  if (ok(q)) { s += q; n += 1.0; }
                }
                c = n > 0.0 ? s / n : vec4(0.0, 0.0, 0.0, 1.0);
              }
              gl_FragColor = c;
            }`,
        }),
        "inputBuffer",
      ),
    [],
  );
  return <primitive object={pass} />;
};
/** A lost WebGL context leaves black frames without any error: stop the render instead, so it can be repeated. */
const failOnContextLoss = (s: { gl: THREE.WebGLRenderer }) =>
  s.gl.domElement.addEventListener("webglcontextlost", () => {
    if (s.gl.domElement.isConnected) cancelRender(new Error("WebGL context lost"));
  });
export const SeaCanvas: React.FC<SeaCanvasProps> = ({ cam, bg = C.deep, fog = 0, fogColor, env = 0, ao = 1.4, aoR = 0.4, bloom = 0.7, vignette = 0.45, dof, near = 0.05, far = 400, h, children }) => {
  const { width, height: full } = useVideoConfig();
  const height = h ?? full;
  const fx: React.ReactElement[] = [];
  if (ao > 0) fx.push(<N8AO key="ao" aoRadius={aoR} intensity={ao} distanceFalloff={0.6} />);
  fx.push(<Sanitize key="san" />);
  if (dof) fx.push(<DepthOfField key="dof" worldFocusDistance={dof.at} worldFocusRange={dof.range} bokehScale={dof.k} />);
  fx.push(<Bloom key="bl" luminanceThreshold={0.85} luminanceSmoothing={0.3} intensity={bloom} mipmapBlur />);
  fx.push(<ToneMapping key="tm" mode={ToneMappingMode.ACES_FILMIC} />);
  fx.push(<Vignette key="vg" offset={0.3} darkness={vignette} />);
  return (
    <AbsoluteFill style={{ background: bg }}>
      <ThreeCanvas onCreated={failOnContextLoss} width={width} height={height} shadows camera={{ fov: 40, near, far }} gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}>
        <CameraRig cam={cam} />
        <color attach="background" args={[bg]} />
        {fog > 0 ? <fogExp2 attach="fog" args={[fogColor ?? bg, fog]} /> : null}
        {env > 0 ? <Env intensity={env} /> : null}
        {children}
        <EffectComposer multisampling={4}>{fx}</EffectComposer>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

/** Hand-held camera drift: slow, tiny, deterministic. */
export const drift = (cam: Cam, t: number, k = 1): Cam => ({
  ...cam,
  pos: [cam.pos[0] + 0.02 * k * Math.sin(t * 0.9), cam.pos[1] + 0.016 * k * Math.sin(t * 1.15 + 1), cam.pos[2] + 0.012 * k * Math.sin(t * 0.7 + 2)],
  look: [cam.look[0] + 0.012 * k * Math.sin(t * 1.0 + 3), cam.look[1] + 0.012 * k * Math.sin(t * 0.8 + 4), cam.look[2]],
  roll: (cam.roll ?? 0) + 0.006 * k * Math.sin(t * 0.6),
});

// ───────────────────────── painted steel with rust, streaks and growth ─────────────────────────
type SteelProps = {
  color?: string;
  rust?: number;
  algae?: number;
  rough?: number;
  metal?: number;
  /** world-ish size of the pattern (1 = metres) */
  scale?: number;
  emissive?: string;
  ei?: number;
  vertexColors?: boolean;
  side?: THREE.Side;
  seed?: number;
  wet?: number;
  /** ship paint scheme: red bottom, white boot-top, navy sides, orange rail (needs the aTop attribute) */
  hull?: boolean;
};
const steelCache = new Map<string, THREE.MeshStandardMaterial>();
export const steel = ({ color = "#8b959c", rust = 0.4, algae = 0, rough = 0.55, metal = 0.25, scale = 1, emissive = "#000", ei = 0, vertexColors = false, side = THREE.FrontSide, seed = 0, wet = 0, hull = false }: SteelProps) => {
  const key = JSON.stringify([color, rust, algae, rough, metal, scale, emissive, ei, vertexColors, side, seed, wet, hull]);
  const hit = steelCache.get(key);
  if (hit) return hit;
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: ei, vertexColors, side });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vLoc; varying vec3 vLocN; ${hull ? "attribute float aTop; varying float vTop;" : ""}`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvLoc = position; vLocN = normal; ${hull ? "vTop = aTop;" : ""}`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vLoc; varying vec3 vLocN; ${hull ? "varying float vTop;" : ""}\n${NOISE}\nfloat gRust;`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          ${hull ? `float aa = fwidth(vLoc.y) + 0.002;
          vec3 pc = mix(vec3(0.36, 0.035, 0.022), vec3(0.78, 0.75, 0.66), smoothstep(0.02 - aa, 0.02 + aa, vLoc.y));
          pc = mix(pc, vec3(0.012, 0.026, 0.045), smoothstep(0.2 - aa, 0.2 + aa, vLoc.y));
          pc = mix(vec3(0.7, 0.15, 0.03), pc, smoothstep(0.24 - aa, 0.24 + aa, vTop));
          diffuseColor.rgb = pc;` : ""}
          vec3 q = vLoc * ${scale.toFixed(3)} + ${seed.toFixed(2)};
          float big = fbm(q * 0.9);
          float fine = fbm(q * 5.5 + 3.0);
          // streaks run down the plate
          float streak = fbm(vec3(q.x * 5.0, q.y * 0.35, q.z * 5.0));
          float r = smoothstep(1.02 - 0.62 * ${rust.toFixed(3)}, 1.16 - 0.62 * ${rust.toFixed(3)}, big * 0.62 + fine * 0.42 + streak * 0.42);
          gRust = r;
          vec3 rustC = mix(vec3(0.16, 0.055, 0.022), vec3(0.42, 0.16, 0.05), fine);
          diffuseColor.rgb *= 0.78 + 0.34 * fine;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.6, 0.5), 0.55 * smoothstep(0.45, 0.75, streak) * ${Math.min(1, rust * 1.6).toFixed(3)});
          diffuseColor.rgb = mix(diffuseColor.rgb, rustC, r * 0.92);
          float al = ${algae.toFixed(3)} * smoothstep(0.42, 0.68, fbm(q * 2.1 + 11.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.03, 0.06, 0.035), vec3(0.12, 0.15, 0.07), fine), al);
          gRust = max(gRust, al);
        }`,
      )
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, gRust);\nroughnessFactor = mix(roughnessFactor, 0.16, ${wet.toFixed(2)});`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - gRust;");
  };
  m.customProgramCacheKey = () => key;
  steelCache.set(key, m);
  return m;
};

// ───────────────────────── light beams and silt ─────────────────────────
/** Volumetric lamp cone from `p` towards `to`. */
export const Beam: React.FC<{ p: V3; to: V3; len?: number; r?: number; color?: string; o?: number; t?: number }> = ({ p, to, len = 5, r = 1.1, color = C.lamp, o = 0.5, t = 0 }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uC: { value: new THREE.Color(color) }, uO: { value: o }, uT: { value: 0 } },
        vertexShader: `varying float vV; varying vec3 vN; varying vec3 vE; varying vec3 vW;
          void main(){ vV = uv.y; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `${NOISE} varying float vV; varying vec3 vN; varying vec3 vE; varying vec3 vW; uniform vec3 uC; uniform float uO; uniform float uT;
          void main(){
            float edge = pow(max(abs(dot(normalize(vN), normalize(vE))), 0.0001), 2.2);
            float along = pow(clamp(vV, 0.0, 1.0), 1.7);
            float n = 0.55 + 0.9 * fbm(vW * 2.4 + vec3(uT * 0.12, -uT * 0.08, uT * 0.05));
            float a = uO * edge * along * n;
            gl_FragColor = vec4(uC * a, a);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  mat.uniforms.uC.value.set(color);
  mat.uniforms.uO.value = o;
  mat.uniforms.uT.value = t;
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.05, r, len, 48, 1, true); // top (uv.y = 1) = lamp
    g.translate(0, -len / 2, 0);
    return g;
  }, [r, len]);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const d = new THREE.Vector3(to[0] - p[0], to[1] - p[1], to[2] - p[2]).normalize();
  q.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
  return <mesh geometry={geo} material={mat} position={p} quaternion={q} renderOrder={6} />;
};

/** Spot light aimed at a point (frame-driven target). */
export const Spot: React.FC<{ p: V3; to: V3; i: number; color?: string; angle?: number; pen?: number; dist?: number; decay?: number; shadow?: boolean; map?: THREE.Texture }> = ({ p, to, i, color = C.lamp, angle = 0.4, pen = 0.6, dist = 14, decay = 1.6, shadow = false, map }) => {
  const l = useMemo(() => {
    const s = new THREE.SpotLight(color, i, dist, angle, pen, decay);
    s.castShadow = shadow;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 0.02;
    s.shadow.radius = 4;
    s.shadow.camera.near = 0.08;
    if (map) s.map = map;
    return s;
  }, [shadow, map]); // eslint-disable-line react-hooks/exhaustive-deps
  l.color.set(color);
  l.intensity = i;
  l.angle = angle;
  l.penumbra = pen;
  l.distance = dist;
  l.decay = decay;
  l.position.set(...p);
  l.target.position.set(...to);
  l.target.updateMatrixWorld();
  return (
    <>
      <primitive object={l} />
      <primitive object={l.target} />
    </>
  );
};

/** Marine snow / silt in a box. Specks only light up inside the lamp cones (plus a little ambient). */
export type Lamp = { p: V3; to: V3; angle?: number; i?: number; color?: string };
export const Motes: React.FC<{ c: V3; box: V3; n?: number; t: number; size?: number; lamps?: Lamp[]; amb?: number; color?: string; drift?: V3; seed?: number }> = ({ c, box, n = 1400, t, size = 0.012, lamps = [], amb = 0.12, color = "#cfeff2", drift: dv = [0.03, -0.02, 0.01], seed = 5 }) => {
  const { height } = useVideoConfig();
  const geo = useMemo(() => {
    const r = seeded(seed * 131 + 7);
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const s = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      pos.set([r(), r(), r()], i * 3);
      s.set([0.35 + Math.pow(r(), 3) * 1.6, r()], i * 2);
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aS", new THREE.BufferAttribute(s, 2));
    return g;
  }, [n, seed]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3() }, uSize: { value: 1 }, uAmb: { value: 0 }, uCol: { value: new THREE.Color() },
          uLP: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uLD: { value: [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0)] }, uLA: { value: [0, 0, 0] }, uLI: { value: [0, 0, 0] },
        },
        vertexShader: `attribute vec2 aS; uniform float uT; uniform vec3 uC; uniform vec3 uB; uniform vec3 uD; uniform float uSize; uniform float uAmb;
          uniform vec3 uLP[3]; uniform vec3 uLD[3]; uniform float uLA[3]; uniform float uLI[3]; varying float vI;
          void main(){
            vec3 q = fract(position + uD * uT * (0.5 + aS.y) / uB);
            vec3 fade = smoothstep(vec3(0.0), vec3(0.06), q) * (1.0 - smoothstep(vec3(0.94), vec3(1.0), q));
            vec3 w = uC + (q - 0.5) * uB;
            w += 0.05 * vec3(sin(uT * 0.7 + aS.y * 40.0), sin(uT * 0.5 + aS.y * 71.0), cos(uT * 0.6 + aS.y * 23.0));
            float I = uAmb;
            for (int k = 0; k < 3; k++) { vec3 v = w - uLP[k]; float d = length(v); float c = dot(v / d, uLD[k]); I += uLI[k] * smoothstep(uLA[k], mix(uLA[k], 1.0, 0.5), c) / (0.4 + 0.35 * d * d); }
            vI = I * fade.x * fade.y * fade.z;
            vec4 mv = viewMatrix * vec4(w, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(uSize * aS.x / max(0.12, -mv.z), 1.0, 46.0);
            vI *= smoothstep(0.1, 0.5, -mv.z);
          }`,
        fragmentShader: `varying float vI; uniform vec3 uCol; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.15, 1.0, d)) * clamp(vI, 0.0, 1.6); if (a < 0.004) discard; gl_FragColor = vec4(uCol * a, a); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const u = mat.uniforms;
  u.uT.value = t;
  u.uC.value.set(...c);
  u.uB.value.set(...box);
  u.uD.value.set(...dv);
  u.uSize.value = size * height;
  u.uAmb.value = amb;
  u.uCol.value.set(color);
  for (let k = 0; k < 3; k++) {
    const l = lamps[k];
    u.uLI.value[k] = l ? (l.i ?? 1) : 0;
    if (!l) continue;
    u.uLP.value[k].set(...l.p);
    u.uLD.value[k].set(l.to[0] - l.p[0], l.to[1] - l.p[1], l.to[2] - l.p[2]).normalize();
    u.uLA.value[k] = Math.cos(l.angle ?? 0.4);
  }
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />;
};

// ───────────────────────── bubbles ─────────────────────────
let bubTex: THREE.CanvasTexture | null = null;
export const bubbleTexture = () => {
  if (bubTex) return bubTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 30, 64, 64, 62);
  grd.addColorStop(0, "rgba(255,255,255,0.03)");
  grd.addColorStop(0.72, "rgba(255,255,255,0.12)");
  grd.addColorStop(0.9, "rgba(255,255,255,0.85)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = "rgba(255,255,255,0.95)";
  g.beginPath();
  g.ellipse(46, 42, 11, 7, -0.7, 0, 7);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.35)";
  g.beginPath();
  g.ellipse(84, 88, 9, 5, -0.7, 0, 7);
  g.fill();
  bubTex = new THREE.CanvasTexture(c);
  return bubTex;
};
/** A stream or burst of rising bubbles. `born` = seconds since the source opened; every bubble lives `life` s. */
export const Bubbles: React.FC<{ p: V3; born: number; n?: number; rate?: number; life?: number; speed?: number; spread?: number; size?: number; stop?: number; color?: string; o?: number; top?: number; seed?: number; burst?: boolean }> = ({ p, born, n = 60, rate = 20, life = 2.5, speed = 0.9, spread = 0.25, size = 0.05, stop = 1e9, color = "#d8f6ff", o = 0.9, top = 1e9, seed = 3, burst = false }) => {
  const q = useMemo(() => {
    const r = seeded(seed * 77 + 5);
    return Array.from({ length: n }, () => ({ a: r() * 6.28, d: Math.sqrt(r()), s: 0.25 + Math.pow(r(), 2.2) * 1.2, w: r() * 6.28, v: 0.7 + r() * 0.6, dl: r() }));
  }, [n, seed]);
  const items: React.ReactElement[] = [];
  for (let i = 0; i < n; i++) {
    const b = q[i];
    const t0 = burst ? b.dl * 0.18 : i / rate;
    const loop = burst ? 1e9 : n / rate;
    let age = born - t0;
    if (age < 0) continue;
    const k = Math.floor(age / loop);
    if (t0 + k * loop > stop) continue;
    age -= k * loop;
    if (age > life) continue;
    const s = size * b.s * (0.8 + 0.35 * (age / life));
    const y = p[1] + speed * b.v * age * (burst ? 1 : 1) + (burst ? 0 : 0);
    if (y > top) continue;
    const out = spread * b.d * (burst ? 1 - Math.exp(-age * 5) : 0.3 + 0.7 * Math.min(1, age));
    const fade = Math.min(1, age * 10) * Math.min(1, (life - age) * 3);
    items.push(
      <sprite key={i} position={[p[0] + Math.cos(b.a) * out + 0.25 * s * Math.sin(age * 7 + b.w), y, p[2] + Math.sin(b.a) * out + 0.25 * s * Math.cos(age * 6 + b.w)]} scale={[s, s * (0.82 + 0.12 * Math.sin(age * 9 + b.w)), s]} renderOrder={7}>
        <spriteMaterial map={bubbleTexture()} color={color} transparent opacity={o * fade} depthWrite={false} />
      </sprite>,
    );
  }
  return <>{items}</>;
};

// ───────────────────────── caustics (light rippling on walls) ─────────────────────────
let causTex: THREE.CanvasTexture | null = null;
export const causticTexture = () => {
  if (causTex) return causTex;
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const img = g.createImageData(S, S);
  const r = seeded(91);
  const pts = Array.from({ length: 34 }, () => [r() * S, r() * S]);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let a = 1e9;
      let b = 1e9;
      for (const [px, py] of pts) {
        const dx = Math.min(Math.abs(x - px), S - Math.abs(x - px));
        const dy = Math.min(Math.abs(y - py), S - Math.abs(y - py));
        const d = Math.hypot(dx, dy);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      const v = Math.pow(Math.max(0, 1 - (b - a) / 15), 2.4) * 235 + 38;
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.min(255, v);
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  causTex = new THREE.CanvasTexture(c);
  causTex.wrapS = causTex.wrapT = THREE.RepeatWrapping;
  return causTex;
};

/** Additive caustic veil on a plane (walls, ceilings, seabed). */
export const Caustics: React.FC<{ p: V3; rot?: V3; s: [number, number]; t: number; o?: number; color?: string; rep?: number }> = ({ p, rot, s, t, o = 0.4, color = "#9fe8e2", rep = 1 }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uM: { value: causticTexture() }, uT: { value: 0 }, uO: { value: 0 }, uC: { value: new THREE.Color(color) }, uR: { value: new THREE.Vector2(1, 1) } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform sampler2D uM; uniform float uT; uniform float uO; uniform vec3 uC; uniform vec2 uR;
          void main(){ vec2 q = vUv * uR; float a = texture2D(uM, q + vec2(uT * 0.03, uT * 0.021)).r; float b = texture2D(uM, q * 1.27 - vec2(uT * 0.024, uT * 0.033)).r;
            float v = pow(min(a, b) * 1.25, 1.6); vec2 e = smoothstep(vec2(0.0), vec2(0.3), vUv) * (1.0 - smoothstep(vec2(0.7), vec2(1.0), vUv));
            float o = v * uO * e.x * e.y; gl_FragColor = vec4(uC * o, o); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  mat.uniforms.uT.value = t;
  mat.uniforms.uO.value = o;
  mat.uniforms.uR.value.set(s[0] * 0.5 * rep, s[1] * 0.5 * rep);
  return (
    <mesh position={p} rotation={rot} material={mat} renderOrder={4}>
      <planeGeometry args={s} />
    </mesh>
  );
};

// ───────────────────────── water surface of the pocket ─────────────────────────
/** Dark, glossy water seen from the air side; ripples from `src` points. */
export const Pool: React.FC<{ y: number; s: [number, number]; c?: [number, number]; t: number; color?: string; o?: number; amp?: number; glow?: string; gi?: number; glowAt?: [number, number] }> = ({ y, s, c = [0, 0], t, color = "#0b3b42", o = 0.86, amp = 0.012, glow = "#5fe0d8", gi = 0, glowAt = [0, 0] }) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(s[0], s[1], 110, 90);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [s[0], s[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const mat = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.07, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: o, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, m.userData.u);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", `#include <common>\nuniform float uT; uniform float uA; varying vec3 vP;
          float hh(vec2 p){ return uA * (sin(p.x * 5.1 + uT * 2.1) * 0.5 + sin(p.y * 6.3 - uT * 1.7) * 0.4 + sin((p.x + p.y) * 9.0 + uT * 2.9) * 0.28 + sin(length(p - vec2(0.15, 0.1)) * 16.0 - uT * 5.0) * 0.45 * exp(-length(p) * 1.1) + sin(p.x * 17.0 - p.y * 13.0 + uT * 3.7) * 0.12); }`)
        .replace("#include <beginnormal_vertex>", `float e = 0.01; vec3 objectNormal = normalize(vec3(hh(position.xz) - hh(position.xz + vec2(e, 0.0)), e, hh(position.xz) - hh(position.xz + vec2(0.0, e))));`)
        .replace("#include <begin_vertex>", `vec3 transformed = position; transformed.y += hh(position.xz); vP = position;`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vP; uniform vec3 uG; uniform float uGi; uniform vec2 uGa;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += uG * uGi * exp(-dot(vP.xz - uGa, vP.xz - uGa) * 1.6);");
    };
    m.userData.u = { uT: { value: 0 }, uA: { value: amp }, uG: { value: new THREE.Color(glow) }, uGi: { value: 0 }, uGa: { value: new THREE.Vector2() } };
    m.customProgramCacheKey = () => "pool";
    return m;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const u = mat.userData.u;
  u.uT.value = t;
  u.uA.value = amp;
  u.uGi.value = gi;
  u.uG.value.set(glow);
  u.uGa.value.set(...glowAt);
  mat.color.set(color);
  mat.opacity = o;
  return <mesh geometry={geo} material={mat} position={[c[0], y, c[1]]} receiveShadow renderOrder={3} />;
};

/** Front cut of a body of water (aquarium glass): colour deepens downwards, bright line on top. */
export const WaterFace: React.FC<{ x: [number, number]; y: [number, number]; z: number; o?: number; top?: string; bottom?: string; line?: number }> = ({ x, y, z, o = 0.5, top = "#1f7f85", bottom = "#052028", line = 0.018 }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(bottom) }, uO: { value: o } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform vec3 a; uniform vec3 b; uniform float uO; void main(){ gl_FragColor = vec4(mix(b, a, pow(max(vUv.y, 0.0), 1.6)), uO * mix(1.35, 0.75, vUv.y)); }`,
        transparent: true,
        depthWrite: false,
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  mat.uniforms.uO.value = o;
  const w = x[1] - x[0];
  const h = y[1] - y[0];
  return (
    <group>
      <mesh position={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, z]} material={mat} renderOrder={8}>
        <planeGeometry args={[w, h]} />
      </mesh>
      <mesh position={[(x[0] + x[1]) / 2, y[1], z + 0.002]} renderOrder={9}>
        <planeGeometry args={[w, line]} />
        <meshBasicMaterial color="#c9fbf4" transparent opacity={0.85} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
};

export { Glow };
