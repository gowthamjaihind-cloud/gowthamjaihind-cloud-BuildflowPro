import { useTaxRate, gstNote } from "../hooks/useTaxRate";
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTranslation } from "../i18n";
import { BrandLogo } from "../components/BrandLogo";
import { HeroVideo } from "../components/HeroVideo";
import { GuidesPlayer } from "../components/GuidesPlayer";
import { FoundingSection } from "../components/founding/FoundingSection";
import { GUIDES, GUIDES_READY } from "../content/guides";
import { TERMS_URL, PRIVACY_URL, REFUND_URL, SHIPPING_URL, CONTACT_URL, stashPendingConsent } from "../lib/legal";
import { useAuthStore } from "../store";
import {
  ArrowRight,
  CircleNotch as Loader2,
  WarningCircle as AlertCircle,
  TreeStructure,
  Truck,
  Users,
  CurrencyInr,
  TelegramLogo,
  FileText,
  Calculator,
  FolderLock,
  Check,
  DeviceMobile,
  ChartLineUp,
  ShieldCheck,
  List,
  X,
  Lightning,
  Buildings,
  RoadHorizon,
  HouseLine,
  ClipboardText,
  PaintRoller,
  FlowArrow,
  Sparkle,
  Stack,
} from "@phosphor-icons/react";
import { Tooltip } from "../components/Tooltip";
import { DialogBehaviour } from "../lib/useDialog";

interface LandingPageProps {
  isLoggingIn: boolean;
  onLogin: () => void;
  loginError?: string | null;
}

const features = [
  { icon: TreeStructure, title: "WBS & Scheduling", body: "Break projects into a work-breakdown structure with a live Gantt, dependencies and auto-shifting dates.", },
  { icon: Truck, title: "Procurement & GRN", body: "Raise purchase orders, record goods receipts, and keep vendor ledgers and inventory in perfect step.", },
  { icon: Users, title: "Labour Tracking", body: "Log daily manpower by trade and task, with rate cards, billing and per-task consumption rollups.", },
  { icon: CurrencyInr, title: "Cost Management", body: "Track budgeted vs actual in real time, with CPI, forecasts and an AI-assisted cost analysis.", },
  { icon: FileText, title: "Daily Logs & Reports", body: "Site diaries with progress, materials, labour and photos — exportable as clean PDF reports.", },
  { icon: Calculator, title: "Client Estimates", body: "Build estimates, track change orders, and compare against your live budget at any moment.", },
  { icon: FolderLock, title: "Document Vault", body: "Keep drawings, approvals and compliance docs organised and access-controlled per project.", },
  { icon: ChartLineUp, title: "Portfolio View", body: "See every active project's health, completion and risk from one executive dashboard.", },
];

const steps = [
  { n: "01", title: "Set up your project", body: "Create the workspace, add your WBS, tasks and team in minutes.", },
  { n: "02", title: "Log from the field", body: "Site teams record progress, materials and labour — from the app or Telegram.", },
  { n: "03", title: "Stay in control", body: "Watch cost, schedule and procurement update live across your whole portfolio.", },
];

const audience = [
  { icon: Buildings, title: "Building contractors", body: "Residential & commercial. Keep every site's schedule, cost and labour in one place.", },
  { icon: RoadHorizon, title: "Civil & infrastructure", body: "Roads, water and structures. Track RA bills, GRNs and vendor ledgers without the paperwork.", },
  { icon: HouseLine, title: "Developers & builders", body: "See the health of every project in your portfolio from one executive dashboard.", },
  { icon: ClipboardText, title: "PMCs & consultants", body: "Run multiple clients' sites with role-based access and clean, exportable reports.", },
  { icon: PaintRoller, title: "Interior & fit-out", body: "Manage procurement, labour and change orders on fast-moving jobs.", },
];

const whySitetru = [
  { icon: TelegramLogo, title: "The field logs itself, over Telegram", body: "No app to train the crew on — foremen report progress, materials and labour from a chat, and it lands live in your dashboards.", },
  { icon: FlowArrow, title: "Everything is connected", body: "Schedule, procurement, labour and cost update each other in real time. Change one, and the rest follows.", },
  { icon: Sparkle, title: "AI that reads your paperwork", body: "Scan a vendor invoice and Sitetru matches it to the PO, flags rate and quantity discrepancies, and updates inventory.", },
  { icon: CurrencyInr, title: "Made for Indian construction", body: "GST-aware invoices, INR costing, RA bills, GRNs and CGST/SGST/IGST — not a foreign tool bent to fit.", },
  { icon: Stack, title: "One source of truth", body: "Replace five spreadsheets, three WhatsApp groups and a paper diary with a single workspace.", },
];

