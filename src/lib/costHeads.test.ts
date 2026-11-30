import { describe, it, expect } from "vitest";
import { costStatement, headTotals, headOf, headExists, cleanHeadName, isDirectCost } from "./costHeads";
import { EMPTY_FILTER } from "./ledgerFilter";

const heads = [{ id: "h1", name: "Site expenses" }, { id: "h2", name: "Diesel" }, { id: "h3", name: "Security" }];
const e = (id: string, date: string, amount: number, extra: object = {}) => ({ id, date, amount, type: "Actual", category: "Other", description: "", ...extra });
const costs = [
  e("a", "2026-11-14", 2135, { headId: "h1", description: "Miscellaneous" }),
  e("b", "2026-11-02", 4000, { headId: "h2", description: "JCB diesel", category: "Equipment" }),
  e("c", "2026-11-20", 600, { headId: "h1", description: "Tea and snacks" }),
  e("d", "2026-11-21", 900, { description: "Old entry, no head" }),
  e("t", "2026-11-03", 50000, { taskId: "t1" }),              // a task's cost: not direct
  e("p", "2026-11-04", 9999, { type: "Budget" }),             // a plan: not spend
  e("x", "2026-11-05", 1200, { headName: "diesel" }),          // a head by name only
];

describe("direct costs by head", () => {
  it("only actual spend with no task counts as a direct cost", () => {
    expect(costs.filter(isDirectCost).map((c) => c.id)).toEqual(["a", "b", "c", "d", "x"]);
  });

  it("reads as a statement: oldest first, running total", () => {
    const s = costStatement(costs, heads, EMPTY_FILTER);
    expect(s.rows.map((r) => [r.id, r.headName, r.running])).toEqual([
      ["b", "Diesel", 4000], ["x", "Diesel", 5200], ["a", "Site expenses", 7335], ["c", "Site expenses", 7935], ["d", "No head", 8835],
    ]);
    expect(s.total).toBe(8835);
  });

  it("filters by head, dates, category and words, like the vendor ledger", () => {
    const one = costStatement(costs, heads, { ...EMPTY_FILTER, parties: ["h1"] });
    expect(one.rows.map((r) => r.id)).toEqual(["a", "c"]);
    expect(one.total).toBe(2735);
    expect(costStatement(costs, heads, { ...EMPTY_FILTER, from: "2026-11-10", to: "2026-11-20" }).rows.map((r) => r.id)).toEqual(["a", "c"]);
    expect(costStatement(costs, heads, { ...EMPTY_FILTER, kinds: ["Equipment"] }).rows.map((r) => r.id)).toEqual(["b"]);
    expect(costStatement(costs, heads, { ...EMPTY_FILTER, search: "tea" }).rows.map((r) => r.id)).toEqual(["c"]);
    expect(costStatement(costs, heads, { ...EMPTY_FILTER, parties: ["No head"] }).rows.map((r) => r.id)).toEqual(["d"]);
  });

  it("totals each head, biggest first, with unused heads at zero", () => {
    const t = headTotals(costStatement(costs, heads, EMPTY_FILTER).rows, heads);
    expect(t.map((h) => [h.name, h.entries, h.total, h.last])).toEqual([
      ["Diesel", 2, 5200, "2026-11-05"], ["Site expenses", 2, 2735, "2026-11-20"], ["No head", 1, 900, "2026-11-21"], ["Security", 0, 0, ""],
    ]);
  });

  it("matches a head by id, then by name; refuses a duplicate name", () => {
    expect(headOf({ id: "z", amount: 1, date: "", headName: " DIESEL " }, heads).id).toBe("h2");
    expect(headOf({ id: "z", amount: 1, date: "" }, heads).name).toBe("No head");
    expect(cleanHeadName("  Site   expenses ")).toBe("Site expenses");
    expect(headExists("site EXPENSES", heads)).toBe(true);
    expect(headExists("Office", heads)).toBe(false);
  });
});
