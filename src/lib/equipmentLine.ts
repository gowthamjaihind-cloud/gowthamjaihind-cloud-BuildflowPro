/**
 * Equipment lines in a daily log: what one costs, and where that cost goes.
 *
 *  - Unit "hours" / "days": quantity x the equipment's hourly / daily rate.
 *  - Unit "lumpsum": that day's amount, entered on the line (stored as `rate`,
 *    quantity 1), because hire charges vary job to job.
 *  - `chargeTo` says whose cost it is. None = the project's own equipment, as
 *    before. A contractor = it goes on that contractor's RA bill, at cost
 *    unless the line asks for their margin (`withMargin`; lib/labourCost.ts). A head = it shows in that head's direct cost
 *    statement. Either way it stays the task's equipment cost once, so
 *    project totals are unchanged.
 *
 * Pure, so it is unit-tested.
 */

export const EQUIPMENT_LUMP_SUM = "lumpsum";

export type ChargeTo =
  /** `withMargin`: add the contractor's margin; off by default (equipment is billed at cost). */
  | { kind: "contractor"; vendorId: string; vendorName?: string; withMargin?: boolean }
  | { kind: "head"; headId: string; headName?: string };

export interface EquipmentLineLike {
  equipmentId: string;
  name?: string;
  unit: string;
  quantity: number;
  rate?: number;
  cost?: number;
  chargeTo?: ChargeTo | null;
}
interface Rates { hourlyRate?: number; dailyRate?: number }

export const isEquipmentLumpSum = (l: { unit?: string } | undefined | null) => l?.unit === EQUIPMENT_LUMP_SUM;

/** The rate behind a line: the master's (snapshot as fallback), or the lump sum's amount. */
export function equipmentRate(l: EquipmentLineLike, master?: Rates | null): number {
  if (isEquipmentLumpSum(l)) return Math.max(0, Number(l.rate) || 0);
  return Number(l.unit === "days" ? master?.dailyRate ?? l.rate ?? 0 : master?.hourlyRate ?? l.rate ?? 0) || 0;
}

/** What a line costs. */
export function equipmentCost(l: EquipmentLineLike, master?: Rates | null): number {
  const rate = equipmentRate(l, master);
  return Math.round((isEquipmentLumpSum(l) ? rate : (Number(l.quantity) || 0) * rate) * 100) / 100;
}

/** A line worth saving: picked, and with hours/days or a lump-sum amount. */
export const equipmentLineUsed = (l: EquipmentLineLike) =>
  !!l.equipmentId && (isEquipmentLumpSum(l) ? (Number(l.rate) || 0) > 0 : (Number(l.quantity) || 0) > 0);

interface LogLike { id: string; taskId?: string; workDate?: any; equipment?: EquipmentLineLike[] }
const dayOf = (v: any): string =>
  typeof v === "string" ? v.slice(0, 10)
  : typeof v?.toDate === "function" ? v.toDate().toISOString().slice(0, 10)
  : typeof v?.seconds === "number" ? new Date(v.seconds * 1000).toISOString().slice(0, 10) : "";

/**
 * Equipment charged to direct cost heads, as rows for the direct cost
 * statement (read-only there: they are edited in the daily log).
 */
export function equipmentHeadCosts(logs: LogLike[] | undefined) {
  const out: { id: string; description: string; amount: number; date: string; category: "Equipment"; type: "Actual"; headId: string; headName: string; fromDailyLog: string }[] = [];
  for (const log of logs || []) {
    (log.equipment || []).forEach((l, i) => {
      if (l.chargeTo?.kind !== "head" || !equipmentLineUsed(l)) return;
      out.push({
        id: `dl:${log.id}:${i}`,
        description: `${l.name || "Equipment"} (daily log)`,
        amount: Number(l.cost) || equipmentCost(l),
        date: dayOf(log.workDate),
        category: "Equipment",
        type: "Actual",
        headId: l.chargeTo.headId,
        headName: l.chargeTo.headName || "",
        fromDailyLog: log.id,
      });
    });
  }
  return out;
}

/** Equipment in one daily log charged to contractors, by contractor id. */
export function equipmentForContractors(log: LogLike): Map<string, { name: string; cost: number; noMargin: boolean }[]> {
  const by = new Map<string, { name: string; cost: number; noMargin: boolean }[]>();
  for (const l of log.equipment || []) {
    if (l.chargeTo?.kind !== "contractor" || !l.chargeTo.vendorId || !equipmentLineUsed(l)) continue;
    const list = by.get(l.chargeTo.vendorId) || [];
    list.push({ name: l.name || "Equipment", cost: Number(l.cost) || equipmentCost(l), noMargin: !l.chargeTo.withMargin });
    by.set(l.chargeTo.vendorId, list);
  }
  return by;
}
