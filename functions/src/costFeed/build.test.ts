import { describe, it, expect } from "vitest";
import { buildCostFeed, type CostFeedInput } from "./build";

const base = (over: Partial<CostFeedInput> = {}): CostFeedInput => ({
  today: "2026-11-15",
  project: { name: "Sample Residence", ownerId: "owner-uid" },
  tasks: [
    { id: "p1", name: "Substructure", progress: 50 },
    { id: "a", parentId: "p1", name: "Footing", progress: 100, plannedMaterialCost: 50000, assignee: "SECRET person" },
    { id: "oh", name: "Project Overhead", isSystemGenerated: true },
  ],
  entries: [
    { id: "c1", taskId: "a", type: "Actual", category: "Material", amount: 1000.5, description: "SECRET note" },
    { id: "c2", taskId: "a", type: "Budget", category: "Labor", amount: 20000 },
    { id: "c3", type: "Actual", category: "Other", amount: 700, headId: "h1" },
    { id: "c4", type: "Actual", category: "Other", amount: 300 },
    { id: "c5", type: "Actual", category: "Material", amount: 9000, isAccrual: true, description: "Vendor bill SECRET" },
  ],
  inventory: [{ id: "cem", quantity: 10, unitCost: 400 }],
  purchaseOrders: [], grns: [], laborLogs: [], materialIssues: [],
  dailyLogs: [{ id: "d1", taskId: "a", workDate: "2026-11-10", note: "SECRET", materials: [{ materialId: "cem", quantity: 5 }], labour: [{ roleId: "r1", headcount: 2 }], equipment: [{ equipmentId: "e1", unit: "lumpsum", quantity: 1, rate: 500 }] }],
  laborRates: [{ id: "r1", vendorId: "v1", rate: 900, unit: "Day", role: "Mason" }, { id: "r2", vendorId: "v1", rate: 2000, unit: "Lumpsum", role: "Shuttering" }],
  suppliers: [{ id: "v1", name: "SECRET vendor", contractorMarginPct: 10 }],
  equipmentMaster: [],
  ledger: [
    { type: "DEBIT", referenceType: "PAYMENT", amount: 4000, description: "SECRET" },
    { type: "DEBIT", referenceType: "GRN_REVERSAL", amount: 111 },
    { type: "CREDIT", referenceType: "BILL", amount: 9000 },
  ],
  heads: [{ id: "h1", name: "Approvals" }],
  ...over,
});

describe("buildCostFeed", () => {
  it("totals each work item and rolls it up to its stage", () => {
    const f = buildCostFeed(base());
    const a = f.items.find((i) => i.id === "a")!;
    // 1000.5 entry + 5 bags at 400; 2 masons at 900 + 10%; 500 lump-sum hire.
    expect(a).toMatchObject({ material: 3000.5, labour: 1980, equipment: 500, other: 0, actual: 5480.5, planned: 70000, parentId: "p1" });
    expect(f.items.find((i) => i.id === "p1")!.actual).toBe(5480.5);
  });

  it("splits direct costs by head and adds everything up once", () => {
    const f = buildCostFeed(base());
    expect(f.directCosts).toEqual([{ head: "Approvals", amount: 700 }, { head: "No head", amount: 300 }]);
    expect(f.items.find((i) => i.overhead)!.actual).toBe(1000);
    expect(f.totals).toMatchObject({ lumpSumLabour: 2200, actual: 5480.5 + 1000 + 2200 });
    const top = f.items.filter((i) => !i.parentId).reduce((n, i) => n + i.actual, 0);
    expect(top + f.totals.lumpSumLabour).toBe(f.totals.actual);
  });

  it("keeps bills and payments beside the cost, never inside it", () => {
    const t = buildCostFeed(base()).totals;
    expect(t.billsReceived).toBe(9000);
    expect(t.paidToVendors).toBe(4000);
  });

  it("never lets names, notes or people through", () => {
    expect(JSON.stringify(buildCostFeed(base()))).not.toMatch(/SECRET|owner-uid|Mason|Shuttering/);
  });

  it("answers for an empty project", () => {
    const f = buildCostFeed(base({ tasks: [], entries: [], dailyLogs: [], laborRates: [], ledger: [], heads: [] }));
    expect(f.items).toEqual([]);
    expect(f.totals.actual).toBe(0);
  });
});
