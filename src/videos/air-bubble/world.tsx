import React, { useMemo } from "react";
import * as THREE from "three";
import { V3 } from "../../lib/three/core";
import { usePbr } from "../../lib/three/pbr";
import { seeded } from "../../lib/timing";
import { boxes } from "./tug";
import { NOISE, steel } from "./kit";

// ───────────────────────── storm sea: the same height function in JS (boat) and GLSL (water) ─────────────────────────
const W: [number, number, number, number, number][] = [
  // dir x, dir z, wave number, amplitude, speed
  [0.3, 0.95, 0.16, 1.05, 1.25],
  [-0.55, 0.83, 0.27, 0.55, 1.6],
  [0.85, 0.5, 0.41, 0.3, 2.0],
  [-0.9, 0.4, 0.7, 0.14, 2.6],
  [0.2, -0.98, 1.05, 0.08, 3.1],
];
export type Rogue = { z: number; h: number };
const rogueH = (x: number, z: number, r: Rogue) => {
  const s = z - r.z - 0.0016 * x * x; // crest bends away at the sides
  return r.h * Math.exp(-Math.pow(s / (s > 0 ? 6.2 : 24), 2)) * Math.exp(-Math.pow(x / 95, 2));
};
export const seaH = (x: number, z: number, t: number, r: Rogue) => {
  let y = 0;
  for (const [dx, dz, k, a, w] of W) y += a * Math.sin((dx * x + dz * z) * k - t * w);
  return y + rogueH(x, z, r);
};

