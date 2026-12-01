import React from "react";
import { AbsoluteFill, Easing, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "../theme";
import { Fonts, typeStyle } from "../film/Fonts";

/**
 * "Swell": a 13.5 s UI-animation spot in the minimal SaaS-demo grammar --
 * one element per scene, white iOS-style cards on soft gradients, hard cuts to
 * white, a line that grows into a pill, typing, a word swap in gradient, cards
 * that stack, text that streams and is zoomed into, an end pill that loops.
 *
 * Everything shown is Sitetru's own: the project, the Telegram update, the
 * three modules with the demo's real figures, and the demo's real Executive
 * digest from Project Insights (src/demo/demoData.ts), streamed word by word.
 * Text sits inside Instagram's safe area (x 90-960, y 300-1490).
 */
export const SWELL_FPS = 60;
const S = { project: [0, 132], telegram: [132, 264], words: [264, 372], cards: [372, 516], digest: [516, 660], end: [660, 810] } as const;
export const SWELL_FRAMES = 810;
const W = 1080;

const ease = Easing.bezier(0.22, 1, 0.36, 1);
const p = (f: number, a: number, b: number, e = ease) =>
  interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });
const font = { ...typeStyle, letterSpacing: "-0.02em" } as React.CSSProperties;

/* ------------------------------------------------------------ grounds -- */
const GRADS = {
  dawn: ["#F7CFAE", "#E9B9C9", "#B9B4F0", "#8FA6F2"],
  coral: ["#F2A07E", "#EC8C86", "#C998D6", "#8E9CF0"],
  sky: ["#4F7FF0", "#7FA6F6", "#BCD2FB", "#E8F0FF"],
};
const Ground: React.FC<{ g?: keyof typeof GRADS; white?: boolean }> = ({ g = "dawn", white }) => {
  const f = useCurrentFrame();
  if (white) return <AbsoluteFill style={{ background: "#FFFFFF" }} />;
  const c = GRADS[g];
  const a = 160 + Math.sin(f / 90) * 14;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(${a}deg, ${c[0]} 0%, ${c[1]} 35%, ${c[2]} 70%, ${c[3]} 100%)` }}>
      <AbsoluteFill style={{ background: `radial-gradient(60% 40% at ${50 + Math.sin(f / 70) * 20}% ${40 + Math.cos(f / 80) * 10}%, rgba(255,255,255,.35), rgba(255,255,255,0))` }} />
    </AbsoluteFill>
  );
};

/* ------------------------------------------- a line that becomes a pill -- */
const Pill: React.FC<{ w: number; h: number; y: number; at?: number; r?: number; children?: React.ReactNode; shadow?: boolean }> = ({ w, h, y, at = 0, r, children, shadow = true }) => {
  const f = useCurrentFrame();
  const grow = p(f, at, at + 14);
  const tall = p(f, at + 10, at + 24);
  const ww = 14 + (w - 14) * grow, hh = 5 + (h - 5) * tall;
  return (
    <div style={{ position: "absolute", left: (W - ww) / 2, top: y + (h - hh) / 2, width: ww, height: hh, borderRadius: r ?? hh / 2,
      background: "#fff", boxShadow: shadow ? "0 18px 50px rgba(30,40,90,.16), 0 2px 6px rgba(30,40,90,.06)" : undefined, overflow: "hidden",
      border: "1px solid rgba(15,23,42,.06)" }}>
      <div style={{ opacity: p(f, at + 20, at + 30), width: w, height: h, position: "absolute", left: (ww - w) / 2, top: (hh - h) / 2 }}>{children}</div>
    </div>
  );
};

const Typed: React.FC<{ text: string; at: number; cps?: number; style?: React.CSSProperties; caret?: boolean }> = ({ text, at, cps = 2.2, style, caret = true }) => {
  const f = useCurrentFrame();
  const n = Math.max(0, Math.min(text.length, Math.floor((f - at) / cps)));
  const blink = caret && (n < text.length || Math.floor(f / 18) % 2 === 0);
  return (
    <span style={style}>
      {text.slice(0, n)}
      <span style={{ display: "inline-block", width: 3, height: "1.05em", background: C.primary, marginLeft: 3, verticalAlign: "-0.15em", opacity: blink ? 1 : 0 }} />
    </span>
  );
};

/* ---------------------------------------------------------- 1. project -- */
const Project: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tick = spring({ frame: f - 62, fps, config: { damping: 12, mass: 0.6 } });
  return (
    <AbsoluteFill>
      <Ground g="dawn" />
      <Pill w={860} h={170} y={820} at={8} r={44}>
        <div style={{ ...font, position: "absolute", left: 52, top: 38, fontSize: 46, fontWeight: 700, color: C.ink }}>
          <Typed text="Sample Residence — Plot 12" at={36} cps={1.1} caret={false} />
        </div>
        <div style={{ ...font, position: "absolute", left: 52, top: 104, fontSize: 30, fontWeight: 600, color: C.inkMuted, opacity: p(f, 56, 66) }}>
          G+2 · 3,200 sq ft · Madurai
        </div>
        <div style={{ position: "absolute", right: 46, top: 59, width: 52, height: 52, borderRadius: 26, border: `3px solid ${tick > 0.05 ? C.ink : "#CBD2DE"}`,
          background: tick > 0.05 ? C.ink : "transparent", transform: `scale(${0.8 + 0.2 * Math.min(tick, 1.15)})`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="28" height="28" viewBox="0 0 24 24" style={{ opacity: tick }}><path d="M5 12.5l4.2 4.2L19 7" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round"
            strokeDasharray="24" strokeDashoffset={24 * (1 - Math.min(tick, 1))} /></svg>
        </div>
      </Pill>
    </AbsoluteFill>
  );
};

/* --------------------------------------------------------- 2. telegram -- */
const Telegram: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Ground white />
      <div style={{ ...font, position: "absolute", left: 0, right: 0, top: 760, textAlign: "center", fontSize: 30, fontWeight: 700, letterSpacing: "0.14em", color: "#9AA6BA", opacity: p(f, 18, 30) }}>
        SITE ENGINEER · TELEGRAM
      </div>
      <Pill w={900} h={124} y={830} at={4}>
        <div style={{ position: "absolute", left: 38, top: 34, fontSize: 48, color: "#9AA6BA", fontWeight: 300, lineHeight: "56px" }}>+</div>
        <div style={{ ...font, position: "absolute", left: 96, right: 120, top: 38, fontSize: 38, fontWeight: 500, color: C.ink, whiteSpace: "nowrap", overflow: "hidden" }}>
          <Typed text="Brickwork 65%. Mason 8, helper 14" at={30} cps={2.4} />
        </div>
        {/* send */}
        <div style={{ position: "absolute", right: 26, top: 24, width: 76, height: 76, borderRadius: 38, background: f > 112 ? C.primary : "#E8EDF5",
          display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${f > 112 ? 1 + 0.12 * (1 - p(f, 112, 124)) : 1})` }}>
          <svg width="34" height="34" viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2.5-6.5z" fill={f > 112 ? "#fff" : "#9AA6BA"} /></svg>
        </div>
      </Pill>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------ 3. words -- */
