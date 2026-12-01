#!/usr/bin/env node
/**
 * Films real use of the app on a phone screen for the "three problems" film.
 *
 *   npm run build:demo && node marketing/capture/serve-demo.mjs &
 *   node marketing/films/problems/record.mjs
 *
 * The demo build is driven at iPhone size (390x844 CSS px, 3x) and filmed with
 * Chrome's screencast, so the footage is sharp enough to zoom into. Each scene
 * writes marketing/remotion/public/problems/<scene>.mp4 (30 fps) and every tap
 * and highlight is logged with its time and position in
 * marketing/remotion/src/problems/events.json, which the effects follow.
 */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright-core"); } catch { return require("playwright"); } })();

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../../..");
const OUT = join(ROOT, "marketing/remotion/public/problems");
const RAW = join(HERE, "raw");
const BASE = process.env.DEMO_URL || "http://localhost:4173";
const VW = 390, VH = 844, DPR = 3, FPS = 30;

const HIDE = "[data-demo-banner],[data-demo-tour],button[aria-label='Help']{display:none!important}body{padding-bottom:0!important}";

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true });
await ctx.addInitScript((css) => {
  try { localStorage.setItem("sitetru.demo.tour.done", "1"); localStorage.setItem("darkMode", "false"); } catch { /* private mode */ }
  const add = () => { if (!document.head || document.getElementById("__film")) return !!document.head; const s = document.createElement("style"); s.id = "__film"; s.textContent = css; document.head.appendChild(s); return true; };
  document.addEventListener("DOMContentLoaded", add);
  const t = setInterval(() => add() && clearInterval(t), 20);
}, HIDE);
const page = await ctx.newPage();
const wait = (ms) => page.waitForTimeout(ms);
const byText = (t, exact = false) => page.getByText(t, { exact }).first();
/** The first match that is actually on screen (a figure can also exist behind a sheet or below the fold). */
async function onScreen(loc) {
  for (const l of await loc.all()) {
    const b = await l.boundingBox();
    if (b && b.y >= 0 && b.y + b.height <= VH && b.width > 0) return l;
  }
  throw new Error("no on-screen match");
}

async function home() {
  await page.goto(`${BASE}/?demo=1`, { waitUntil: "domcontentloaded" });
  await wait(3500);
  await byText("Sample Residence — Plot 12").click();
  await wait(2000);
}
async function go(menuItem) {
  await byText("More", true).click(); await wait(700);
  await byText(menuItem, true).click(); await wait(1500);
}

