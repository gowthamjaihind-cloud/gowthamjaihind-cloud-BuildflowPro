/**
 * Founding 100 on the server: the spots counter, counting daily logs towards
 * the unlock, the applicant's progress, AI feedback in the help chat, and the
 * founder's operator view. The rules themselves are in ./rules (tested).
 *
 * Data:
 *   organizations/{orgId}.founding   status, application, logs, totalLogs, lastLogAt, memberAt, freeUntil
 *                                    (server-written only: not in the rules' orgClientKeys)
 *   system/founding                  { members, applicants } -- the real counts behind "spots left"
 *   feedback/{id}                    one answer: org, person, moment, day, question, answer, usage, summary, tag
 *   feedback_state/{orgId}_{uid}     which moments this person was asked, and when they were last seen
 *   system/feedback_rollup           the latest weekly roll-up
 * None of these are client-readable: the rules have no match for them.
 */
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../db";
import { CALLABLE_OPTS } from "../callable";
import { geminiText } from "../ai/gemini";
import { MODELS } from "../ai/geminiPolicy";
import { assertSuperAdmin } from "../razorpay";
import {
  countsTowardUnlock, unlockPatch, foundingStatus, unlockDaysLeft, spotsLeft, dueMoment, momentById, isVague, cleanTag,
  signupMs, DAY_MS, FOUNDING_CAP, UNLOCK_LOGS, type MomentId,
} from "./rules";

const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");
const COUNTER = "system/founding";
const noThinking = (model: string, b: any) =>
  model.startsWith("gemini-2.5") ? { ...b, generationConfig: { ...b.generationConfig, thinkingConfig: { thinkingBudget: 0 } } } : b;

/** The org, if this person is a member of it. */
async function memberOrg(uid: string, orgId: unknown): Promise<{ id: string; data: any } | null> {
  const id = String(orgId || "");
  if (!id) return null;
  const snap = await db.doc(`organizations/${id}`).get();
  const data: any = snap.data();
  return snap.exists && data?.members?.[uid] ? { id, data } : null;
}

// ---------------------------------------------------------------------------
// Spots left (landing page; no sign-in needed)

export const foundingSpots = onCall({ ...CALLABLE_OPTS, timeoutSeconds: 15 }, async () => {
  const members = Number((await db.doc(COUNTER).get()).data()?.members) || 0;
  const left = spotsLeft(members);
  return { open: left > 0, spotsLeft: left, cap: FOUNDING_CAP };
});

/** For createOrganization: whether a new application can be taken. */
export async function foundingOpen(): Promise<boolean> {
  return spotsLeft(Number((await db.doc(COUNTER).get()).data()?.members) || 0) > 0;
}
export const countApplicant = () => db.doc(COUNTER).set({ applicants: FieldValue.increment(1) }, { merge: true });

// ---------------------------------------------------------------------------
// Counting daily logs (called by the daily-log trigger when a log is created)

export async function recordFoundingLog(orgId: string, at = Date.now()): Promise<void> {
  const orgRef = db.doc(`organizations/${orgId}`);
  const counterRef = db.doc(COUNTER);
  await db.runTransaction(async (tx) => {
    const org: any = (await tx.get(orgRef)).data();
    if (!org?.founding) return;
    const base = { "founding.totalLogs": FieldValue.increment(1), "founding.lastLogAt": at };
    if (!countsTowardUnlock(org, at)) { tx.update(orgRef, base); return; }
    const logs = (Number(org.founding.logs) || 0) + 1;
    const members = Number((await tx.get(counterRef)).data()?.members) || 0;
    const patch = unlockPatch(org, logs, members, at);
    tx.update(orgRef, { ...base, "founding.logs": logs, ...(patch || {}) });
    if (patch) tx.set(counterRef, { members: FieldValue.increment(1) }, { merge: true });
  });
}

// ---------------------------------------------------------------------------
// The applicant's checklist

export const foundingProgress = onCall({ ...CALLABLE_OPTS, timeoutSeconds: 20 }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  const org = await memberOrg(uid, request.data?.orgId);
  if (!org) throw new HttpsError("permission-denied", "Not a member of that workspace.");
  const f = org.data.founding;
  if (!f) return { applicant: false };
  const now = Date.now();
  const members = Object.entries(org.data.members || {}) as [string, string][];
  const [projects, users] = await Promise.all([
    db.collection(`organizations/${org.id}/projects`).select().limit(1).get(),
    Promise.all(members.slice(0, 50).map(([id]) => db.doc(`users/${id}`).get())),
  ]);
  const people = users.map((u) => ({ uid: u.id, role: (org.data.members || {})[u.id], name: String((u.data() as any)?.displayName || (u.data() as any)?.email || ""), telegram: !!(u.data() as any)?.telegramChatId }));
  const engineer = people.find((p) => p.role === "Site Engineer" && !p.telegram) || people.find((p) => p.role === "Site Engineer") || null;
  const status = foundingStatus(org.data, now);
  const logs = Number(f.logs) || 0;
  const age = Math.floor((now - signupMs(org.data)) / DAY_MS);
  return {
    applicant: true,
    status,
    logs,
    needed: UNLOCK_LOGS,
    daysLeft: unlockDaysLeft(org.data, now),
    freeUntil: f.freeUntil || null,
    hasSite: !projects.empty,
    hasTeam: members.length > 1 || people.some((p) => p.telegram),
    // Day 5 with fewer than 2 logs: nudge the owner to get the site engineer logging.
    nudge: status === "applied" && age >= 5 && logs < 2,
    engineer: engineer ? { uid: engineer.uid, name: engineer.name, telegram: engineer.telegram } : null,
  };
});

