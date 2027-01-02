// Who can make, read and switch off a private cost link, against the LOCAL
// Firestore emulator only (never production). Build functions/ first, then:
//
//   npx firebase-tools emulators:exec --project demo-sitetru --only firestore \
//     "node scripts/cost-feed-probe.mjs"
//
// Exits non-zero on the first thing that is not as it should be.
import { createRequire } from "node:module";
import assert from "node:assert/strict";

if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error("Run this inside emulators:exec.");
process.env.GCLOUD_PROJECT = "demo-sitetru";
process.env.FIREBASE_CONFIG = JSON.stringify({ projectId: "demo-sitetru" });
const require = createRequire(new URL("../functions/lib/", import.meta.url));
require("firebase-admin/app").initializeApp();
const { db } = require("./db.js");
const fn = require("./costFeed/index.js");

const call = (name, uid, data) => fn[name].run({ auth: uid ? { uid, token: {} } : undefined, data });
const denied = async (what, p) => { await assert.rejects(p, (e) => !!e.code && e.code !== "internal", what); console.log("denied  ", what); };
const read = (key, method = "GET") => new Promise((resolve) => {
  const res = { code: 200, headersSent: false, set() { return res; }, type() { return res; }, on() { return res; }, status(c) { res.code = c; return res; }, json(b) { res.send(JSON.stringify(b)); }, send(b) { res.headersSent = true; resolve({ code: res.code, body: JSON.parse(b) }); } };
  const headers = key ? { "x-sitetru-key": key } : {};
  fn.costFeed({ method, headers, query: {}, get: (h) => headers[h.toLowerCase()], on() {} }, res);
});

const run = Date.now();
const A = `orgA${run}`, B = `orgB${run}`;
await db.doc(`organizations/${A}`).set({ members: { owner: "Owner", admin: "Admin", pm: "Project Manager", eng: "Site Engineer" } });
await db.doc(`organizations/${B}`).set({ members: { other: "Owner" } });
await db.doc(`organizations/${A}/projects/p`).set({ name: "Probe" });
await db.doc(`organizations/${A}/projects/p/tasks/t`).set({ name: "Footing" });
await db.doc(`organizations/${A}/projects/p/costs/c`).set({ type: "Actual", category: "Material", amount: 1234, taskId: "t" });

for (const who of ["pm", "eng", "other", null]) await denied(`create as ${who}`, call("createCostFeed", who, { orgId: A, projectId: "p" }));
await denied("another org's project", call("createCostFeed", "other", { orgId: B, projectId: "p" }));
await denied("a path as a project id", call("createCostFeed", "owner", { orgId: A, projectId: "p/tasks/t" }));

const made = await call("createCostFeed", "admin", { orgId: A, projectId: "p", label: "Probe app" });
assert.ok(!JSON.stringify((await db.doc(`cost_feeds/${made.id}`).get()).data()).includes(made.key), "the key is not stored");
const ok = await read(made.key);
assert.equal(ok.code, 200); assert.equal(ok.body.totals.actual, 1234); console.log("allowed  read with the key");
for (const [what, key] of [["no key", ""], ["its stored hash", made.id], ["a wrong key", "stcost_" + "a".repeat(43)]]) { assert.equal((await read(key)).code, 404); console.log("denied   read with", what); }
assert.equal((await read(made.key, "POST")).code, 405);
const listed = await call("listCostFeeds", "owner", { orgId: A, projectId: "p" });
assert.ok(listed.length === 1 && !JSON.stringify(listed).includes(made.key), "the list never shows the key");
await denied("list as a project manager", call("listCostFeeds", "pm", { orgId: A, projectId: "p" }));
await denied("switch off from another org", call("revokeCostFeed", "other", { id: made.id }));

await db.doc(`organizations/${A}`).update({ "members.admin": "Viewer" });
assert.equal((await read(made.key)).code, 404); console.log("denied   read after its maker lost the Admin role");
await db.doc(`organizations/${A}`).update({ "members.admin": "Admin" });
assert.equal((await read(made.key)).code, 200);
await call("revokeCostFeed", "owner", { id: made.id });
assert.equal((await read(made.key)).code, 404); console.log("denied   read after it was switched off");

// The browser has no way in: no rule matches cost_feeds.
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "none", typ: "JWT" })}.${b64({ iss: "https://securetoken.google.com/demo-sitetru", aud: "demo-sitetru", iat: 1, exp: 9999999999, auth_time: 1, sub: "owner", user_id: "owner" })}.`;
const r = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-sitetru/databases/sitetru-india/documents/cost_feeds/${made.id}`, { headers: { Authorization: `Bearer ${jwt}` } });
assert.equal(r.status, 403); console.log("denied   direct database read by the owner's browser");
console.log("PASS");
process.exit(0);
