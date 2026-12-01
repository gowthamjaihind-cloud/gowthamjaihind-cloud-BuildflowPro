import React, { useEffect, useState } from "react";
import { ArrowRight, Sparkle } from "@phosphor-icons/react";
import { callFoundingSpots } from "../../services/firebaseFunctions";
import { stashFoundingIntent } from "../../lib/founding";

/**
 * The landing page's "Founding 100" offer. Shown only while spots are left,
 * with the real count from the server; when the server can't be reached the
 * count is hidden rather than guessed, and when all 100 are taken the whole
 * section is hidden (the normal trial is offered below as always).
 */
export const FoundingSection: React.FC<{ onApply: () => void; className?: string }> = ({ onApply, className = "" }) => {
  const [spots, setSpots] = useState<{ open: boolean; left: number } | null | "error">(null);
  useEffect(() => {
    let live = true;
    callFoundingSpots()
      .then((r) => live && setSpots({ open: r.open, left: r.spotsLeft }))
      .catch(() => live && setSpots("error"));
    return () => { live = false; };
  }, []);
  // Still loading: render nothing rather than a number we don't have.
  if (spots === null) return null;
  if (spots !== "error" && !spots.open) return null;

  return (
    <section id="founding" className={`scroll-mt-20 ${className}`}>
      <div className="relative overflow-hidden rounded-3xl bg-surface-dark text-white p-7 sm:p-10 md:p-12 grid md:grid-cols-[1.4fr_1fr] gap-8 items-center">
        <div>
          <p className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-primary-on-dark mb-4">
            <Sparkle weight="fill" className="w-4 h-4" /> Founding 100
          </p>
          <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight mb-4">
            The first 100 workspaces get Sitetru free for 3 months.
          </h2>
          <p className="text-white/80 font-medium leading-relaxed max-w-xl">
            Start the normal 14-day trial, no card. Log 5 daily reports in your first 14 days, from the app or Telegram, and your
            free period becomes 3 months from signup. After that it's the normal price, ₹99 per project a month or ₹990 a year.
          </p>
        </div>
        <div className="md:text-right">
          {spots !== "error" && (
            <p className="mb-4">
              <span className="font-display font-bold text-5xl tracking-tight">{spots.left}</span>
              <span className="text-white/70 font-semibold"> of 100 spots left</span>
            </p>
          )}
          <button
            type="button"
            onClick={() => { stashFoundingIntent(); onApply(); }}
            className="inline-flex items-center justify-center gap-2 font-bold px-7 py-4 rounded-2xl bg-primary text-on-primary hover:bg-primary-deep apple-transition active:scale-[0.98]"
          >
            Apply for Founding 100 <ArrowRight weight="bold" className="w-4 h-4" />
          </button>
          <p className="text-xs text-white/60 mt-3">Four quick questions after you sign in.</p>
          <a href="#pricing" className="inline-block mt-4 text-sm font-bold text-primary-on-dark hover:underline">
            Prefer to pay now? See plans and pricing ↓
          </a>
        </div>
      </div>
    </section>
  );
};

export default FoundingSection;
