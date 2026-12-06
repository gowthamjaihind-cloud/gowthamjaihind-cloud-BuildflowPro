import React from "react";
import { AbsoluteFill, Easing, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Fonts } from "../film/Fonts";
import { Mark } from "../kinetic/Mark";

/**
 * "Swell": a 40 s story in the minimal UI-animation style, in Sitetru's own
 * palette and interface.
 *
 * The message: you shouldn't have to call your site at 9 pm to know what
 * happened. Three real problems, each answered by the app's own screens:
 *   1. You find out at night  -> the site engineer logs from Telegram, you see it live
 *   2. Cement goes missing    -> stock card, then a physical count shows the gap
 *   3. Paying a day twice     -> RA bills built from daily logs
 * then Project Insights' digest, and the Founding 100 offer.
 *
 * Every component is the app's (tokens from src/index.css; figures and the
 * Executive digest are the demo project's, src/demo/demoData.ts). Captions
 * stay on screen long enough to read; text stays in Instagram's safe area.
 */
export const SWELL_FPS = 60;
const S = {
  hook: [0, 210], noidea: [210, 360], turn: [360, 480], telegram: [480, 780], live: [780, 990],
  cement: [990, 1380], ra: [1380, 1770], digest: [1770, 2010], every: [2010, 2160], end: [2160, 2400],
} as const;
export const SWELL_FRAMES = 2400;
const W = 1080;

// src/index.css (light theme)
const T = {
  primary: "#1D4ED8", primaryDeep: "#1A3FAF", onDark: "#A8C2FF", navy: "#12203F", edge: "#1E2B4D",
  page: "#F5F7FA", panel: "#FFFFFF", ink: "#0F172A", muted: "#56637A", divider: "#E1E6EE",
  success: "#046A4E", successTint: "#E6F2EE", successOnDark: "#34D399", danger: "#B3261E", dangerTint: "#FBEAE8",
};
const DISPLAY = 'Manrope, "Helvetica Neue", Arial, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

const ease = Easing.bezier(0.22, 1, 0.36, 1);
const p = (f: number, a: number, b: number, e = ease) =>
  interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });
const label: React.CSSProperties = { fontFamily: DISPLAY, fontSize: 20, fontWeight: 800, letterSpacing: "0.16em", textTransform: "uppercase", color: T.muted };
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

/* ------------------------------------------------------------ grounds -- */
type G = "navy" | "cobalt" | "page";
const Ground: React.FC<{ g: G }> = ({ g }) => {
  const f = useCurrentFrame();
  if (g === "page") return <AbsoluteFill style={{ background: T.page }} />;
  const base = g === "navy"
    ? `linear-gradient(${165 + Math.sin(f / 90) * 10}deg, ${T.navy} 0%, #16295A 55%, ${T.primaryDeep} 100%)`
    : `linear-gradient(${165 + Math.sin(f / 90) * 10}deg, ${T.primaryDeep} 0%, ${T.primary} 45%, #5B87FF 75%, ${T.onDark} 100%)`;
  return (
    <AbsoluteFill style={{ background: base }}>
      <AbsoluteFill style={{ background: `radial-gradient(55% 35% at ${50 + Math.sin(f / 70) * 18}% ${42 + Math.cos(f / 85) * 10}%, rgba(168,194,255,${g === "navy" ? 0.28 : 0.35}), rgba(168,194,255,0))` }} />
    </AbsoluteFill>
  );
};

/* ------------------------------------- a line that grows into a panel -- */
const Grow: React.FC<{ w: number; h: number; y: number; at?: number; r?: number; bg?: string; children?: React.ReactNode }> = ({ w, h, y, at = 0, r = 28, bg = T.panel, children }) => {
  const f = useCurrentFrame();
  const a = p(f, at, at + 14), b = p(f, at + 10, at + 24);
  const ww = 14 + (w - 14) * a, hh = 5 + (h - 5) * b;
  return (
    <div style={{ position: "absolute", left: (W - ww) / 2, top: y + (h - hh) / 2, width: ww, height: hh, borderRadius: Math.min(r, hh / 2), background: bg, overflow: "hidden",
      border: `1px solid ${bg === T.panel ? T.divider : "transparent"}`, boxShadow: "0 24px 60px rgba(15,23,42,.18), 0 2px 6px rgba(15,23,42,.06)" }}>
      <div style={{ opacity: p(f, at + 20, at + 30), width: w, height: h, position: "absolute", left: (ww - w) / 2, top: (hh - h) / 2 }}>{children}</div>
    </div>
  );
};

