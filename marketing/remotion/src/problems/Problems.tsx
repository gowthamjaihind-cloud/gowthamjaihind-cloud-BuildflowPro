import React from "react";
import { AbsoluteFill, Easing, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { C } from "../theme";
import { Fonts, typeStyle } from "../film/Fonts";
import { Grain, Vignette, arrive, smooth } from "../film/Cinema";
import { Mark } from "../kinetic/Mark";
import film from "./problems.json";
import rec from "./events.json";

/**
 * "Three problems": real site problems, answered by real use of the app.
 *
 * Every phone shot is a screencast of the demo build being used at iPhone size
 * (films/problems/record.mjs). The effects follow that recording: the camera
 * pushes in where the real tap landed, the ripple is at the real tap, the glow
 * sits on the real figure at the moment it appeared. Nothing on the phone is
 * drawn by this file.
 *
 * problems.json is the one timeline; films/problems.mjs hands the same cuts
 * and hits to the score, so the music lands on the picture by construction.
 * Text stays inside Instagram's safe area (x 90-960, y 300-1490).
 */

export const PROBLEMS_FPS = film.fps;
const BEAT = (60 / film.bpm) * film.fps; // 15 frames
type Shot = (typeof film.shots)[number] & { from: number; dur: number };
const SHOTS: Shot[] = (() => {
  let at = 0;
  return film.shots.map((s) => {
    const shot = { ...s, from: at, dur: s.beats * BEAT } as Shot;
    at += shot.dur;
    return shot;
  });
})();
export const PROBLEMS_FRAMES = SHOTS.reduce((n, s) => n + s.dur, 0);

const W = 1080, H = 1920;
const ramp = (f: number, [a, b]: [number, number], ease = smooth) =>
  interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

/* ------------------------------------------------------------ backdrop -- */
const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  const a = Math.sin(f / 70) * 120, b = Math.cos(f / 90) * 140;
  return (
    <AbsoluteFill style={{ background: C.surfaceDark, overflow: "hidden" }}>
      <div style={{ position: "absolute", width: 1400, height: 1400, left: -300 + a, top: 200 + b, borderRadius: "50%",
        background: "radial-gradient(circle, rgba(29,78,216,.55) 0%, rgba(29,78,216,0) 60%)", filter: "blur(40px)" }} />
      <div style={{ position: "absolute", width: 1100, height: 1100, right: -400 - a, bottom: -200 + b, borderRadius: "50%",
        background: "radial-gradient(circle, rgba(168,194,255,.22) 0%, rgba(168,194,255,0) 60%)", filter: "blur(40px)" }} />
      {/* A faint site grid, drifting: drawings, not decoration. */}
      <div style={{ position: "absolute", inset: -200, opacity: 0.07, transform: `translateY(${(f * 0.6) % 80}px)`,
        backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "80px 80px" }} />
    </AbsoluteFill>
  );
};

/* ----------------------------------------------- shot envelope (whips) -- */
/** Enters with a whip from the right, leaves with a whip to the left; blur follows speed. */
const Whip: React.FC<{ dur: number; children: React.ReactNode; hit?: boolean }> = ({ dur, children, hit }) => {
  const f = useCurrentFrame();
  const enter = 1 - ramp(f, [0, 7], arrive);
  const exit = ramp(f, [dur - 6, dur], Easing.bezier(0.7, 0, 0.84, 0));
  const x = enter * 260 - exit * 320;
  const blur = enter * 26 + exit * 30;
  const flash = hit ? 1 - ramp(f, [0, 6]) : 0;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `translateX(${x}px) scale(${1 + (hit ? 0.06 * (1 - ramp(f, [0, 10], arrive)) : 0)})`,
        filter: blur > 0.3 ? `blur(${blur}px)` : undefined, opacity: 1 - exit * 0.6 }}>{children}</AbsoluteFill>
      {flash > 0 && <AbsoluteFill style={{ background: "#fff", opacity: flash * 0.55, mixBlendMode: "screen" }} />}
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------ type shots -- */
const Words: React.FC<{ text: string; size: number; color?: string; start?: number; per?: number }> = ({ text, size, color = "#fff", start = 0, per = 3 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ ...typeStyle, fontSize: size, lineHeight: 1.02, fontWeight: 800, letterSpacing: "-0.035em", color, display: "flex", flexWrap: "wrap", gap: `0 ${size * 0.24}px` }}>
      {text.split(" ").map((w, i) => {
        const p = ramp(f, [start + i * per, start + i * per + 9], arrive);
        return (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: size * 0.08 }}>
            <span style={{ display: "inline-block", transform: `translateY(${(1 - p) * 110}%) rotate(${(1 - p) * 4}deg)`, opacity: p }}>{w}</span>
          </span>
        );
      })}
    </div>
  );
};

