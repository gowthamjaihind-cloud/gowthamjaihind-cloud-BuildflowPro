import React, { useEffect, useState } from "react";
import { CheckCircle, Circle, Sparkle, TelegramLogo, Copy, ShareNetwork, X } from "@phosphor-icons/react";
import { useAuthStore, useUIStore } from "../../store";
import { callFoundingProgress, callCreateMemberTelegramLink, type FoundingProgress } from "../../services/firebaseFunctions";

const DISMISS_KEY = "sitetru.founding.memberBannerSeen";

/**
 * Getting a Founding 100 applicant active: the four steps to the 5-log unlock
 * ("3 of 5 logs, 9 days left"), and on day 5 with fewer than 2 logs a nudge
 * to get the site engineer logging from Telegram. Owners and Admins only.
 */
export const FoundingChecklist: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const setIsCreatingProject = useUIStore((s) => s.setIsCreatingProject);
  const openSettingsTab = useUIStore((s) => s.openSettingsTab);
  const [p, setP] = useState<FoundingProgress | null>(null);
  const [link, setLink] = useState("");
  const [linkBusy, setLinkBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [memberSeen, setMemberSeen] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) === "1"; } catch { return false; }
  });
  const orgId = user?.currentOrgId;
  const canSee = user?.role === "Owner" || user?.role === "Admin";

  useEffect(() => {
    if (!orgId || !canSee) return;
    let live = true;
    callFoundingProgress(orgId).then((r) => live && setP(r)).catch(() => { /* no checklist rather than a broken one */ });
    return () => { live = false; };
  }, [orgId, canSee]);

  if (!p?.applicant || !orgId) return null;

  if (p.status === "member") {
    if (memberSeen) return null;
    const until = p.freeUntil ? new Date(p.freeUntil).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "";
    return (
      <div className="mb-8 rounded-3xl border border-success/30 bg-success/8 p-5 flex items-start gap-3" role="status">
        <Sparkle weight="fill" className="w-6 h-6 text-success shrink-0 mt-0.5" />
        <div className="flex-1">
          <p className="font-bold text-ink">You're a Founding member.</p>
          <p className="text-sm text-ink-muted">Sitetru is free for your workspace{until ? ` until ${until}` : " for 3 months from signup"}. Thank you for building with us.</p>
        </div>
        <button aria-label="Dismiss" onClick={() => { setMemberSeen(true); try { localStorage.setItem(DISMISS_KEY, "1"); } catch { /* ignore */ } }} className="p-1.5 rounded-lg hover:bg-surface cursor-pointer"><X className="w-4 h-4" /></button>
      </div>
    );
  }
  if (p.status !== "applied") return null;

  const logs = p.logs || 0, needed = p.needed || 5;
  const steps = [
    { done: !!p.hasSite, label: "Create your first site", action: () => setIsCreatingProject(true), cta: "Create site" },
    { done: !!p.hasTeam, label: "Invite your site engineer or connect Telegram", action: () => openSettingsTab("team"), cta: "Open Team" },
    { done: logs >= 1, label: "Log your first day", detail: "From the app's Daily Logs, or a message to the Telegram bot" },
    { done: logs >= needed, label: `${needed} daily logs`, detail: `${Math.min(logs, needed)} of ${needed} logs, ${p.daysLeft} ${p.daysLeft === 1 ? "day" : "days"} left` },
  ];

  const makeLink = async () => {
    if (!p.engineer) return;
    setLinkBusy(true);
    try { setLink((await callCreateMemberTelegramLink(orgId, p.engineer.uid)).link); } catch { /* the Team tab can make it */ } finally { setLinkBusy(false); }
  };
  const first = (p.engineer?.name || "").split(" ")[0] || "there";
  const message = `Hi ${first}, tap this link and press Start to connect the Sitetru bot on Telegram, then send today's site update there: ${link}`;

  return (
    <section aria-label="Founding 100 progress" className="mb-8 rounded-3xl border border-primary/30 bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <p className="flex items-center gap-2 font-black text-ink">
          <Sparkle weight="fill" className="w-5 h-5 text-primary" /> Founding 100: 3 months free
        </p>
        <p className="text-sm font-bold text-primary">
          {Math.min(logs, needed)} of {needed} logs · {p.daysLeft} {p.daysLeft === 1 ? "day" : "days"} left
        </p>
      </div>
      <div className="h-2 rounded-full bg-divider overflow-hidden mb-5" aria-hidden="true">
        <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, (logs / needed) * 100)}%` }} />
      </div>
      <ol className="space-y-3">
        {steps.map((s, i) => (
          <li key={i} className="flex items-start gap-3">
            {s.done ? <CheckCircle weight="fill" className="w-5 h-5 text-success shrink-0 mt-0.5" /> : <Circle className="w-5 h-5 text-ink-muted shrink-0 mt-0.5" />}
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-semibold ${s.done ? "text-ink-muted line-through" : "text-ink"}`}>{s.label}</p>
              {s.detail && !s.done && <p className="text-xs text-ink-muted">{s.detail}</p>}
            </div>
            {!s.done && s.action && (
              <button onClick={s.action} className="shrink-0 text-xs font-bold px-3 py-1.5 rounded-lg border border-divider hover:bg-panel cursor-pointer">{s.cta}</button>
            )}
          </li>
        ))}
      </ol>

      {p.nudge && (
        <div className="mt-5 rounded-2xl bg-warning/10 border border-warning/30 p-4">
          <p className="text-sm font-bold text-ink flex items-center gap-2">
            <TelegramLogo weight="fill" className="w-4 h-4 text-telegram" />
            {p.engineer ? `${p.engineer.name || "Your site engineer"} hasn't logged yet. Send them the Telegram link?` : "Your site engineer hasn't logged yet. Invite them and send the Telegram link?"}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {p.engineer && !link && (
              <button onClick={makeLink} disabled={linkBusy} className="text-xs font-bold px-3 py-2 rounded-lg bg-surface-dark text-white disabled:opacity-50 cursor-pointer">
                {linkBusy ? "Making link…" : "Get their Telegram link"}
              </button>
            )}
            {!p.engineer && (
              <button onClick={() => openSettingsTab("team")} className="text-xs font-bold px-3 py-2 rounded-lg bg-surface-dark text-white cursor-pointer">Invite your site engineer</button>
            )}
            {link && (
              <>
                <button onClick={async () => { try { await navigator.clipboard.writeText(message); setCopied(true); } catch { window.prompt("Copy this message", message); } }} className="text-xs font-bold px-3 py-2 rounded-lg border border-divider bg-surface flex items-center gap-1.5 cursor-pointer">
                  <Copy className="w-3.5 h-3.5" /> {copied ? "Copied" : "Copy message"}
                </button>
                {typeof navigator !== "undefined" && "share" in navigator && (
                  <button onClick={() => navigator.share({ text: message }).catch(() => {})} className="text-xs font-bold px-3 py-2 rounded-lg border border-divider bg-surface flex items-center gap-1.5 cursor-pointer">
                    <ShareNetwork className="w-3.5 h-3.5" /> Share
                  </button>
                )}
              </>
            )}
          </div>
          {link && <p className="mt-2 text-[11px] text-ink-muted break-all">{link}</p>}
        </div>
      )}
    </section>
  );
};

export default FoundingChecklist;
