/**
 * 9:16 reels from the narrated video guides, zoomed in so the screen reads on a phone.
 *
 *   node marketing/social/cut-reel.mjs marketing/social/weeks/2026-W50/reels.json
 *
 * A spec is a list of reels:
 *   { out, guide, headline, kicker?,
 *     segments: [{ from, to, crop: [x, y, w, h] }] }
 * `guide` is public/media/guides/<guide>-1080.mp4 (1920x1080, narrated) with its
 * <guide>.vtt captions. Segments must follow each other in the guide; each crop
 * should be 1.2:1 (w:h) so it fills the 1080x900 box. The headline sits on the
 * first frame, so it is the hook: name the pain, not the feature.
 *
 * Also: { out, src, hook, trim, bg? } shrinks an existing full-bleed reel to 80%
 * into Instagram's safe area and puts a hook line above it, from second `trim`
 * (used for reels that open on a logo). `bg` fills the margin.
 *
 * Writes <out>.mp4 and <out>-cover.jpg next to the spec.
 */
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { BRAND } from "../brand.mjs";
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright-core"); } catch { return require("playwright"); } })();

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const FONT = `data:font/woff2;base64,${readFileSync(resolve(HERE, "../walkthrough/fonts/Manrope-var.woff2")).toString("base64")}`;
const esc = (s = "") => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
// Instagram covers the top ~250 px, the bottom ~420 px (caption, username) and
// the right ~120 px from mid-height down (like, comment, share), and the feed
// shows only the middle 4:5 (y 285-1635). Everything that matters stays in
// x 90-960, y 300-1490.
const W = 1080, H = 1920, BOX_X = 90, BOX_Y = 560, BOX_W = 870, BOX_H = 726, CAP_Y = 1305, SAFE_X = 90, SAFE_W = 870;

const spec = process.argv[2];
if (!spec) throw new Error("usage: cut-reel.mjs <reels.json>");
const reels = JSON.parse(readFileSync(spec, "utf8"));
const dir = dirname(spec);
const tmp = mkdtempSync(join(tmpdir(), "reel-"));
const ff = (args) => execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...args], { stdio: "inherit" });

const vtt = (file) => readFileSync(file, "utf8").split(/\n\n+/).map((b) => {
  const m = b.match(/(\d+):(\d+):(\d+\.\d+) --> (\d+):(\d+):(\d+\.\d+)/);
  if (!m) return null;
  const t = (h, mi, s) => +h * 3600 + +mi * 60 + +s;
  return { a: t(m[1], m[2], m[3]), b: t(m[4], m[5], m[6]), text: b.split("\n").slice(b.split("\n").findIndex((l) => l.includes("-->")) + 1).join(" ").trim() };
}).filter(Boolean);

const css = `@font-face{font-family:M;font-weight:200 800;src:url("${FONT}") format("woff2")}
*{margin:0;padding:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;background:transparent;font-family:M,sans-serif;overflow:hidden}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const png = async (body, file, opaque = false) => {
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style>${body}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, omitBackground: !opaque });
  return file;
};

for (const [n, r] of reels.entries()) {
  const out = join(dir, `${r.out}.mp4`);
  if (r.src) {
    // Hook over an existing reel, from `trim` seconds.
    const hook = await png(`<div style="position:absolute;left:${SAFE_X}px;width:${SAFE_W}px;top:300px;font-size:64px;line-height:1.08;font-weight:800;letter-spacing:-.02em;color:${BRAND.ink}">${esc(r.hook)}</div>`, join(tmp, `h${n}.png`));
    ff(["-ss", String(r.trim), "-i", resolve(ROOT, r.src), "-i", hook, "-filter_complex",
      `[0:v]scale=864:1536,pad=${W}:${H}:108:150:color=${r.bg || "#F5F7FA"}[sv];[sv][1:v]overlay=0:0[v];[0:a]afade=t=in:d=0.3[a]`, "-map", "[v]", "-map", "[a]",
      "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", out]);
  } else {
    const src = resolve(ROOT, `public/media/guides/${r.guide}-1080.mp4`);
    const t0 = r.segments[0].from, t1 = r.segments.at(-1).to;
    const base = await png(`<div style="position:absolute;inset:0;background:${BRAND.surfaceDark}"></div>
      <div style="position:absolute;left:${SAFE_X}px;width:${SAFE_W}px;top:310px">
        ${r.kicker ? `<div style="font-size:30px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:${BRAND.primaryOnDark}">${esc(r.kicker)}</div>` : ""}
        <div style="margin-top:18px;font-size:62px;line-height:1.06;font-weight:800;letter-spacing:-.02em;color:#fff">${esc(r.headline)}</div></div>
`, join(tmp, `b${n}.png`), true);
    const cues = vtt(src.replace(/-1080\.mp4$/, ".vtt")).filter((c) => c.b > t0 + 0.2 && c.a < t1 - 0.2);
    const caps = [];
    for (const [i, c] of cues.entries()) caps.push({ ...c, file: await png(`<div style="position:absolute;left:${SAFE_X}px;width:${SAFE_W}px;top:${CAP_Y}px;text-align:center;font-size:34px;line-height:1.3;font-weight:600;color:#fff">${esc(c.text)}</div>`, join(tmp, `c${n}-${i}.png`)) });
    const parts = r.segments.map((s, i) => `[1:v]trim=${s.from}:${s.to},setpts=PTS-STARTPTS,crop=${s.crop[2]}:${s.crop[3]}:${s.crop[0]}:${s.crop[1]},scale=${BOX_W}:${BOX_H}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${BOX_W}:${BOX_H}:(ow-iw)/2:(oh-ih)/2:color=${BRAND.page},setsar=1[s${i}];`).join("");
    let g = `${parts}${r.segments.map((_, i) => `[s${i}]`).join("")}concat=n=${r.segments.length}:v=1:a=0[vid];[0:v][vid]overlay=${BOX_X}:${BOX_Y}:shortest=1[v0];`;
    caps.forEach((c, i) => { g += `[v${i}][${i + 2}:v]overlay=0:0:enable='between(t,${Math.max(0, c.a - t0).toFixed(2)},${(c.b - t0).toFixed(2)})'[v${i + 1}];`; });
    g += `[1:a]atrim=${t0}:${t1},asetpts=PTS-STARTPTS,afade=t=in:d=0.15,afade=t=out:st=${(t1 - t0 - 0.4).toFixed(2)}:d=0.4[a]`;
    ff(["-loop", "1", "-framerate", "30", "-i", base, "-i", src, ...caps.flatMap((c) => ["-loop", "1", "-framerate", "30", "-i", c.file]),
      "-filter_complex", g, "-map", `[v${caps.length}]`, "-map", "[a]", "-t", (t1 - t0).toFixed(2), "-r", "30",
      "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", out]);
  }
  ff(["-ss", String(r.coverAt ?? 1), "-i", out, "-frames:v", "1", "-q:v", "3", join(dir, `${r.out}-cover.jpg`)]);
  console.log(out);
}
await browser.close();