const Typed: React.FC<{ text: string; at: number; cps?: number; caret?: boolean; color?: string }> = ({ text, at, cps = 2.4, caret = true, color = T.primary }) => {
  const f = useCurrentFrame();
  const n = Math.max(0, Math.min(text.length, Math.floor((f - at) / cps)));
  const on = caret && (n < text.length || Math.floor(f / 18) % 2 === 0);
  return (<>{text.slice(0, n)}<span style={{ display: "inline-block", width: 3, height: "1em", background: color, marginLeft: 3, verticalAlign: "-0.12em", opacity: on ? 1 : 0 }} /></>);
};

/** Words that rise in, one after another. */
const Rise: React.FC<{ text: string; at?: number; per?: number; style?: React.CSSProperties }> = ({ text, at = 0, per = 4, style }) => {
  const f = useCurrentFrame();
  return (
    <span style={style}>
      {text.split(" ").map((w, i) => {
        const o = p(f, at + i * per, at + i * per + 16);
        return <span key={i} style={{ display: "inline-block", opacity: o, transform: `translateY(${(1 - o) * 24}px)`, filter: `blur(${(1 - o) * 6}px)`, marginRight: "0.26em" }}>{w}</span>;
      })}
    </span>
  );
};

/**
 * The caption band at the top of a scene: the problem (kicker + question),
 * then, at `answerAt`, the answer replaces it. Big enough to read on a phone.
 */
const Caption: React.FC<{ n?: number; q: string; a?: string; answerAt?: number; dark?: boolean }> = ({ n, q, a, answerAt = 9999, dark }) => {
  const f = useCurrentFrame();
  const showA = a && f >= answerAt;
  const ink = dark ? "#fff" : T.ink;
  return (
    <div style={{ position: "absolute", left: 90, width: 900, top: 300, fontFamily: DISPLAY }}>
      {n && <div style={{ ...label, color: dark ? T.onDark : T.primary, marginBottom: 16, opacity: p(f, 0, 10) }}>Problem {n}</div>}
      <div key={showA ? "a" : "q"} style={{ fontSize: 58, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.08, color: showA ? (dark ? T.onDark : T.primary) : ink }}>
        <Rise text={showA ? a! : q} at={showA ? answerAt : 2} per={3} />
      </div>
    </div>
  );
};