export const StormSea: React.FC<{ t: number; rogue: Rogue; flash: number; lampAt?: V3; day?: number; lift?: number; amp?: number }> = ({ t, rogue, flash, lampAt = [0, 5, 0], day = 0, lift = 0, amp = 1 }) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(260, 230, 420, 400);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -45);
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uR: { value: new THREE.Vector2() }, uF: { value: 0 }, uL: { value: new THREE.Vector3() }, uDay: { value: 0 }, uY: { value: new THREE.Vector2(0, 1) } },
        vertexShader: `uniform float uT; uniform vec2 uR; uniform vec2 uY; varying vec3 vW; varying vec3 vNn; varying float vRg; varying float vH;
          float rg(vec2 p){ float s = p.y - uR.x - 0.0016 * p.x * p.x; float w = s > 0.0 ? 6.2 : 24.0; return uR.y * exp(-pow(s / w, 2.0)) * exp(-pow(p.x / 95.0, 2.0)); }
          float hh(vec2 p){ float y = 0.0; ${W.map(([dx, dz, k, a, w]) => `y += ${a.toFixed(3)} * sin(dot(vec2(${dx.toFixed(3)}, ${dz.toFixed(3)}), p) * ${k.toFixed(3)} - uT * ${w.toFixed(3)});`).join(" ")} return y + rg(p); }
          vec3 pt(vec2 p){ float r = rg(p); float h = uY.x + uY.y * hh(p); return vec3(p.x, h, p.y + 0.42 * r * smoothstep(0.35, 1.0, r / max(uR.y, 0.01)) * step(0.5, uR.y)); }
          void main(){ vec2 p = position.xz; vec3 a = pt(p); vec3 b = pt(p + vec2(0.25, 0.0)); vec3 c = pt(p + vec2(0.0, 0.25)); vNn = normalize(cross(c - a, b - a)); vW = a; vRg = rg(p) / max(uR.y, 0.01) * step(1.0, uR.y); vH = a.y - uY.x; gl_Position = projectionMatrix * viewMatrix * vec4(a, 1.0); }`,
        fragmentShader: `${NOISE} uniform float uT; uniform float uF; uniform vec3 uL; uniform vec2 uR; uniform float uDay; varying vec3 vW; varying vec3 vNn; varying float vRg; varying float vH;
          void main(){
            vec3 V = normalize(cameraPosition - vW);
            vec2 q = vW.xz;
            float dist = length(cameraPosition - vW);
            float lod = exp(-dist * 0.012);
            // small chop on top of the swell
            vec3 np = vec3(q * 0.9, uT * 0.55);
            float e = 0.08;
            float n0 = fbm(np), nx = fbm(np + vec3(e, 0.0, 0.0)), nz = fbm(np + vec3(0.0, e, 0.0));
            vec3 N = normalize(vNn + vec3(-(nx - n0), 0.0, -(nz - n0)) / e * 0.42 * lod);
            float fres = 0.02 + 0.98 * pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 5.0);
            vec3 R = reflect(-V, N);
            vec3 skyLow = mix(vec3(0.035, 0.05, 0.065), vec3(0.62, 0.66, 0.68), uDay);
            vec3 skyHigh = mix(vec3(0.008, 0.013, 0.02), vec3(0.28, 0.42, 0.56), uDay);
            vec3 sky = mix(skyLow, skyHigh, smoothstep(0.0, 0.7, R.y)) + uF * vec3(0.55, 0.65, 0.8) * (0.25 + 0.75 * exp(-abs(R.y) * 2.5));
            vec3 deep = mix(vec3(0.0025, 0.009, 0.012), vec3(0.01, 0.09, 0.13), uDay);
            float back = pow(clamp(dot(-V, normalize(vec3(0.1, 0.35, -1.0))) * 0.5 + 0.5, 0.0, 1.0), 3.0);
            vec3 scat = vec3(0.012, 0.11, 0.105) * (0.35 + 0.65 * vRg) * (0.25 + 1.6 * uF * back + uDay) * smoothstep(-1.5, 9.0, vH + 2.0);
            vec3 col = mix(deep + scat, sky, clamp(fres, 0.0, 1.0));
            // boat lights on the water
            vec3 Lv = uL - vW; float ld = length(Lv); vec3 L = Lv / ld; vec3 H = normalize(L + V);
            col += vec3(1.0, 0.72, 0.42) * (0.6 * pow(max(dot(N, H), 0.0), 60.0) + 0.02 * max(dot(N, L), 0.0)) * 90.0 / (30.0 + ld * ld);
            // foam: streaks along the wind, thick on crests and on the face of the rogue wave
            float f1 = fbm(vec3(q.x * 0.55, q.y * 0.55 - vH * 0.5, uT * 0.12));
            float f2 = fbm(vec3(q.x * 2.6, q.y * 2.2 - vH * 1.7, uT * 0.3));
            float crest = smoothstep(0.9, 2.3, vH - uR.y * vRg) * 0.55 + smoothstep(0.8, 0.99, vRg) * 0.95 + 0.3 * vRg * smoothstep(0.5, 0.62, f1);
            float foam = smoothstep(0.62, 0.92, f2 * 0.62 + f1 * 0.45 + crest * 0.52);
            foam *= 0.35 + 0.65 * smoothstep(0.32, 0.6, f2);
            vec3 foamC = mix(vec3(0.1, 0.12, 0.13), vec3(0.85, 0.9, 0.92), uDay) + uF * vec3(0.75, 0.82, 0.92) + vec3(1.0, 0.75, 0.5) * 22.0 / (60.0 + ld * ld);
            col = mix(col, foamC, clamp(foam, 0.0, 1.0) * 0.92);
            float fog = 1.0 - exp(-dist * dist * 0.00011);
            col = mix(col, skyLow * 0.9 + uF * vec3(0.3, 0.36, 0.44), fog);
            gl_FragColor = vec4(col, 1.0);
          }`,
        side: THREE.DoubleSide,
      }),
    [],
  );
  mat.uniforms.uY.value.set(lift, amp);
  const u = mat.uniforms;
  u.uT.value = t;
  u.uR.value.set(rogue.z, rogue.h);
  u.uF.value = flash;
  u.uL.value.set(...lampAt);
  u.uDay.value = day;
  return <mesh geometry={geo} material={mat} frustumCulled={false} />;
};

