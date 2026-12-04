/**
 * Operator panel -> All workspaces: who signed up, who set up a workspace,
 * and who is actually using it. Read-only, super admin only.
 *
 * Per workspace: name, signup date, plan and trial state, members (with each
 * person's last sign-in), projects, daily logs and the latest log's work date.
 * Also every account that signed up but never created or joined a workspace.
 */
import { onCall } from "firebase-functions/v2/https";
import { getAuth } from "firebase-admin/auth";
import { db } from "../db";
import { CALLABLE_OPTS } from "../callable";
import { assertSuperAdmin } from "../razorpay";
import { toMs, lastActive } from "./summary";

export const operatorWorkspaces = onCall({ ...CALLABLE_OPTS, timeoutSeconds: 120, memory: "512MiB" }, async (request) => {
  assertSuperAdmin(request);

  // Every account (Auth), for names, emails and last sign-in.
  const accounts: { uid: string; email: string; name: string; created: number; lastSignIn: number }[] = [];
  let page: string | undefined;
  do {
    const r = await getAuth().listUsers(1000, page);
    for (const u of r.users) {
      accounts.push({
        uid: u.uid, email: u.email || "", name: u.displayName || "",
        created: toMs(u.metadata.creationTime), lastSignIn: toMs(u.metadata.lastSignInTime || u.metadata.lastRefreshTime),
      });
    }
    page = r.pageToken;
  } while (page && accounts.length < 5000);
  const byUid = new Map(accounts.map((a) => [a.uid, a]));

  const orgs = await db.collection("organizations").limit(500).get();
  const inAny = new Set<string>();
  const workspaces = await Promise.all(orgs.docs.map(async (d) => {
    const o: any = d.data();
    const members = Object.entries(o.members || {}) as [string, string][];
    members.forEach(([uid]) => inAny.add(uid));
    const projects = await d.ref.collection("projects").select("name").limit(100).get();
    let logs = 0, lastLogDate = "";
    await Promise.all(projects.docs.map(async (p) => {
      const logsRef = p.ref.collection("dailyLogs");
      const [count, latest] = await Promise.all([
        logsRef.count().get(),
        logsRef.orderBy("workDate", "desc").limit(1).get().catch(() => null),
      ]);
      logs += count.data().count;
      const wd = String(latest?.docs[0]?.data()?.workDate || "").slice(0, 10);
      if (wd > lastLogDate) lastLogDate = wd;
    }));
    const people = members.map(([uid, role]) => {
      const a = byUid.get(uid);
      return { uid, role, email: a?.email || "", name: a?.name || "", lastSignIn: a?.lastSignIn || 0 };
    });
    return {
      orgId: d.id,
      companyName: String(o.companyName || ""),
      createdAt: toMs(o.createdAt),
      plan: String(o.plan || ""),
      status: String(o.subscriptionStatus || "no billing"),
      trialEndsAt: Number(o.trialEndsAt) || 0,
      pendingPayment: o.pendingPayment === true,
      founding: o.founding?.status || "",
      members: people,
      projects: projects.size,
      logs,
      lastLogDate,
      lastActive: lastActive(lastLogDate, people.map((p) => p.lastSignIn)),
    };
  }));

  const noWorkspace = accounts
    .filter((a) => !inAny.has(a.uid))
    .map((a) => ({ uid: a.uid, email: a.email, name: a.name, created: a.created, lastSignIn: a.lastSignIn }))
    .sort((a, b) => b.created - a.created);

  workspaces.sort((a, b) => b.createdAt - a.createdAt);
  return { accounts: accounts.length, workspaces, noWorkspace, me: request.auth?.uid || "" };
});
