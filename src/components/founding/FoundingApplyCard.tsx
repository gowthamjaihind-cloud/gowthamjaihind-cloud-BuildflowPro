import React, { useEffect, useState } from "react";
import { ArrowRight, Sparkle, CircleNotch as Loader2 } from "@phosphor-icons/react";
import { callFoundingSpots } from "../../services/firebaseFunctions";
import { hasFoundingIntent, SITE_CHOICES, ROLE_CHOICES, applicationComplete, type FoundingApplication } from "../../lib/founding";

const chip = (on: boolean) =>
  `px-3.5 py-2 rounded-xl text-sm font-bold border cursor-pointer apple-transition ${on ? "bg-surface-dark text-white border-surface-dark" : "bg-panel text-ink-muted border-divider hover:text-ink"}`;

/**
 * Workspace setup: the Founding 100 application (four questions) before the
 * trial starts. Shown only while spots are left; open straight away for
 * someone who pressed Apply on the landing page.
 */
export const FoundingApplyCard: React.FC<{
  busy: boolean;
  onApply: (a: { sites: string; city: string; role: string; feedbackOk: boolean }) => void;
}> = ({ busy, onApply }) => {
  const [open, setOpen] = useState<boolean | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(hasFoundingIntent());
  const [a, setA] = useState<FoundingApplication>({ sites: "", city: "", role: "", feedbackOk: null });

  useEffect(() => {
    callFoundingSpots().then((r) => { setOpen(r.open); setLeft(r.spotsLeft); }).catch(() => setOpen(false));
  }, []);
  if (!open) return null;

  return (
    <div className="rounded-2xl border border-primary/40 ring-1 ring-primary/20 bg-primary/5 p-5 mb-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-black uppercase tracking-widest text-primary">
            <Sparkle weight="fill" className="w-4 h-4" /> Founding 100{left !== null ? <span className="text-ink-muted normal-case tracking-normal font-semibold">· {left} spots left</span> : null}
          </p>
          <p className="text-sm text-ink mt-1">Free for 3 months: start the 14-day trial and log 5 daily reports in your first 14 days.</p>
        </div>
        {!expanded && (
          <button type="button" onClick={() => setExpanded(true)} className="shrink-0 px-5 py-2.5 rounded-xl font-bold text-sm bg-primary text-on-primary hover:bg-primary-deep">
            Apply
          </button>
        )}
      </div>

      {expanded && (
        <div className="mt-5 space-y-4">
          <fieldset>
            <legend className="text-sm font-semibold text-ink mb-2">How many live sites do you run?</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup">
              {SITE_CHOICES.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={a.sites === c.id} onClick={() => setA({ ...a, sites: c.id })} className={chip(a.sites === c.id)}>{c.label}</button>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="block text-sm font-semibold text-ink mb-2">City</span>
            <input value={a.city} maxLength={60} onChange={(e) => setA({ ...a, city: e.target.value })} placeholder="e.g. Madurai"
              className="w-full bg-panel border border-divider px-4 py-3 rounded-xl text-ink focus:outline-none focus:ring-2 focus:ring-primary/20" />
          </label>
          <fieldset>
            <legend className="text-sm font-semibold text-ink mb-2">Your role</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup">
              {ROLE_CHOICES.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={a.role === c.id} onClick={() => setA({ ...a, role: c.id })} className={chip(a.role === c.id)}>{c.label}</button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold text-ink mb-2">We'll ask for quick feedback inside the app a few times. OK?</legend>
            <div className="flex gap-2" role="radiogroup">
              {([[true, "Yes"], [false, "No"]] as const).map(([v, l]) => (
                <button key={l} type="button" role="radio" aria-checked={a.feedbackOk === v} onClick={() => setA({ ...a, feedbackOk: v })} className={chip(a.feedbackOk === v)}>{l}</button>
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            disabled={busy || !applicationComplete(a)}
            onClick={() => onApply({ sites: a.sites, city: a.city.trim(), role: a.role, feedbackOk: a.feedbackOk === true })}
            className="w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 bg-primary text-on-primary hover:bg-primary-deep disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Apply and start my trial <ArrowRight weight="bold" className="w-4 h-4" /></>}
          </button>
          <p className="text-xs text-ink-muted">No card. If you don't reach 5 daily logs in 14 days, your trial simply ends as usual.</p>
        </div>
      )}
    </div>
  );
};

export default FoundingApplyCard;
