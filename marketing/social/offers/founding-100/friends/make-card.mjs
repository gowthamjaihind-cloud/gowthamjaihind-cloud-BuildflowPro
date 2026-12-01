/**
 * Founding 100 card for the founder to share in his own WhatsApp groups.
 *   node marketing/social/offers/founding-100/friends/make-card.mjs
 * Writes card.png (1080x1080; WhatsApp shows squares uncropped).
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
const POSTER = `data:image/jpeg;base64,${b64("public/media/guides/daily-logs.jpg")}`;
const bars = `<svg width="56" height="56" viewBox="120 120 272 272"><rect x="136" y="272" width="72" height="104" rx="22" fill="#fff"/><rect x="222" y="212" width="72" height="164" rx="22" fill="#fff"/><rect x="308" y="140" width="72" height="236" rx="22" fill="#fff"/></svg>`;
const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:M;font-weight:200 800;src:url("${FONT}") format("woff2")}
*{margin:0;padding:0;box-sizing:border-box}body{width:1080px;height:1080px;background:${BRAND.surfaceDark};font-family:M,sans-serif;color:#fff;overflow:hidden;position:relative}
.k{font-size:30px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:${BRAND.primaryOnDark}}
h1{font-size:88px;line-height:1.02;font-weight:800;letter-spacing:-.03em;margin-top:22px}
p{font-size:34px;line-height:1.35;font-weight:600;color:#C9D3E6;margin-top:24px;max-width:860px}
.shot{position:absolute;left:600px;top:560px;width:560px;height:600px;border-radius:28px;background:#fff url(${POSTER}) no-repeat -${387*1.1}px -${27*1.1}px / ${1280*1.1}px auto;box-shadow:0 30px 60px rgba(0,0,0,.45);transform:rotate(-4deg)}
.foot{position:absolute;left:80px;bottom:70px;display:flex;align-items:center;gap:18px;font-size:40px;font-weight:800}
.pill{position:absolute;left:80px;bottom:150px;background:${BRAND.primary};border-radius:999px;padding:18px 34px;font-size:32px;font-weight:800}</style>
<div style="position:absolute;left:80px;top:80px;right:80px">
<div class="k">Founding 100</div>
<h1>Sitetru free for<br>3 months.</h1>
<p>For the first 100 workspaces. Log 5 daily reports in your first 14 days, and the free period becomes 3 months.</p>
</div>
<div class="shot"></div>
<div class="pill">No card to start</div>
<div class="foot">${bars}<span>sitetru.com</span></div>`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1080, height: 1080 } });
await page.setContent(html); await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(HERE, "card.png") });
await browser.close();
console.log(join(HERE, "card.png"));
