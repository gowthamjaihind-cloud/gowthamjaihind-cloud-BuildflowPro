import { describe, it, expect } from "vitest";
import { actualSpan, slipLabel, isLate } from "./actualDates";

const today = "2026-11-30";

describe("a task's actual dates beside its plan", () => {
  it("RCC for Footing: planned 16–21 Nov, ran 11–26 Nov", () => {
    const t = { id: "rcc", startDate: "2026-11-16", endDate: "2026-11-21", actualStartDate: "2026-11-11", actualEndDate: "2026-11-26" };
    const s = actualSpan(t, [t], today)!;
    expect(s).toEqual({ start: "2026-11-11", end: "2026-11-26", inProgress: false, startSlip: -5, finishSlip: 5, days: 16 });
    expect(slipLabel(s)).toBe("5d late");
    expect(isLate(s)).toBe(true);
  });

  it("still running: runs to today, judged on its start", () => {
    const t = { id: "a", startDate: "2026-11-26", endDate: "2026-11-28", actualStartDate: "2026-11-27" };
    const s = actualSpan(t, [t], today)!;
    expect(s).toMatchObject({ end: today, inProgress: true, startSlip: 1, finishSlip: null, days: 4 });
    expect(slipLabel(s)).toBe("1d late start");
  });

  it("finished on plan, and early", () => {
    const t = { id: "a", startDate: "2026-11-16", endDate: "2026-11-17", actualStartDate: "2026-11-16", actualEndDate: "2026-11-17" };
    expect(slipLabel(actualSpan(t, [t], today)!)).toBe("on time");
    const e = { ...t, actualEndDate: "2026-11-16" };
    expect(slipLabel(actualSpan(e, [e], today)!)).toBe("1d early");
  });

  it("nothing started: no actual span", () => {
    expect(actualSpan({ id: "a", startDate: "2026-12-01", endDate: "2026-12-02" }, [], today)).toBeNull();
  });

  it("a parent with no dates of its own takes its sub-tasks'", () => {
    const parent = { id: "footing", startDate: "2026-11-16", endDate: "2026-11-28" };
    const pcc = { id: "pcc", parentId: "footing", startDate: "2026-11-16", endDate: "2026-11-17", actualStartDate: "2026-11-14", actualEndDate: "2026-11-17" };
    const rcc = { id: "rcc", parentId: "footing", startDate: "2026-11-16", endDate: "2026-11-21", actualStartDate: "2026-11-11", actualEndDate: "2026-11-26" };
    const col = { id: "col", parentId: "footing", startDate: "2026-11-26", endDate: "2026-11-28" };
    // One sub-task not started: the parent is still in progress, from the earliest start.
    const s = actualSpan(parent, [parent, pcc, rcc, col], today)!;
    expect(s).toMatchObject({ start: "2026-11-11", end: today, inProgress: true, finishSlip: null, startSlip: -5 });
    // All finished: the parent finishes with the last of them.
    const done = { ...col, actualStartDate: "2026-11-26", actualEndDate: "2026-11-29" };
    expect(actualSpan(parent, [parent, pcc, rcc, done], today)).toMatchObject({ end: "2026-11-29", inProgress: false, finishSlip: 1 });
  });
});
