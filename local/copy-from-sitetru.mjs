#!/usr/bin/env node
// Copy ONE company's data from live Sitetru into the local copy on this Mac.
//
// Two separate steps, so the live side can only ever be read:
//
//   1. node local/copy-from-sitetru.mjs export --email you@example.com
//        READS live Sitetru (project jewel-ledger, database sitetru-india,
//        bucket sitetru-india-files) and writes a snapshot folder under
//        ~/SitetruData/copies/. This step calls only get/list/download. It has
//        no code path that writes, updates or deletes anything live.
//        Needs your own Google sign-in on this Mac (see local/README.md).
//
//   2. node local/copy-from-sitetru.mjs load ~/SitetruData/copies/<folder>
//        WRITES that snapshot into the LOCAL database (Firebase emulators,
//        fake project "demo-sitetru"). Refuses to run unless every write is
//        pinned to 127.0.0.1. Asks you to type a new local password.
//
// Options for export:  --org <orgId>  pick the company if your login has several.

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import readline from "node:readline";

const LIVE = { projectId: "jewel-ledger", databaseId: "sitetru-india", bucket: "sitetru-india-files" };
const LOCAL = { projectId: "demo-sitetru", databaseId: "sitetru-india", bucket: "demo-sitetru.appspot.com" };
const LOCAL_HOSTS = {
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  FIREBASE_STORAGE_EMULATOR_HOST: "127.0.0.1:9199",
};
const DATA = process.env.SITETRU_DATA || path.join(os.homedir(), "SitetruData");

const [cmd, ...rest] = process.argv.slice(2);
const opt = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };
const die = (msg) => { console.error(`\n${msg}\n`); process.exit(1); };