/** Films one scene: screencast frames + a log of taps/highlights in film pixels. */
async function scene(id, run) {
  const dir = join(RAW, id);
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  let t0 = null;
  cdp.on("Page.screencastFrame", async (f) => {
    const t = f.metadata.timestamp;
    if (t0 === null) t0 = t;
    const file = join(dir, `${String(frames.length).padStart(5, "0")}.jpg`);
    writeFileSync(file, Buffer.from(f.data, "base64"));
    frames.push({ file, t: t - t0 });
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  const started = Date.now() / 1000;
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: VW * DPR, maxHeight: VH * DPR, everyNthFrame: 1 });
  // Nudge a repaint so the first frame arrives immediately.
  await page.evaluate(() => { document.body.style.outline = "0 solid transparent"; });
  await wait(400);
  const events = [];
  const now = () => Date.now() / 1000 - started;
  const box = async (loc) => {
    const b = await loc.boundingBox();
    if (!b) throw new Error(`${id}: element not on screen`);
    return { x: b.x * DPR, y: b.y * DPR, w: b.width * DPR, h: b.height * DPR };
  };
  const api = {
    wait,
    async tap(loc, label, nav = false) {
      await loc.scrollIntoViewIfNeeded();
      const b = await box(loc);
      events.push({ kind: "tap", t: now(), x: b.x + b.w / 2, y: b.y + b.h / 2, label, nav });
      await loc.tap();
    },
    async mark(loc, label) { events.push({ kind: "mark", t: now(), ...(await box(await onScreen(loc))), label }); },
    async type(loc, text, label) {
      const b = await box(loc);
      events.push({ kind: "tap", t: now(), x: b.x + b.w / 2, y: b.y + b.h / 2, label });
      await loc.tap(); await wait(250);
      await loc.evaluate((e) => e.select && e.select()); // replace what's there
      await loc.pressSequentially(text, { delay: 220 });
    },
    /** Smooth scroll of the page (or the element under the point) by dy CSS px. */
    async scroll(dy, ms = 900) {
      events.push({ kind: "scroll", t: now(), dy: dy * DPR, ms });
      const steps = Math.round(ms / 16);
      for (let i = 0; i < steps; i++) {
        const e = 0.5 - Math.cos(((i + 1) / steps) * Math.PI) / 2 - (0.5 - Math.cos((i / steps) * Math.PI) / 2);
        await page.mouse.wheel(0, dy * e);
        await wait(16);
      }
    },
  };
  await page.mouse.move(VW / 2, VH / 2);
  await run(api);
  await wait(300);
  await cdp.send("Page.stopScreencast");
  await cdp.detach();
  const end = Date.now() / 1000 - started;
  // Screencast only sends a frame when something repaints: give each frame
  // the time until the next one, then encode at a constant 30 fps.
  const list = frames.map((f, i) => `file '${f.file}'\nduration ${((frames[i + 1]?.t ?? end) - f.t).toFixed(4)}`).join("\n") + `\nfile '${frames.at(-1).file}'\n`;
  writeFileSync(join(dir, "list.txt"), list);
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"),
    "-vf", `fps=${FPS},scale=${VW * DPR}:${VH * DPR}:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "16",
    "-movflags", "+faststart", join(OUT, `${id}.mp4`)]);
  console.log(`${id}: ${frames.length} frames, ${end.toFixed(1)} s, ${events.length} events`);
  return { id, seconds: end, width: VW * DPR, height: VH * DPR, events };
}

mkdirSync(OUT, { recursive: true });
const scenes = [];

// 1. You find out at night -> the site engineer's log, seen live.
await home();
scenes.push(await scene("daily", async (s) => {
  await s.wait(700);
  await s.tap(byText("Daily", true), "Daily", true);
  await s.wait(1400);
  await s.mark(page.getByText("Brickwork / blockwork"), "task");
  await s.wait(500);
  await s.mark(page.getByText("BY SURESH"), "by");
  await s.wait(900);
  await s.mark(page.getByText("65%"), "progress");
  await s.wait(900);
  await s.scroll(330, 1100);
  await s.wait(500);
  await s.mark(page.getByText("22", { exact: true }), "workforce");
  await s.wait(1600);
}));

// 2. Cement goes missing -> stock card, then a physical count.
await home(); await go("Inventory");
scenes.push(await scene("stock", async (s) => {
  await s.wait(600);
  await s.tap(byText("OPC 53 Grade Cement"), "cement");
  await s.wait(1300);
  await s.mark(page.getByText("596"), "received");
  await s.wait(500);
  await s.mark(page.getByText("1,860"), "used");
  await s.wait(500);
  await s.mark(page.getByText(/^420(\s|$)/), "instock");
  await s.wait(1400);
  await page.keyboard.press("Escape"); await s.wait(700);
  await s.tap(byText("Reconciliation", true), "recon", true);
  await s.wait(1200);
  // Find the cement with the list's own search, then bring its row up.
  await s.type(page.getByPlaceholder("Search items..."), "OPC", "search");
  await s.wait(900);
  const count = page.locator("input[type=number]").first();
  const at = await count.boundingBox();
  await s.scroll(at.y - 520, 1000);
  await s.wait(500);
  await s.mark(page.getByText("SYSTEM QTY"), "system");
  await s.wait(500);
  await s.type(count, "400", "count");
  await s.wait(500);
  await s.mark(page.getByText(/-20(\.0)? Bag/), "variance");
  await s.wait(1800);
}));

// 3. Paying for the same day twice -> the contractor's RA statement.
await home(); await go("Labour & Billing");
await byText("RA Billing", true).click(); await wait(1200);
scenes.push(await scene("ra", async (s) => {
  await s.wait(600);
  await s.tap(byText("Sample Labour Contractor"), "contractor");
  await s.wait(1500);
  await s.mark(page.getByText("₹1,76,050"), "yet");
  await s.wait(700);
  await s.mark(page.getByText("11 daily logs"), "logs");
  await s.wait(900);
  await s.scroll(420, 1400);
  await s.wait(1800);
}));

writeFileSync(join(ROOT, "marketing/remotion/src/problems/events.json"), JSON.stringify({ fps: FPS, scenes }, null, 2) + "\n");
await browser.close();
