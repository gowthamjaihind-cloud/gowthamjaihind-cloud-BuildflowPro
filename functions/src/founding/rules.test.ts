import { describe, it, expect } from "vitest";
import {
  cleanApplication, countsTowardUnlock, unlockPatch, foundingStatus, unlockDaysLeft, spotsLeft, dueMoment, isVague, cleanTag,
  DAY_MS, FOUNDING_CAP,
} from "./rules";

const signup = Date.parse("2026-12-01T05:00:00Z");
const app = { sites: "2-5", city: "Madurai", role: "owner", feedbackOk: true } as const;
const org = (extra: object = {}) => ({
  createdAt: new Date(signup).toISOString(), subscriptionStatus: "trialing", trialEndsAt: signup + 14 * DAY_MS,
  founding: { status: "applied", appliedAt: signup, logs: 0, application: app }, ...extra,
});

describe("Founding 100: applying", () => {
  it("takes the four answers, and nothing else", () => {
    expect(cleanApplication({ sites: "2-5", city: "  Madurai ", role: "owner", feedbackOk: true, extra: 1 })).toEqual(app);
    expect(cleanApplication({ ...app, sites: "10" })).toBeNull();
    expect(cleanApplication({ ...app, role: "ceo" })).toBeNull();
    expect(cleanApplication({ ...app, city: " " })).toBeNull();
    expect(cleanApplication({ ...app, feedbackOk: "yes" })).toBeNull();
  });
});

describe("Founding 100: earning it with 5 daily logs in 14 days", () => {
  it("counts logs only inside the first 14 days, and only while applied", () => {
    expect(countsTowardUnlock(org(), signup + 13 * DAY_MS)).toBe(true);
    expect(countsTowardUnlock(org(), signup + 14 * DAY_MS)).toBe(false);
    expect(countsTowardUnlock(org({ founding: { ...org().founding, status: "member" } }), signup + DAY_MS)).toBe(false);
    expect(countsTowardUnlock({ createdAt: new Date(signup).toISOString() }, signup + DAY_MS)).toBe(false);
  });

  it("the 5th log makes it a member and the trial runs 3 months from signup", () => {
    expect(unlockPatch(org(), 4, 10, signup + 5 * DAY_MS)).toBeNull();
    expect(unlockPatch(org(), 5, 10, signup + 5 * DAY_MS)).toEqual({
      "founding.status": "member", "founding.memberAt": signup + 5 * DAY_MS, "founding.freeUntil": signup + 90 * DAY_MS, trialEndsAt: signup + 90 * DAY_MS,
    });
  });

  it("no spot when 100 are taken; a workspace that already pays keeps its plan", () => {
    expect(unlockPatch(org(), 5, FOUNDING_CAP, signup + DAY_MS)).toBeNull();
    expect(unlockPatch(org({ subscriptionStatus: "active" }), 5, 3, signup + DAY_MS)).not.toHaveProperty("trialEndsAt");
  });

  it("missed after 14 days without 5 logs; days left counts down", () => {
    expect(foundingStatus(org(), signup + 13 * DAY_MS)).toBe("applied");
    expect(foundingStatus(org(), signup + 14 * DAY_MS)).toBe("missed");
    expect(unlockDaysLeft(org(), signup + 5 * DAY_MS)).toBe(9);
    expect(unlockDaysLeft(org(), signup + 20 * DAY_MS)).toBe(0);
  });

  it("spots left are 100 minus members, never padded or negative", () => {
    expect(spotsLeft(0)).toBe(100);
    expect(spotsLeft(37)).toBe(63);
    expect(spotsLeft(140)).toBe(0);
  });
});

describe("Founding 100: when to ask for feedback", () => {
  const user = { done: [] as string[] };
  it("asks on day 3, then day 10, each once, never twice in a day", () => {
    expect(dueMoment({ org: org(), user, now: signup + 2 * DAY_MS })).toBeNull();
    expect(dueMoment({ org: org(), user, now: signup + 3 * DAY_MS, lastLogAt: signup + 3 * DAY_MS })).toBe("day3");
    expect(dueMoment({ org: org(), user: { done: ["day3"] }, now: signup + 4 * DAY_MS, lastLogAt: signup + 4 * DAY_MS })).toBeNull();
    expect(dueMoment({ org: org(), user: { done: ["day3"], lastAskedAt: signup + 10 * DAY_MS - 3600_000 }, now: signup + 10 * DAY_MS, lastLogAt: signup + 10 * DAY_MS })).toBeNull();
    // Back on day 12 having missed day 3: day 10's questions, not day 3's.
    expect(dueMoment({ org: org(), user, now: signup + 12 * DAY_MS, lastLogAt: signup + 11 * DAY_MS })).toBe("day10");
    // A moment more than a week old is dropped.
    expect(dueMoment({ org: org(), user: { done: ["day3", "day10"] }, now: signup + 20 * DAY_MS, lastLogAt: signup + 19 * DAY_MS })).toBeNull();
  });
  it("asks what made them stop when they come back after 7 quiet days", () => {
    expect(dueMoment({ org: org(), user: { done: [], lastSeenAt: signup + DAY_MS }, now: signup + 9 * DAY_MS, lastLogAt: signup + DAY_MS })).toBe("inactive");
  });
  it("never asks someone who said no to feedback, or a workspace not in Founding 100", () => {
    expect(dueMoment({ org: org({ founding: { ...org().founding, application: { ...app, feedbackOk: false } } }), user, now: signup + 3 * DAY_MS })).toBeNull();
    expect(dueMoment({ org: { createdAt: new Date(signup).toISOString() }, user, now: signup + 3 * DAY_MS })).toBeNull();
  });
  it("follows up a vague answer once; choices and full answers are not vague", () => {
    expect(isVague("ok")).toBe(true);
    expect(isVague("nothing")).toBe(true);
    expect(isVague("Very disappointed", ["Very disappointed", "Not disappointed"])).toBe(false);
    expect(isVague("Labour attendance from Telegram saves me calls")).toBe(false);
    expect(cleanTag("Missing Feature")).toBe("missing feature");
    expect(cleanTag("whatever")).toBe("not for us");
  });
});