// ---------------------------------------------------------------- encoding --
// Firestore values that JSON cannot hold are tagged so `load` restores them
// exactly: timestamps, document references, geopoints, bytes.
const TAG = "__sitetru_type";
function encode(v) {
  if (v === null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map(encode);
  const ctor = v.constructor?.name;
  if (ctor === "Timestamp") return { [TAG]: "ts", s: v.seconds, n: v.nanoseconds };
  if (ctor === "GeoPoint") return { [TAG]: "geo", lat: v.latitude, lng: v.longitude };
  if (ctor === "DocumentReference") return { [TAG]: "ref", path: v.path };
  if (Buffer.isBuffer(v) || v instanceof Uint8Array) return { [TAG]: "bytes", b64: Buffer.from(v).toString("base64") };
  if (typeof v.toArray === "function" && ctor === "VectorValue") return { [TAG]: "vec", v: v.toArray() };
  const out = {};
  for (const [k, x] of Object.entries(v)) out[k] = encode(x);
  return out;
}
function decode(v, fs_) {
  if (v === null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map((x) => decode(x, fs_));
  switch (v[TAG]) {
    case "ts": return new fs_.Timestamp(v.s, v.n);
    case "geo": return new fs_.GeoPoint(v.lat, v.lng);
    case "ref": return fs_.db.doc(v.path);
    case "bytes": return Buffer.from(v.b64, "base64");
    case "vec": return fs_.FieldValue.vector(v.v);
  }
  const out = {};
  for (const [k, x] of Object.entries(v)) out[k] = decode(x, fs_);
  return out;
}

// ------------------------------------------------------------------ export --
async function exportLive() {
  // Automated tests only: read a fake "live" database inside the local
  // emulator instead of the real one, to exercise the whole copy safely.
  if (process.env.SITETRU_COPY_TEST_SOURCE === "emulator") {
    Object.assign(process.env, LOCAL_HOSTS);
    Object.assign(LIVE, { projectId: LOCAL.projectId, databaseId: "live-test", bucket: "live-test-bucket" });
  } else for (const k of Object.keys(LOCAL_HOSTS)) {
    if (process.env[k]) die(`${k} is set in this terminal, so "export" would read the LOCAL database, not live Sitetru. Open a new terminal window and run it again.`);
  }
  const email = opt("--email");
  let orgId = opt("--org");
  if (!email && !orgId) die("Usage: node local/copy-from-sitetru.mjs export --email you@example.com");

  const { initializeApp, applicationDefault } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const { getStorage } = await import("firebase-admin/storage");
  const testing = process.env.SITETRU_COPY_TEST_SOURCE === "emulator";
  const app = initializeApp({ ...(testing ? {} : { credential: applicationDefault() }), projectId: LIVE.projectId, storageBucket: LIVE.bucket }, "live-read-only");
  const db = getFirestore(app, LIVE.databaseId);
  const bucket = getStorage(app).bucket(LIVE.bucket);

  console.log(`Reading live Sitetru (read-only): project ${LIVE.projectId}, database ${LIVE.databaseId}`);
  let me;
  try {
    if (email) {
      const q = await db.collection("users").where("email", "==", email.trim()).limit(2).get();
      if (q.empty) die(`No Sitetru profile has the email ${email}. Check the spelling (it must match your Sitetru login).`);
      if (q.size > 1) die(`More than one profile has the email ${email}. Run again with --org <companyId>.`);
      me = q.docs[0];
    }
  } catch (e) {
    die(`Could not read live Sitetru: ${e.message}\nHave you signed in on this Mac? Run:\n  gcloud auth application-default login\n  gcloud auth application-default set-quota-project ${LIVE.projectId}`);
  }
  if (!orgId) {
    const u = me.data();
    const ids = [...new Set([...(u.orgIds || []), u.currentOrgId].filter(Boolean))];
    if (ids.length === 0) die("Your profile is not in any company.");
    if (ids.length > 1 && !u.currentOrgId) die(`Your login belongs to several companies: ${ids.join(", ")}\nRun again with --org <one of them>.`);
    orgId = u.currentOrgId || ids[0];
    if (ids.length > 1) console.log(`Your login belongs to ${ids.length} companies; copying your current one (${orgId}). Use --org to pick another.`);
  }
  const orgSnap = await db.doc(`organizations/${orgId}`).get();
  if (!orgSnap.exists) die(`Company ${orgId} not found.`);
  const org = orgSnap.data();
  const myUid = me?.id;
  if (myUid && !(org.members || {})[myUid]) die(`Your login is not a member of company ${orgId}.`);

  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  const out = path.join(DATA, "copies", `${stamp}-${orgId}`);
  fs.mkdirSync(path.join(out, "files"), { recursive: true, mode: 0o700 });
  const docsFile = fs.openSync(path.join(out, "documents.jsonl"), "w", 0o600);
  const counts = {};
  let total = 0;

  // Walk organizations/{orgId} and every subcollection under it. listDocuments
  // (not get) so a parent that holds only subcollections is still walked.
  async function walk(collRef) {
    const refs = await collRef.listDocuments();
    for (let i = 0; i < refs.length; i += 300) {
      const chunk = refs.slice(i, i + 300);
      const snaps = await db.getAll(...chunk);
      for (const s of snaps) {
        if (s.exists) {
          fs.writeSync(docsFile, JSON.stringify({ path: s.ref.path, data: encode(s.data()) }) + "\n");
          const key = s.ref.parent.id;
          counts[key] = (counts[key] || 0) + 1;
          total++;
          if (total % 500 === 0) process.stdout.write(`  ${total} records...\r`);
        }
      }
      for (const ref of chunk) for (const sub of await ref.listCollections()) await walk(sub);
    }
  }
  fs.writeSync(docsFile, JSON.stringify({ path: orgSnap.ref.path, data: encode(org) }) + "\n");
  counts.organizations = 1; total++;
  for (const sub of await orgSnap.ref.listCollections()) await walk(sub);

  // Profiles of the company's members (names show on POs, logs, approvals).
  const memberIds = Object.keys(org.members || {});
  for (let i = 0; i < memberIds.length; i += 300) {
    const snaps = await db.getAll(...memberIds.slice(i, i + 300).map((id) => db.doc(`users/${id}`)));
    for (const s of snaps) if (s.exists) {
      fs.writeSync(docsFile, JSON.stringify({ path: s.ref.path, data: encode(s.data()) }) + "\n");
      counts.users = (counts.users || 0) + 1; total++;
    }
  }
  fs.closeSync(docsFile);

  // Uploaded files: the company's folder, plus the older per-project folders
  // some early uploads still live in.
  const projectIds = [];
  for (const r of await db.collection(`organizations/${orgId}/projects`).listDocuments()) projectIds.push(r.id);
  const prefixes = [`organizations/${orgId}/`, ...projectIds.map((p) => `projects/${p}/`)];
  const fileMeta = [];
  let bytes = 0;
  for (const prefix of prefixes) {
    const [files] = await bucket.getFiles({ prefix });
    for (const f of files) {
      if (f.name.endsWith("/")) continue;
      const dest = path.join(out, "files", f.name);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      await f.download({ destination: dest });
      const m = f.metadata || {};
      fileMeta.push({ name: f.name, contentType: m.contentType, metadata: m.metadata || {} });
      bytes += Number(m.size || 0);
      process.stdout.write(`  ${fileMeta.length} files...\r`);
    }
  }
  const manifest = {
    copiedAt: new Date().toISOString(), from: LIVE, orgId, companyName: org.companyName || "",
    myUid, myEmail: email || null, records: total, counts, files: fileMeta.length, fileBytes: bytes,
  };
  fs.writeFileSync(path.join(out, "files.json"), JSON.stringify(fileMeta, null, 1), { mode: 0o600 });
  fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2), { mode: 0o600 });

  console.log(`\nCopied "${manifest.companyName}" (${orgId}) from live Sitetru. Nothing on the live side was changed.`);
  printCounts(manifest);
  console.log(`\nSaved to: ${out}\nCompare the numbers with what you see on sitetru.com, then load it:\n  node local/copy-from-sitetru.mjs load "${out}"`);
}

