/**
 * Founding 100 frames for the founder's personal WhatsApp Status (1080x1920).
 *   node marketing/social/offers/founding-100/status/make-status.mjs
 * WhatsApp covers the top ~230 px (progress bar, name) and the bottom ~330 px
 * (caption, reply bar): everything stays in y 280-1560. Screens are the
 * Telegram bot's own screen (marketing/remotion/public/telegram-real-full.png).
 */
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { BRAND } from "../../../../brand.mjs";
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright-core"); } catch { return require("playwright"); } })();
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../../../../..");
const b64 = (p) => readFileSync(resolve(ROOT, p)).toString("base64");
const FONT = `data:font/woff2;base64,${b64("marketing/walkthrough/fonts/Manrope-var.woff2")}`;
// Region (x, y, w, h) of an image `imgW` px wide, scaled to the 900 px column.
const shot = (file, imgW, x, y, w, h, boxW = 900) => {
  const k = boxW / w, type = file.endsWith(".png") ? "png" : "jpeg";
  return `<div style="margin-top:56px;height:${Math.round(h * k)}px;border-radius:30px;background:#fff url(data:image/${type};base64,${b64(file)}) no-repeat ${-x * k}px ${-y * k}px / ${imgW * k}px auto;box-shadow:0 30px 60px rgba(0,0,0,.35)"></div>`;
};
const bars = (c) => `<svg width="64" height="64" viewBox="120 120 272 272"><rect x="136" y="272" width="72" height="104" rx="22" fill="${c}"/><rect x="222" y="212" width="72" height="164" rx="22" fill="${c}"/><rect x="308" y="140" width="72" height="236" rx="22" fill="${c}"/></svg>`;
const k = (t, c) => `<div style="font-size:34px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:${c}">${t}</div>`;
const h = (t, size = 96) => `<div style="margin-top:24px;font-size:${size}px;line-height:1.02;font-weight:800;letter-spacing:-.03em">${t}</div>`;
const p = (t, c) => `<div style="margin-top:30px;font-size:42px;line-height:1.35;font-weight:600;color:${c}">${t}</div>`;

const FRAMES = [
  ["1-built", "dark", `${bars("#fff")}${h("I built an app for construction sites.")}${p("Sitetru: daily site reports, labour and RA bills, material stock and purchase orders, in one place.", "#C9D3E6")}`],
  ["2-telegram", "light", `${k("No new app for your crew", BRAND.primary)}${h("Your site engineer logs the day from Telegram.", 80)}${shot("marketing/remotion/public/telegram-real-full.png", 1920, 120, 110, 800, 800)}`],
  ["3-offer", "blue", `${k("Founding 100", "#DCE6FF")}${h("Free for 3 months.", 120)}${p("For the first 100 workspaces. Log 5 daily reports in your first 14 days and the 3 months unlock. No card to start.", "#E6EDFF")}`],
  ["4-link", "dark", `${k("Spots are limited", BRAND.primaryOnDark)}${h("sitetru.com")}${p("Run sites, or know someone who does?<br>Tap the link below, or forward this to them 🙏", "#C9D3E6")}`],
];
const BG = { dark: BRAND.surfaceDark, light: BRAND.page, blue: BRAND.primary };
const INK = { dark: "#fff", light: BRAND.ink, blue: "#fff" };

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [name, tone, html] of FRAMES) {
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>@font-face{font-family:M;font-weight:200 800;src:url("${FONT}") format("woff2")}
*{margin:0;padding:0;box-sizing:border-box}body{width:1080px;height:1920px;background:${BG[tone]};color:${INK[tone]};font-family:M,sans-serif;overflow:hidden}
.c{position:absolute;left:90px;right:90px;top:280px;bottom:360px;display:flex;flex-direction:column;justify-content:center}</style><div class="c">${html}</div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(HERE, `status-${name}.png`) });
  console.log(`status-${name}.png`);
}
await browser.close();