const GradWord: React.FC<{ word: string; colors: string; at: number }> = ({ word, colors, at }) => {
  const f = useCurrentFrame();
  const o = p(f, at, at + 14);
  return (
    <span style={{ display: "inline-block", backgroundImage: `linear-gradient(90deg, ${colors})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
      opacity: o, filter: `blur(${(1 - o) * 10}px)`, transform: `translateY(${(1 - o) * 10}px)` }}>{word}</span>
  );
};
const Words: React.FC = () => {
  const f = useCurrentFrame();
  const words: [string, string][] = [["site.", "#7B6CF0, #C27CE0"], ["rupee.", "#F08A5D, #EC6F8E"], ["day.", "#1D4ED8, #5B8CF5"]];
  const i = Math.min(2, Math.floor(f / 36));
  return (
    <AbsoluteFill>
      <Ground white />
      <div style={{ ...font, position: "absolute", left: 90, right: 90, top: 860, textAlign: "center", fontSize: 92, fontWeight: 600, color: C.ink }}>
        Every <GradWord key={i} word={words[i][0]} colors={words[i][1]} at={i * 36} />
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------ 4. cards -- */
const Card: React.FC<{ y: number; at: number; tint: string; icon: string; title: string; sub: string }> = ({ y, at, tint, icon, title, sub }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f - at, fps, config: { damping: 15, mass: 0.7 } });
  const shimmer = ((f - at) * 2.2) % 300;
  return (
    <div style={{ position: "absolute", left: 150, width: 780, top: y + (1 - s) * 120, height: 150, borderRadius: 34, background: "#fff", opacity: Math.min(1, s * 1.4),
      boxShadow: "0 18px 50px rgba(20,40,110,.18)", display: "flex", alignItems: "center", gap: 30, padding: "0 36px" }}>
      <div style={{ width: 84, height: 84, borderRadius: 22, background: tint, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 40 }}>{icon}</div>
      <div>
        <div style={{ ...font, fontSize: 38, fontWeight: 700, color: C.ink }}>{title}</div>
        <div style={{ ...font, fontSize: 28, fontWeight: 600, marginTop: 6, backgroundImage: `linear-gradient(90deg, #9AA6BA ${shimmer - 100}px, #1D4ED8 ${shimmer - 40}px, #9AA6BA ${shimmer}px)`,
          WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>{sub}</div>
      </div>
    </div>
  );
};
const Cards: React.FC = () => (
  <AbsoluteFill>
    <Ground g="sky" />
    <Card y={620} at={4} tint="#16A34A" icon="✓" title="Daily log · Brickwork" sub="65% · 22 on site · by Suresh" />
    <Card y={810} at={12} tint="#1D4ED8" icon="▦" title="Stock · OPC 53 Cement" sub="420 bags in stock" />
    <Card y={1000} at={20} tint="#E5487B" icon="₹" title="RA bill · Labour contractor" sub="₹1,76,050 to certify" />
  </AbsoluteFill>
);

/* ----------------------------------------------------------- 5. digest -- */
// The demo's own Executive digest (src/demo/demoData.ts), first lines.
const DIGEST = [
  { b: true, t: "Executive digest" },
  { b: false, t: "Sample Residence is 43% built with 50% of the budget drawn, so spend is running a little ahead of progress but stays inside the sanctioned amount." },
  { b: false, t: "First floor blockwork is the active front at 65%, with 22 workers on site yesterday." },
  { b: false, t: "Labour is the one head running over: ₹9.06L spent against ₹3.34L planned." },
];
const Digest: React.FC = () => {
  const f = useCurrentFrame();
  const words = DIGEST.flatMap((l, li) => l.t.split(" ").map((w) => ({ w, li, b: l.b })));
  const shown = Math.floor(Math.max(0, f - 6) * 0.75);
  const zoom = 1 + 1.25 * p(f, 40, 140, Easing.bezier(0.45, 0, 0.2, 1));
  return (
    <AbsoluteFill>
      <Ground white />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1920, transformOrigin: "120px 760px", transform: `scale(${zoom}) translateY(${-p(f, 60, 144) * 120}px)` }}>
        <div style={{ ...font, position: "absolute", left: 120, width: 840, top: 640, fontSize: 32, lineHeight: 1.45, color: C.ink }}>
          <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "0.16em", color: C.primary, marginBottom: 14, opacity: p(f, 0, 8) }}>PROJECT INSIGHTS</div>
          {DIGEST.map((l, li) => (
            <div key={li} style={{ fontWeight: l.b ? 800 : 500, marginBottom: 16 }}>
              {words.map((x, i) => (x.li === li && i < shown ? <span key={i}>{x.w} </span> : null))}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* -------------------------------------------------------------- 6. end -- */
const End: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const arrow = spring({ frame: f - 72, fps, config: { damping: 10, mass: 0.5 } });
  return (
    <AbsoluteFill>
      <Ground g="coral" />
      <div style={{ ...font, position: "absolute", left: 0, right: 0, top: 720, textAlign: "center", fontSize: 30, fontWeight: 800, letterSpacing: "0.2em", color: "rgba(255,255,255,.9)", opacity: p(f, 20, 34) }}>
        FOUNDING 100
      </div>
      <Pill w={720} h={128} y={790} at={4}>
        <div style={{ ...font, position: "absolute", left: 0, right: 0, top: 36, textAlign: "center", fontSize: 44, fontWeight: 600, color: C.ink }}>
          <Typed text="3 months free" at={26} cps={2.6} caret={false} />
          <span style={{ display: "inline-block", marginLeft: 18, transform: `scale(${Math.min(arrow, 1.2)}) rotate(${(1 - Math.min(arrow, 1)) * -45}deg)` }}>↗</span>
        </div>
      </Pill>
      <div style={{ ...font, position: "absolute", left: 0, right: 0, top: 960, textAlign: "center", fontSize: 40, fontWeight: 700, color: "#fff", opacity: p(f, 84, 100) }}>
        sitetru.com
      </div>
    </AbsoluteFill>
  );
};

export const Swell: React.FC = () => {
  const seq = (k: keyof typeof S, el: React.ReactNode) => <Sequence from={S[k][0]} durationInFrames={S[k][1] - S[k][0]}>{el}</Sequence>;
  return (
    <AbsoluteFill style={{ background: "#fff" }}>
      <Fonts />
      {seq("project", <Project />)}
      {seq("telegram", <Telegram />)}
      {seq("words", <Words />)}
      {seq("cards", <Cards />)}
      {seq("digest", <Digest />)}
      {seq("end", <End />)}
    </AbsoluteFill>
  );
};