/* ------------------------------------------------- 0. 9 pm, three calls -- */
const Call: React.FC<{ y: number; at: number; who: string; note: string }> = ({ y, at, who, note }) => (
  <Grow w={820} h={120} y={y} at={at} r={30}>
    <div style={{ position: "absolute", left: 30, top: 26, width: 68, height: 68, borderRadius: 34, background: T.dangerTint, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width="34" height="34" viewBox="0 0 24 24"><path d="M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.6 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1 11.4 11.4 0 00.6 3.6 1 1 0 01-.25 1z" fill={T.danger} /></svg>
    </div>
    <div style={{ position: "absolute", left: 124, top: 22, fontFamily: DISPLAY, fontSize: 36, fontWeight: 700, color: T.ink }}>{who}</div>
    <div style={{ position: "absolute", left: 124, top: 70, fontFamily: DISPLAY, fontSize: 26, fontWeight: 600, color: T.danger }}>{note}</div>
  </Grow>
);
const Hook: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Ground g="navy" />
      <div style={{ position: "absolute", left: 0, right: 0, top: 380, textAlign: "center", fontFamily: MONO, fontSize: 150, fontWeight: 700, color: "#fff", letterSpacing: "-0.04em", opacity: p(f, 0, 14) }}>
        9:0{Math.min(4, Math.floor(f / 40))} PM
      </div>
      <Call y={700} at={30} who="Site engineer" note="Missed call · 3" />
      <Call y={850} at={70} who="Store keeper" note="Busy" />
      <Call y={1000} at={110} who="Labour contractor" note="Says 26 workers came" />
    </AbsoluteFill>
  );
};
const NoIdea: React.FC = () => (
  <AbsoluteFill>
    <Ground g="page" />
    <div style={{ position: "absolute", left: 90, right: 90, top: 760, fontFamily: DISPLAY, fontSize: 92, fontWeight: 800, letterSpacing: "-0.035em", lineHeight: 1.05, color: T.ink }}>
      <Rise text="Still no idea what happened on site today." per={5} />
    </div>
  </AbsoluteFill>
);
const Turn: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Ground g="navy" />
      <div style={{ position: "absolute", left: 0, right: 0, top: 640, display: "flex", justifyContent: "center" }}><Mark size={170} at={0} /></div>
      <div style={{ position: "absolute", left: 90, right: 90, top: 880, textAlign: "center", fontFamily: DISPLAY, fontSize: 66, fontWeight: 800, letterSpacing: "-0.03em", color: "#fff", opacity: p(f, 0, 2) }}>
        <Rise text="Sitetru: every site, in one place." at={14} per={4} />
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------- 1. the site engineer, on Telegram -- */
const Bubble: React.FC<{ at: number; right?: boolean; children: React.ReactNode; y: number; w?: number }> = ({ at, right, children, y, w }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f - at, fps, config: { damping: 14, mass: 0.6 } });
  return (
    <div style={{ position: "absolute", top: y, [right ? "right" : "left"]: 110, width: w, opacity: Math.min(1, s * 1.5), transform: `translateY(${(1 - s) * 30}px) scale(${0.9 + 0.1 * s})`,
      transformOrigin: right ? "100% 100%" : "0 100%", background: right ? T.primary : T.panel, color: right ? "#fff" : T.ink, borderRadius: 28,
      [right ? "borderBottomRightRadius" : "borderBottomLeftRadius"]: 8, padding: "20px 28px", fontFamily: DISPLAY, fontSize: 32, fontWeight: 600,
      boxShadow: "0 12px 30px rgba(15,23,42,.12)", border: right ? "none" : `1px solid ${T.divider}` } as React.CSSProperties}>{children}</div>
  );
};
const BotBtn: React.FC<{ t: string; hot?: boolean }> = ({ t, hot }) => (
  <div style={{ flex: 1, height: 64, borderRadius: 16, background: hot ? T.primary : T.page, color: hot ? "#fff" : T.ink, border: `1px solid ${hot ? T.primary : T.divider}`,
    display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY, fontSize: 26, fontWeight: 700 }}>{t}</div>
);
const Telegram: React.FC = () => {
  const f = useCurrentFrame();
  const sent = f >= 120, save = f >= 200;
  return (
    <AbsoluteFill>
      <Ground g="page" />
      <Caption n={1} q="You find out at night." a="Your site engineer reports from Telegram." answerAt={70} />
      <div style={{ ...label, position: "absolute", left: 110, top: 540, color: T.muted, opacity: p(f, 70, 82) }}>Sitetru bot · Telegram</div>
      <Bubble at={80} y={590}>Progress? <span style={{ color: T.muted, fontStyle: "italic" }}>Tap a number, or type one.</span></Bubble>
      {sent && <Bubble at={120} right y={710}><span style={{ fontFamily: MONO }}>65</span></Bubble>}
      {f >= 136 && (
        <Bubble at={136} y={820} w={760}>
          <div style={{ fontWeight: 800, fontSize: 30 }}>BRICKWORK / BLOCKWORK</div>
          <div style={{ fontSize: 28, color: T.muted, marginTop: 4 }}>Today · <span style={{ fontFamily: MONO, color: T.primary, fontWeight: 700 }}>65%</span></div>
          <div style={{ display: "flex", gap: 12, marginTop: 18 }}><BotBtn t="✓ Save" hot={save} /><BotBtn t="+ Labour" /></div>
          <div style={{ display: "flex", gap: 12, marginTop: 12 }}><BotBtn t="+ Materials" /><BotBtn t="+ Photo" /></div>
        </Bubble>
      )}
      <Grow w={860} h={110} y={1320} at={76} r={55}>
        <div style={{ position: "absolute", left: 40, top: 28, fontFamily: MONO, fontSize: 40, color: T.ink }}>{sent ? <span style={{ color: T.muted, fontFamily: DISPLAY, fontSize: 32 }}>Message</span> : <Typed text="65" at={96} cps={8} />}</div>
        <div style={{ position: "absolute", right: 18, top: 15, width: 80, height: 80, borderRadius: 40, background: f >= 108 && !sent ? T.primary : T.page,
          display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="34" height="34" viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2.5-6.5z" fill={f >= 108 && !sent ? "#fff" : T.muted} /></svg>
        </div>
      </Grow>
      {save && <div style={{ ...label, fontSize: 24, position: "absolute", left: 0, right: 0, top: 1240, textAlign: "center", color: T.success, opacity: p(f, 200, 212) }}>✓ Logged to Sample Residence — Plot 12</div>}
    </AbsoluteFill>
  );
};

/* ---------------------------------------- ... and you see it, live -- */
const Panel: React.FC<{ y: number; at: number; h: number; x?: number; w?: number; children: React.ReactNode }> = ({ y, at, h, x = 110, w = 860, children }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f - at, fps, config: { damping: 15, mass: 0.7 } });
  return (
    <div style={{ position: "absolute", left: x, width: w, top: y + (1 - s) * 140, height: h, borderRadius: 28, background: T.panel, opacity: Math.min(1, s * 1.4),
      border: `1px solid ${T.divider}`, boxShadow: "0 24px 60px rgba(10,25,80,.28)", padding: "26px 34px", fontFamily: DISPLAY }}>{children}</div>
  );
};
const Count: React.FC<{ to: number; at: number; from?: number; fmt?: (n: number) => string; style?: React.CSSProperties }> = ({ to, at, from = 0, fmt = (n) => Math.round(n).toLocaleString("en-IN"), style }) => {
  const f = useCurrentFrame();
  return <span style={{ fontFamily: MONO, fontWeight: 700, ...style }}>{fmt(from + (to - from) * p(f, at, at + 40))}</span>;
};
const Stat: React.FC<{ k: string; children: React.ReactNode }> = ({ k, children }) => (
  <div><div style={{ ...label, fontSize: 18 }}>{k}</div><div style={{ marginTop: 8, fontSize: 34, color: T.ink }}>{children}</div></div>
);
const Live: React.FC = () => (
  <AbsoluteFill>
    <Ground g="cobalt" />
    <Caption q="You see it live." a="No more 9 pm calls." answerAt={110} dark />
    <Panel y={560} at={6} h={300}>
      <div style={{ fontSize: 36, fontWeight: 800, color: T.ink }}>Daily Progress</div>
      <div style={{ ...label, fontSize: 16, marginTop: 4 }}>Tasks logged today</div>
      <div style={{ height: 1, background: T.divider, margin: "18px 0" }} />
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div><div style={{ fontSize: 32, fontWeight: 800, color: T.ink }}>Brickwork / blockwork</div><div style={{ ...label, fontSize: 17, marginTop: 6 }}>By Suresh · Site engineer</div></div>
        <div style={{ textAlign: "right" }}><Count to={65} at={20} fmt={(n) => `${Math.round(n)}%`} style={{ fontSize: 48, color: T.primary, fontFamily: DISPLAY, fontWeight: 800 }} /><div style={{ ...label, fontSize: 15 }}>Cum. progress</div></div>
      </div>
      <div style={{ display: "flex", gap: 60, fontSize: 28, color: T.ink, marginTop: 14 }}>
        <span>Mason <b style={{ fontFamily: MONO, marginLeft: 12 }}>8</b></span><span>Helper <b style={{ fontFamily: MONO, marginLeft: 12 }}>14</b></span>
      </div>
    </Panel>
    <Panel y={890} at={26} h={190}>
      <div style={{ ...label, fontSize: 18 }}>Site-wide rollup · Total workforce</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 18, marginTop: 14 }}>
        <Count to={22} at={40} style={{ fontSize: 84, color: T.ink, fontFamily: DISPLAY, fontWeight: 800 }} />
        <span style={{ ...label, fontSize: 20 }}>Deployed</span>
      </div>
    </Panel>
  </AbsoluteFill>
);

