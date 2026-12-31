import { describe, it, expect } from "vitest";
import { equipmentCost, equipmentLineUsed, equipmentHeadCosts, equipmentForContractors, equipmentUsage } from "./equipmentLine";

describe("equipment lines", () => {
  const jcb = { hourlyRate: 1200, dailyRate: 9000 };
  it("costs hours and days from the master, a lump sum from its amount", () => {
    expect(equipmentCost({ equipmentId: "j", unit: "hours", quantity: 3 }, jcb)).toBe(3600);
    expect(equipmentCost({ equipmentId: "j", unit: "days", quantity: 2 }, jcb)).toBe(18000);
    expect(equipmentCost({ equipmentId: "j", unit: "lumpsum", quantity: 1, rate: 7500 }, jcb)).toBe(7500);
  });
  it("saves a lump sum only with an amount, hours/days only with a quantity", () => {
    expect(equipmentLineUsed({ equipmentId: "j", unit: "lumpsum", quantity: 1, rate: 0 })).toBe(false);
    expect(equipmentLineUsed({ equipmentId: "j", unit: "lumpsum", quantity: 1, rate: 500 })).toBe(true);
    expect(equipmentLineUsed({ equipmentId: "j", unit: "hours", quantity: 0 })).toBe(false);
  });
  const logs = [{
    id: "d1", workDate: "2026-12-10", equipment: [
      { equipmentId: "j", name: "JCB", unit: "lumpsum", quantity: 1, rate: 7500, cost: 7500, chargeTo: { kind: "contractor" as const, vendorId: "c1" } },
      { equipmentId: "m", name: "Mixer", unit: "days", quantity: 1, rate: 800, cost: 800, chargeTo: { kind: "head" as const, headId: "h1", headName: "Hire" } },
      { equipmentId: "p", name: "Pump", unit: "hours", quantity: 2, rate: 500, cost: 1000 },
    ],
  }];
  it("lists head-charged lines for the direct cost statement", () => {
    expect(equipmentHeadCosts(logs)).toEqual([{ id: "dl:d1:1", description: "Mixer (daily log)", amount: 800, date: "2026-12-10", category: "Equipment", type: "Actual", headId: "h1", headName: "Hire", fromDailyLog: "d1" }]);
  });
  it("groups contractor-charged lines by contractor", () => {
    expect([...equipmentForContractors(logs[0])]).toEqual([["c1", [{ name: "JCB", cost: 7500, noMargin: true }]]]);
    const withM = { ...logs[0], equipment: [{ ...logs[0].equipment[0], chargeTo: { kind: "contractor" as const, vendorId: "c1", withMargin: true } }] };
    expect(equipmentForContractors(withM).get("c1")![0].noMargin).toBe(false);
  });
});

describe("equipment usage", () => {
  it("totals logs, hours, days, lump sums, cost and the last date per item", () => {
    const u = equipmentUsage([
      { id: "a", workDate: "2026-12-01", equipment: [
        { equipmentId: "j", unit: "hours", quantity: 3, cost: 3600 },
        { equipmentId: "j", unit: "lumpsum", quantity: 1, rate: 5000, cost: 5000 },
      ] },
      { id: "b", workDate: "2026-12-05", equipment: [
        { equipmentId: "j", unit: "days", quantity: 1, cost: 9000 },
        { equipmentId: "m", unit: "days", quantity: 0 },
      ] },
    ]);
    expect(u.get("j")).toEqual({ logs: 2, hours: 3, days: 1, lumpSums: 1, cost: 17600, lastUsed: "2026-12-05" });
    expect(u.has("m")).toBe(false);
  });
});