const TypeShot: React.FC<{ text: string }> = ({ text }) => (
  <AbsoluteFill style={{ padding: "300px 90px 430px", justifyContent: "center" }}>
    <Words text={text} size={text.length < 8 ? 210 : 118} />
  </AbsoluteFill>
);

const Card: React.FC<{ n: number; text: string; dur: number }> = ({ n, text, dur }) => {
  const f = useCurrentFrame();
  const line = ramp(f, [2, 14], arrive);
  const shake = f < 6 ? Math.sin(f * 2.7) * (6 - f) * 2 : 0;
  return (
    <AbsoluteFill style={{ padding: "300px 90px 430px", justifyContent: "center", transform: `translateX(${shake}px)` }}>
      <div style={{ ...typeStyle, fontSize: 36, fontWeight: 800, letterSpacing: "0.2em", color: C.primaryOnDark }}>PROBLEM {n}</div>
      <div style={{ height: 6, width: 870 * line, background: C.primary, margin: "26px 0 34px", borderRadius: 3, boxShadow: `0 0 24px ${C.primary}` }} />
      <Words text={text} size={112} start={3} per={2} />
      <div style={{ ...typeStyle, marginTop: 40, fontSize: 30, fontWeight: 700, color: "rgba(255,255,255,.55)", opacity: ramp(f, [dur - 20, dur - 10]) }}>
        Here's what Sitetru does →
      </div>
    </AbsoluteFill>
  );
};

/* ----------------------------------------------------------- phone shots -- */
type Ev = { kind: string; t: number; x?: number; y?: number; w?: number; h?: number; dy?: number; ms?: number; label?: string; nav?: boolean };
const PH = 1480; // phone screen height on the reel
const PHONE_TOP = 520;
const BEZEL = 22;

interface Key { f: number; tx: number; ty: number; z: number }