/* ----------------------------------------------------- 2. the cement -- */
const Cement: React.FC = () => {
  const f = useCurrentFrame();
  const typedAt = 250;
  const typed = Math.max(0, Math.min(3, Math.floor((f - typedAt) / 10)));
  const val = ["420", "4", "40", "400"][typed] ?? "420";
  const variance = typed === 0 ? 0 : Number(val) - 420;
  return (
    <AbsoluteFill>
      <Ground g="page" />
      <Caption n={2} q="Where did the cement go?" a="Every bag in, every bag used. Count it — the gap shows." answerAt={90} />
      <Panel y={640} at={10} h={300}>
        <div style={{ ...label, fontSize: 18 }}>Stock card</div>
        <div style={{ fontSize: 36, fontWeight: 800, color: T.ink, marginTop: 4 }}>OPC 53 Grade Cement</div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 26 }}>
          <Stat k="Received"><Count to={596} at={30} /> <small style={{ fontSize: 20, color: T.muted }}>Bag</small></Stat>
          <Stat k="Used"><Count to={1860} at={30} /> <small style={{ fontSize: 20, color: T.muted }}>Bag</small></Stat>
          <Stat k="In stock"><Count to={420} at={30} style={{ color: T.primary }} /> <small style={{ fontSize: 20, color: T.muted }}>Bag</small></Stat>
        </div>
        <div style={{ ...label, fontSize: 16, marginTop: 22, color: T.muted }}>GRN-2026-0032 · PO-2026-0019 · Sample Cement Supplier</div>
      </Panel>
      {/* Reconciliation: the physical count */}
      <Panel y={980} at={190} h={330}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 34, fontWeight: 800, color: T.ink }}>OPC 53 Grade Cement</div>
          <div style={{ fontFamily: MONO, fontSize: 28, fontWeight: 700, padding: "8px 18px", borderRadius: 12, background: variance < 0 ? T.dangerTint : T.page, color: variance < 0 ? T.danger : T.muted,
            transform: `scale(${typed === 3 ? 1 + 0.15 * (1 - p(f, typedAt + 30, typedAt + 46)) : 1})` }}>{variance > 0 ? "+" : ""}{variance.toFixed(1)} Bag</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 26, alignItems: "flex-end" }}>
          <Stat k="System qty"><span style={{ fontFamily: MONO, fontWeight: 700, color: T.muted }}>420.0</span></Stat>
          <div><div style={{ ...label, fontSize: 18 }}>Physical count</div>
            <div style={{ marginTop: 8, width: 330, height: 84, borderRadius: 16, border: `3px solid ${f >= typedAt - 10 ? T.primary : T.divider}`, display: "flex", alignItems: "center", justifyContent: "center",
              fontFamily: MONO, fontSize: 40, fontWeight: 700, color: T.ink }}>{val}</div></div>
        </div>
        <div style={{ marginTop: 20, height: 64, borderRadius: 16, background: T.success, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", ...label, fontSize: 24, letterSpacing: "0.2em" }}>
          <span style={{ color: "#fff" }}>Sync</span>
        </div>
      </Panel>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------ 3. the RA bill -- */
const ROWS = [
  ["19 Nov", "Brickwork / blockwork", "Mason × 9, Helper × 15, Bar Bender × 2", 20400],
  ["20 Nov", "Brickwork / blockwork", "Mason × 8, Helper × 13", 16050],
  ["22 Nov", "Electrical conduiting", "Mason × 3, Helper × 6", 6750],
  ["23 Nov", "Brickwork / blockwork", "Mason × 8, Helper × 14, Scaffolding (lump sum)", 28700],
] as const;
const RA: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Ground g="cobalt" />
      <Caption n={3} q="Paying for the same day twice?" a="Every RA bill comes from daily logs. A paid day is never billed again." answerAt={90} dark />
      <Panel y={660} at={10} h={190}>
        <div style={{ ...label, fontSize: 18 }}>RA statement · Sample Labour Contractor</div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 22 }}>
          <Stat k="Paid"><Count to={42150} at={24} fmt={inr} style={{ color: T.success }} /></Stat>
          <Stat k="Owed now"><Count to={34500} at={24} fmt={inr} style={{ color: T.danger }} /></Stat>
          <Stat k="Yet to certify"><Count to={176050} at={24} fmt={inr} style={{ color: T.primary }} /></Stat>
        </div>
      </Panel>
      <Panel y={880} at={60} h={470}>
        <div style={{ display: "flex", justifyContent: "space-between" }}><div style={{ ...label, fontSize: 18, color: T.ink }}>Yet to be certified</div><div style={{ ...label, fontSize: 18 }}>11 daily logs</div></div>
        {ROWS.map(([d, task, who, amt], i) => {
          const o = p(f, 80 + i * 14, 96 + i * 14);
          return (
            <div key={i} style={{ display: "flex", gap: 20, alignItems: "flex-start", padding: "16px 0", borderTop: `1px solid ${T.divider}`, marginTop: i ? 0 : 14, opacity: o, transform: `translateX(${(1 - o) * 40}px)` }}>
              <div style={{ fontFamily: MONO, fontSize: 24, color: T.muted, width: 110 }}>{d}</div>
              <div style={{ flex: 1 }}><div style={{ fontSize: 26, fontWeight: 700, color: T.ink }}>{task}</div><div style={{ fontSize: 21, color: T.muted, marginTop: 2 }}>{who}</div></div>
              <div style={{ fontFamily: MONO, fontSize: 26, fontWeight: 700, color: T.ink }}>{inr(amt as number)}</div>
            </div>
          );
        })}
      </Panel>
    </AbsoluteFill>
  );
};