const solutions = [
  { icon: TreeStructure, pain: "Schedule slipping?", fix: "Live WBS + Gantt with dependencies and auto-shifting dates.", },
  { icon: ChartLineUp, pain: "Costs overrunning?", fix: "Budget vs. actual in real time, CPI, forecasts and AI cost analysis.", },
  { icon: Truck, pain: "Procurement leaking?", fix: "POs, goods receipts, vendor ledgers and AI invoice-matching that keep inventory honest.", },
  { icon: Users, pain: "Labour untracked?", fix: "Daily manpower by trade and task, rate cards and per-task consumption.", },
  { icon: DeviceMobile, pain: "Blind to the site?", fix: "Daily logs with photos, a portfolio health view, and Telegram field updates.", },
];

// Project-based pricing. You pay for the number of active projects you run;
// need more than your plan includes? Add extra projects at the overage rate.
// Prices in INR. Annual is billed yearly at ~2 months free (shown as an
// effective monthly rate). There is no permanent free tier — the free entry
// point is a 14-day Starter trial, no card. `fixed` plans ignore the
// monthly/annual toggle.
const OVERAGE_RATE = 99;

// The free entry point is the trial, not a permanent tier — there are three
// plans now (Starter, Business, Enterprise) and none of them is ₹0.
const freePlan = {
  name: "Free trial",
  projects: "Starter, 14 days",
  features: ["Every Starter feature", "20 users", "WBS & daily logs", "Telegram field logging"],
  
};

// Kept in step with src/lib/plans.ts by hand -- this page does not import the
// catalog, because marketing copy and the billing catalog change for different
// reasons and at different times. landing.spec.ts asserts the prices match.
const plans = [
  {
    name: "Starter",
    projects: "₹99 per project",
    monthly: "₹99",
    annual: "₹82",
    annualTotal: "₹990 billed yearly, per project",
    // ₹99 / 30 days = ₹3.30 and ₹990 / 365 = ₹2.71, so "about" and "under" are
    // both true; a bare "₹3 a day" beside ₹99 a month would not be.
    // LandingPage.test.ts checks the arithmetic against src/lib/plans.ts.
    perDay: { monthly: "About ₹3 a day, per project", annual: "Under ₹3 a day, per project" },
    perUnit: "/ project / month",
    tag: "For solo & small contractors",
    features: [
      "Pay for the projects you run — ₹99 each, per month",
      "20 users",
      "Procurement, labour & cost",
      "GRN & vendor ledgers",
      "150 AI invoice scans / mo",
    ],
    cta: "Start 14-day trial",
    highlight: false,
  },
  {
    name: "Business",
    projects: "20 projects included",
    monthly: "₹1,499",
    annual: "₹1,249",
    annualTotal: "₹14,990 billed yearly",
    tag: "For firms with an office",
    features: [
      "20 projects included, then ₹99 each",
      "40 users",
      "Everything in Starter",
      "AI cost analysis & insights",
      "2,000 AI invoice scans / mo",
      "Priority support",
    ],
    cta: "Get started",
    highlight: true,
  },
  {
    name: "Enterprise",
    projects: "Unlimited projects",
    monthly: "Custom",
    annual: "Custom",
    per: "tailored",
    fixed: true,
    tag: "For multi-site firms",
    features: ["Unlimited projects & users", "SSO & advanced roles", "Higher AI limits", "Dedicated onboarding", "Priority SLA support"],
    cta: "Contact us",
    contactHref: "mailto:gowtham.jaihind@gmail.com?subject=Enterprise%20plan%20enquiry",
    highlight: false,
  },
];

