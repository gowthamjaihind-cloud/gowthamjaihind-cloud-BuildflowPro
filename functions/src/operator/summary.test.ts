import { describe, it, expect } from "vitest";
import { toMs, lastActive } from "./summary";

describe("operator: all workspaces", () => {
  it("reads any date shape", () => {
    expect(toMs("2026-12-01T05:00:00Z")).toBe(Date.parse("2026-12-01T05:00:00Z"));
    expect(toMs({ toMillis: () => 42 })).toBe(42);
    expect(toMs(undefined)).toBe(0);
    expect(toMs("not a date")).toBe(0);
  });
  it("last active is the later of the last log day and anyone's last sign-in", () => {
    expect(lastActive("2026-12-03", [Date.parse("2026-12-01T10:00:00Z")])).toBe(Date.parse("2026-12-03T23:59:59+05:30"));
    expect(lastActive("", [5, 9])).toBe(9);
    expect(lastActive("", [])).toBe(0);
  });
});