const PhoneShot: React.FC<{ clip: string; caption: string; dur: number }> = ({ clip, caption, dur }) => {
  const f = useCurrentFrame();
  const sc = rec.scenes.find((s) => s.id === clip)!;
  const s = PH / sc.height; // video px -> reel px
  const pw = sc.width * s;
  const left = (W - pw) / 2;
  const rate = sc.seconds / (dur / PROBLEMS_FPS);
  const at = (t: number) => (t / rate) * PROBLEMS_FPS; // recording seconds -> shot frame
  const evs = sc.events as Ev[];
  const centre = { x: sc.width / 2, y: sc.height / 2 };

  // Camera keys from the recording: push in on taps and marks, ease back out
  // for scrolls and at the end, so the last beat reveals the whole phone.
  const keys: Key[] = [{ f: 0, tx: centre.x, ty: centre.y, z: 1 }];
  for (const e of evs) {
    const k = at(e.t);
    if (e.kind === "tap" && e.nav) continue; // menu taps: ripple only, no camera move
    if (e.kind === "tap") keys.push({ f: k - 4, tx: e.x!, ty: e.y!, z: e.label === "count" ? 2.05 : 1.42 });
    else if (e.kind === "mark") keys.push({ f: k - 2, tx: e.x! + e.w! / 2, ty: e.y! + e.h! / 2, z: e.label === "variance" || e.label === "system" ? 2.05 : 1.85 });
    else if (e.kind === "scroll") keys.push({ f: k - 2, tx: centre.x, ty: centre.y, z: 1.08 });
  }
  keys.push({ f: dur - 16, tx: centre.x, ty: centre.y, z: 1 });
  keys.sort((a, b) => a.f - b.f);
  // Pull back after a highlight if nothing else happens for ~1.4 s, so the
  // camera never lingers on a corner of a screen that has moved on.
  for (let i = keys.length - 2; i >= 0; i--) {
    const k = keys[i], next = keys[i + 1];
    if (k.z > 1.2 && next.f - k.f > 54) keys.splice(i + 1, 0, { f: k.f + 42, tx: centre.x, ty: centre.y, z: 1.04 });
  }
  let cam = keys[0];
  for (let i = 1; i < keys.length; i++) {
    const p = ramp(f, [keys[i].f, keys[i].f + 12], smooth);
    if (f < keys[i].f) break;
    const prev = cam;
    cam = { f: keys[i].f, tx: prev.tx + (keys[i].tx - prev.tx) * p, ty: prev.ty + (keys[i].ty - prev.ty) * p, z: prev.z + (keys[i].z - prev.z) * p };
  }
  // Keep the zoomed phone's edges from drifting far inside the frame.
  const focusX = 540, focusY = interpolate(cam.z, [1, 1.85], [PHONE_TOP + PH / 2, 1020], { extrapolateRight: "clamp" });
  const px = left + cam.tx * s, py = PHONE_TOP + cam.ty * s;
  const tilt = Math.sin(f / 38) * 5 * (1.9 - cam.z);
  const sweep = ramp(f, [4, 26], smooth);

  return (
    <AbsoluteFill>
      {/* The phone lives below the caption band: a zoom never slides the app under the words. */}
      <AbsoluteFill>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transformOrigin: "0 0",
          transform: `translate(${focusX}px, ${focusY}px) scale(${cam.z}) rotate(${tilt * 0.25}deg) translate(${-px}px, ${-py}px)` }}>
          {/* The phone: a dark bezel, a screen, a soft cobalt light behind it. */}
          {/* Glow behind the phone: a gradient, not a 160 px shadow (cheap to rasterise at 2x zoom). */}
          <div style={{ position: "absolute", left: left - 220, top: PHONE_TOP - 160, width: pw + 440, height: PH + 320,
            background: "radial-gradient(closest-side, rgba(29,78,216,.45), rgba(29,78,216,0))" }} />
          <div style={{ position: "absolute", left: left - BEZEL, top: PHONE_TOP - BEZEL, width: pw + 2 * BEZEL, height: PH + 2 * BEZEL, borderRadius: 86,
            background: "#0B1226", boxShadow: `0 30px 60px rgba(0,0,0,.5), inset 0 0 0 2px ${C.surfaceEdge}` }} />
          <div style={{ position: "absolute", left, top: PHONE_TOP, width: pw, height: PH, borderRadius: 66, overflow: "hidden", background: C.page }}>
            <OffthreadVideo src={staticFile(`problems/${clip}-timed.mp4`)} muted style={{ width: pw, height: PH }} />
            {/* Light sweep as the phone arrives. */}
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(115deg, transparent 35%, rgba(255,255,255,.55) 50%, transparent 65%)",
              transform: `translateX(${-120 + sweep * 240}%)`, opacity: sweep < 1 ? 0.7 : 0 }} />
            {/* Glow on each figure the recording marked, from the moment it appeared. */}
            {evs.filter((e) => e.kind === "mark").map((e, i) => {
              const k = at(e.t);
              const on = ramp(f, [k, k + 6], arrive) * (1 - ramp(f, [k + 36, k + 48]));
              if (on <= 0) return null;
              const pad = 14;
              return (
                <div key={i} style={{ position: "absolute", left: (e.x! - pad) * s, top: (e.y! - pad) * s, width: (e.w! + 2 * pad) * s, height: (e.h! + 2 * pad) * s,
                  borderRadius: 14, border: `3px solid ${C.primary}`, boxShadow: `0 0 ${30 * on}px ${C.primary}, inset 0 0 ${18 * on}px rgba(29,78,216,.25)`,
                  opacity: on, transform: `scale(${1.15 - 0.15 * on})` }} />
              );
            })}
            {/* Tap: a glowing fingertip, then a ripple, at the real tap. */}
            {evs.filter((e) => e.kind === "tap").map((e, i) => {
              const k = at(e.t);
              const r = ramp(f, [k, k + 16], arrive);
              const dot = ramp(f, [k - 8, k], arrive) * (1 - ramp(f, [k + 4, k + 12]));
              if (f < k - 8 || f > k + 18) return null;
              return (
                <React.Fragment key={i}>
                  <div style={{ position: "absolute", left: e.x! * s - 26, top: e.y! * s - 26, width: 52, height: 52, borderRadius: 26,
                    background: "rgba(29,78,216,.35)", border: "2px solid rgba(255,255,255,.9)", opacity: dot, boxShadow: `0 0 30px ${C.primary}` }} />
                  <div style={{ position: "absolute", left: e.x! * s - 90 * r, top: e.y! * s - 90 * r, width: 180 * r, height: 180 * r, borderRadius: "50%",
                    border: `4px solid ${C.primary}`, opacity: 1 - r }} />
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
      {/* Caption over a soft scrim, inside the safe area. */}
      {/* A band for the caption: the zoomed phone passes under it, never through the words. */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: 560,
        background: `linear-gradient(180deg, ${C.surfaceDark} 0%, ${C.surfaceDark} 82%, rgba(18,32,63,0) 100%)` }} />
      <div style={{ position: "absolute", left: 90, width: 870, top: 300 }}>
        <Words text={caption} size={50} start={4} per={1.5} />
      </div>
    </AbsoluteFill>
  );
};

/* ----------------------------------------------------------- end shots -- */
const Logo: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "300px 90px 430px" }}>
      <Mark size={230} at={0} />
      <div style={{ ...typeStyle, marginTop: 36, fontSize: 120, fontWeight: 800, letterSpacing: "-0.04em", color: "#fff", opacity: ramp(f, [8, 18], arrive) }}>Sitetru</div>
      <div style={{ ...typeStyle, marginTop: 14, fontSize: 40, fontWeight: 600, color: C.primaryOnDark, opacity: ramp(f, [18, 30], arrive) }}>Truth, reported from site.</div>
    </AbsoluteFill>
  );
};
const Offer: React.FC = () => (
  <AbsoluteFill style={{ padding: "300px 90px 430px", justifyContent: "center" }}>
    <div style={{ ...typeStyle, fontSize: 36, fontWeight: 800, letterSpacing: "0.2em", color: C.primaryOnDark, marginBottom: 26 }}>FOUNDING 100</div>
    <Words text="3 months free." size={150} per={3} />
    <div style={{ marginTop: 30 }}><Words text="Log 5 daily reports in your first 14 days. No card to start." size={44} color="#C9D3E6" start={10} per={1} /></div>
  </AbsoluteFill>
);
const End: React.FC = () => (
  <AbsoluteFill style={{ padding: "300px 90px 430px", justifyContent: "center" }}>
    <Words text="sitetru.com" size={136} per={3} />
    <div style={{ marginTop: 30 }}><Words text="Link in bio. Apply for Founding 100." size={46} color="#C9D3E6" start={8} per={2} /></div>
  </AbsoluteFill>
);

/* --------------------------------------------------------------- film -- */
export const Problems: React.FC = () => (
  <AbsoluteFill style={{ background: C.surfaceDark }}>
    <Fonts />
    <Backdrop />
    {SHOTS.map((s, i) => (
      <Sequence key={i} from={s.from} durationInFrames={s.dur}>
        <Whip dur={s.dur} hit={(s as any).hit}>
          {s.kind === "type" && <TypeShot text={(s as any).text} />}
          {s.kind === "card" && <Card n={(s as any).n} text={(s as any).text} dur={s.dur} />}
          {s.kind === "phone" && <PhoneShot clip={(s as any).clip} caption={(s as any).caption} dur={s.dur} />}
          {s.kind === "logo" && <Logo />}
          {s.kind === "offer" && <Offer />}
          {s.kind === "end" && <End />}
        </Whip>
      </Sequence>
    ))}
    <Vignette strength={0.45} />
    <Grain opacity={0.07} />
  </AbsoluteFill>
);