export const StormSky: React.FC<{ t: number; flash: number; day?: number; noon?: number }> = ({ t, flash, day = 0, noon = 0 }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uF: { value: 0 }, uDay: { value: 0 }, uN: { value: 0 } },
        vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }`,
        fragmentShader: `${NOISE} varying vec3 vD; uniform float uT; uniform float uF; uniform float uDay; uniform float uN;
          void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.0); vec2 q = d.xz / (y + 0.16);
            float n = fbm(vec3(q * 0.9 + vec2(uT * 0.02, 0.0), uT * 0.015)); float n2 = fbm(vec3(q * 2.6, 3.0 + uT * 0.03));
            float c = smoothstep(0.25, 0.8, n * 0.75 + n2 * 0.35);
            vec3 night = mix(vec3(0.035, 0.05, 0.065), vec3(0.006, 0.01, 0.017), smoothstep(0.0, 0.5, y)) * (0.55 + 0.9 * c);
            float core = exp(-pow((d.x - 0.28) / 0.35, 2.0) - pow((d.y - 0.3) / 0.28, 2.0));
            night += uF * vec3(0.62, 0.72, 0.92) * (0.18 + 1.5 * core) * (0.25 + c);
            vec3 dayC = mix(vec3(0.98, 0.72, 0.5), vec3(0.2, 0.42, 0.66), smoothstep(0.0, 0.45, y)); dayC = mix(dayC, vec3(1.0, 0.86, 0.74), 0.55 * smoothstep(0.45, 0.8, n) * (1.0 - smoothstep(0.3, 0.9, y)));
            vec3 blue = mix(vec3(0.55, 0.78, 0.92), vec3(0.09, 0.32, 0.68), smoothstep(0.0, 0.6, y)); blue = mix(blue, vec3(1.0), 0.85 * smoothstep(0.5, 0.78, c)); dayC = mix(dayC, blue, uN);
            gl_FragColor = vec4(mix(night, dayC, uDay), 1.0); }`,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  );
  mat.uniforms.uT.value = t;
  mat.uniforms.uF.value = flash;
  mat.uniforms.uDay.value = day;
  mat.uniforms.uN.value = noon;
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[300, 48, 32]} />
    </mesh>
  );
};

/** Slanted rain streaks in a box around `c`. */
export const Rain: React.FC<{ c: V3; t: number; n?: number; o?: number; box?: V3 }> = ({ c, t, n = 1500, o = 0.35, box = [46, 26, 40] }) => {
  const seeds = useMemo(() => {
    const r = seeded(77);
    return Array.from({ length: n }, () => [r(), r(), r(), r()]);
  }, [n]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    return g;
  }, [n]);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < n; i++) {
    const [a, b, d, s] = seeds[i];
    const fall = (((b - t * (0.95 + 0.3 * s)) % 1) + 1) % 1;
    const y = c[1] + (fall - 0.5) * box[1];
    const x = c[0] + (a - 0.5) * box[0] - (1 - fall) * 5;
    const z = c[2] + (d - 0.5) * box[2] + (1 - fall) * 3;
    const l = 0.55 + s * 0.5;
    p.setXYZ(i * 2, x, y, z);
    p.setXYZ(i * 2 + 1, x + l * 0.2, y + l, z - l * 0.12);
  }
  p.needsUpdate = true;
  return (
    <lineSegments geometry={geo} frustumCulled={false}>
      <lineBasicMaterial color="#a9c4d4" transparent opacity={o} depthWrite={false} />
    </lineSegments>
  );
};

/** Spray / splash: droplets thrown from a line, falling back by gravity. `t` = seconds since the hit. */
export const Spray: React.FC<{ p: V3; w?: V3; v: V3; t: number; n?: number; size?: number; spread?: number; life?: number; color?: string; o?: number; g?: number; seed?: number }> = ({ p, w = [6, 0.5, 1], v, t, n = 900, size = 0.22, spread = 4, life = 2.2, color = "#dfeef2", o = 0.85, g = 9.8, seed = 4 }) => {
  const q = useMemo(() => {
    const r = seeded(seed * 311 + 17);
    return Array.from({ length: n }, () => [r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5, r(), r() - 0.5, r(), r()]);
  }, [n, seed]);
  const geo = useMemo(() => {
    const b = new THREE.BufferGeometry();
    b.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    b.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1));
    return b;
  }, [n]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uC: { value: new THREE.Color(color) }, uO: { value: o } },
        vertexShader: `attribute float aS; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(abs(aS) * 1100.0 / max(0.4, -mv.z), 1.0, 150.0); vA = aS > 0.0 ? 1.0 : 0.0; }`,
        fragmentShader: `varying float vA; uniform vec3 uC; uniform float uO; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.0, 1.0, d)) * vA * uO; if (a < 0.01) discard; gl_FragColor = vec4(uC, a); }`,
        transparent: true,
        depthWrite: false,
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  mat.uniforms.uO.value = o * Math.max(0, 1 - Math.pow(Math.max(0, t) / life, 2));
  mat.uniforms.uC.value.set(color);
  if (t < 0 || t > life) return null;
  const a = geo.attributes.position as THREE.BufferAttribute;
  const s = geo.attributes.aS as THREE.BufferAttribute;
  for (let i = 0; i < n; i++) {
    const [ax, ay, az, vx, vy, vz, dl, sz] = q[i];
    const tt = t - dl * 0.35;
    if (tt < 0) {
      s.setX(i, 0);
      continue;
    }
    const drag = (1 - Math.exp(-tt * 1.1)) / 1.1;
    a.setXYZ(i, p[0] + ax * w[0] + (v[0] + vx * spread) * drag, p[1] + ay * w[1] + (v[1] * (0.35 + vy) + 0) * drag - 0.5 * g * tt * tt * 0.75, p[2] + az * w[2] + (v[2] * (0.5 + 0.6 * dl) + vz * spread) * drag);
    s.setX(i, size * (0.25 + sz * sz) * (1 + tt * 1.4));
  }
  a.needsUpdate = true;
  s.needsUpdate = true;
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={6} />;
};

// ───────────────────────── the seabed ─────────────────────────
export const bedY = (x: number, z: number) => 0.32 * Math.sin(x * 0.16 + 0.4) * Math.cos(z * 0.13) + 0.16 * Math.sin(x * 0.43 + z * 0.31) - 0.5 * Math.exp(-(Math.pow((x - 4) / 7, 2) + Math.pow(z / 5, 2)));
export const Seabed: React.FC<{ size?: number; rocks?: boolean; color?: string }> = ({ size = 170, rocks = true, color = "#f1d9c4" }) => {
  const sand = usePbr("coast_sand_rocks_02", [size / 5, size / 5]);
  const rk = usePbr("brown_mud_rocks_01", [1, 1]);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size, size, 220, 220);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, bedY(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, [size]);
  const rockGeo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 4);
    const p = g.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      v.multiplyScalar(1 + 0.16 * Math.sin(v.x * 4.1 + v.y * 3.3) * Math.cos(v.z * 3.7) + 0.07 * Math.sin(v.y * 9 + v.x * 7) + 0.04 * Math.sin(v.z * 17 + v.y * 13));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const list = useMemo(() => {
    const r = seeded(404);
    return Array.from({ length: 90 }, () => ({ x: (r() - 0.5) * 80, z: (r() - 0.5) * 70, s: 0.12 + Math.pow(r(), 3) * 1.1, ry: r() * 6, q: 0.4 + r() * 0.4 })).filter((k) => !(Math.abs(k.x) < 15 && Math.abs(k.z) < 6.5));
  }, []);
  return (
    <group>
      <mesh geometry={geo} receiveShadow>
        <meshStandardMaterial map={sand.map} normalMap={sand.normalMap} roughnessMap={sand.roughnessMap} color={color} roughness={1} />
      </mesh>
      {rocks
        ? list.map((k, i) => (
            <mesh key={i} geometry={rockGeo} position={[k.x, bedY(k.x, k.z) + k.s * k.q * 0.3, k.z]} rotation={[0, k.ry, 0]} scale={[k.s, k.s * k.q, k.s * 0.85]} castShadow receiveShadow>
              <meshStandardMaterial map={rk.map} normalMap={rk.normalMap} color="#a5b3aa" roughness={0.95} />
            </mesh>
          ))
        : null}
    </group>
  );
};

/** Things that fell off the tug: tyres, crates, hard hats, a rope. */
export const Debris: React.FC = () => {
  const m = { rub: steel({ color: "#17191b", rust: 0, rough: 0.9, metal: 0 }), crate: steel({ color: "#8d6f42", rust: 0.45, algae: 0.4, rough: 0.8, metal: 0 }), box: steel({ color: "#3d5f70", rust: 0.55, algae: 0.4 }) };
  const c = useMemo(() => boxes([
          { p: [0, 0, 0], s: [0.84, 0.56, 0.56], r: 0.02 },
          ...[-1, 1].flatMap((a) => [
            ...[-1, 1].map((b) => ({ p: [0, a * 0.29, b * 0.29] as V3, s: [0.94, 0.09, 0.09] as V3, r: 0.012 })),
            ...[-1, 1].map((b) => ({ p: [a * 0.43, 0, b * 0.29] as V3, s: [0.09, 0.6, 0.09] as V3, r: 0.012 })),
            ...[-1, 1].map((b) => ({ p: [a * 0.43, b * 0.29, 0] as V3, s: [0.09, 0.09, 0.6] as V3, r: 0.012 })),
            { p: [0, 0, a * 0.295] as V3, s: [0.96, 0.08, 0.05] as V3, r: 0.01, rot: [0, 0, 0.55] as V3 },
          ]),
        ]), []);
  const items: [V3, V3, "tyre" | "crate" | "box" | "hat"][] = [
    [[6.5, 0.2, 9.5], [1.3, 0.2, 0], "tyre"],
    [[-3.5, 0.3, 10.8], [0.2, 0.5, 0.25], "crate"],
    [[-8, 0.25, 8.2], [0.1, 1.2, -0.3], "box"],
    [[1.6, 0.12, 12.2], [0.3, 0.2, 0.4], "hat"],
    [[3.4, 0.12, 11.3], [2.7, 0.9, 0.2], "hat"],
    [[-11, 0.2, 11.5], [1.5, 0.1, 0.2], "tyre"],
  ];
  return (
    <>
      {items.map(([p, r, k], i) => (
        <group key={i} position={[p[0], bedY(p[0], p[2]) + p[1], p[2]]} rotation={r}>
          {k === "tyre" ? (
            <mesh material={m.rub} castShadow receiveShadow>
              <torusGeometry args={[0.42, 0.17, 14, 32]} />
            </mesh>
          ) : k === "hat" ? (
            <mesh castShadow receiveShadow>
              <sphereGeometry args={[0.15, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color={i % 2 ? "#f2c21b" : "#f3f1ea"} roughness={0.45} side={THREE.DoubleSide} />
            </mesh>
          ) : (
            <mesh geometry={c} material={k === "crate" ? m.crate : m.box} castShadow receiveShadow />
          )}
        </group>
      ))}
    </>
  );
};

/** Soft light shafts from the surface (big additive quads facing the camera). */
export const Shafts: React.FC<{ p: V3; w?: number; h?: number; t: number; o?: number; color?: string }> = ({ p, w = 60, h = 34, t, o = 0.2, color = "#6fd3cf" }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uO: { value: 0 }, uC: { value: new THREE.Color(color) } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `${NOISE} varying vec2 vUv; uniform float uT; uniform float uO; uniform vec3 uC;
          void main(){ float x = (vUv.x - 0.5) * (1.55 - 0.65 * vUv.y); float r = fbm(vec3(x * 11.0, uT * 0.12, 2.0)); r = smoothstep(0.42, 0.85, r + 0.2 * fbm(vec3(x * 30.0, uT * 0.2, 7.0)));
            float a = uO * r * pow(max(vUv.y, 0.0), 1.5) * (1.0 - smoothstep(0.2, 0.5, abs(vUv.x - 0.5))); gl_FragColor = vec4(uC * a, a); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  mat.uniforms.uT.value = t;
  mat.uniforms.uO.value = o;
  return (
    <mesh position={p} material={mat} renderOrder={5}>
      <planeGeometry args={[w, h]} />
    </mesh>
  );
};