/* ------------------------------------ 4. Project Insights, streaming -- */
// The demo's own Executive digest (src/demo/demoData.ts); ** marks bold, as in the app.
const DIGEST = [
  "Sample Residence is **43% built** with **50% of the budget drawn,** so spend is running a little ahead of progress but stays inside the sanctioned amount.",
  "• First floor blockwork is the active front at 65%, with 22 workers on site yesterday.",
  "• Labour is the one head running over: **₹9.06L spent against ₹3.34L planned.**",
];
const Digest: React.FC = () => {
  const f = useCurrentFrame();
  const words = DIGEST.flatMap((l, li) => {
    let bold = false;
    return l.split(" ").map((raw) => {
      if (raw.startsWith("**")) bold = true;
      const w = { w: raw.replace(/\*\*/g, ""), li, b: bold };
      if (raw.endsWith("**")) bold = false;
      return w;
    });
  });
  const shown = Math.floor(Math.max(0, f - 40) * 0.5);
  const zoom = 1 + 0.14 * p(f, 120, 240, Easing.bezier(0.45, 0, 0.2, 1));
  return (
    <AbsoluteFill>
      <Ground g="page" />
      <Caption q="And the whole project, in plain words." />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1920, transformOrigin: "540px 900px", transform: `scale(${zoom})` }}>
        <Grow w={880} h={680} y={600} at={10} r={32}>
          <div style={{ position: "absolute", left: 44, top: 40, right: 44, fontFamily: DISPLAY }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span style={{ fontSize: 30, color: T.primary }}>✦</span><span style={{ ...label, color: T.ink }}>Executive digest</span>
              <span style={{ ...label, fontSize: 16, marginLeft: "auto" }}>Project Insights</span>
            </div>
            <div style={{ height: 1, background: T.divider, margin: "22px 0" }} />
            {DIGEST.map((_, li) => (
              <div key={li} style={{ fontSize: 31, lineHeight: 1.5, color: T.ink, marginBottom: 18, fontWeight: 500 }}>
                {words.map((x, i) => (x.li === li && i < shown ? <span key={i} style={{ fontWeight: x.b ? 800 : 500 }}>{x.w} </span> : null))}
              </div>
            ))}
          </div>
        </Grow>
      </div>
    </AbsoluteFill>
  );
};

