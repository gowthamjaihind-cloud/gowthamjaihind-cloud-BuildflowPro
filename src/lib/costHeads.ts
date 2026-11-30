// Direct costs grouped by head, and read as a ledger statement.
//
// A direct cost is spend booked against the project rather than a task
// (Cost Management -> Direct Costs). Heads are the project's own names for
// where that money goes -- "Site expenses", "Diesel", "Office", "Security" --
// kept as a list like vendors, so the same head is picked every time and
// the costs can be added up and filtered by it.

import { dayOf, matchesFilter, type LedgerFilter, type LedgerRow } from "./ledgerFilter";

export interface CostHead {
  id: string;
  name: string;
}

export interface DirectCostLike {
  id: string;
  taskId?: string;
  isAccrual?: boolean;
  description?: string;
  amount: number;
  type?: string;
  category?: string;
  date: string;
  headId?: string;
  headName?: string;
}

/** Costs with no head go under this. */
export const NO_HEAD = { id: "", name: "No head" };

export interface StatementRow extends LedgerRow {
  id: string;
  headId: string;
  headName: string;
  description: string;
  category: string;
  /** Total of the shown rows up to and including this one (oldest first). */
  running: number;
}

/** Direct costs only: actual spend not tied to a task (budget lines are plans, not spend). */
export const isDirectCost = (e: DirectCostLike) => !e.taskId && !e.isAccrual && (e.type || "Actual") === "Actual";

/** The head a cost belongs to: by id, else by the name stored on it, else none. */
export function headOf(e: DirectCostLike, heads: CostHead[]): { id: string; name: string } {
  const byId = e.headId ? heads.find((h) => h.id === e.headId) : undefined;
  if (byId) return byId;
  const name = (e.headName || "").trim();
  if (name) {
    const byName = heads.find((h) => h.name.trim().toLowerCase() === name.toLowerCase());
    return byName || { id: e.headId || "", name };
  }
  return NO_HEAD;
}

/**
 * The statement: direct costs as ledger rows, filtered, oldest first, with a
 * running total -- the same filter as the vendor ledger and the cash book
 * (search, dates, head as the party, category as the kind, amount).
 */
export function costStatement(entries: DirectCostLike[], heads: CostHead[], f: LedgerFilter) {
  const all: Omit<StatementRow, "running">[] = entries.filter(isDirectCost).map((e) => {
    const h = headOf(e, heads);
    const category = e.category || "Other";
    return {
      id: e.id,
      date: dayOf(e.date),
      partyId: h.id || h.name,
      headId: h.id,
      headName: h.name,
      direction: "out",
      kind: category,
      amount: Number(e.amount) || 0,
      description: e.description || "",
      category,
      text: [e.description, h.name, category].filter(Boolean).join(" "),
    };
  });
  const shown = all
    .filter((r) => matchesFilter(r, f))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  let total = 0;
  const rows: StatementRow[] = shown.map((r) => ({ ...r, running: (total = Math.round((total + r.amount) * 100) / 100) }));
  return { rows, total, count: all.length };
}

export interface HeadTotal {
  id: string;
  name: string;
  entries: number;
  total: number;
  last: string;
}

/** Each head's total over the given rows, largest first; heads with no costs listed after, at 0. */
export function headTotals(rows: Pick<StatementRow, "headId" | "headName" | "amount" | "date">[], heads: CostHead[]): HeadTotal[] {
  const by = new Map<string, HeadTotal>();
  for (const r of rows) {
    const key = r.headId || `name:${r.headName}`;
    const t = by.get(key) || { id: r.headId, name: r.headName, entries: 0, total: 0, last: "" };
    t.entries += 1;
    t.total = Math.round((t.total + r.amount) * 100) / 100;
    if (r.date > t.last) t.last = r.date;
    by.set(key, t);
  }
  for (const h of heads) if (!by.has(h.id)) by.set(h.id, { id: h.id, name: h.name, entries: 0, total: 0, last: "" });
  return [...by.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

/** A head name as typed: trimmed, single spaces, at most 60 characters. */
export const cleanHeadName = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 60);

/** Whether a new head would duplicate one already there (case and spacing ignored). */
export const headExists = (name: string, heads: CostHead[]) =>
  heads.some((h) => cleanHeadName(h.name).toLowerCase() === cleanHeadName(name).toLowerCase());
