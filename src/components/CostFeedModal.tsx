import React, { useEffect, useState } from "react";
import { X, Copy, LinkBreak, Plus, Check } from "@phosphor-icons/react";
import { callCreateCostFeed, callListCostFeeds, callRevokeCostFeed, type CostFeed } from "../services/firebaseFunctions";
import { confirmDialog } from "../lib/feedback";
import { DialogBehaviour } from "../lib/useDialog";
import { demoRequested } from "../demo";

/**
 * Make and switch off private cost links: a read-only key for another app of
 * the owner's to read this project's cost totals (functions/src/costFeed).
 * Not the client link, which never shows costs (ClientShareModal).
 */
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "never");
const errText = (e: any) => String(e?.message || "Something went wrong.").replace(/^.*?:\s*/, "");

export const CostFeedModal: React.FC<{ projectId: string; orgId?: string; projectName: string; onClose: () => void }> = ({ projectId, orgId, projectName, onClose }) => {
  const [feeds, setFeeds] = useState<CostFeed[] | null>(null);
  const [fresh, setFresh] = useState<{ key: string; label: string } | null>(null);
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  // The public demo has no account to make a link for.
  const demo = __DEMO__ && demoRequested();

  useEffect(() => {
    if (demo) { setFeeds([]); return; }
    callListCostFeeds({ orgId, projectId }).then(setFeeds).catch((e) => { setFeeds([]); setError(errText(e)); });
  }, [orgId, projectId, demo]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try { await fn(); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };
  const create = () => run(async () => {
    if (demo) throw new Error("Cost links work in your own projects, not in this demo.");
    const { key, ...feed } = await callCreateCostFeed({ orgId, projectId, label: label.trim() });
    setFeeds((cur) => [feed, ...(cur || [])]);
    setFresh({ key, label: feed.label });
    setLabel("");
    setCopied(false);
  });
  const revoke = async (f: CostFeed) => {
    if (!(await confirmDialog({ title: `Switch off ${f.label || "this cost link"}?`, body: `The code ending ${f.ending} will stop working. This cannot be undone, but you can create a new code.`, confirmLabel: "Switch off", destructive: true }))) return;
    await run(async () => {
      const done = await callRevokeCostFeed({ id: f.id });
      setFeeds((cur) => (cur || []).map((x) => (x.id === f.id ? done : x)));
    });
  };
  const copy = async () => {
    if (!fresh) return;
    try {
      await navigator.clipboard.writeText(fresh.key);
      setCopied(true);
    } catch {
      setError("Copying was blocked. Select the code and copy it yourself.");
    }
  };

  const active = (feeds || []).filter((f) => !f.revoked);
  const off = (feeds || []).length - active.length;
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div className="bg-panel text-ink w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="cost-link-title">
        <DialogBehaviour onClose={onClose} />
        <div className="flex items-start justify-between gap-3 mb-1">
          <h2 id="cost-link-title" className="text-lg font-black">Private cost link</h2>
          <button onClick={onClose} className="min-w-11 min-h-11 -mt-2 -mr-2 grid place-items-center rounded-lg hover:bg-surface-2 cursor-pointer" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>
        <p className="text-sm text-ink-muted mb-4">
          Lets one of your own apps read the cost totals of <b className="text-ink break-words">{projectName}</b>: each work item, each direct cost head, bills and vendor payments. It can't change anything. You get a code to paste into that app. Don't give it to a client or vendor.
        </p>

        {fresh ? (
          <div className="border border-divider rounded-2xl p-4 mb-5" role="status">
            <h3 className="text-sm font-black mb-1">Copy this code now</h3>
            <p className="text-xs text-ink-muted mb-2">Paste it into {fresh.label || "your app"}. It is shown only once: if you lose it, switch it off and create a new one.</p>
            <p className="text-sm font-mono break-all select-all bg-surface-1 border border-divider rounded-xl px-3 py-2 mb-3">{fresh.key}</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={copy} className="min-h-11 flex items-center gap-2 bg-primary text-on-primary font-bold text-sm rounded-xl px-4 cursor-pointer">
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Copied" : "Copy code"}
              </button>
              <button onClick={() => setFresh(null)} className="min-h-11 text-sm font-bold rounded-xl px-4 border border-divider text-ink cursor-pointer">Done, hide code</button>
            </div>
          </div>
        ) : (
          <div className="border border-divider rounded-2xl p-4 mb-5">
            <label htmlFor="cost-link-label" className="text-sm font-black">Which app is it for?</label>
            <input
              id="cost-link-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={60}
              placeholder="e.g. Office dashboard"
              className="w-full mt-2 mb-3 px-3 min-h-11 rounded-xl bg-surface-1 border border-divider text-sm"
            />
            <button onClick={create} disabled={busy || feeds === null} className="w-full min-h-11 flex items-center justify-center gap-2 bg-primary text-on-primary font-bold text-sm rounded-xl disabled:opacity-50 cursor-pointer">
              <Plus className="w-4 h-4" /> Create code
            </button>
          </div>
        )}

        {error && <p role="alert" className="text-sm font-bold text-danger mb-3">{error}</p>}

        <h3 className="text-sm font-black mb-2">Active codes</h3>
        {feeds === null && <p role="status" className="text-sm text-ink-muted">Loading…</p>}
        {feeds && active.length === 0 && <p className="text-sm text-ink-muted">None yet.</p>}
        <div className="space-y-3">
          {active.map((f) => (
            <div key={f.id} className="border border-divider rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-sm break-words">{f.label || "Cost link"}</p>
                <p className="text-xs text-ink-muted">Code ends in {f.ending} · last read {when(f.lastReadAt)}</p>
              </div>
              <button onClick={() => revoke(f)} disabled={busy} className="min-h-11 shrink-0 self-start sm:self-auto flex items-center gap-1.5 text-sm font-bold sm:px-3 rounded-xl text-danger hover:bg-surface-2 cursor-pointer">
                <LinkBreak className="w-4 h-4" /> Switch off
              </button>
            </div>
          ))}
        </div>
        {off > 0 && <p className="text-xs text-ink-muted mt-4">{off} code{off === 1 ? "" : "s"} switched off.</p>}
      </div>
    </div>
  );
};
