import React from "react";
import { AbsoluteFill, Easing, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Fonts } from "../film/Fonts";
import { Mark } from "../kinetic/Mark";

/**
 * "Swell": a 15 s UI-animation spot in the minimal SaaS-demo grammar (one
 * element per scene, a line that grows into a card, typing, a word swap in
 * gradient, cards that stack, text that streams and is zoomed into, an end
 * pill), drawn entirely in Sitetru's own palette and interface.
 *
 * Every component is the app's: the project header with its Online chip, the
 * Telegram bot's own prompts and buttons, the Daily Progress card, the stock
 * card's figures, the RA statement tiles, Project Insights' Executive digest
 * (the demo's own text, src/demo/demoData.ts), and the landing page's
 * "Apply for Founding 100" button. Figures are the demo project's.
 * Tokens mirror src/index.css. Text stays in Instagram's safe area.
 */
export const SWELL_FPS = 60;
const S = { project: [0, 132], telegram: [132, 300], words: [300, 408], cards: [408, 576], digest: [576, 738], end: [738, 900] } as const;
export const SWELL_FRAMES = 900;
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
const Ground: React.FC<{ g: "navy" | "cobalt" | "page" }> = ({ g }) => {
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
      border: `1px solid ${T.divider}`, boxShadow: "0 24px 60px rgba(15,23,42,.18), 0 2px 6px rgba(15,23,42,.06)" }}>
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

/* ------------------------------------------- 1. the project, Online -- */
const Project: React.FC = () => {
  const f = useCurrentFrame();
  const pulse = (Math.sin((f - 70) / 7) + 1) / 2;
  return (
    <AbsoluteFill>
      <Ground g="navy" />
      <div style={{ ...label, position: "absolute", left: 0, right: 0, top: 740, textAlign: "center", color: T.onDark, opacity: p(f, 30, 44) }}>Your project</div>
      <Grow w={880} h={180} y={800} at={6}>
        <div style={{ position: "absolute", left: 44, top: 40, fontFamily: DISPLAY, fontSize: 44, fontWeight: 700, color: T.ink, letterSpacing: "-0.02em" }}>
          <Typed text="Sample Residence — Plot 12" at={34} cps={1.1} caret={false} />
        </div>
        <div style={{ position: "absolute", left: 44, top: 106, fontFamily: DISPLAY, fontSize: 26, fontWeight: 600, color: T.muted, opacity: p(f, 58, 70) }}>G+2 residential · 3,200 sq ft · Madurai</div>
        {/* The app's Online chip */}
        <div style={{ position: "absolute", right: 40, top: 44, height: 50, padding: "0 20px", borderRadius: 25, background: T.successTint, border: "2px solid #BFE0D2",
          display: "flex", alignItems: "center", gap: 10, fontFamily: DISPLAY, fontSize: 24, fontWeight: 700, color: T.success, opacity: p(f, 64, 74), transform: `scale(${0.8 + 0.2 * p(f, 64, 76)})` }}>
          <span style={{ width: 14, height: 14, borderRadius: 7, background: T.success, boxShadow: `0 0 0 ${4 + pulse * 6}px rgba(4,106,78,${0.25 - pulse * 0.2})` }} />Online
        </div>
      </Grow>
    </AbsoluteFill>
  );
};