/** Billowing silt cloud. `t` = seconds since the ship touched the ground. */
export const Silt: React.FC<{ p: V3; w: V3; t: number; n?: number; o?: number; color?: string }> = ({ p, w, t, n = 70, o = 0.5, color = "#6f8f86" }) => {
  const tx = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const r = seeded(12);
    for (let i = 0; i < 46; i++) {
      const a = r() * 6.28;
      const d = Math.pow(r(), 0.7) * 34;
      const s = 12 + r() * 18;
      const grd = g.createRadialGradient(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 0, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, s);
      grd.addColorStop(0, "rgba(255,255,255,0.16)");
      grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 128, 128);
    }
    return new THREE.CanvasTexture(c);
  }, []);
  const q = useMemo(() => {
    const r = seeded(808);
    return Array.from({ length: n }, () => [r() - 0.5, r(), r() - 0.5, r(), r() * 6.28]);
  }, [n]);
  if (t <= 0) return null;
  const k = 1 - Math.exp(-t * 1.6);
  return (
    <>
      {q.map(([x, y, z, s, a], i) => (
        <sprite key={i} position={[p[0] + x * w[0] * (0.7 + 0.8 * k), p[1] + y * w[1] * k * (0.35 + s) + 0.4, p[2] + z * w[2] * (0.6 + 1.1 * k)]} scale={(2.4 + s * 5) * (0.35 + 0.9 * k)} renderOrder={6}>
          <spriteMaterial map={tx} color={color} rotation={a + t * 0.08 * (s - 0.5)} transparent opacity={o * Math.min(1, t * 5) * Math.exp(-t * 0.22)} depthWrite={false} />
        </sprite>
      ))}
    </>
  );
};