function printCounts(m) {
  const order = ["projects", "purchase_orders", "goodsReceiptNotes", "dailyLogs", "vendor_bills", "client_payments", "ledger", "costs", "estimates", "ra_bills", "vendors", "materials", "users"];
  const seen = new Set();
  for (const k of [...order, ...Object.keys(m.counts).sort()]) {
    if (seen.has(k) || !m.counts[k]) continue;
    seen.add(k);
    console.log(`  ${k.padEnd(22)} ${m.counts[k]}`);
  }
  console.log(`  ${"uploaded files".padEnd(22)} ${m.files} (${(m.fileBytes / 1048576).toFixed(1)} MB)`);
}

// -------------------------------------------------------------------- load --
function askHidden(q) {
  return new Promise((res) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.startsWith(q)) rl.output.write(q); }; // hide what is typed
    rl.question(q, (a) => { rl.close(); process.stdout.write("\n"); res(a); });
  });
}
async function askPassword() {
  if (process.env.SITETRU_LOCAL_PASSWORD) return process.env.SITETRU_LOCAL_PASSWORD; // automated tests only
  for (;;) {
    const a = await askHidden("New local password: ");
    if (a.length < 8) { console.log("Use at least 8 characters."); continue; }
    const b = await askHidden("Type it again: ");
    if (a === b) return a;
    console.log("They didn't match. Try again.");
  }
}

