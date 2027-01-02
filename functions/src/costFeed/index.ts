import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import * as crypto from "crypto";
import { db } from "../db";
import { CALLABLE_OPTS, REGION } from "../callable";
import { buildCostFeed } from "./build";

/**
 * Private cost links: a read-only key that lets another app of the owner's
 * read one project's cost totals (build.ts has the allow-list).
 *
 * Separate from client links on purpose. A client link is made to be passed
 * on and promises never to show costs; this one is a secret between two
 * programs, so:
 *  - only an Owner or Admin can make, see or switch one off;
 *  - the key is shown once. Only its SHA-256 is stored (cost_feeds/{hash}),
 *    so nobody can read a working key out of the database;
 *  - it travels in a header, never in an address, so it stays out of logs;
 *  - it stops working when its maker is no longer an Owner or Admin.
 * cost_feeds has no client access in firestore.rules (default deny).
 */

const OWNERS = ["Owner", "Admin"];
const KEY_RE = /^stcost_[A-Za-z0-9_-]{43}$/;
const HASH_RE = /^[a-f0-9]{64}$/;
const MAX_ACTIVE = 5;
const hashOf = (key: string) => crypto.createHash("sha256").update(key).digest("hex");
const todayIndia = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

const roleIn = async (orgId: string, uid: string) => {
  const org = await db.doc(`organizations/${orgId}`).get();
  return ((org.data() as any)?.members || {})[uid];
};

async function requireOwner(uid: string, orgIdIn: unknown): Promise<string> {
  const given = typeof orgIdIn === "string" ? orgIdIn.trim() : "";
  const orgId = given || String(((await db.doc(`users/${uid}`).get()).data() as any)?.currentOrgId || "");
  if (!orgId || orgId.includes("/")) throw new HttpsError("failed-precondition", "You're not part of an organization.");
  if (!OWNERS.includes(await roleIn(orgId, uid))) {
    throw new HttpsError("permission-denied", "Only an Owner or Admin can manage cost links.");
  }
  return orgId;
}

const feedOut = (id: string, d: any) => ({
  id,
  label: d.label || "",
  ending: d.ending || "",
  revoked: d.revoked === true,
  createdAt: d.createdAt || null,
  lastReadAt: d.lastReadAt || null,
});

const feedsOf = async (orgId: string, projectId: string) =>
  (await db.collection("cost_feeds").where("orgId", "==", orgId).where("projectId", "==", projectId).get()).docs;

const projectIdOf = (v: unknown) => {
  const id = typeof v === "string" ? v.trim() : "";
  if (!id || id.includes("/")) throw new HttpsError("not-found", "That project was not found.");
  return id;
};

export const createCostFeed = onCall({ ...CALLABLE_OPTS, timeoutSeconds: 30 }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const orgId = await requireOwner(request.auth.uid, request.data?.orgId);
  const projectId = projectIdOf(request.data?.projectId);
  if (!(await db.doc(`organizations/${orgId}/projects/${projectId}`).get()).exists) throw new HttpsError("not-found", "That project was not found.");
  if ((await feedsOf(orgId, projectId)).filter((d) => (d.data() as any).revoked !== true).length >= MAX_ACTIVE) {
    throw new HttpsError("resource-exhausted", "This project already has 5 cost links. Switch one off first.");
  }
  const key = `stcost_${crypto.randomBytes(32).toString("base64url")}`;
  const doc = {
    orgId,
    projectId,
    label: String(request.data?.label || "").trim().slice(0, 60),
    ending: key.slice(-4),
    revoked: false,
    createdAt: new Date().toISOString(),
    createdBy: request.auth.uid,
  };
  await db.doc(`cost_feeds/${hashOf(key)}`).set(doc);
  return { ...feedOut(hashOf(key), doc), key };
});

export const listCostFeeds = onCall({ ...CALLABLE_OPTS, timeoutSeconds: 30 }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const orgId = await requireOwner(request.auth.uid, request.data?.orgId);
  const docs = await feedsOf(orgId, projectIdOf(request.data?.projectId));
  return docs.map((d) => feedOut(d.id, d.data())).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
});

/** Switching a link off is permanent; a new one is made instead. */
export const revokeCostFeed = onCall({ ...CALLABLE_OPTS, timeoutSeconds: 30 }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const id = String(request.data?.id || "");
  const snap = HASH_RE.test(id) ? await db.doc(`cost_feeds/${id}`).get() : null;
  if (!snap?.exists) throw new HttpsError("not-found", "Unknown link.");
  await requireOwner(request.auth.uid, (snap.data() as any).orgId);
  const patch = { revoked: true, revokedAt: new Date().toISOString(), revokedBy: request.auth.uid };
  await snap.ref.set(patch, { merge: true });
  cache.delete(id);
  return feedOut(id, { ...snap.data(), ...patch });
});

// Building the totals reads the project's whole cost history, so an answer is
// kept for a minute per link. The link itself is checked on every request.
const cache = new Map<string, { at: number; body: string }>();
const CACHE_MS = 60_000;

/** Read by another program, with the key in the X-Sitetru-Key header. No CORS: no web page may call it. */
export const costFeed = onRequest({ region: REGION, cors: false, maxInstances: 5, timeoutSeconds: 60 }, async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.set("X-Robots-Tag", "noindex, nofollow");
  const gone = () => res.status(404).json({ error: "This cost link is not active." });
  const key = String(req.get("x-sitetru-key") || "");
  if (req.method !== "GET") return void res.status(405).json({ error: "Read only." });
  if (!KEY_RE.test(key)) return void gone();
  const id = hashOf(key);
  try {
    const ref = db.doc(`cost_feeds/${id}`);
    const snap = await ref.get();
    const feed: any = snap.data();
    if (!snap.exists || feed?.revoked || !OWNERS.includes(await roleIn(feed.orgId, feed.createdBy))) return void gone();
    const hit = cache.get(id);
    if (hit && Date.now() - hit.at < CACHE_MS) return void res.type("application/json").send(hit.body);

    const base = `organizations/${feed.orgId}/projects/${feed.projectId}`;
    const all = async (name: string) => (await db.collection(`${base}/${name}`).get()).docs.map((d) => ({ id: d.id, ...d.data() }) as any);
    const [project, tasks, entries, inventory, purchaseOrders, grns, laborLogs, dailyLogs, laborRates, suppliers, materialIssues, equipmentMaster, ledger, heads] = await Promise.all([
      db.doc(base).get(), all("tasks"), all("costs"), all("inventory"), all("purchase_orders"), all("goodsReceiptNotes"), all("labor_logs"),
      all("dailyLogs"), all("labor_rate_cards"), all("suppliers"), all("material_issues"), all("equipment"), all("ledger"), all("cost_heads"),
    ]);
    if (!project.exists) return void gone();
    const body = JSON.stringify(buildCostFeed({
      project: project.data(), today: todayIndia(), tasks, entries, inventory, purchaseOrders, grns, laborLogs, dailyLogs,
      laborRates, suppliers, materialIssues, equipmentMaster, ledger, heads,
    }));
    cache.set(id, { at: Date.now(), body });
    if (cache.size > 200) cache.delete(cache.keys().next().value as string);
    res.type("application/json").send(body);
    await ref.set({ lastReadAt: new Date().toISOString(), reads: FieldValue.increment(1) }, { merge: true }).catch(() => {});
  } catch (e) {
    console.error("costFeed failed", e);
    if (!res.headersSent) res.status(500).json({ error: "The costs could not be read just now. Please try again in a minute." });
  }
});
