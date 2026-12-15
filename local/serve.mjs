#!/usr/bin/env node
// Serves the local build (dist-emulators) the way Firebase Hosting serves
// sitetru.com: the same /api/* forwarding to the server functions (here, the
// local emulator) and the same fallback to index.html for app routes.
// Listens on this Mac only (127.0.0.1).
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist-emulators");
const port = Number(process.env.APP_PORT || 4173);
const host = "127.0.0.1";
const FN = "http://127.0.0.1:5001/demo-sitetru/asia-south1";
// Mirrors the "rewrites" in firebase.json.
const REWRITES = {
  "/api/telegram-status": "telegramStatus",
  "/api/client-share": "clientShareView",
};

const app = express();
app.disable("x-powered-by");
for (const [route, fn] of Object.entries(REWRITES)) {
  app.all(route, express.raw({ type: "*/*", limit: "10mb" }), async (req, res) => {
    try {
      const qs = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
      const r = await fetch(`${FN}/${fn}${qs}`, {
        method: req.method,
        headers: { "content-type": req.get("content-type") || "application/json" },
        body: ["GET", "HEAD"].includes(req.method) ? undefined : req.body,
      });
      res.status(r.status);
      const ct = r.headers.get("content-type"); if (ct) res.set("content-type", ct);
      res.send(Buffer.from(await r.arrayBuffer()));
    } catch (e) {
      res.status(502).json({ error: "local server functions not reachable" });
    }
  });
}
app.get(["/terms", "/privacy"], (req, res) => res.sendFile(path.join(dist, `${req.path.slice(1)}.html`)));
app.use(express.static(dist, { index: "index.html" }));
app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
app.listen(port, host, () => console.log(`Sitetru local app on http://localhost:${port}`));
