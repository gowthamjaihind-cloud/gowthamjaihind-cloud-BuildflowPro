import React, { useEffect, useMemo, useState } from "react";
import { Sparkle, ChatCircleText, ArrowsClockwise, CircleNotch as Loader2 } from "@phosphor-icons/react";
import {
  callOperatorFounding, callOperatorFeedback, callFeedbackRollup,
  type FoundingRow, type FeedbackItem, type FeedbackRollup,
} from "../../services/firebaseFunctions";

const dmy = (ms: number) => (ms ? new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
const ROLE: Record<string, string> = { owner: "Owner", contractor: "Contractor", pmc: "PMC", site_engineer: "Site engineer" };
const MOMENT: Record<string, string> = { day3: "Day 3", day10: "Day 10", day30: "Day 30", day80: "Day 80", inactive: "Inactive", cancel: "Cancelled" };
const TAGS = ["missing feature", "confusing", "price", "not for us", "bug", "praise", "untagged"];
const tagCls: Record<string, string> = {
  "missing feature": "bg-primary/10 text-primary", confusing: "bg-warning/15 text-ink", price: "bg-warning/15 text-ink",
  "not for us": "bg-divider text-ink-muted", bug: "bg-danger/10 text-danger", praise: "bg-success/12 text-success",
};

/** Operator panel: the Founding 100 list and the feedback inbox with the weekly roll-up. */
export const FoundingOperator: React.FC = () => {
  const [f, setF] = useState<{ rows: FoundingRow[]; members: number; applicants: number; spotsLeft: number } | null>(null);
  const [fb, setFb] = useState<{ items: FeedbackItem[]; rollup: FeedbackRollup | null } | null>(null);
  const [err, setErr] = useState("");
  const [tag, setTag] = useState("");
  const [rolling, setRolling] = useState(false);

  const load = () => {
    setErr("");
    callOperatorFounding().then(setF).catch((e) => setErr(e?.message || "Couldn't load Founding 100."));
    callOperatorFeedback().then(setFb).catch((e) => setErr(e?.message || "Couldn't load feedback."));
  };
  useEffect(load, []);

  const items = useMemo(() => (fb?.items || []).filter((i) => !tag || i.tag === tag), [fb, tag]);
  const rollup = async () => {
    setRolling(true);
    try {
      const r = await callFeedbackRollup();
      setFb((x) => (x ? { ...x, rollup: r } : x));
    } catch (e: any) { setErr(e?.message || "Couldn't build the roll-up."); } finally { setRolling(false); }
  };

  const th = "p-3 text-left text-[10px] font-black uppercase tracking-wider text-ink-muted";
  return (
    <>
      <section className="soft-card p-8 squircle-24">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2">
            <Sparkle weight="fill" className="w-5 h-5 text-primary" />
            <h3 className="text-xl font-bold text-ink">Founding 100</h3>
          </div>
          <button onClick={load} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-divider flex items-center gap-1.5 cursor-pointer"><ArrowsClockwise className="w-3.5 h-3.5" /> Refresh</button>
        </div>
        {f && (
          <p className="text-sm text-ink-muted mb-4">
            {f.members} members · {f.spotsLeft} spots left · {f.applicants} applied in all
          </p>
        )}
        {err && <p className="text-sm text-danger font-bold mb-3">{err}</p>}
        {!f ? <Loader2 className="w-5 h-5 animate-spin text-ink-muted" /> : f.rows.length === 0 ? (
          <p className="text-sm text-ink-muted">No applications yet.</p>
        ) : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm">
              <thead className="border-b border-divider"><tr>
                <th className={th}>Workspace</th><th className={th}>Applied</th><th className={`${th} text-right`}>Logs</th>
                <th className={`${th} text-right`}>Days left</th><th className={th}>Member</th><th className={th}>Last active</th><th className={th}>Answers</th>
              </tr></thead>
              <tbody className="divide-y divide-divider">
                {f.rows.map((r) => (
                  <tr key={r.orgId}>
                    <td className="p-3 font-semibold text-ink">{r.companyName || r.orgId}</td>
                    <td className="p-3 text-ink-muted whitespace-nowrap">{dmy(r.appliedAt)}</td>
                    <td className="p-3 text-right font-bold">{r.logs}<span className="text-ink-muted font-normal"> / 5</span>{r.totalLogs > r.logs ? <span className="text-ink-muted font-normal"> ({r.totalLogs} all)</span> : null}</td>
                    <td className="p-3 text-right">{r.member ? "—" : r.daysLeft}</td>
                    <td className="p-3">
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${r.member ? "bg-success/12 text-success" : r.status === "missed" ? "bg-divider text-ink-muted" : "bg-primary/10 text-primary"}`}>
                        {r.member ? "Yes" : r.status === "missed" ? "Missed" : "Not yet"}
                      </span>
                    </td>
                    <td className="p-3 text-ink-muted whitespace-nowrap">{dmy(r.lastActive)}</td>
                    <td className="p-3 text-xs text-ink-muted">{r.sites} sites · {r.city} · {ROLE[r.role] || r.role}{r.feedbackOk ? "" : " · no feedback"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="soft-card p-8 squircle-24">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <ChatCircleText weight="fill" className="w-5 h-5 text-primary" />
            <h3 className="text-xl font-bold text-ink">Feedback inbox</h3>
          </div>
          <button onClick={rollup} disabled={rolling} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-surface-dark text-white disabled:opacity-50 flex items-center gap-1.5 cursor-pointer">
            {rolling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowsClockwise className="w-3.5 h-3.5" />} Build this week's roll-up
          </button>
        </div>

        {fb?.rollup && (
          <div className="grid md:grid-cols-2 gap-4 mb-6">
            <div className="rounded-2xl border border-divider p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-ink-muted mb-2">Top requests · last 7 days</p>
              {fb.rollup.requests.length ? (
                <ol className="list-decimal pl-5 space-y-1 text-sm">{fb.rollup.requests.map((r, i) => <li key={i}>{r.text} <span className="text-ink-muted">({r.count})</span></li>)}</ol>
              ) : <p className="text-sm text-ink-muted">None this week.</p>}
            </div>
            <div className="rounded-2xl border border-divider p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-ink-muted mb-2">Top reasons people stopped</p>
              {fb.rollup.stopReasons.length ? (
                <ol className="list-decimal pl-5 space-y-1 text-sm">{fb.rollup.stopReasons.map((r, i) => <li key={i}>{r.text} <span className="text-ink-muted">({r.count})</span></li>)}</ol>
              ) : <p className="text-sm text-ink-muted">None this week.</p>}
            </div>
            <p className="md:col-span-2 text-[11px] text-ink-muted">From {fb.rollup.answers} answers · built {dmy(fb.rollup.builtAt)}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5 mb-4">
          {["", ...TAGS].map((t) => (
            <button key={t || "all"} onClick={() => setTag(t)} aria-pressed={tag === t}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer ${tag === t ? "bg-surface-dark text-white border-surface-dark" : "bg-surface text-ink-muted border-divider"}`}>
              {t || "All"}
            </button>
          ))}
        </div>
        {!fb ? <Loader2 className="w-5 h-5 animate-spin text-ink-muted" /> : items.length === 0 ? (
          <p className="text-sm text-ink-muted">No feedback yet.</p>
        ) : (
          <ul className="divide-y divide-divider">
            {items.map((i) => (
              <li key={i.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={`font-black uppercase px-2 py-0.5 rounded-full ${tagCls[i.tag] || "bg-divider"}`}>{i.tag}</span>
                  <span className="font-bold text-ink">{i.summary}</span>
                </div>
                <p className="text-xs text-ink-muted mt-1">
                  {i.companyName || i.orgId} · {MOMENT[i.moment] || i.moment} (day {i.day}) · {dmy(i.createdAt)} · {i.usage?.logs ?? 0} logs, {i.usage?.sites ?? 0} sites, {i.usage?.users ?? 0} users
                </p>
                <p className="text-sm text-ink mt-1"><span className="text-ink-muted">{i.question}</span> {i.answer}</p>
                {i.followUp?.answer && <p className="text-sm text-ink mt-0.5"><span className="text-ink-muted">{i.followUp.question}</span> {i.followUp.answer}</p>}
              </li>
            ))}
          </ul>
        )}
        <p className="text-[11px] text-ink-muted mt-4">Quote a customer in marketing only with their written permission, recorded in marketing/social/consents.md.</p>
      </section>
    </>
  );
};

export default FoundingOperator;