/* --------------------------------------------------- every ___ -- */
const GradWord: React.FC<{ word: string; colors: string; at: number }> = ({ word, colors, at }) => {
  const f = useCurrentFrame();
  const o = p(f, at, at + 14);
  return (
    <span style={{ display: "inline-block", backgroundImage: `linear-gradient(90deg, ${colors})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
      opacity: o, filter: `blur(${(1 - o) * 10}px)`, transform: `translateY(${(1 - o) * 10}px)` }}>{word}</span>
  );
};
const Every: React.FC = () => {
  const f = useCurrentFrame();
  const words: [string, string][] = [["site.", `${T.primary}, #5B87FF`], ["rupee.", `${T.success}, ${T.successOnDark}`], ["day.", `${T.navy}, ${T.primary}`]];
  const i = Math.min(2, Math.floor(f / 50));
  return (
    <AbsoluteFill>
      <Ground g="page" />
      <div style={{ position: "absolute", left: 90, right: 90, top: 860, textAlign: "center", fontFamily: DISPLAY, fontSize: 112, fontWeight: 800, letterSpacing: "-0.035em", color: T.ink }}>
        Every <GradWord key={i} word={words[i][0]} colors={words[i][1]} at={i * 50} />
      </div>
    </AbsoluteFill>
  );
};

/* -------------------------------------------------- Founding 100 -- */
const End: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Ground g="navy" />
      <div style={{ position: "absolute", left: 0, right: 0, top: 420, display: "flex", justifyContent: "center" }}><Mark size={140} at={2} /></div>
      <div style={{ ...label, fontSize: 24, position: "absolute", left: 0, right: 0, top: 620, textAlign: "center", color: T.onDark, opacity: p(f, 14, 26) }}>✦ Founding 100</div>
      <div style={{ position: "absolute", left: 90, right: 90, top: 670, textAlign: "center", fontFamily: DISPLAY, fontSize: 100, fontWeight: 800, letterSpacing: "-0.035em", color: "#fff", lineHeight: 1.02 }}>
        <Rise text="3 months free." at={18} per={5} />
      </div>
      <div style={{ position: "absolute", left: 110, right: 110, top: 800, textAlign: "center", fontFamily: DISPLAY, fontSize: 36, fontWeight: 600, color: "rgba(255,255,255,.82)", lineHeight: 1.35, opacity: p(f, 40, 56) }}>
        For the first 100 workspaces. Log 5 daily reports in your first 14 days. No card to start.
      </div>
      <Grow w={720} h={116} y={1000} at={60} r={30} bg={T.primary}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 34, textAlign: "center", fontFamily: DISPLAY, fontSize: 40, fontWeight: 800, color: "#fff" }}>
          <Typed text="Apply for Founding 100 →" at={82} cps={1.6} caret={false} />
        </div>
      </Grow>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1160, textAlign: "center", fontFamily: DISPLAY, fontSize: 44, fontWeight: 800, color: "#fff", opacity: p(f, 130, 146) }}>sitetru.com</div>
    </AbsoluteFill>
  );
};

export const Swell: React.FC = () => {
  const seq = (k: keyof typeof S, el: React.ReactNode) => <Sequence from={S[k][0]} durationInFrames={S[k][1] - S[k][0]}>{el}</Sequence>;
  return (
    <AbsoluteFill style={{ background: T.page }}>
      <Fonts />
      {seq("hook", <Hook />)}
      {seq("noidea", <NoIdea />)}
      {seq("turn", <Turn />)}
      {seq("telegram", <Telegram />)}
      {seq("live", <Live />)}
      {seq("cement", <Cement />)}
      {seq("ra", <RA />)}
      {seq("digest", <Digest />)}
      {seq("every", <Every />)}
      {seq("end", <End />)}
    </AbsoluteFill>
  );
};