// ---------------------------------------------------------------------------
// Feedback moments in the help chat

const stateRef = (orgId: string, uid: string) => db.doc(`feedback_state/${orgId}_${uid}`);
const ASKERS = ["Owner", "Admin"];

/** Which moment, if any, to open the chat with now. Records that the person was seen. */
export const feedbackDue = onCall({ ...CALLABLE_OPTS, timeoutSeconds: 15 }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  const org = await memberOrg(uid, request.data?.orgId);
  if (!org || !ASKERS.includes(org.data.members[uid]) || !org.data.founding) return { moment: null };
  const ref = stateRef(org.id, uid);
  const now = Date.now();
  const st: any = (await ref.get()).data() || {};
  const forced = request.data?.moment === "cancel";
  const id: MomentId | null = forced
    ? (st.done || []).includes("cancel") ? null : "cancel"
    : dueMoment({ org: org.data, user: { done: st.done || [], lastAskedAt: st.lastAskedAt, lastSeenAt: st.lastSeenAt }, now, lastLogAt: org.data.founding.lastLogAt });
  await ref.set({ orgId: org.id, uid, lastSeenAt: now, ...(id ? { lastAskedAt: now } : {}) }, { merge: true });
  const m = id ? momentById(id) : null;
  return m ? { moment: m.id, questions: m.questions } : { moment: null };
});

/** Mark a moment done (answered or skipped), so it is never asked again. */
export const feedbackSkip = onCall({ ...CALLABLE_OPTS, timeoutSeconds: 15 }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  const org = await memberOrg(uid, request.data?.orgId);
  const m = momentById(String(request.data?.moment || ""));
  if (!org || !m) throw new HttpsError("invalid-argument", "Unknown feedback.");
  await stateRef(org.id, uid).set({ done: FieldValue.arrayUnion(m.id) }, { merge: true });
  return { ok: true };
});

async function askModel(prompt: string, maxOutputTokens = 200): Promise<string> {
  const { text } = await geminiText(
    { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, maxOutputTokens } },
    GEMINI_API_KEY.value(), 25_000, { perAttemptMs: 12_000, models: MODELS, forModel: noThinking },
  );
  return String(text || "").trim();
}

/**
 * One answer. A vague first answer gets one follow-up question back (written
 * by Gemini, with a fixed fallback); otherwise the answer is stored with the
 * workspace's usage at that moment and Gemini's one-line summary and tag.
 */
export const feedbackAnswer = onCall({ ...CALLABLE_OPTS, secrets: [GEMINI_API_KEY], timeoutSeconds: 60, maxInstances: 10 }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in first.");
  const org = await memberOrg(uid, request.data?.orgId);
  const m = momentById(String(request.data?.moment || ""));
  const index = Number(request.data?.index);
  const q = m?.questions[index];
  if (!org || !m || !q) throw new HttpsError("invalid-argument", "Unknown feedback question.");
  const answer = String(request.data?.answer || "").replace(/\s+/g, " ").trim().slice(0, 1000);
  if (!answer) throw new HttpsError("invalid-argument", "Write an answer, or skip.");
  const fu = request.data?.followUp;
  const followUp = fu && typeof fu === "object" ? { question: String(fu.question || "").slice(0, 300), answer: String(fu.answer || "").replace(/\s+/g, " ").trim().slice(0, 1000) } : null;

  if (!followUp && !q.choices && isVague(answer)) {
    let question = "";
    try {
      question = (await askModel(`A construction company owner is giving feedback on Sitetru, a site management app. The question was: "${q.q}" They answered: "${answer}". Write ONE short, friendly follow-up question (under 20 words, plain English) that asks for a concrete example. Reply with the question only.`, 80)).split("\n")[0].slice(0, 200);
    } catch { /* fall back below */ }
    return { followUp: question || "Could you give one example from your sites this week?" };
  }

  const f = org.data.founding || {};
  const usage = {
    logs: Number(f.totalLogs) || 0,
    sites: (await db.collection(`organizations/${org.id}/projects`).count().get()).data().count,
    users: Object.keys(org.data.members || {}).length,
  };
  const full = followUp?.answer ? `${answer} — ${followUp.answer}` : answer;
  // Without the AI (unreachable, or no reply) the answer is kept untagged,
  // never filed under a guessed tag.
  let summary = full.slice(0, 140), tag: string = "untagged";
  try {
    const raw = await askModel(`Feedback on Sitetru (construction site management app). Question: "${q.q}" Answer: "${full}".
Reply with JSON only: {"summary": "<one line, under 15 words, in English>", "tag": "<one of: missing feature, confusing, price, not for us, bug, praise>"}`, 120);
    const j = JSON.parse(raw.replace(/^```(json)?|```$/g, "").trim());
    summary = String(j.summary || summary).slice(0, 160);
    tag = cleanTag(j.tag);
  } catch { /* keep the plain answer as its summary */ }

  const now = Date.now();
  await db.collection("feedback").add({
    orgId: org.id, companyName: String(org.data.companyName || ""), uid, moment: m.id,
    day: Math.max(0, Math.floor((now - signupMs(org.data)) / DAY_MS)),
    question: q.q, answer, ...(followUp?.answer ? { followUp } : {}),
    usage, summary, tag, founding: foundingStatus(org.data, now), createdAt: now,
  });
  if (request.data?.last === true) await stateRef(org.id, uid).set({ done: FieldValue.arrayUnion(m.id) }, { merge: true });
  return { saved: true };
});

