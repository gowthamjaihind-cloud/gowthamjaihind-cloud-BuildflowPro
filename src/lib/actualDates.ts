// When a task really ran, next to when it was planned to.
//
// A task keeps its plan (startDate/endDate, which the schedule, the Gantt and
// the dependencies are built on) and, once work begins, its actual dates
// (actualStartDate from the first daily log or the form, actualEndDate when it
// finishes). The WBS and the Gantt showed only the plan, so a task planned for
// 16–21 Nov that really ran 11–26 Nov looked on time. This is the actual side,
// worked out the same way for both screens.

export interface DatedTask {
  id: string;
  parentId?: string | null;
  startDate?: string;
  endDate?: string;
  actualStartDate?: string;
  actualEndDate?: string;
}

export interface ActualSpan {
  start: string;
  /** The actual finish, or today while the work is still going. */
  end: string;
  inProgress: boolean;
  /** Days between planned and actual start: positive = started late. */
  startSlip: number | null;
  /** Days between planned and actual finish: positive = finished late. null while in progress. */
  finishSlip: number | null;
  /** Days from actual start to actual finish (or today), both counted. */
  days: number;
}

const ISO = /^\d{4}-\d{2}-\d{2}/;
const day = (d?: string) => (d && ISO.test(d) ? d.slice(0, 10) : "");
const toUtc = (d: string) => {
  const [y, m, dd] = d.split("-").map(Number);
  return Date.UTC(y, m - 1, dd);
};
export const daysBetween = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / 86_400_000);

function own(t: DatedTask, today: string): ActualSpan | null {
  const start = day(t.actualStartDate);
  if (!start) return null;
  const fin = day(t.actualEndDate);
  const end = fin && fin >= start ? fin : today > start ? today : start;
  const planStart = day(t.startDate), planEnd = day(t.endDate);
  return {
    start,
    end,
    inProgress: !fin,
    startSlip: planStart ? daysBetween(planStart, start) : null,
    finishSlip: fin && planEnd ? daysBetween(planEnd, end) : null,
    days: daysBetween(start, end) + 1,
  };
}

/**
 * The task's actual span: its own actual dates, or, for a parent with none of
 * its own, its sub-tasks' (earliest actual start; latest actual finish once
 * every sub-task has finished, else in progress). null when nothing started.
 */
export function actualSpan(task: DatedTask, all: DatedTask[], today: string): ActualSpan | null {
  const mine = own(task, today);
  if (mine) return mine;
  const kids = new Map<string, DatedTask[]>();
  for (const t of all) if (t.parentId) kids.set(t.parentId, [...(kids.get(t.parentId) || []), t]);
  const leaves: DatedTask[] = [];
  const walk = (id: string, seen: Set<string>) => {
    for (const c of kids.get(id) || []) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      if (kids.has(c.id) && !day(c.actualStartDate)) walk(c.id, seen);
      else leaves.push(c);
    }
  };
  walk(task.id, new Set([task.id]));
  const spans = leaves.map((l) => own(l, today));
  const started = spans.filter((s): s is ActualSpan => !!s);
  if (!started.length) return null;
  const start = started.reduce((m, s) => (s.start < m ? s.start : m), started[0].start);
  const allDone = spans.every((s) => s && !s.inProgress);
  const end = allDone ? started.reduce((m, s) => (s.end > m ? s.end : m), started[0].end) : today > start ? today : start;
  const planStart = day(task.startDate), planEnd = day(task.endDate);
  return {
    start,
    end,
    inProgress: !allDone,
    startSlip: planStart ? daysBetween(planStart, start) : null,
    finishSlip: allDone && planEnd ? daysBetween(planEnd, end) : null,
    days: daysBetween(start, end) + 1,
  };
}

/** "5d late", "2d early", "on time" (finish if known, else start). */
export function slipLabel(s: ActualSpan): string {
  const n = s.finishSlip ?? s.startSlip;
  if (n === null || n === 0) return s.inProgress ? "in progress" : "on time";
  const what = s.finishSlip !== null ? "" : " start";
  return n > 0 ? `${n}d late${what}` : `${-n}d early${what}`;
}

/** Late finish (or a late start while running) counts as late. */
export const isLate = (s: ActualSpan) => (s.finishSlip ?? (s.inProgress ? s.startSlip : null) ?? 0) > 0;

/** Today in India, as YYYY-MM-DD. */
export const todayIST = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
