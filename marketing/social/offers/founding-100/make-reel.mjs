/**
 * Founding 100 offer reel: 15 s, 9:16, kinetic type + demo screens, cut on the
 * launch score's beat (100 BPM = 0.6 s). Music is the launch film's own
 * synthesised score (no licence), taken from its first drop.
 *
 *   node marketing/social/offers/founding-100/make-reel.mjs
 *
 * Wording and screens follow the app's own Founding 100 section
 * (src/components/founding/FoundingSection.tsx) and the landing page's guide
 * posters. Text stays in Instagram's safe area (x 90-960, y 300-1490).
 */
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { BRAND } from "../../../brand.mjs";
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright-core"); } catch { return require("playwright"); } })();

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../../../..");
const FONT = `data:font/woff2;base64,${readFileSync(resolve(ROOT, "marketing/walkthrough/fonts/Manrope-var.woff2")).toString("base64")}`;
const img = (p) => `data:image/png;base64,${readFileSync(resolve(ROOT, p)).toString("base64")}`;
const MUSIC = { src: "marketing/social/weeks/2026-W49/reel-launch.mp4", from: 6.0 };
const W = 1080, H = 1920, BEAT = 0.6;

const big = (t, c = "#fff") => `<div style="font-size:150px;line-height:.98;font-weight:800;letter-spacing:-.035em;color:${c}">${t}</div>`;
const mid = (t, c = "#fff") => `<div style="font-size:84px;line-height:1.04;font-weight:800;letter-spacing:-.025em;color:${c}">${t}</div>`;
const small = (t, c = "#C9D3E6") => `<div style="margin-top:34px;font-size:44px;line-height:1.3;font-weight:600;color:${c}">${t}</div>`;
const kick = (t, c = BRAND.primaryOnDark) => `<div style="margin-bottom:30px;font-size:34px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:${c}">${t}</div>`;
// The landing page's own guide posters (public/media/guides/<id>.jpg, 1280x720):
// region (x, y, w, h) of the poster, scaled to the 870 px column.
const screen = (label, id, x, y, w, h) => {
  const k = 870 / w;
  return `${kick(label, BRAND.primary)}<div style="height:${Math.round(h * k)}px;border-radius:30px;border:2px solid ${BRAND.divider};box-shadow:0 30px 60px -20px rgba(15,23,42,.35);background:#fff url(${img(`public/media/guides/${id}.jpg`)}) no-repeat ${-x * k}px ${-y * k}px / ${1280 * k}px auto"></div>`;
};

// [beats, tone, html]
const SHOTS = [
  [3, "dark", `${kick("Founding 100")}${big("3 months.<br>Free.")}`],
  [3, "dark", `${mid("For the first<br>100 workspaces<br>on Sitetru.")}`],
  [4, "light", `${kick("The deal", BRAND.primary)}${mid("Log 5 daily reports in your first 14 days.", BRAND.ink)}${small("From the app or Telegram.", BRAND.inkMuted)}`],
  [2, "blue", `${big("3 months<br>free.")}`],
  [2, "light", screen("Daily logs", "daily-logs", 387, 27, 506, 600)],
  [2, "light", screen("Stock inventory", "inventory", 240, 90, 660, 470)],
  [2, "light", screen("Labour & RA bills", "labour", 240, 170, 760, 400)],
  [3, "dark", `${mid("Then ₹99 per<br>project a month.")}${small("No card to start.")}`],
  [4, "dark", `${kick("Spots are limited")}${mid("Apply for<br>Founding 100<br>at sitetru.com")}${small("Link in bio.")}`],
];
const BG = { dark: BRAND.surfaceDark, light: BRAND.page, blue: BRAND.primary };

const tmp = mkdtempSync(join(tmpdir(), "f100-"));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const list = [];
for (const [i, [beats, tone, html]] of SHOTS.entries()) {
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>@font-face{font-family:M;font-weight:200 800;src:url("${FONT}") format("woff2")}
*{margin:0;padding:0;box-sizing:border-box}body{width:${W}px;height:${H}px;background:${BG[tone]};font-family:M,sans-serif;overflow:hidden}
.c{position:absolute;left:90px;width:870px;top:300px;bottom:430px;display:flex;flex-direction:column;justify-content:center}</style><div class="c">${html}</div>`);
  await page.evaluate(() => document.fonts.ready);
  const f = join(tmp, `s${i}.png`);
  await page.screenshot({ path: f });
  list.push([f, beats * BEAT]);
}
await browser.close();

// Each shot: a slow push-in (1.00 -> 1.04) so stills feel alive; hard cuts on the beat.
const total = list.reduce((s, [, d]) => s + d, 0);
const inputs = list.flatMap(([f, d]) => ["-loop", "1", "-framerate", "30", "-t", d.toFixed(2), "-i", f]);
const fx = list.map(([, d], i) => `[${i}:v]scale=${W * 2}:${H * 2},zoompan=z='1+0.04*on/${Math.round(d * 30)}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=30,setsar=1[v${i}];`).join("");
const out = join(HERE, "reel-founding-100.mp4");
execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...inputs, "-ss", String(MUSIC.from), "-t", total.toFixed(2), "-i", resolve(ROOT, MUSIC.src),
  "-filter_complex", `${fx}${list.map((_, i) => `[v${i}]`).join("")}concat=n=${list.length}:v=1:a=0[v];[${list.length}:a]afade=t=out:st=${(total - 0.6).toFixed(2)}:d=0.6[a]`,
  "-map", "[v]", "-map", "[a]", "-t", total.toFixed(2), "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p",
  "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", out], { stdio: "inherit" });
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", "0.5", "-i", out, "-frames:v", "1", "-q:v", "3", join(HERE, "reel-founding-100-cover.jpg")]);
console.log(out, total.toFixed(1) + " s");