// ---------------------------------------------------------------------------
// Operator view (super admin)

export const operatorFounding = onCall({ ...CALLABLE_OPTS, timeoutSeconds: 30 }, async (request) => {
  assertSuperAdmin(request);
  const now = Date.now();
  const [orgs, counter] = await Promise.all([
    db.collection("organizations").where("founding.appliedAt", ">", 0).limit(500).get(),
    db.doc(COUNTER).get(),
  ]);
  const rows = orgs.docs.map((d) => {
    const o: any = d.data();
    const f = o.founding || {};
    return {
      orgId: d.id, companyName: String(o.companyName || ""), appliedAt: Number(f.appliedAt) || 0,
      logs: Number(f.logs) || 0, totalLogs: Number(f.totalLogs) || 0, daysLeft: unlockDaysLeft(o, now),
      status: foundingStatus(o, now), member: f.status === "member", lastActive: Number(f.lastLogAt) || 0,
      sites: f.application?.sites || "", city: f.application?.city || "", role: f.application?.role || "", feedbackOk: !!f.application?.feedbackOk,
    };
  }).sort((a, b) => b.appliedAt - a.appliedAt);
  const c: any = counter.data() || {};
  return { rows, members: Number(c.members) || 0, applicants: Number(c.applicants) || 0, spotsLeft: spotsLeft(Number(c.members) || 0) };
});

export const operatorFeedback = onCall({ ...CALLABLE_OPTS, timeoutSeconds: 30 }, async (request) => {
  assertSuperAdmin(request);
  const snap = await db.collection("feedback").orderBy("createdAt", "desc").limit(300).get();
  const rollup = (await db.doc("system/feedback_rollup").get()).data() || null;
  return { items: snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })), rollup };
});

/** This week's roll-up: top 5 requests and top 3 reasons people stopped, from the last 7 days' answers. */
export const feedbackRollup = onCall({ ...CALLABLE_OPTS, secrets: [GEMINI_API_KEY], timeoutSeconds: 90 }, async (request) => {
  assertSuperAdmin(request);
  const since = Date.now() - 7 * DAY_MS;
  const snap = await db.collection("feedback").where("createdAt", ">=", since).orderBy("createdAt", "desc").limit(400).get();
  const items = snap.docs.map((d) => d.data() as any);
  const lines = items.map((i) => `[${i.tag}] (${i.moment}) ${i.summary}`).join("\n").slice(0, 20000);
  let requests: { text: string; count: number }[] = [], stopReasons: { text: string; count: number }[] = [];
  if (items.length) {
    try {
      const raw = await askModel(`Weekly feedback from Sitetru customers (construction site management app), one per line as [tag] (moment) summary:
${lines}

Reply with JSON only: {"requests": [{"text": "<a feature or change people asked for>", "count": <how many lines ask for it>}], "stopReasons": [{"text": "<why people stopped or would not pay>", "count": <n>}]}
At most 5 requests and 3 stop reasons, most frequent first. Use only what is in the lines; empty arrays if none.`, 600);
      const j = JSON.parse(raw.replace(/^```(json)?|```$/g, "").trim());
      const clean = (a: any, n: number) => (Array.isArray(a) ? a : []).slice(0, n).map((x: any) => ({ text: String(x?.text || "").slice(0, 160), count: Math.max(1, Number(x?.count) || 1) })).filter((x: any) => x.text);
      requests = clean(j.requests, 5);
      stopReasons = clean(j.stopReasons, 3);
    } catch (e) {
      console.error("feedbackRollup failed", (e as any)?.diag || e);
      throw new HttpsError("unavailable", "The roll-up could not be written right now. Try again in a minute.");
    }
  }
  const rollup = { since, builtAt: Date.now(), answers: items.length, requests, stopReasons };
  await db.doc("system/feedback_rollup").set(rollup);
  return rollup;
});