// Rotating end-phrase for the hero headline. Placed on its own line so the
// changing width never shifts surrounding text.
const HERO_PHRASES = ["on schedule.", "in budget.", "under control.", "in real time.", "from your phone."];
const RotatingPhrase: React.FC = () => {
  const phrases = HERO_PHRASES;
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % HERO_PHRASES.length), 2400);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="relative inline-block text-primary align-top" style={{ minHeight: "1.1em" }}>
      <AnimatePresence mode="wait">
        <motion.span
          key={i}
          initial={{ y: "0.5em", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-0.5em", opacity: 0 }}
          transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
          className="inline-block"
        >
          {phrases[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};

export const LandingPage: React.FC<LandingPageProps> = ({ isLoggingIn, onLogin, loginError }) => {
  // Pricing copy follows the rate checkout will actually charge: 0 until a
  // GSTIN is configured, so the GST line is simply absent until it is true.
  const taxRatePct = useTaxRate();
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");

  // Email/password auth (alongside Google) inside the consent gate.
  const loginWithEmail = useAuthStore((s) => s.loginWithEmail);
  const signUpWithEmail = useAuthStore((s) => s.signUpWithEmail);
  const resetPassword = useAuthStore((s) => s.resetPassword);
  const setLoginError = useAuthStore((s) => s.setLoginError);
  const [authMode, setAuthMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  const switchMode = (m: "signin" | "signup" | "reset") => {
    setAuthMode(m);
    setResetMsg(null);
    setLoginError(null);
  };

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMsg(null);
    if (authMode === "reset") {
      const ok = await resetPassword(email);
      if (ok) setResetMsg("If an account exists for that email, a reset link is on its way.");
      return;
    }
    if (!agreed) {
      setLoginError("Please accept the Terms & Privacy Policy to continue.");
      return;
    }
    stashPendingConsent();
    if (authMode === "signup") await signUpWithEmail(email, password, name);
    else await loginWithEmail(email, password);
  };

  // All sign-in entry points route through a consent gate: the user must accept
  // the Terms and Privacy Policy before we start Google auth. The acceptance is
  // stashed and written onto their profile once we have a uid (see useAuth).
  const requestLogin = () => {
    setMenuOpen(false);
    setConsentOpen(true);
  };
  const confirmConsentAndLogin = () => {
    if (!agreed) return;
    stashPendingConsent();
    setConsentOpen(false);
    onLogin();
  };

  // When `href` is given, the CTA is a link (e.g. Enterprise "Contact us" →
  // mailto) rather than the login button.
  const CTA = ({ label, className = "", full = false, href }: { label: string; className?: string; full?: boolean; href?: string }) => {
    const inner = (
      <>
        {label} <ArrowRight weight="bold" className="w-4 h-4" />
      </>
    );
    const cls = `inline-flex items-center justify-center gap-2 font-bold apple-transition active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed ${full ? "w-full" : ""} ${className}`;
    if (href) {
      return (
        <a href={href} className={cls}>
          {inner}
        </a>
      );
    }
    return (
      <button onClick={requestLogin} disabled={isLoggingIn} className={cls}>
        {isLoggingIn ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" /> Connecting…
          </>
        ) : (
          inner
        )}
      </button>
    );
  };

  return (
    <div className="min-h-[100dvh] bg-page text-ink font-sans overflow-x-hidden">
      {/* NAV */}
      <header className="sticky top-0 z-50 bg-page/80 backdrop-blur-md border-b border-divider/60">
        <nav className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo className="w-9 h-9 rounded-xl" />
            <span className="font-brand font-extrabold text-xl tracking-tight">Sitetru</span>
          </div>

          <div className="hidden md:flex items-center gap-7 text-sm font-semibold text-ink-muted">
            <a href="#audience" className="hover:text-ink apple-transition">{t("land.navServe")}</a>
            <a href="#solutions" className="hover:text-ink apple-transition">{t("land.navSolutions")}</a>
            <a href="#features" className="hover:text-ink apple-transition">{t("land.navFeatures")}</a>
            {GUIDES_READY && <a href="#guides" className="hover:text-ink apple-transition">{"Guides"}</a>}
            <a href="#pricing" className="hover:text-ink apple-transition">{t("land.navPricing")}</a>
            <a
              href="/demo/?demo=1"
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1.5 text-primary hover:text-primary-deep apple-transition font-bold"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
              {t("land.navDemo")}
            </a>
          </div>

          <div className="hidden md:flex items-center gap-3">
            <button onClick={requestLogin} disabled={isLoggingIn} className="text-sm font-bold text-ink hover:text-primary apple-transition disabled:opacity-60">
              Sign in
            </button>
            <CTA label={t("land.getStarted")} className="bg-primary text-on-primary text-sm px-5 py-2.5 rounded-xl hover:bg-primary-deep shadow-lg shadow-primary/20" />
          </div>

          <button className="md:hidden p-2 -mr-2 text-ink" onClick={() => setMenuOpen((v) => !v)} aria-label="Menu">
            {menuOpen ? <X className="w-6 h-6" /> : <List className="w-6 h-6" />}
          </button>
        </nav>

        {menuOpen && (
          <div className="md:hidden border-t border-divider/60 bg-page px-5 py-4 flex flex-col gap-3">
            <a href="#audience" onClick={() => setMenuOpen(false)} className="text-sm font-semibold text-ink-muted py-1">{t("land.navServe")}</a>
            <a href="#solutions" onClick={() => setMenuOpen(false)} className="text-sm font-semibold text-ink-muted py-1">{t("land.navSolutions")}</a>
            <a href="#features" onClick={() => setMenuOpen(false)} className="text-sm font-semibold text-ink-muted py-1">{t("land.navFeatures")}</a>
            {GUIDES_READY && <a href="#guides" onClick={() => setMenuOpen(false)} className="text-sm font-semibold text-ink-muted py-1">{"Guides"}</a>}
            <a href="#pricing" onClick={() => setMenuOpen(false)} className="text-sm font-semibold text-ink-muted py-1">{t("land.navPricing")}</a>
            <a
              href="/demo/?demo=1"
              target="_blank"
              rel="noopener"
              onClick={() => setMenuOpen(false)}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-primary py-1"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
              {t("land.navDemo")}
            </a>
            <CTA label={t("land.getStarted")} full className="bg-primary text-on-primary text-sm px-5 py-3 rounded-xl mt-1" />
          </div>
        )}
      </header>

      {/* FOUNDING 100, first thing on the page while spots are left (the
          section hides itself when they are gone or still loading). */}
      <div className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 pt-6 md:pt-10">
        <FoundingSection onApply={requestLogin} />
      </div>

      {/* HERO */}
      <section className="relative max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 pt-14 md:pt-24 pb-16 md:pb-24 grid lg:grid-cols-2 gap-12 lg:gap-8 items-center">
        {/* Animated aurora backdrop (motion-safe via global MotionConfig) */}
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
          <motion.div
            className="absolute -top-24 -left-10 w-[420px] h-[420px] rounded-full bg-primary/25 blur-3xl"
            animate={{ x: [0, 40, 0], y: [0, 30, 0] }}
            transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute top-10 right-0 w-[380px] h-[380px] rounded-full bg-primary/20 blur-3xl"
            animate={{ x: [0, -30, 0], y: [0, 40, 0] }}
            transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <div className="inline-flex items-center gap-2 bg-primary/12 text-primary-deep px-3 py-1.5 rounded-full text-xs font-black uppercase tracking-widest mb-6">
            <Lightning weight="fill" className="w-3.5 h-3.5" /> {t("land.heroEyebrow")}
          </div>
          <h1 className="font-display font-bold text-[42px] leading-[1.05] sm:text-6xl tracking-tight mb-6">
            {t("land.heroTitle")}<br />
            <RotatingPhrase />
          </h1>
          <p className="text-lg text-ink-muted font-medium leading-relaxed max-w-lg mb-8">
            {t("land.heroSubhead")}
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <CTA label={t("land.getStartedFree")} className="bg-primary text-on-primary text-base px-7 py-4 rounded-2xl hover:bg-primary-deep shadow-xl shadow-primary/20" />
            <a href="#features" className="inline-flex items-center justify-center gap-2 font-bold text-base px-7 py-4 rounded-2xl bg-panel border border-divider text-ink hover:bg-surface apple-transition">
              {t("land.seeFeatures")}
            </a>
          </div>
          {loginError && (
            <div className="mt-6 flex items-start gap-3 text-[13px] font-medium text-danger bg-danger/10 p-3 rounded-xl border border-danger/20 max-w-md">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <p>{loginError}</p>
            </div>
          )}
          <div className="mt-8 flex items-center gap-2 text-xs font-semibold text-ink-muted">
            <ShieldCheck weight="duotone" className="w-4 h-4 text-success" /> {t("land.trustLine")}
          </div>
        </motion.div>

        {/* App preview mockup */}
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, delay: 0.1 }} className="relative">
          <div className="soft-card rounded-[28px] p-5 md:p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="font-display font-bold text-lg tracking-tight">Your Project</p>
                <p className="text-[10px] font-black uppercase tracking-widest text-primary">{t("header.controlCenter")}</p>
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-success bg-success/12 px-3 py-1.5 rounded-full">{t("status.active")}</span>
            </div>

            <div className="bg-surface-dark rounded-2xl p-5 text-white mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold">Substructure</span>
                <span className="text-xs font-mono">98%</span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full w-[98%] bg-primary rounded-full" />
              </div>
              <div className="flex items-center gap-2 mt-3 text-success text-xs font-bold">
                <Check weight="bold" className="w-4 h-4" /> On track
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="soft-card rounded-2xl p-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-ink-muted">Cost (Actual)</p>
                <p className="font-mono font-bold text-lg">₹24.8L</p>
              </div>
              <div className="soft-card rounded-2xl p-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-ink-muted">{t("an.viewManpower")}</p>
                <p className="font-mono font-bold text-lg">42</p>
              </div>
            </div>

            <div className="bg-info/10 rounded-2xl p-3 flex items-start gap-3">
              <div className="bg-telegram w-8 h-8 rounded-xl flex items-center justify-center shrink-0">
                <TelegramLogo weight="fill" className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-xs font-bold">Excavation — 80% ✅</p>
                <p className="text-[10px] text-ink-muted">Logged via Telegram · 2 min ago</p>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* FILM — poster only until asked for; see HeroVideo for why it does not autoplay */}
      <section id="film" className="max-w-5xl mx-auto px-5 sm:px-8 pb-4 md:pb-10">
        <HeroVideo />
      </section>

      {/* WHO WE SERVE */}
      <section id="audience" className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 py-16 md:py-24">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <p className="eyebrow text-primary mb-3">{t("land.serveEyebrow")}</p>
          <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight mb-4">{t("land.serveHeading")}</h2>
          <p className="text-ink-muted font-medium">
            {"Sitetru is made for Indian construction businesses that have outgrown spreadsheets, WhatsApp groups and paper diaries."}
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {audience.map((a) => (
            <div key={a.title} className="soft-card rounded-3xl p-6 flex items-start gap-4">
              <div className="w-12 h-12 shrink-0 rounded-2xl bg-primary/12 text-primary-deep flex items-center justify-center">
                <a.icon weight="duotone" className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-lg tracking-tight mb-1">{a.title}</h3>
                <p className="text-sm text-ink-muted leading-relaxed">{a.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 py-16 md:py-24">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight mb-4">{t("land.featuresHeading")}</h2>
          <p className="text-ink-muted font-medium">{t("land.featuresSub")}</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {features.map((f) => (
            <div key={f.title} className="soft-card rounded-3xl p-6">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                <f.icon weight="duotone" className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg tracking-tight mb-2">{f.title}</h3>
              <p className="text-sm text-ink-muted leading-relaxed">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* WHY SITETRU */}
      <section id="why" className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 py-16 md:py-24">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <p className="eyebrow text-primary mb-3">{t("land.whyEyebrow")}</p>
          <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight mb-4">{t("land.whyHeading")}</h2>
          <p className="text-ink-muted font-medium">{t("land.whySub")}</p>
        </div>
        <div className="grid md:grid-cols-2 gap-5">
          {whySitetru.map((w) => (
            <div key={w.title} className="soft-card rounded-3xl p-6 flex items-start gap-4">
              <div className="w-12 h-12 shrink-0 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <w.icon weight="duotone" className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-lg tracking-tight mb-1">{w.title}</h3>
                <p className="text-sm text-ink-muted leading-relaxed">{w.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SOLUTIONS */}
      <section id="solutions" className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 py-8 md:py-16">
        <div className="bg-surface-dark rounded-[32px] p-8 md:p-14">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="eyebrow text-primary-deep mb-3">{t("land.solveEyebrow")}</p>
            <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-white mb-4">{t("land.solveHeading")}</h2>
            <p className="text-white/70 font-medium">{"Every messy part of running a project, answered by one connected workspace."}</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {solutions.map((s) => (
              <div key={s.pain} className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <div className="w-11 h-11 rounded-xl bg-primary/20 text-primary flex items-center justify-center mb-4">
                  <s.icon weight="duotone" className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-white mb-1.5">{s.pain}</h3>
                <p className="text-sm text-white/70 leading-relaxed">{s.fix}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TELEGRAM HIGHLIGHT */}
      <section id="telegram" className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 py-8 md:py-16">
        <div className="bg-surface-dark rounded-[32px] p-8 md:p-14 grid lg:grid-cols-2 gap-10 items-center overflow-hidden">
          <div>
            <div className="inline-flex items-center gap-2 bg-white/10 text-white px-3 py-1.5 rounded-full text-xs font-black uppercase tracking-widest mb-6">
              <DeviceMobile weight="duotone" className="w-4 h-4" /> {"The differentiator"}
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-white mb-4">
              {"Your site team already has Telegram. That's all they need."}
            </h2>
            <p className="text-white/70 font-medium leading-relaxed mb-8">
              {"No app to train the crew on. Foremen log progress, materials, labour and photos straight from a chat — and it lands live in your dashboards, cost sheets and inventory."}
            </p>
            <CTA label={t("land.getStartedFree")} className="bg-primary text-on-primary text-base px-7 py-4 rounded-2xl hover:bg-primary-deep" />
          </div>
          <div className="space-y-3">
            {[
              { t: "/log", s: "Start a progress update" },
              { t: "Excavation → 80%", s: "Pick a task, set progress" },
              { t: "📦 Cement · 50 bags", s: "Add materials & labour" },
              { t: "✅ Logged", s: "Synced to cost, WBS & inventory" },
            ].map((m, i) => (
              <div key={i} className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3 flex items-center gap-3">
                <div className="bg-telegram w-8 h-8 rounded-lg flex items-center justify-center shrink-0">
                  <TelegramLogo weight="fill" className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{m.t}</p>
                  <p className="text-[10px] text-white/50">{m.s}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 py-16 md:py-24">
        <div className="text-center mb-14">
          <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight mb-4">{t("land.stepsHeading")}</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {steps.map((s) => (
            <div key={s.n} className="soft-card rounded-3xl p-8">
              <p className="font-display font-bold text-4xl text-primary/30 mb-4">{s.n}</p>
              <h3 className="font-bold text-lg mb-2">{s.title}</h3>
              <p className="text-sm text-ink-muted leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* VIDEO GUIDES — one short film per module, recorded in the real app.
          Open to everyone: a contractor can see exactly how each part works
          before paying, and the same guides are in the app's Help after. */}
      {GUIDES_READY && (
      <section id="guides" className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 py-16 md:py-24 scroll-mt-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="eyebrow text-primary mb-3">{"Video guides"}</p>
          <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight mb-4">{"Learn Sitetru, one module at a time"}</h2>
          <p className="text-ink-muted font-medium">{`${GUIDES.length} short videos, each showing one part of the app with sample data. Watch them before you sign up, or any time from Help inside the app.`}</p>
        </div>
        <GuidesPlayer />
      </section>
      )}

      {/* YOUR DATA — every line here is enforced by firestore.rules or the
          Privacy & Data panel, and matches public/privacy.html. Change them together. */}
      <section id="your-data" className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 py-16 md:py-24">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <p className="eyebrow text-primary mb-3">{"Your data"}</p>
          <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight mb-4">{"Your rates and margins stay yours"}</h2>
          <p className="text-ink-muted font-medium">{"Never sold. Never used to train AI. Stored on Google Cloud in India."}</p>
        </div>
        <div className="grid md:grid-cols-2 gap-5">
          {[
            { icon: FolderLock, title: "Only your team sees it", body: "Each company's data is walled off from every other company by the database itself, not just hidden on screen." },
            { icon: ShieldCheck, title: "Site engineers don't see money", body: "Engineers log the day, but costs, rates and margins are blocked for them. Owners and Admins choose each person's role." },
            { icon: Users, title: "Clients see progress, not prices", body: "Share with client shows how the job is going. Notes, costs, rates, materials and vendor details are never shown." },
            { icon: FileText, title: "Export or delete any time", body: "Download your data from Settings → Privacy & Data, or delete your account or your whole company for good." },
          ].map((d) => (
            <div key={d.title} className="soft-card rounded-3xl p-6 flex items-start gap-4">
              <div className="w-12 h-12 shrink-0 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <d.icon weight="duotone" className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-lg tracking-tight mb-1">{d.title}</h3>
                <p className="text-sm text-ink-muted leading-relaxed">{d.body}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="text-center text-sm text-ink-muted mt-8">
          {"Payments go through Razorpay; your card and UPI details never reach us. "}
          <a href={PRIVACY_URL} className="text-primary font-semibold hover:underline">{"Read the privacy policy"}</a>
        </p>
      </section>

      {/* PRICING */}
      <section id="pricing" className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 py-16 md:py-24">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight mb-4">{t("land.pricingHeading")}</h2>
          <p className="text-ink-muted font-medium">{"Pick a plan by how many projects you run. Start with a 14-day free trial of Starter — no credit card."}</p>
        </div>

        {/* Monthly / annual toggle */}
        <div className="flex items-center justify-center mb-12">
          <div className="inline-flex items-center bg-panel border border-divider rounded-full p-1">
            <button
              onClick={() => setBilling("monthly")}
              className={`px-5 py-2 rounded-full text-sm font-bold apple-transition ${billing === "monthly" ? "bg-surface-dark text-white shadow" : "text-ink-muted hover:text-ink"}`}
            >
              {t("paywall.monthly")}
            </button>
            <button
              onClick={() => setBilling("annual")}
              className={`px-5 py-2 rounded-full text-sm font-bold apple-transition flex items-center gap-2 ${billing === "annual" ? "bg-surface-dark text-white shadow" : "text-ink-muted hover:text-ink"}`}
            >
              {t("paywall.annual")}
              <span className={`text-[10px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded-full ${billing === "annual" ? "bg-success/20 text-success" : "bg-success/15 text-success"}`}>{t("paywall.savePct")}</span>
            </button>
          </div>
        </div>

        {/* Free strip */}
        <div className="mb-6 soft-card rounded-3xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="text-sm font-black uppercase tracking-widest text-ink-muted">{freePlan.name}</span>
            <span className="font-display font-bold text-3xl tracking-tight">₹0</span>
            <span className="text-xs font-semibold text-ink-muted">{`${freePlan.projects} · 20 users · no card`}</span>
          </div>
          <CTA label={t("land.startFree")} className="bg-panel border border-divider text-ink hover:bg-surface text-sm px-6 py-3 rounded-2xl" />
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {plans.map((p) => {
            const price = p.fixed ? p.monthly : billing === "annual" ? p.annual : p.monthly;
            const per = p.fixed
              ? (p as any).per
              : billing === "annual"
                ? "/ mo"
                : (p as any).perUnit || "/ org / month";
            const perDay = (p as any).perDay?.[billing === "annual" ? "annual" : "monthly"] as string | undefined;
            return (
              <div key={p.name} className={`rounded-3xl p-7 flex flex-col ${p.highlight ? "bg-surface-dark text-white shadow-2xl shadow-surface-dark/20 ring-1 ring-primary/40" : "soft-card"}`}>
                {p.highlight && <span className="inline-block self-start text-[10px] font-black uppercase tracking-widest bg-primary text-on-primary px-3 py-1 rounded-full mb-4">{"Most popular"}</span>}
                <p className={`text-sm font-black uppercase tracking-widest mb-2 ${p.highlight ? "text-white/60" : "text-ink-muted"}`}>{p.name}</p>
                <div className="flex items-end gap-1 mb-1">
                  <span className="font-display font-bold text-4xl tracking-tight">{price}</span>
                  <span className={`text-sm font-medium mb-1.5 ${p.highlight ? "text-white/60" : "text-ink-muted"}`}>{per}</span>
                </div>
                <p className={`text-[11px] font-semibold mb-1 h-4 ${p.highlight ? "text-white/50" : "text-ink-muted"}`}>
                  {!p.fixed && billing === "annual" ? p.annualTotal : ""}
                </p>
                {perDay && (
                  <p className={`text-sm font-bold mb-2 ${p.highlight ? "text-white" : "text-success"}`}>{perDay}</p>
                )}
                <div className={`inline-flex self-start items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full mb-3 ${p.highlight ? "bg-white/10 text-white" : "bg-primary/12 text-primary-deep"}`}>
                  <Stack weight="bold" className="w-3.5 h-3.5" /> {p.projects}
                </div>
                <p className={`text-xs font-semibold mb-6 ${p.highlight ? "text-white/50" : "text-ink-muted"}`}>{p.tag}</p>
                <ul className="space-y-3 mb-8">
                  {p.features.map((feat, fi) => (
                    <li key={feat} className="flex items-start gap-2.5 text-sm">
                      <Check weight="bold" className="w-4 h-4 mt-0.5 shrink-0 text-success" />
                      <span className={p.highlight ? "text-white/90" : "text-ink"}>{feat}</span>
                    </li>
                  ))}
                </ul>
                <CTA
                  label={p.cta}
                  href={(p as any).contactHref}
                  full
                  className={`mt-auto text-sm py-3.5 rounded-2xl ${p.highlight ? "bg-primary text-on-primary hover:bg-primary-deep" : "bg-panel border border-divider text-ink hover:bg-surface"}`}
                />
              </div>
            );
          })}
        </div>
        <div className="mt-8 max-w-2xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-warning px-4 py-2 rounded-full text-sm font-bold">
            <Stack weight="duotone" className="w-4 h-4" /> {`Need more projects? Add extra ones any time for ₹${OVERAGE_RATE}/project / month.`}
          </div>
          <p className="text-xs text-ink-muted mt-4">{`Try Starter free for 14 days — no card. Prices in INR. Annual plans are billed yearly. Enterprise billing is custom.${gstNote(taxRatePct)}`}</p>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 pb-20">
        <div className="soft-card rounded-[32px] p-10 md:p-16 text-center">
          <h2 className="font-display font-bold text-3xl sm:text-4xl tracking-tight mb-4">{t("land.finalHeading")}</h2>
          <p className="text-ink-muted font-medium max-w-lg mx-auto mb-8">{"Try Starter free for 14 days — no card required."}</p>
          <div className="flex justify-center">
            <CTA label={t("land.getStartedFree")} className="bg-primary text-on-primary text-base px-8 py-4 rounded-2xl hover:bg-primary-deep shadow-xl shadow-primary/20" />
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-divider/60">
        <div className="max-w-7xl xl:max-w-[88rem] 2xl:max-w-[100rem] mx-auto px-5 sm:px-8 lg:px-10 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandLogo className="w-8 h-8 rounded-lg" />
            <span className="font-brand font-extrabold tracking-tight">Sitetru</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-ink-muted">
            <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink apple-transition">{"Terms"}</a>
            <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink apple-transition">{"Privacy"}</a>
            <a href={REFUND_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink apple-transition">{"Refund"}</a>
            <a href={SHIPPING_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink apple-transition">{"Delivery"}</a>
            <a href={CONTACT_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink apple-transition">{"Contact"}</a>
          </div>
          <p className="text-xs text-ink-muted">© {new Date().getFullYear()} Sitetru · {"Truth, reported from site."}</p>
        </div>
      </footer>

      {/* CONSENT GATE — shown before any Google sign-in */}
      <AnimatePresence>
        {consentOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-5 bg-surface-dark/40 backdrop-blur-sm"
            onClick={() => setConsentOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md soft-card rounded-[24px] p-8 relative"
              role="dialog"
              aria-modal="true"
              aria-label="Continue to Sitetru"
            >
              <DialogBehaviour />
              <button
                onClick={() => setConsentOpen(false)}
                className="absolute top-5 right-5 text-ink-muted hover:text-ink apple-transition"
                aria-label={t("common.close")}
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2.5 mb-5">
                <BrandLogo className="w-10 h-10 rounded-xl" />
                <span className="font-brand font-extrabold text-lg tracking-tight">Sitetru</span>
              </div>

              <h3 className="font-display font-bold text-2xl tracking-tight mb-2">Continue to Sitetru</h3>
              <p className="text-sm text-ink-muted leading-relaxed mb-6">
                Sign in with Google or your email. Before you continue, please review and accept our terms.
              </p>

              <label className="flex items-start gap-3 mb-6 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 w-5 h-5 rounded-md border-divider text-primary focus:ring-primary/30 shrink-0 accent-primary"
                />
                <span className="text-sm text-ink leading-relaxed">
                  I agree to the{" "}
                  <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className="text-primary font-semibold hover:underline">Terms of Service</a>{" "}
                  and{" "}
                  <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className="text-primary font-semibold hover:underline">Privacy Policy</a>.
                </span>
              </label>

              <Tooltip label={"Accept and continue"}>
                <button aria-label={"Accept and continue"}
                  onClick={confirmConsentAndLogin}
                  disabled={!agreed || isLoggingIn}
                  className="w-full inline-flex items-center justify-center gap-2 font-bold text-base px-7 py-4 rounded-2xl bg-primary text-on-primary hover:bg-primary-deep shadow-xl shadow-primary/20 apple-transition active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoggingIn ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" /> Connecting…
                    </>
                  ) : (
                    <>
                      {t("login.continueGoogle")} <ArrowRight weight="bold" className="w-4 h-4" />
                    </>
                  )}
                </button>
              </Tooltip>

              <div className="flex items-center gap-3 my-5">
                <div className="h-px bg-divider flex-1" />
                <span className="text-[11px] font-bold uppercase tracking-widest text-ink-muted">or</span>
                <div className="h-px bg-divider flex-1" />
              </div>

              <form onSubmit={submitEmail} className="space-y-3">
                {authMode === "signup" && (
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                    className="w-full bg-surface/60 border border-divider rounded-2xl px-4 py-3.5 outline-none focus:bg-surface focus:border-primary/40 apple-transition font-medium text-[15px]"
                  />
                )}
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  autoComplete="email"
                  className="w-full bg-surface/60 border border-divider rounded-2xl px-4 py-3.5 outline-none focus:bg-surface focus:border-primary/40 apple-transition font-medium text-[15px]"
                />
                {authMode !== "reset" && (
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                    className="w-full bg-surface/60 border border-divider rounded-2xl px-4 py-3.5 outline-none focus:bg-surface focus:border-primary/40 apple-transition font-medium text-[15px]"
                  />
                )}
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full inline-flex items-center justify-center gap-2 font-bold text-[15px] px-6 py-3.5 rounded-2xl bg-surface-dark text-white hover:bg-surface-dark/85 apple-transition active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoggingIn ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : authMode === "signup" ? (
                    "Create account"
                  ) : authMode === "reset" ? (
                    "Send reset link"
                  ) : (
                    "Sign in"
                  )}
                </button>
              </form>

              <div className="mt-3 flex items-center justify-between text-[13px]">
                {authMode === "signin" && (
                  <>
                    <button onClick={() => switchMode("signup")} className="font-semibold text-primary hover:underline">
                      Create an account
                    </button>
                    <button onClick={() => switchMode("reset")} className="font-medium text-ink-muted hover:text-ink">
                      Forgot password?
                    </button>
                  </>
                )}
                {authMode === "signup" && (
                  <button onClick={() => switchMode("signin")} className="font-medium text-ink-muted hover:text-ink">
                    Already have an account? <span className="text-primary font-semibold">Sign in</span>
                  </button>
                )}
                {authMode === "reset" && (
                  <button onClick={() => switchMode("signin")} className="font-medium text-ink-muted hover:text-ink">
                    ← Back to sign in
                  </button>
                )}
              </div>

              {resetMsg && (
                <div className="mt-4 flex items-start gap-2 text-[13px] font-medium text-primary bg-primary/8 p-3 rounded-xl border border-primary/20">
                  <Check className="w-5 h-5 shrink-0 mt-0.5" />
                  <p>{resetMsg}</p>
                </div>
              )}

              {loginError && (
                <div className="mt-4 flex items-start gap-2 text-[13px] font-medium text-danger bg-danger/10 p-3 rounded-xl border border-danger/20">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <p>{loginError}</p>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LandingPage;
