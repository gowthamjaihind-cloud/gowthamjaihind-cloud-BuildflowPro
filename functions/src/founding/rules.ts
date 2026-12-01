/**
 * Founding 100 -- the rules, pure so they are tested without Firestore.
 *
 * Decided by the founder on 1 Dec 2026:
 *  - The first 100 workspaces that EARN it get Sitetru free for 3 months from
 *    signup; then the normal price. No card at signup, as for any trial.
 *  - Earned, not given: an applicant starts on the normal 14-day trial. Five
 *    daily logs within those 14 days (any user, app or Telegram) extend the
 *    trial to 3 months from signup and make the workspace a Founding member.
 *    Otherwise the trial ends as usual and the spot stays in the pool.
 *  - Spots left = 100 minus members (workspaces that met the rule), from real
 *    data only.
 *
 * Feedback moments (asked in the help chat, at most once a day, skippable)
 * are timed from signup here too.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
export const FOUNDING_CAP = 100;
export const UNLOCK_LOGS = 5;
export const UNLOCK_WINDOW_MS = 14 * DAY_MS;
export const FOUNDING_FREE_MS = 90 * DAY_MS;

export const SITE_BANDS = ["1", "2-5", "6+"] as const;
export const ROLES = ["owner", "contractor", "pmc", "site_engineer"] as const;

export interface Application {
  sites: (typeof SITE_BANDS)[number];
  city: string;
  role: (typeof ROLES)[number];
  feedbackOk: boolean;
}

/** The four answers, checked; null when any is missing or not one of the choices. */
export function cleanApplication(raw: any): Application | null {
  if (!raw || typeof raw !== "object") return null;
  const sites = String(raw.sites || "");
  const role = String(raw.role || "");
  const city = String(raw.city || "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!(SITE_BANDS as readonly string[]).includes(sites)) return null;
  if (!(ROLES as readonly string[]).includes(role)) return null;
  if (!city) return null;
  if (typeof raw.feedbackOk !== "boolean") return null;
  return { sites: sites as Application["sites"], city, role: role as Application["role"], feedbackOk: raw.feedbackOk };
}

export interface FoundingState {
  status: "applied" | "member" | "missed";
  appliedAt: number;
  /** Daily logs created within the first 14 days. */
  logs: number;
  memberAt?: number;
  lastLogAt?: number;
  application: Application;
}

/** Signup time of the workspace, in ms (createdAt is stored as an ISO string). */
export const signupMs = (org: any): number => {
  const t = typeof org?.createdAt === "number" ? org.createdAt : Date.parse(String(org?.createdAt || ""));
  return Number.isFinite(t) ? t : 0;
};

/** Whether a daily log created at `at` counts towards the unlock. */
export function countsTowardUnlock(org: any, at: number): boolean {
  const f: FoundingState | undefined = org?.founding;
  const start = signupMs(org);
  return !!f && f.status === "applied" && start > 0 && at >= start && at < start + UNLOCK_WINDOW_MS;
}

/**
 * After counting a log: unlock when the count reaches 5 and a spot is left.
 * Returns the org fields to write, or null when nothing changes beyond the count.
 */
export function unlockPatch(org: any, logs: number, members: number, now: number): Record<string, unknown> | null {
  if (logs < UNLOCK_LOGS || members >= FOUNDING_CAP) return null;
  const start = signupMs(org);
  const freeUntil = start + FOUNDING_FREE_MS;
  const patch: Record<string, unknown> = { "founding.status": "member", "founding.memberAt": now, "founding.freeUntil": freeUntil };
  // Only a workspace still on its trial gets the longer one; one that has
  // already paid keeps its plan (and is still a Founding member).
  if (org?.subscriptionStatus === "trialing" && Number(org?.trialEndsAt || 0) < freeUntil) patch.trialEndsAt = freeUntil;
  return patch;
}

/** The workspace's standing now: applied, member, or missed (14 days passed without 5 logs). */
export function foundingStatus(org: any, now: number): FoundingState["status"] | null {
  const f: FoundingState | undefined = org?.founding;
  if (!f) return null;
  if (f.status === "member") return "member";
  if (f.status === "missed") return "missed";
  return now >= signupMs(org) + UNLOCK_WINDOW_MS ? "missed" : "applied";
}

/** Whole days left in the 14-day window (0 once it has passed). */
export const unlockDaysLeft = (org: any, now: number) =>
  Math.max(0, Math.ceil((signupMs(org) + UNLOCK_WINDOW_MS - now) / DAY_MS));

/** Spots left for the landing page: never below 0, never padded. */
export const spotsLeft = (members: number) => Math.max(0, FOUNDING_CAP - Math.max(0, Math.floor(members)));

// --------------------------------------------------------------------------
// Feedback moments

export type MomentId = "day3" | "day10" | "day30" | "day80" | "inactive" | "cancel";

export interface Moment {
  id: MomentId;
  /** Days after signup it is due (scheduled moments). */
  day?: number;
  /** `unlessPrev`: skip this question when the previous answer was exactly this. */
  questions: { q: string; choices?: string[]; unlessPrev?: string }[];
}

export const MOMENTS: Moment[] = [
  { id: "day3", day: 3, questions: [{ q: "What were you hoping Sitetru would fix for you?" }, { q: "Anything confusing so far?" }] },
  { id: "day10", day: 10, questions: [{ q: "What do you use most in Sitetru?" }, { q: "What's missing for your sites?" }] },
  { id: "day30", day: 30, questions: [{ q: "Would you be disappointed if Sitetru disappeared?", choices: ["Very disappointed", "Somewhat disappointed", "Not disappointed"] }, { q: "Why?" }] },
  { id: "day80", day: 80, questions: [{ q: "Will you continue at ₹99 per project a month when the free months end?", choices: ["Yes", "Not sure", "No"] }, { q: "If not, or not sure, why?", unlessPrev: "Yes" }] },
  { id: "inactive", questions: [{ q: "What made you stop using Sitetru?", choices: ["Too busy", "My team didn't use it", "Missing something I need", "Too hard to use", "Price", "Other"] }] },
  { id: "cancel", questions: [{ q: "What made you stop using Sitetru?", choices: ["Too busy", "My team didn't use it", "Missing something I need", "Too hard to use", "Price", "Other"] }] },
];

export const momentById = (id: string) => MOMENTS.find((m) => m.id === id);

/** A scheduled moment is offered for this many days after it falls due, then dropped. */
export const MOMENT_WINDOW_DAYS = 7;
export const INACTIVE_DAYS = 7;

export interface FeedbackUserState {
  /** Moments already asked (answered or skipped) in this workspace by this person. */
  done: string[];
  /** When this person was last asked anything (ms). */
  lastAskedAt?: number;
  /** When this person last opened the app before now (ms). */
  lastSeenAt?: number;
}

/**
 * Which moment to open the chat with now, or null. At most one a day; each
 * once; a scheduled moment only within a week of its day (a person who comes
 * back on day 12 gets day 10's questions, not day 3's); the inactivity question
 * when they come back after 7 days with no daily log in the workspace.
 */
export function dueMoment(opts: {
  org: any;
  user: FeedbackUserState;
  now: number;
  /** Latest daily log in the workspace (ms), if any. */
  lastLogAt?: number;
}): MomentId | null {
  const { org, user, now } = opts;
  const f: FoundingState | undefined = org?.founding;
  if (!f || f.application?.feedbackOk !== true) return null;
  if (user.lastAskedAt && now - user.lastAskedAt < DAY_MS) return null;
  const done = new Set(user.done || []);
  const start = signupMs(org);
  if (!start) return null;

  const away = user.lastSeenAt ? now - user.lastSeenAt : 0;
  const quiet = opts.lastLogAt ? now - opts.lastLogAt : now - start;
  if (away >= INACTIVE_DAYS * DAY_MS && quiet >= INACTIVE_DAYS * DAY_MS && !done.has("inactive")) return "inactive";

  const age = Math.floor((now - start) / DAY_MS);
  const due = MOMENTS.filter((m) => m.day !== undefined && age >= m.day && age < m.day + MOMENT_WINDOW_DAYS && !done.has(m.id));
  return due.length ? due[due.length - 1].id : null;
}

export const FEEDBACK_TAGS = ["missing feature", "confusing", "price", "not for us", "bug", "praise"] as const;
export type FeedbackTag = (typeof FEEDBACK_TAGS)[number];

/** A tag from the model's reply, or the closest safe default. */
export const cleanTag = (t: unknown): FeedbackTag => {
  const s = String(t || "").toLowerCase().trim();
  return (FEEDBACK_TAGS as readonly string[]).includes(s) ? (s as FeedbackTag) : "not for us";
};

/** A first answer too thin to learn from: worth one follow-up. Choices never are. */
export function isVague(answer: string, choices?: string[]): boolean {
  const a = answer.trim().toLowerCase();
  if (choices?.some((c) => c.toLowerCase() === a)) return false;
  if (a.length < 12) return true;
  return /^(ok|okay|fine|good|nothing|nil|na|n\/a|no idea|not sure|dont know|don't know|everything|all good|nothing much)[.! ]*$/.test(a);
}