async function loadLocal() {
  const dir = rest[0];
  if (!dir || !fs.existsSync(path.join(dir, "manifest.json"))) die("Usage: node local/copy-from-sitetru.mjs load <folder printed by export>");
  const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));

  // Pin every write to the local emulators BEFORE the Admin SDK loads.
  Object.assign(process.env, LOCAL_HOSTS);
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
  for (const h of Object.values(LOCAL_HOSTS)) {
    try { await fetch(`http://${h}/`, { signal: AbortSignal.timeout(2000) }); }
    catch { die("The local database isn't running. Start it first:  bash local/start.sh"); }
  }
  const { initializeApp } = await import("firebase-admin/app");
  const firestore = await import("firebase-admin/firestore");
  const { getAuth } = await import("firebase-admin/auth");
  const { getStorage } = await import("firebase-admin/storage");
  const app = initializeApp({ projectId: LOCAL.projectId, storageBucket: LOCAL.bucket }, "local");
  if (!app.options.projectId.startsWith("demo-")) die("Refusing: not the local demo project.");
  const db = firestore.getFirestore(app, LOCAL.databaseId);
  const auth = getAuth(app);
  const bucket = getStorage(app).bucket(LOCAL.bucket);
  const fsx = { Timestamp: firestore.Timestamp, GeoPoint: firestore.GeoPoint, FieldValue: firestore.FieldValue, db };

  const existing = await db.doc(`organizations/${m.orgId}`).get();
  if (existing.exists && !rest.includes("--replace")) {
    die(`"${m.companyName}" is already in your local database. Loading again would overwrite local changes with the older live copy.\nIf that's really what you want, add --replace.`);
  }
  console.log(`Loading "${m.companyName}" into the LOCAL database (nothing goes to live Sitetru):`);
  printCounts(m);

  // File links saved in records point at the live bucket; point them at the
  // local one instead, so photos and invoices open from this Mac.
  const LIVE_URL = `https://firebasestorage.googleapis.com/v0/b/${LIVE.bucket}/o/`;
  const LOCAL_URL = `http://127.0.0.1:9199/v0/b/${LOCAL.bucket}/o/`;
  let relinked = 0;
  const relink = (v) => {
    if (typeof v === "string") { if (v.startsWith(LIVE_URL)) { relinked++; return LOCAL_URL + v.slice(LIVE_URL.length); } return v; }
    if (Array.isArray(v)) return v.map(relink);
    if (v && typeof v === "object" && !v[TAG]) { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = relink(x); return o; }
    return v;
  };

  const lines = fs.readFileSync(path.join(dir, "documents.jsonl"), "utf8").split("\n").filter(Boolean);
  let batch = db.batch(), n = 0, written = 0;
  for (const line of lines) {
    const { path: p, data } = JSON.parse(line);
    let d = decode(relink(data), fsx);
    if (p === `organizations/${m.orgId}`) {
      // The app's own never-locked status ("internal"), in the LOCAL copy only:
      // no trial or renewal can lock you out, and no billing job runs here.
      d = { ...d, subscriptionStatus: "internal" };
    }
    if (p.startsWith("users/")) {
      // Telegram and WhatsApp links belong to the LIVE bots; relink locally.
      for (const k of ["telegramChatId", "telegramLinkedAt", "whatsappId", "whatsappLinkedAt", "whatsappPhone"]) if (k in d) d[k] = null;
    }
    batch.set(db.doc(p), d);
    if (++n === 400) { await batch.commit(); written += n; n = 0; batch = db.batch(); process.stdout.write(`  ${written} records...\r`); }
  }
  if (n) { await batch.commit(); written += n; }
  console.log(`  ${written} records written.          `);

  const files = JSON.parse(fs.readFileSync(path.join(dir, "files.json"), "utf8"));
  let up = 0;
  for (const f of files) {
    await bucket.upload(path.join(dir, "files", f.name), {
      destination: f.name,
      metadata: { contentType: f.contentType, metadata: f.metadata }, // keeps the download token, so saved links work
    });
    if (++up % 20 === 0) process.stdout.write(`  ${up} files...\r`);
  }
  console.log(`  ${up} files uploaded; ${relinked} file links pointed at this Mac.`);

  // Your local login: same user id as live, so every record is still yours.
  if (m.myUid) {
    const meLine = lines.map((l) => JSON.parse(l)).find((x) => x.path === `users/${m.myUid}`);
    const email = m.myEmail || meLine?.data?.email;
    const name = meLine?.data?.displayName || undefined;
    console.log(`\nYour local login will be ${email}. Choose a NEW password for the local copy only (it is not sent anywhere, and your live password is unchanged).`);
    const password = await askPassword();
    try { await auth.deleteUser(m.myUid); } catch { /* not there yet */ }
    await auth.createUser({ uid: m.myUid, email, password, displayName: name, emailVerified: true });
    await auth.setCustomUserClaims(m.myUid, { orgIds: [m.orgId] });
    console.log(`\nDone. Open http://localhost:4173 and sign in with ${email} and the password you just chose (use email sign-in, not Google).`);
  } else {
    console.log("\nDone. (Copied by company id, so no login was created. Run export with --email to get one.)");
  }
  console.log("Tip: run  bash local/save.sh  now, so this is saved straight away rather than at the next 15-minute save.");
  process.exit(0);
}

if (cmd === "export") await exportLive();
else if (cmd === "load") await loadLocal();
else die("Usage:\n  node local/copy-from-sitetru.mjs export --email you@example.com\n  node local/copy-from-sitetru.mjs load <folder>");
