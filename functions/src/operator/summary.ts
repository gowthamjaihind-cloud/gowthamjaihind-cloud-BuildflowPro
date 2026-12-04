// Small pure helpers for the operator's All workspaces list (tested).

/** ms from an ISO string, a date string, a Firestore Timestamp, a Date or a number; 0 if none. */
export function toMs(v: unknown): number {
  if (!v) return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (v instanceof Date) return v.getTime() || 0;
  if (typeof v === "object" && typeof (v as any).toMillis === "function") return (v as any).toMillis();
  const t = Date.parse(String(v));
  return Number.isFinite(t) ? t : 0;
}

/** Latest of the last daily log's work date (end of that day, IST) and members' last sign-ins. */
export function lastActive(lastLogDate: string, signIns: number[]): number {
  const log = /^\d{4}-\d{2}-\d{2}$/.test(lastLogDate) ? Date.parse(`${lastLogDate}T23:59:59+05:30`) : 0;
  return Math.max(log || 0, ...signIns.filter((n) => Number.isFinite(n)), 0);
}
