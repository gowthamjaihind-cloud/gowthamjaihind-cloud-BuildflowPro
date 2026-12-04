import React, { useEffect, useMemo, useState } from "react";
import { Buildings, ArrowsClockwise, CircleNotch as Loader2, CaretDown, CaretRight } from "@phosphor-icons/react";
import { callOperatorWorkspaces, type OpWorkspaces } from "../../services/firebaseFunctions";

const DAY = 86_400_000;
const dmy = (ms: number) => (ms ? new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
const ago = (ms: number) => {
  if (!ms) return "never";
  const d = Math.floor((Date.now() - ms) / DAY);
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
};
const statusLabel = (w: OpWorkspaces["workspaces"][number]) =>
  w.pendingPayment ? "Checkout not finished"
  : w.status === "trialing" ? (w.trialEndsAt > Date.now() ? `Trial, ends ${dmy(w.trialEndsAt)}` : "Trial ended")
  : w.status === "active" ? `Paying · ${w.plan}`
  : w.status;

/**
 * Operator panel: every workspace and who is in it, with real usage (projects,
 * daily logs, last activity), and everyone who signed up but never set up or
 * joined a workspace. Read-only. Your own workspaces are marked.
 */
export const AllWorkspaces: React.FC = () => {
  const [data, setData] = useState<OpWorkspaces | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [hideMine, setHideMine] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [showNone, setShowNone] = useState(false);

  const load = () => {
    setBusy(true); setErr("");
    callOperatorWorkspaces().then(setData).catch((e) => setErr(e?.message || "Couldn't load workspaces.")).finally(() => setBusy(false));
  };
  useEffect(load, []);

  const mine = (w: OpWorkspaces["workspaces"][number]) => !!data && w.members.some((m) => m.uid === data.me);
  const rows = useMemo(() => (data?.workspaces || []).filter((w) => !hideMine || !mine(w)), [data, hideMine]);
  const others = (data?.workspaces || []).filter((w) => !mine(w));
  const active7 = others.filter((w) => w.lastActive > Date.now() - 7 * DAY).length;
  const withLogs = others.filter((w) => w.logs > 0).length;
  const th = "p-3 text-left text-[10px] font-black uppercase tracking-wider text-ink-muted";

  return (
    <section className="soft-card p-8 squircle-24">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-2">
          <Buildings weight="fill" className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-bold text-ink">All workspaces</h3>
        </div>
        <button onClick={load} disabled={busy} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-divider flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowsClockwise className="w-3.5 h-3.5" />} Refresh
        </button>
      </div>
      {data && (
        <p className="text-sm text-ink-muted mb-4">
          Other people: <b className="text-ink">{others.length}</b> workspaces · <b className="text-ink">{withLogs}</b> with daily logs · <b className="text-ink">{active7}</b> active in the last 7 days · <b className="text-ink">{data.noWorkspace.length}</b> signed up without a workspace · {data.accounts} accounts in all
        </p>
      )}
      {err && <p className="text-sm text-danger font-bold mb-3">{err}</p>}
      {!data ? (busy ? <Loader2 className="w-5 h-5 animate-spin text-ink-muted" /> : null) : (
        <>
          <label className="flex items-center gap-2 text-xs font-semibold text-ink-muted mb-3 cursor-pointer">
            <input type="checkbox" checked={hideMine} onChange={(e) => setHideMine(e.target.checked)} /> Hide my own workspaces
          </label>
          {rows.length === 0 ? (
            <p className="text-sm text-ink-muted">{hideMine ? "No workspaces other than yours yet." : "No workspaces yet."}</p>
          ) : (
            <div className="overflow-x-auto -mx-2">
              <table className="w-full text-sm">
                <thead className="border-b border-divider"><tr>
                  <th className={th}>Workspace</th><th className={th}>Signed up</th><th className={th}>Plan</th>
                  <th className={`${th} text-right`}>People</th><th className={`${th} text-right`}>Projects</th><th className={`${th} text-right`}>Daily logs</th>
                  <th className={th}>Last log</th><th className={th}>Last active</th>
                </tr></thead>
                <tbody className="divide-y divide-divider">
                  {rows.map((w) => (
                    <React.Fragment key={w.orgId}>
                      <tr className="hover:bg-panel/50 cursor-pointer" onClick={() => setOpen(open === w.orgId ? null : w.orgId)}>
                        <td className="p-3 font-semibold text-ink">
                          <span className="inline-flex items-center gap-1.5">
                            {open === w.orgId ? <CaretDown className="w-3.5 h-3.5" /> : <CaretRight className="w-3.5 h-3.5" />}
                            {w.companyName || w.orgId}
                            {mine(w) && <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-divider text-ink-muted">You</span>}
                            {w.founding && <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">Founding · {w.founding}</span>}
                          </span>
                        </td>
                        <td className="p-3 text-ink-muted whitespace-nowrap">{dmy(w.createdAt)}</td>
                        <td className="p-3 text-ink-muted whitespace-nowrap">{statusLabel(w)}</td>
                        <td className="p-3 text-right">{w.members.length}</td>
                        <td className="p-3 text-right">{w.projects}</td>
                        <td className={`p-3 text-right font-bold ${w.logs ? "text-ink" : "text-ink-muted"}`}>{w.logs}</td>
                        <td className="p-3 text-ink-muted whitespace-nowrap">{w.lastLogDate ? dmy(Date.parse(w.lastLogDate)) : "—"}</td>
                        <td className="p-3 text-ink-muted whitespace-nowrap">{ago(w.lastActive)}</td>
                      </tr>
                      {open === w.orgId && (
                        <tr><td colSpan={8} className="px-8 pb-4 pt-1 bg-panel/40">
                          <ul className="space-y-1 text-xs">
                            {w.members.map((m) => (
                              <li key={m.uid} className="flex flex-wrap gap-x-3">
                                <span className="font-semibold text-ink">{m.name || m.email || m.uid}</span>
                                {m.email && m.name && <span className="text-ink-muted">{m.email}</span>}
                                <span className="text-ink-muted">{m.role}</span>
                                <span className="text-ink-muted">last sign-in {ago(m.lastSignIn)}</span>
                              </li>
                            ))}
                          </ul>
                        </td></tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.noWorkspace.length > 0 && (
            <div className="mt-5">
              <button onClick={() => setShowNone((s) => !s)} className="text-xs font-bold text-primary flex items-center gap-1 cursor-pointer">
                {showNone ? <CaretDown className="w-3.5 h-3.5" /> : <CaretRight className="w-3.5 h-3.5" />}
                Signed up but no workspace ({data.noWorkspace.length})
              </button>
              {showNone && (
                <ul className="mt-2 space-y-1 text-xs">
                  {data.noWorkspace.map((a) => (
                    <li key={a.uid} className="flex flex-wrap gap-x-3">
                      <span className="font-semibold text-ink">{a.name || a.email || a.uid}</span>
                      {a.email && a.name && <span className="text-ink-muted">{a.email}</span>}
                      <span className="text-ink-muted">signed up {dmy(a.created)}</span>
                      <span className="text-ink-muted">last sign-in {ago(a.lastSignIn)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default AllWorkspaces;
