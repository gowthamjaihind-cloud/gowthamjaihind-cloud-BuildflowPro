import { NO_COST, projectCostStats, taskCostTotals, type CostInputs } from "../shared/costs/projectCostTotals";

/**
 * What another of the owner's own apps reads through a private cost link.
 *
 * An ALLOW-list, like clientShare/build.ts: work items with their rupee
 * totals, direct cost heads with theirs, and the project's totals. Never
 * vendor names, descriptions, rates, notes or people.
 *
 * The rupees are Cost Management's own (shared/costs), not worked out again.
 * Pure, so it is unit-tested.
 */
export interface CostFeedInput extends CostInputs {
  project: any;
  ledger: any[];
  heads: any[];
  today: string;
}

const s = (v: unknown, n = 120) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const rs = (v: unknown) => Math.round(num(v) * 100) / 100;
const sum = (rows: any[]) => rs(rows.reduce((n, r) => n + num(r?.amount), 0));

export function buildCostFeed(d: CostFeedInput) {
  const totals = taskCostTotals(d);
  const stats = projectCostStats(d.tasks, totals, d.laborRates, d.suppliers);
  const ids = new Set(d.tasks.map((t) => String(t.id)));
  const items = d.tasks.map((t) => {
    const c = totals[t.id] || NO_COST;
    return {
      id: s(t.id, 80),
      parentId: t.parentId && ids.has(String(t.parentId)) ? s(t.parentId, 80) : "",
      name: s(t.name) || "Work item",
      overhead: t.name === "Project Overhead" && t.isSystemGenerated === true,
      progress: Math.round(Math.min(100, Math.max(0, num(t.progress)))),
      planned: rs(c.totalPlanned),
      material: rs(c.actualMaterial),
      labour: rs(c.actualLabor),
      equipment: rs(c.actualEquipment),
      other: rs(c.actualOther - c.actualEquipment),
      actual: rs(c.totalActual),
    };
  });

  const spent = d.entries.filter((e) => (e.type || "Actual") === "Actual");
  const headName = new Map(d.heads.map((h) => [String(h.id), s(h.name, 60)]));
  const byHead = new Map<string, number>();
  for (const e of spent.filter((x) => !x.taskId && !x.isAccrual)) {
    const name = headName.get(String(e.headId || "")) || s(e.headName, 60) || "No head";
    byHead.set(name, (byHead.get(name) || 0) + num(e.amount));
  }
  return {
    version: 1,
    project: { name: s(d.project?.name) || "Project" },
    asOf: d.today,
    items,
    // Direct costs sit inside the Project Overhead item; this is their split.
    directCosts: [...byHead].map(([head, amount]) => ({ head, amount: rs(amount) })).sort((a, b) => b.amount - a.amount),
    totals: {
      planned: rs(stats.totalBudgeted),
      actual: rs(stats.totalActual),
      material: rs(stats.materialActual),
      labour: rs(stats.laborActual),
      equipment: rs(stats.equipmentActual),
      other: rs(stats.otherActual - stats.equipmentActual),
      // Labour lump sums that belong to no work item; already inside `actual` and `labour`.
      lumpSumLabour: rs(stats.lumpSumLabor),
      // For comparison only, never added to `actual`: material counts as cost
      // when it is used on a work item, not when its bill or payment is entered.
      billsReceived: sum(spent.filter((e) => e.isAccrual)),
      paidToVendors: sum(d.ledger.filter((l) => l.type === "DEBIT" && l.referenceType === "PAYMENT")),
    },
  };
}
