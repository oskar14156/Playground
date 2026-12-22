import React from "react";
import { AbsoluteFill } from "remotion";
import { fonts } from "../../lib/theme";
import { easeOut, ramp } from "../../lib/timing";
import { C } from "./kit";

const shadow = "0 2px 0 rgba(0,0,0,0.55), 0 0 22px rgba(0,0,0,0.65)";
export const fade = (f: number, a: number, b = 1e9, n = 5) => ramp(f, a, a + n) * (1 - ramp(f, b - n, b));

/** Small-caps line with a big value under it, top of the frame. */
export const Tag: React.FC<{ f: number; from: number; to?: number; top?: string; big: string; sub?: string; y?: number; color?: string; size?: number; dim?: number; ink?: boolean }> = ({ f, from, to = 1e9, top, big, sub, y = 190, color = "#fff", size = 120, dim = 0, ink = false }) => {
  const o = fade(f, from, to);
  if (o <= 0) return null;
  const k = ramp(f, from, from + 9, easeOut);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", opacity: o, transform: `translateY(${(1 - k) * 26}px)`, fontFamily: fonts.hud, textShadow: ink ? "0 0 18px rgba(255,255,255,0.75)" : shadow }}>
      {dim > 0 ? <div style={{ position: "absolute", left: 90, right: 90, top: -60, height: 330, zIndex: -1, background: `radial-gradient(closest-side, rgba(20,0,4,${dim}), rgba(20,0,4,${dim * 0.75}) 55%, rgba(20,0,4,0))` }} /> : null}
      {top ? <div style={{ fontSize: 46, fontWeight: 600, letterSpacing: 7, color: ink ? "#17414f" : "#dff7f6", opacity: 0.92 }}>{top}</div> : null}
      <div style={{ fontSize: size, fontWeight: 700, lineHeight: 1.02, letterSpacing: 1, color: ink ? "#0c2f3d" : color, fontVariantNumeric: "tabular-nums" }}>{big}</div>
      {sub ? <div style={{ fontSize: 50, fontWeight: 600, letterSpacing: 2, color: ink ? "#17414f" : "#dff7f6", opacity: 0.92 }}>{sub}</div> : null}
    </div>
  );
};

/** Label with a leader line, anchored at a screen point. */
export const Pin: React.FC<{ f: number; from: number; to?: number; at: { x: number; y: number } | null; dx: number; dy: number; text: string; sub?: string; color?: string; size?: number; plate?: boolean }> = ({ f, from, to = 1e9, at, dx, dy, text, sub, color = "#fff", size = 58, plate = false }) => {
  const o = fade(f, from, to);
  if (o <= 0 || !at) return null;
  const k = ramp(f, from, from + 8, easeOut);
  const ex = at.x + dx * k;
  const ey = at.y + dy * k;
  const right = dx >= 0;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        <circle cx={at.x} cy={at.y} r={9} fill={color} stroke="rgba(0,0,0,0.5)" strokeWidth={3} />
        <line x1={at.x} y1={at.y} x2={ex} y2={ey} stroke="rgba(0,0,0,0.45)" strokeWidth={9} />
        <line x1={at.x} y1={at.y} x2={ex} y2={ey} stroke={color} strokeWidth={4} />
      </svg>
      <div style={{ position: "absolute", top: ey - size * 0.62, ...(right ? { left: ex + 14 } : { right: 1080 - ex + 14 }), fontFamily: fonts.hud, textAlign: right ? "left" : "right", textShadow: shadow, whiteSpace: "nowrap", ...(plate ? { background: "rgba(3,34,44,0.78)", borderRadius: 14, padding: "10px 20px 12px", marginTop: -10 } : {}) }}>
        <div style={{ fontSize: size, fontWeight: 700, color, lineHeight: 1.05 }}>{text}</div>
        {sub ? <div style={{ fontSize: size * 0.66, fontWeight: 600, color: "#e8fbfa", lineHeight: 1.05 }}>{sub}</div> : null}
      </div>
    </AbsoluteFill>
  );
};

/** Vertical measuring bracket between two screen heights. */
export const Bracket: React.FC<{ f: number; from: number; to?: number; x: number; y0: number; y1: number; text: string; sub?: string; color?: string; side?: 1 | -1; dy?: number }> = ({ f, from, to = 1e9, dy = 0, x, y0, y1, text, sub, color = C.warm, side = 1 }) => {
  const o = fade(f, from, to);
  if (o <= 0) return null;
  const k = ramp(f, from, from + 10, easeOut);
  const m = (y0 + y1) / 2;
  const a = m + (y0 - m) * k;
  const b = m + (y1 - m) * k;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        {["rgba(0,0,0,0.5)", color].map((s, i) => (
          <path key={i} d={`M ${x - side * 26} ${a} H ${x} V ${b} H ${x - side * 26}`} stroke={s} strokeWidth={i ? 6 : 12} fill="none" />
        ))}
      </svg>
      <div style={{ position: "absolute", top: m - 58 + dy, ...(side > 0 ? { left: x + 18 } : { right: 1080 - x + 18 }), fontFamily: fonts.hud, textShadow: shadow, lineHeight: 1.02, whiteSpace: "nowrap" }}>
        <div style={{ fontSize: 72, fontWeight: 700, color }}>{text}</div>
        {sub ? <div style={{ fontSize: 46, fontWeight: 600, color: "#fff" }}>{sub}</div> : null}
      </div>
    </AbsoluteFill>
  );
};

/** Helmet-camera overlay: recording mark, depth, and what the diver says over the radio. */
export const HelmetCam: React.FC<{ f: number; line?: string; lineFrom?: number; color?: string }> = ({ f, line, lineFrom = 0, color = "#fff" }) => (
  <AbsoluteFill style={{ fontFamily: fonts.hud, color: "#e9fbff", textShadow: shadow }}>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 62% 48% at 50% 48%, rgba(0,0,0,0) 62%, rgba(0,0,0,0.62) 88%, rgba(0,0,0,0.92) 100%)" }} />
    <AbsoluteFill style={{ background: "repeating-linear-gradient(0deg, rgba(255,255,255,0.028) 0 2px, rgba(0,0,0,0) 2px 5px)" }} />
    <div style={{ position: "absolute", left: 80, top: 196, fontSize: 44, fontWeight: 700, letterSpacing: 3, display: "flex", alignItems: "center", gap: 16 }}>
      <span style={{ width: 26, height: 26, borderRadius: 13, background: "#ff3b30", opacity: Math.floor(f / 12) % 2 ? 0.35 : 1 }} />
      DIVER 2
    </div>
    <div style={{ position: "absolute", right: 80, top: 196, fontSize: 44, fontWeight: 700, letterSpacing: 2 }}>30 m · 100 ft</div>
    {line && f >= lineFrom ? (
      <div style={{ position: "absolute", left: 0, right: 0, top: 290, textAlign: "center" }}>
        <span style={{ display: "inline-block", fontSize: 74, fontWeight: 700, letterSpacing: 1, padding: "8px 30px 12px", background: "rgba(2,14,18,0.72)", borderLeft: `8px solid ${color}`, color, transform: `scale(${0.9 + 0.1 * ramp(f, lineFrom, lineFrom + 5, easeOut)})` }}>
          {line}
        </span>
      </div>
    ) : null}
  </AbsoluteFill>
);

/** Full-frame colour wash (danger etc.). */
export const Wash: React.FC<{ o: number; color?: string }> = ({ o, color = C.danger }) =>
  o > 0.005 ? <AbsoluteFill style={{ opacity: o, background: `radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 38%, ${color} 130%)`, pointerEvents: "none" }} /> : null;