/* ------------------------------- 2. the site engineer, on Telegram -- */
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
    display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY, fontSize: 26, fontWeight: 700, transition: "none" }}>{t}</div>
);
const Telegram: React.FC = () => {
  const f = useCurrentFrame();
  const sent = f >= 86;
  const save = f >= 140;
  return (
    <AbsoluteFill>
      <Ground g="page" />
      <div style={{ ...label, position: "absolute", left: 0, right: 0, top: 380, textAlign: "center", color: T.primary, opacity: p(f, 4, 16) }}>Site engineer · Telegram</div>
      <Bubble at={8} y={470}>Progress? <span style={{ color: T.muted, fontStyle: "italic" }}>Tap a number, or type one.</span></Bubble>
      {sent && <Bubble at={86} right y={600}><span style={{ fontFamily: MONO }}>65</span></Bubble>}
      {f >= 100 && (
        <Bubble at={100} y={720} w={760}>
          <div style={{ fontWeight: 800, fontSize: 30 }}>BRICKWORK / BLOCKWORK</div>
          <div style={{ fontSize: 28, color: T.muted, marginTop: 4 }}>Today · <span style={{ fontFamily: MONO, color: T.primary, fontWeight: 700 }}>65%</span></div>
          <div style={{ display: "flex", gap: 12, marginTop: 18 }}><BotBtn t="✓ Save" hot={save} /><BotBtn t="+ Labour" /></div>
          <div style={{ display: "flex", gap: 12, marginTop: 12 }}><BotBtn t="+ Materials" /><BotBtn t="+ Photo" /></div>
        </Bubble>
      )}
      {/* The message box, grown from a line; typing "65", then sent. */}
      <Grow w={860} h={110} y={1230} at={20} r={55}>
        <div style={{ position: "absolute", left: 40, top: 28, fontFamily: MONO, fontSize: 40, color: T.ink }}>{sent ? <span style={{ color: T.muted, fontFamily: DISPLAY, fontSize: 32 }}>Message</span> : <Typed text="65" at={50} cps={10} />}</div>
        <div style={{ position: "absolute", right: 18, top: 15, width: 80, height: 80, borderRadius: 40, background: f >= 74 && !sent ? T.primary : T.page,
          display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${f >= 80 && f < 92 ? 0.9 : 1})` }}>
          <svg width="34" height="34" viewBox="0 0 24 24"><path d="M4 12l16-8-6 16-2.5-6.5z" fill={f >= 74 && !sent ? "#fff" : T.muted} /></svg>
        </div>
      </Grow>
      {save && <div style={{ ...label, position: "absolute", left: 0, right: 0, top: 1130, textAlign: "center", color: T.success, opacity: p(f, 140, 150) }}>✓ Logged to Sample Residence — Plot 12</div>}
    </AbsoluteFill>
  );
};

/* --------------------------------------------------- 3. every ___ -- */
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
  const i = Math.min(2, Math.floor(f / 36));
  return (
    <AbsoluteFill>
      <Ground g="page" />
      <div style={{ position: "absolute", left: 90, right: 90, top: 860, textAlign: "center", fontFamily: DISPLAY, fontSize: 104, fontWeight: 700, letterSpacing: "-0.035em", color: T.ink }}>
        Every <GradWord key={i} word={words[i][0]} colors={words[i][1]} at={i * 36} />
      </div>
    </AbsoluteFill>
  );
};

/* ----------------------------------- 4. the app's own cards, stacking -- */
const Panel: React.FC<{ y: number; at: number; h: number; children: React.ReactNode }> = ({ y, at, h, children }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f - at, fps, config: { damping: 15, mass: 0.7 } });
  return (
    <div style={{ position: "absolute", left: 110, width: 860, top: y + (1 - s) * 140, height: h, borderRadius: 28, background: T.panel, opacity: Math.min(1, s * 1.4),
      border: `1px solid ${T.divider}`, boxShadow: "0 24px 60px rgba(10,25,80,.28)", padding: "26px 34px", fontFamily: DISPLAY }}>{children}</div>
  );
};
const Count: React.FC<{ to: number; at: number; fmt?: (n: number) => string; style?: React.CSSProperties }> = ({ to, at, fmt = (n) => Math.round(n).toLocaleString("en-IN"), style }) => {
  const f = useCurrentFrame();
  return <span style={{ fontFamily: MONO, fontWeight: 700, ...style }}>{fmt(to * p(f, at, at + 40))}</span>;
};
const Stat: React.FC<{ k: string; children: React.ReactNode }> = ({ k, children }) => (
  <div><div style={{ ...label, fontSize: 18 }}>{k}</div><div style={{ marginTop: 8, fontSize: 34, color: T.ink }}>{children}</div></div>
);
const Cards: React.FC = () => (
  <AbsoluteFill>
    <Ground g="cobalt" />
    {/* Daily Progress card */}
    <Panel y={440} at={4} h={250}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div><div style={{ fontSize: 34, fontWeight: 800, color: T.ink }}>Brickwork / blockwork</div><div style={{ ...label, fontSize: 18, marginTop: 6 }}>By Suresh · Site engineer</div></div>
        <div style={{ textAlign: "right" }}><Count to={65} at={14} fmt={(n) => `${Math.round(n)}%`} style={{ fontSize: 46, color: T.primary, fontFamily: DISPLAY, fontWeight: 800 }} /><div style={{ ...label, fontSize: 16 }}>Cum. progress</div></div>
      </div>
      <div style={{ height: 1, background: T.divider, margin: "18px 0 14px" }} />
      <div style={{ display: "flex", gap: 60, fontSize: 28, color: T.ink }}>
        <span>Mason <b style={{ fontFamily: MONO, marginLeft: 12 }}>8</b></span><span>Helper <b style={{ fontFamily: MONO, marginLeft: 12 }}>14</b></span>
      </div>
    </Panel>
    {/* Stock card */}
    <Panel y={720} at={12} h={230}>
      <div style={{ ...label, fontSize: 18 }}>Stock card</div>
      <div style={{ fontSize: 34, fontWeight: 800, color: T.ink, marginTop: 4 }}>OPC 53 Grade Cement</div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20 }}>
        <Stat k="Received"><Count to={596} at={22} /> <small style={{ fontSize: 20, color: T.muted }}>Bag</small></Stat>
        <Stat k="Used"><Count to={1860} at={22} /> <small style={{ fontSize: 20, color: T.muted }}>Bag</small></Stat>
        <Stat k="In stock"><Count to={420} at={22} style={{ color: T.primary }} /> <small style={{ fontSize: 20, color: T.muted }}>Bag</small></Stat>
      </div>
    </Panel>
    {/* RA statement */}
    <Panel y={980} at={20} h={230}>
      <div style={{ ...label, fontSize: 18 }}>RA statement</div>
      <div style={{ fontSize: 34, fontWeight: 800, color: T.ink, marginTop: 4 }}>Sample Labour Contractor</div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20 }}>
        <Stat k="Paid"><Count to={42150} at={30} fmt={inr} style={{ color: T.success }} /></Stat>
        <Stat k="Owed now"><Count to={34500} at={30} fmt={inr} style={{ color: T.danger }} /></Stat>
        <Stat k="Yet to certify"><Count to={176050} at={30} fmt={inr} style={{ color: T.primary }} /></Stat>
      </div>
    </Panel>
  </AbsoluteFill>
);

/* ------------------------------------ 5. Project Insights, streaming -- */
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
      const startB = raw.startsWith("**"), endB = raw.endsWith("**");
      if (startB) bold = true;
      const w = { w: raw.replace(/\*\*/g, ""), li, b: bold };
      if (endB) bold = false;
      return w;
    });
  });
  const shown = Math.floor(Math.max(0, f - 22) * 0.75);
  const zoom = 1 + 1.1 * p(f, 50, 156, Easing.bezier(0.45, 0, 0.2, 1));
  return (
    <AbsoluteFill>
      <Ground g="page" />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 1920, transformOrigin: "150px 700px", transform: `scale(${zoom}) translateY(${-p(f, 70, 160) * 110}px)` }}>
        <Grow w={880} h={720} y={560} at={0} r={32}>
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

/* -------------------------------------------------- 6. Founding 100 -- */
const End: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Ground g="navy" />
      <div style={{ position: "absolute", left: 0, right: 0, top: 470, display: "flex", justifyContent: "center" }}><Mark size={150} at={2} /></div>
      <div style={{ ...label, position: "absolute", left: 0, right: 0, top: 690, textAlign: "center", color: T.onDark, opacity: p(f, 14, 26) }}>✦ Founding 100</div>
      <div style={{ position: "absolute", left: 90, right: 90, top: 740, textAlign: "center", fontFamily: DISPLAY, fontSize: 96, fontWeight: 800, letterSpacing: "-0.035em", color: "#fff",
        opacity: p(f, 20, 36), transform: `translateY(${(1 - p(f, 20, 36)) * 20}px)` }}>3 months free.</div>
      <div style={{ position: "absolute", left: 120, right: 120, top: 860, textAlign: "center", fontFamily: DISPLAY, fontSize: 32, fontWeight: 600, color: "rgba(255,255,255,.78)", opacity: p(f, 34, 48) }}>
        Log 5 daily reports in your first 14 days. No card to start.
      </div>
      {/* The landing page's button */}
      <Grow w={700} h={112} y={1000} at={44} r={30} bg={T.primary}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 32, textAlign: "center", fontFamily: DISPLAY, fontSize: 38, fontWeight: 800, color: "#fff" }}>
          <Typed text="Apply for Founding 100 →" at={66} cps={1.6} caret={false} />
        </div>
      </Grow>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1150, textAlign: "center", fontFamily: DISPLAY, fontSize: 40, fontWeight: 800, color: "#fff", opacity: p(f, 120, 136) }}>sitetru.com</div>
    </AbsoluteFill>
  );
};

export const Swell: React.FC = () => {
  const seq = (k: keyof typeof S, el: React.ReactNode) => <Sequence from={S[k][0]} durationInFrames={S[k][1] - S[k][0]}>{el}</Sequence>;
  return (
    <AbsoluteFill style={{ background: T.page }}>
      <Fonts />
      {seq("project", <Project />)}
      {seq("telegram", <Telegram />)}
      {seq("words", <Every />)}
      {seq("cards", <Cards />)}
      {seq("digest", <Digest />)}
      {seq("end", <End />)}
    </AbsoluteFill>
  );
};
