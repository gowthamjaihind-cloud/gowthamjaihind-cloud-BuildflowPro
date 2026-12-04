import React, { useState, useEffect } from "react";
import { FoundingOperator } from "../founding/FoundingOperator";
import { AllWorkspaces } from "./AllWorkspaces";
import {
  Buildings,
  CreditCard,
  Copy,
  CheckCircle,
  CircleNotch as Loader2,
  WarningCircle as AlertCircle,
  EnvelopeSimple,
  Stack,
  ChartBar,
} from "@phosphor-icons/react";
import {
  callProvisionOrganization,
  callSetSubscription,
  callSetOrgPlan,
  callGetOrgUsage,
  callSetEmailConfig,
  callGetEmailConfigStatus,
  callSetRazorpayConfig,
  callGetRazorpayConfigStatus,
  callSetTaxConfig,
  callGetTaxConfigStatus,
  OrgUsage,
} from "../../services/firebaseFunctions";
import { PLAN_ORDER, PLANS } from "../../lib/plans";
import { confirmDialog } from "../../lib/feedback";
import { Tooltip } from "../Tooltip";

// Operator-only console: create a new customer org (30-day trial) and manually
// manage subscriptions until automated (Razorpay) checkout is wired.
export const OperatorPanel: React.FC = () => {
  // Provision
  const [companyName, setCompanyName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [pBusy, setPBusy] = useState(false);
  const [pErr, setPErr] = useState<string | null>(null);
  const [provisioned, setProvisioned] = useState<{ orgId: string; link: string; emailed: boolean; emailError?: string | null } | null>(null);
  const [copied, setCopied] = useState(false);

  // Email (Resend) config
  const [emailStatus, setEmailStatus] = useState<{ configured: boolean; fromEmail: string; fromName: string } | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [fromEmail, setFromEmail] = useState("");
  const [fromName, setFromName] = useState("Sitetru");
  const [emBusy, setEmBusy] = useState(false);
  const [emMsg, setEmMsg] = useState<string | null>(null);
  const [emErr, setEmErr] = useState<string | null>(null);

  useEffect(() => {
    callGetEmailConfigStatus()
      .then((s) => { setEmailStatus(s); if (s.fromEmail) setFromEmail(s.fromEmail); if (s.fromName) setFromName(s.fromName); })
      .catch(() => {});
  }, []);

  const saveEmail = async () => {
    setEmBusy(true); setEmErr(null); setEmMsg(null);
    try {
      await callSetEmailConfig({ apiKey: apiKey.trim(), fromEmail: fromEmail.trim(), fromName: fromName.trim() });
      setApiKey("");
      setEmMsg("Saved. Invite emails are now enabled.");
      const s = await callGetEmailConfigStatus();
      setEmailStatus(s);
    } catch (e: any) {
      setEmErr(e?.message || "Couldn't save email settings.");
    } finally { setEmBusy(false); }
  };

  // Subscription
  const [orgId, setOrgId] = useState("");
  const [action, setAction] = useState("activate");
  const [months, setMonths] = useState(1);
  const [sBusy, setSBusy] = useState(false);
  const [sErr, setSErr] = useState<string | null>(null);
  const [sOk, setSOk] = useState<string | null>(null);

  const provision = async () => {
    setPBusy(true); setPErr(null); setProvisioned(null); setCopied(false);
    try {
      const res = await callProvisionOrganization({ companyName: companyName.trim(), ownerEmail: ownerEmail.trim() || undefined });
      const link = `${window.location.origin}/?invite=${res.code}`;
      setProvisioned({ orgId: res.orgId, link, emailed: res.emailed, emailError: res.emailError });
      setOrgId(res.orgId);
      setCompanyName(""); setOwnerEmail("");
    } catch (e: any) {
      setPErr(e?.message || "Couldn't provision the organization.");
    } finally { setPBusy(false); }
  };

  const setSub = async () => {
    setSBusy(true); setSErr(null); setSOk(null);
    try {
      const res = await callSetSubscription({ orgId: orgId.trim(), action, months });
      setSOk(`Updated: ${res.subscriptionStatus}${res.currentPeriodEnd ? ` (until ${new Date(res.currentPeriodEnd).toLocaleDateString("en-IN")})` : ""}`);
    } catch (e: any) {
      setSErr(e?.message || "Couldn't update the subscription.");
    } finally { setSBusy(false); }
  };

  // Plan
  const [plan, setPlan] = useState("starter");
  const [planBusy, setPlanBusy] = useState(false);
  const [planErr, setPlanErr] = useState<string | null>(null);
  const [planOk, setPlanOk] = useState<string | null>(null);

  const applyPlan = async (force = false) => {
    setPlanBusy(true); setPlanErr(null); setPlanOk(null);
    try {
      const res = await callSetOrgPlan({ orgId: orgId.trim(), plan, force });
      setPlanOk(`Plan set to ${res.plan} (${res.includedProjects === null ? "unlimited" : res.includedProjects} projects, AI ${res.aiQuota === null ? "unlimited" : res.aiQuota}).`);
    } catch (e: any) {
      const msg = e?.message || "Couldn't set the plan.";
      // Downgrade guard: the org has more projects than the target plan's cap.
      // Offer an explicit override (no projects are deleted — the cap just goes
      // over until the customer archives/removes the excess).
      if (!force && /force to override/i.test(msg)) {
        if ((await confirmDialog({ title: `${msg}\n\nApply the downgrade anyway? No projects are deleted — the org will simply be over its new cap.` }))) {
          await applyPlan(true);
          return;
        }
        setPlanErr(msg);
      } else {
        setPlanErr(msg);
      }
    } finally { setPlanBusy(false); }
  };

  // Usage (safety-cap view)
  const [usage, setUsage] = useState<OrgUsage | null>(null);
  const [uBusy, setUBusy] = useState(false);
  const [uErr, setUErr] = useState<string | null>(null);

  const loadUsage = async () => {
    setUBusy(true); setUErr(null); setUsage(null);
    try {
      setUsage(await callGetOrgUsage(orgId.trim()));
    } catch (e: any) {
      setUErr(e?.message || "Couldn't load usage.");
    } finally { setUBusy(false); }
  };

  // GST config. Separate from the Razorpay keys on purpose: payments can be
  // live long before registration, and the rate must stay 0 until then.
  const [gstin, setGstin] = useState("");
  const [gstRate, setGstRate] = useState("18");
  const [gstStatus, setGstStatus] = useState<{ configured: boolean; gstin: string; ratePct: number } | null>(null);
  const [gstBusy, setGstBusy] = useState(false);
  const [gstErr, setGstErr] = useState<string | null>(null);
  const [gstMsg, setGstMsg] = useState<string | null>(null);

  useEffect(() => {
    callGetTaxConfigStatus()
      .then((st) => { setGstStatus(st); setGstin(st.gstin || ""); if (st.ratePct) setGstRate(String(st.ratePct)); })
      .catch(() => {});
  }, []);

  const saveGst = async () => {
    setGstBusy(true); setGstErr(null); setGstMsg(null);
    try {
      const res = await callSetTaxConfig({ gstin: gstin.trim(), ratePct: Number(gstRate) });
      setGstMsg(res.gstin
        ? `Saved — ${res.ratePct}% GST will be added at checkout.`
        : "Cleared — no GST will be charged.");
      setGstStatus(await callGetTaxConfigStatus());
    } catch (e: any) {
      setGstErr(e?.message || "Couldn't save GST settings.");
    } finally {
      setGstBusy(false);
    }
  };

  // Razorpay config
  const [rzpStatus, setRzpStatus] = useState<{ configured: boolean; keyId: string; hasWebhookSecret: boolean; mode: string } | null>(null);
  const [rzpKeyId, setRzpKeyId] = useState("");
  const [rzpSecret, setRzpSecret] = useState("");
  const [rzpWebhook, setRzpWebhook] = useState("");
  const [rzpBusy, setRzpBusy] = useState(false);
  const [rzpMsg, setRzpMsg] = useState<string | null>(null);
  const [rzpErr, setRzpErr] = useState<string | null>(null);

  useEffect(() => {
    callGetRazorpayConfigStatus()
      .then((s) => { setRzpStatus(s); if (s.keyId) setRzpKeyId(s.keyId); })
      .catch(() => {});
  }, []);

  const saveRzp = async () => {
    setRzpBusy(true); setRzpErr(null); setRzpMsg(null);
    try {
      await callSetRazorpayConfig({ keyId: rzpKeyId.trim(), keySecret: rzpSecret.trim(), webhookSecret: rzpWebhook.trim() || undefined });
      setRzpSecret("");
      setRzpMsg("Saved. Plan checkout is now enabled.");
      setRzpStatus(await callGetRazorpayConfigStatus());
    } catch (e: any) {
      setRzpErr(e?.message || "Couldn't save Razorpay settings.");
    } finally { setRzpBusy(false); }
  };

  return (
    <div className="space-y-6">
      <AllWorkspaces />
      <FoundingOperator />

      {/* Provision */}
      <section className="soft-card p-8 squircle-24">
        <div className="flex items-center gap-2 mb-1">
          <Buildings className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-bold text-ink">Provision new organization</h3>
        </div>
        <p className="text-ink-muted text-sm mb-5">
          Creates a new customer org on a 30-day trial and mints an Owner invite link.
        </p>
        {pErr && (
          <div className="mb-3 p-3 bg-danger/8 text-danger rounded-xl border border-danger/20 flex items-start gap-2 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" /><p>{pErr}</p>
          </div>
        )}
        <div className="flex flex-col sm:flex-row gap-3">
          <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company name"
            className="flex-1 bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
          <input value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="Owner email (optional)"
            className="flex-1 bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
          <button onClick={provision} disabled={pBusy || !companyName.trim()}
            className="px-6 py-3 bg-primary text-on-primary rounded-xl font-bold hover:bg-primary-deep transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
            {pBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Provision"}
          </button>
        </div>
        {provisioned && (
          <div className="mt-4 p-4 rounded-2xl border border-success/30 bg-success/10">
            <div className="flex items-center gap-2 font-bold text-ink mb-1">
              <CheckCircle weight="fill" className="w-5 h-5 text-success" /> Org created
            </div>
            <p className="text-xs mb-2">
              {provisioned.emailed
                ? <span className="text-success font-semibold">✓ Invite emailed to the owner.</span>
                : <span className="text-ink-muted">Not emailed{provisioned.emailError ? ` — ${provisioned.emailError}` : " (no owner email given)"} — share the link below.</span>}
            </p>
            <p className="text-xs text-ink-muted mb-2">orgId: <span className="font-mono">{provisioned.orgId}</span></p>
            <div className="flex items-center gap-2">
              <input readOnly value={provisioned.link}
                className="flex-1 bg-surface border border-divider px-3 py-2 rounded-lg text-xs font-mono text-ink truncate" />
              <Tooltip label={"Copy activation link"}>
                <button aria-label="Copy activation link" onClick={async () => { try { await navigator.clipboard.writeText(provisioned.link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {} }}
                  className="px-4 py-2 bg-surface-dark text-white rounded-lg text-sm font-bold flex items-center gap-1.5 shrink-0">
                  {copied ? <><CheckCircle className="w-4 h-4" /> Copied</> : <><Copy className="w-4 h-4" /> Copy</>}
                </button>
              </Tooltip>
            </div>
            <p className="text-xs text-ink-muted mt-2">Send this Owner-invite link to the customer.</p>
          </div>
        )}
      </section>

      {/* Subscription */}
      <section className="soft-card p-8 squircle-24">
        <div className="flex items-center gap-2 mb-1">
          <CreditCard className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-bold text-ink">Manage subscription</h3>
        </div>
        <p className="text-ink-muted text-sm mb-5">
          Manually activate (after payment), extend a trial, or expire an org. Razorpay checkout and
          the daily lifecycle job normally drive this — Expire here skips the grace week.
        </p>
        {sErr && (
          <div className="mb-3 p-3 bg-danger/8 text-danger rounded-xl border border-danger/20 flex items-start gap-2 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" /><p>{sErr}</p>
          </div>
        )}
        {sOk && (
          <div className="mb-3 p-3 bg-success/10 text-ink rounded-xl border border-success/30 text-sm font-semibold">{sOk}</div>
        )}
        <div className="flex flex-col sm:flex-row gap-3">
          <input value={orgId} onChange={(e) => setOrgId(e.target.value)} placeholder="orgId"
            className="flex-1 bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20" />
          <select value={action} onChange={(e) => setAction(e.target.value)}
            className="bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm font-semibold">
            <option value="activate">Activate (paid)</option>
            <option value="extend_trial">Extend trial 7d</option>
            <option value="expire">Expire</option>
            <option value="internal">Internal (never gated)</option>
          </select>
          {action === "activate" && (
            <input type="number" min={1} value={months} onChange={(e) => setMonths(parseInt(e.target.value) || 1)}
              className="w-24 bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm" aria-label="Months" />
          )}
          <button onClick={setSub} disabled={sBusy || !orgId.trim()}
            className="px-6 py-3 bg-primary text-on-primary rounded-xl font-bold hover:bg-primary-deep transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
            {sBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Apply"}
          </button>
        </div>
      </section>

      {/* Plan */}
      <section className="soft-card p-8 squircle-24">
        <div className="flex items-center gap-2 mb-1">
          <Stack className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-bold text-ink">Set project plan</h3>
        </div>
        <p className="text-ink-muted text-sm mb-5">
          Places the org (the <span className="font-mono">orgId</span> above) on a project-based plan —
          sets its project cap, AI quota and ₹{99}/extra-project overage. Free is never gated; paid
          plans activate for the period.
        </p>
        {planErr && (
          <div className="mb-3 p-3 bg-danger/8 text-danger rounded-xl border border-danger/20 flex items-start gap-2 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" /><p>{planErr}</p>
          </div>
        )}
        {planOk && (
          <div className="mb-3 p-3 bg-success/10 text-ink rounded-xl border border-success/30 text-sm font-semibold">{planOk}</div>
        )}
        <div className="flex flex-col sm:flex-row gap-3">
          <select value={plan} onChange={(e) => setPlan(e.target.value)}
            className="flex-1 bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm font-semibold">
            {PLAN_ORDER.map((id) => (
              <option key={id} value={id}>
                {PLANS[id].name} — {PLANS[id].includedProjects === null ? "unlimited" : `${PLANS[id].includedProjects} projects`}
                {PLANS[id].monthly ? ` · ₹${PLANS[id].monthly}/mo` : PLANS[id].monthly === 0 ? " · free" : " · custom"}
              </option>
            ))}
          </select>
          <button onClick={() => applyPlan()} disabled={planBusy || !orgId.trim()}
            className="px-6 py-3 bg-primary text-on-primary rounded-xl font-bold hover:bg-primary-deep transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
            {planBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Set plan"}
          </button>
        </div>
      </section>

      {/* Usage (safety-cap) */}
      <section className="soft-card p-8 squircle-24">
        <div className="flex items-center gap-2 mb-1">
          <ChartBar className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-bold text-ink">Usage &amp; safety-cap</h3>
        </div>
        <p className="text-ink-muted text-sm mb-5">
          Live usage for the <span className="font-mono">orgId</span> above — subscription state, seats,
          project slots and AI quota. The banner is what a support call is asking about.
        </p>
        {uErr && (
          <div className="mb-3 p-3 bg-danger/8 text-danger rounded-xl border border-danger/20 flex items-start gap-2 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" /><p>{uErr}</p>
          </div>
        )}
        <button onClick={loadUsage} disabled={uBusy || !orgId.trim()}
          className="px-6 py-3 bg-surface-dark text-white rounded-xl font-bold hover:bg-surface-dark/80 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mb-4">
          {uBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Load usage"}
        </button>
        {usage && (
          <>
          {/* Subscription state first: it is what a support call is about, and the
              panel used to hide it entirely behind `plan || subscriptionStatus`. */}
          <div className={`mb-3 p-3 rounded-xl border text-sm ${usage.lifecycle.attention
            ? "bg-danger/8 border-danger/20 text-danger"
            : "bg-success/8 border-success/20 text-success"}`}>
            <p className="font-bold">{usage.lifecycle.label}</p>
            <p className="text-[11px] opacity-80 mt-0.5">
              status <span className="font-mono">{usage.lifecycle.status ?? "none"}</span>
              {usage.lifecycle.endsAt ? ` · ${new Date(usage.lifecycle.endsAt).toLocaleDateString("en-IN")}` : ""}
              {usage.renewalNoticeSent?.days
                ? ` · renewal notice sent (${usage.renewalNoticeSent.days}d)`
                : usage.lifecycle.status === "active" || usage.lifecycle.status === "past_due"
                  ? " · no renewal notice sent yet"
                  : ""}
            </p>
          </div>
          {/* Wrong plan for the size, or past the point where the account wants a
              conversation. Both are sales signals, not errors. */}
          {(usage.advice.cheaper || usage.advice.overSoftCap) && (
            <div className="mb-3 p-3 rounded-xl border bg-primary-deep/10 border-primary-deep/30 text-sm">
              {usage.advice.cheaper && (
                <p className="font-bold text-ink">
                  Overpaying: {usage.projectCount} projects costs ₹{usage.advice.currentCost}/mo here,
                  ₹{usage.advice.cheaperCost}/mo on {usage.advice.cheaper} — saving ₹{usage.advice.savings}/mo.
                </p>
              )}
              {usage.advice.overSoftCap && (
                <p className="font-bold text-ink">
                  Past the {usage.businessSoftCap}-project soft cap at ₹{usage.advice.currentCost}/mo —
                  worth an Enterprise conversation. Nothing is blocked.
                </p>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
            <div className="bg-panel border border-divider rounded-xl p-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-ink-muted">Plan</p>
              <p className="font-bold text-ink">{usage.plan || usage.subscriptionStatus || "—"}</p>
            </div>
            <div className="bg-panel border border-divider rounded-xl p-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-ink-muted">Projects</p>
              <p className="font-bold text-ink">
                {usage.projectCount}{usage.includedProjects === null ? "" : ` / ${usage.includedProjects}`}
              </p>
            </div>
            <div className={`rounded-xl p-3 border ${usage.overageProjects > 0 ? "bg-primary-deep/10 border-primary-deep/30" : "bg-panel border-divider"}`}>
              <p className="text-[10px] font-black uppercase tracking-widest text-ink-muted">Overage</p>
              <p className="font-bold text-ink">{usage.overageProjects} · ₹{usage.overageCost}/mo</p>
            </div>
            <div className="bg-panel border border-divider rounded-xl p-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-ink-muted">AI this month</p>
              <p className="font-bold text-ink">
                {usage.aiUsed}{usage.aiQuota === null ? " (unlimited)" : ` / ${usage.aiQuota}`}
              </p>
            </div>
            {/* Seats: enforced on both invite paths since the seat change, and
                until now impossible to see — so "I can't invite anyone" had no
                answer here. */}
            <div className={`rounded-xl p-3 border ${usage.userLimit !== null && usage.seatsUsed >= usage.userLimit
              ? "bg-primary-deep/10 border-primary-deep/30" : "bg-panel border-divider"}`}>
              <p className="text-[10px] font-black uppercase tracking-widest text-ink-muted">Users</p>
              <p className="font-bold text-ink">
                {usage.seatsUsed}{usage.userLimit === null ? " (no cap)" : ` / ${usage.userLimit}`}
              </p>
            </div>
            {/* Project slots: why the effective cap differs from the plan's own,
                and when that difference disappears. */}
            <div className={`rounded-xl p-3 border ${usage.activeSlots > 0
              ? "bg-primary-deep/10 border-primary-deep/30" : "bg-panel border-divider"}`}>
              <p className="text-[10px] font-black uppercase tracking-widest text-ink-muted">Extra slots</p>
              <p className="font-bold text-ink">
                {usage.activeSlots > 0
                  ? `${usage.activeSlots} live`
                  : usage.purchasedSlots > 0 && usage.slotsExpireAt ? "0 (lapsed)"
                  : usage.purchasedSlots > 0 ? `${usage.purchasedSlots} permanent` : "none"}
              </p>
              {usage.slotsExpireAt && (
                <p className="text-[10px] text-ink-muted mt-0.5">
                  {usage.activeSlots > 0 ? "until " : "ended "}
                  {new Date(usage.slotsExpireAt).toLocaleDateString("en-IN")}
                  {usage.slotNoticeSent?.kind ? ` · ${usage.slotNoticeSent.kind} notice sent` : " · no notice sent"}
                </p>
              )}
              {usage.planIncluded !== null && usage.activeSlots > 0 && (
                <p className="text-[10px] text-ink-muted">plan cap {usage.planIncluded}</p>
              )}
            </div>
          </div>
          </>
        )}
      </section>

      {/* Razorpay (billing) */}
      <section className="soft-card p-8 squircle-24">
        <div className="flex items-center gap-2 mb-1">
          <CreditCard className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-bold text-ink">Payments (Razorpay)</h3>
        </div>
        <p className="text-ink-muted text-sm mb-5">
          Paste your Razorpay keys so customers can pay and get their plan activated automatically. {rzpStatus && (
            rzpStatus.configured
              ? <span className="text-success font-semibold">Currently ON — {rzpStatus.mode.toUpperCase()} mode ({rzpStatus.keyId}){rzpStatus.hasWebhookSecret ? "" : " · webhook secret not set"}.</span>
              : <span className="text-warning font-semibold">Currently OFF — checkout is disabled.</span>
          )}
        </p>
        {rzpErr && (
          <div className="mb-3 p-3 bg-danger/8 text-danger rounded-xl border border-danger/20 flex items-start gap-2 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" /><p>{rzpErr}</p>
          </div>
        )}
        {rzpMsg && (
          <div className="mb-3 p-3 bg-success/10 text-ink rounded-xl border border-success/30 text-sm font-semibold">{rzpMsg}</div>
        )}
        <div className="space-y-3">
          <input value={rzpKeyId} onChange={(e) => setRzpKeyId(e.target.value)} placeholder="Key ID (rzp_test_… or rzp_live_…)"
            className="w-full bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20" />
          <input value={rzpSecret} onChange={(e) => setRzpSecret(e.target.value)} type="password" placeholder="Key Secret"
            className="w-full bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20" />
          <input value={rzpWebhook} onChange={(e) => setRzpWebhook(e.target.value)} type="password" placeholder="Webhook secret (optional but recommended)"
            className="w-full bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20" />
          <button onClick={saveRzp} disabled={rzpBusy || !rzpKeyId.trim() || !rzpSecret.trim()}
            className="px-6 py-3 bg-primary text-on-primary rounded-xl font-bold hover:bg-primary-deep transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
            {rzpBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
          </button>
          <p className="text-[10px] text-ink-muted leading-relaxed">
            Use <b>test</b> keys (rzp_test_…) first — no KYC needed. In the Razorpay dashboard, add a webhook pointing to{" "}
            <span className="font-mono">{typeof window !== "undefined" ? window.location.origin : "https://sitetru.com"}/api/razorpay-webhook</span>{" "}
            for events <span className="font-mono">payment.captured</span>, <span className="font-mono">order.paid</span> and every{" "}
            <span className="font-mono">subscription.*</span> event (activated, charged, pending, halted, cancelled, completed): monthly renewals and
            cancellations only reach Sitetru through those. Paste the webhook's secret above. Test and live mode each need their own webhook.
            Switch to live keys after completing KYC.
          </p>
        </div>
      </section>

      {/* GST */}
      <section className="soft-card p-8 squircle-24">
        <div className="flex items-center gap-2 mb-1">
          <CreditCard className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-bold text-ink">GST</h3>
        </div>
        <p className="text-ink-muted text-sm mb-5">
          Catalog prices are net, so this is added on top at checkout. {gstStatus && (
            gstStatus.configured
              ? <span className="text-success font-semibold">Currently ON — {gstStatus.ratePct}% added, GSTIN {gstStatus.gstin}.</span>
              : <span className="text-warning font-semibold">Currently OFF — customers are charged the net price with no GST.</span>
          )}
        </p>
        {gstErr && (
          <div className="mb-3 p-3 bg-danger/8 text-danger rounded-xl border border-danger/20 flex items-start gap-2 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" /><p>{gstErr}</p>
          </div>
        )}
        {gstMsg && (
          <div className="mb-3 p-3 bg-success/10 text-ink rounded-xl border border-success/30 text-sm font-semibold">{gstMsg}</div>
        )}
        <div className="space-y-3">
          <input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="GSTIN (15 characters, e.g. 33ABCDE1234F1Z5)"
            className="w-full bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20" />
          <input value={gstRate} onChange={(e) => setGstRate(e.target.value)} inputMode="decimal" placeholder="Rate %"
            className="w-full bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20" />
          <button onClick={saveGst} disabled={gstBusy}
            className="px-6 py-3 bg-primary text-on-primary rounded-xl font-bold hover:bg-primary-deep transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
            {gstBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
          </button>
          <p className="text-[10px] text-ink-muted leading-relaxed">
            Leave the GSTIN <b>empty until you are registered</b> — with no GSTIN the rate is forced to 0
            and checkout charges the net price. Charging GST before registration is collecting tax you
            cannot remit. Registration is mandatory past ₹20L of annual turnover (services, Tamil Nadu).
            Your customers are registered contractors who reclaim this as input credit, so adding it on
            top costs them nothing net. Saving an empty GSTIN turns GST back off.
          </p>
        </div>
      </section>

      {/* Email (Resend) */}
      <section className="soft-card p-8 squircle-24">
        <div className="flex items-center gap-2 mb-1">
          <EnvelopeSimple className="w-5 h-5 text-primary" />
          <h3 className="text-xl font-bold text-ink">Invite emails (Resend)</h3>
        </div>
        <p className="text-ink-muted text-sm mb-5">
          Paste your Resend API key so invite links are emailed automatically when you provision an
          org or invite a teammate. {emailStatus && (
            emailStatus.configured
              ? <span className="text-success font-semibold">Currently ON — sending from {emailStatus.fromEmail}.</span>
              : <span className="text-warning font-semibold">Currently OFF — links are copy-only.</span>
          )}
        </p>
        {emErr && (
          <div className="mb-3 p-3 bg-danger/8 text-danger rounded-xl border border-danger/20 flex items-start gap-2 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" /><p>{emErr}</p>
          </div>
        )}
        {emMsg && (
          <div className="mb-3 p-3 bg-success/10 text-ink rounded-xl border border-success/30 text-sm font-semibold">{emMsg}</div>
        )}
        <div className="space-y-3">
          <input value={apiKey} onChange={(e) => setApiKey(e.target.value)} type="password" placeholder="Resend API key (re_…)"
            className="w-full bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20" />
          <div className="flex flex-col sm:flex-row gap-3">
            <input value={fromEmail} onChange={(e) => setFromEmail(e.target.value)} placeholder="from email (e.g. invites@yourdomain.com)"
              className="flex-1 bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
            <input value={fromName} onChange={(e) => setFromName(e.target.value)} placeholder="from name"
              className="sm:w-48 bg-panel border border-divider px-4 py-3 rounded-xl text-ink text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
            <button onClick={saveEmail} disabled={emBusy || !apiKey.trim() || !fromEmail.trim()}
              className="px-6 py-3 bg-primary text-on-primary rounded-xl font-bold hover:bg-primary-deep transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
              {emBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
            </button>
          </div>
          <p className="text-[10px] text-ink-muted">
            The from-email's domain must be verified in Resend to email anyone. Until then, Resend only
            delivers to your own account email (test mode).
          </p>
        </div>
      </section>
    </div>
  );
};
