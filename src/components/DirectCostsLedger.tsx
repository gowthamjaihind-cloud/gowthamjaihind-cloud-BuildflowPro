import React, { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, PencilSimpleLine as Edit3, Trash as Trash2, Receipt, DownloadSimple as Download, FileText, FolderSimple, Check, X } from "@phosphor-icons/react";
import { db, addDoc, collection, deleteDoc, doc, updateDoc } from "../firebase";
import type { CostEntry, CostHead } from "../types";
import { LedgerFilterBar } from "./LedgerFilterBar";
import { EmptyState } from "./EmptyState";
import { Tooltip as HintTooltip } from "./Tooltip";
import { EMPTY_FILTER, type LedgerFilter } from "../lib/ledgerFilter";
import { costStatement, headTotals, cleanHeadName, headExists, isDirectCost, NO_HEAD } from "../lib/costHeads";
import { exportToCSV, exportToPDF } from "../utils/exportUtils";
import { toast } from "../lib/feedback";
import { useProjectDailyLogsQuery } from "../hooks/useDailyLogs";
import { equipmentHeadCosts } from "../lib/equipmentLine";

export const CATEGORY_LABEL: Record<string, string> = { Labor: "Labour", Equipment: "Equipment", Subcontractor: "Subcontractor", Transport: "Transport", Other: "Other", Material: "Material" };
const inr = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const dmy = (d: string) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

/** Add a head to the project's list; returns it, or the one already there with that name. */
export async function createCostHead(basePath: string, projectId: string, name: string, heads: CostHead[]): Promise<CostHead | null> {
  const clean = cleanHeadName(name);
  if (!clean) return null;
  const same = heads.find((h) => cleanHeadName(h.name).toLowerCase() === clean.toLowerCase());
  if (same) return same;
  const ref = await addDoc(collection(db, `${basePath}/cost_heads`), { projectId, name: clean, createdAt: new Date().toISOString() });
  return { id: ref.id, projectId, name: clean };
}

/**
 * The head field of the direct cost form: pick one, or add a new one in place.
 */
export const HeadPicker: React.FC<{
  basePath: string;
  projectId: string;
  heads: CostHead[];
  headId?: string;
  headName?: string;
  onChange: (h: { headId: string; headName: string }) => void;
  className: string;
}> = ({ basePath, projectId, heads, headId, headName, onChange, className }) => {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async () => {
    if (!cleanHeadName(name) || busy) return;
    setBusy(true);
    try {
      const h = await createCostHead(basePath, projectId, name, heads);
      if (h) {
        onChange({ headId: h.id, headName: h.name });
        queryClient.invalidateQueries({ queryKey: ["projectData", projectId, "cost_heads"] });
      }
      setAdding(false);
      setName("");
    } catch {
      toast.error("The head could not be added. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  if (adding) {
    return (
      <div className="flex gap-2">
        <input
          autoFocus
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } if (e.key === "Escape") setAdding(false); }}
          placeholder="e.g. Site expenses, Diesel, Office"
          aria-label="New head name"
          className={className}
        />
        <button type="button" onClick={add} disabled={busy || !cleanHeadName(name)} aria-label="Add head" className="px-4 rounded-2xl bg-primary text-on-primary disabled:opacity-50 cursor-pointer"><Check className="w-4 h-4" /></button>
        <button type="button" onClick={() => setAdding(false)} aria-label="Cancel" className="px-3 rounded-2xl border border-divider cursor-pointer"><X className="w-4 h-4" /></button>
      </div>
    );
  }
  const known = !!headId && heads.some((h) => h.id === headId);
  return (
    <select
      className={className}
      value={known ? headId : headName ? `name:${headName}` : ""}
      onChange={(e) => {
        const v = e.target.value;
        if (v === "__new") { setAdding(true); return; }
        const h = heads.find((x) => x.id === v);
        onChange(h ? { headId: h.id, headName: h.name } : { headId: "", headName: "" });
      }}
      aria-label="Head"
    >
      <option value="">No head</option>
      {heads.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
      {!known && headName && <option value={`name:${headName}`}>{headName}</option>}
      <option value="__new">+ New head…</option>
    </select>
  );
};

/**
 * Cost Management -> Direct Costs: every direct cost as a ledger statement
 * (filter by date, head, category, words, amount; running total), the same
 * costs totalled by head, and the project's list of heads.
 */
export const DirectCostsLedger: React.FC<{
  projectId: string;
  basePath: string;
  projectLabel: string;
  entries: CostEntry[];
  heads: CostHead[];
  onAdd: () => void;
  onEdit: (e: CostEntry) => void;
  onDelete: (id: string) => void;
}> = ({ projectId, basePath, projectLabel, entries: ownEntries, heads, onAdd, onEdit, onDelete }) => {
  const queryClient = useQueryClient();
  // Equipment in daily logs charged to a head shows in its statement too
  // (lib/equipmentLine.ts); read-only here, edited in the daily log. It stays
  // the task's equipment cost in project totals, so nothing is counted twice.
  const { data: dailyLogs } = useProjectDailyLogsQuery(projectId);
  const entries = useMemo(
    () => [...ownEntries, ...(equipmentHeadCosts(dailyLogs as any) as unknown as CostEntry[])],
    [ownEntries, dailyLogs],
  );
  const [view, setView] = useState<"statement" | "heads">("statement");
  const [filter, setFilter] = useState<LedgerFilter>(EMPTY_FILTER);
  const [manage, setManage] = useState(false);
  const [newHead, setNewHead] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  const direct = useMemo(() => entries.filter(isDirectCost), [entries]);
  const s = useMemo(() => costStatement(entries, heads, filter), [entries, heads, filter]);
  const totals = useMemo(() => headTotals(s.rows, heads), [s.rows, heads]);
  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const usage = useMemo(() => headTotals(costStatement(entries, heads, EMPTY_FILTER).rows, heads), [entries, heads]);

  const partyList = useMemo(() => {
    const list = heads.map((h) => ({ id: h.id, name: h.name }));
    for (const t of usage) if (!t.id && t.entries) list.push({ id: t.name, name: t.name });
    return list;
  }, [heads, usage]);
  const kinds = useMemo(
    () => Array.from(new Set<string>(direct.map((e) => String(e.category || "Other")))).sort().map((k: string) => ({ id: k, label: CATEGORY_LABEL[k] || k })),
    [direct],
  );
  const refreshHeads = () => queryClient.invalidateQueries({ queryKey: ["projectData", projectId, "cost_heads"] });

  const addHead = async () => {
    const name = cleanHeadName(newHead);
    if (!name) return;
    if (headExists(name, heads)) { toast.info(`${name} is already a head.`); return; }
    try {
      await createCostHead(basePath, projectId, name, heads);
      setNewHead("");
      refreshHeads();
    } catch {
      toast.error("The head could not be added.");
    }
  };
  const rename = async () => {
    if (!renaming) return;
    const name = cleanHeadName(renaming.name);
    if (!name) return;
    if (heads.some((h) => h.id !== renaming.id && cleanHeadName(h.name).toLowerCase() === name.toLowerCase())) { toast.info(`${name} is already a head.`); return; }
    try {
      await updateDoc(doc(db, `${basePath}/cost_heads`, renaming.id), { name });
      setRenaming(null);
      refreshHeads();
    } catch {
      toast.error("The head could not be renamed.");
    }
  };
  const removeHead = async (id: string) => {
    try {
      await deleteDoc(doc(db, `${basePath}/cost_heads`, id));
      refreshHeads();
    } catch {
      toast.error("The head could not be deleted.");
    }
  };

  const period = filter.from || filter.to ? `${filter.from ? dmy(filter.from) : "Start"} to ${filter.to ? dmy(filter.to) : "today"}` : "All dates";
  const exportRows = () => s.rows.map((r) => [dmy(r.date), r.headName, r.description, CATEGORY_LABEL[r.category] || r.category, inr(r.amount), inr(r.running)]);
  const headers = ["Date", "Head", "Description", "Category", "Amount", "Running total"];
  const fileStem = `Direct_Costs_${new Date().toISOString().slice(0, 10)}`;
  const csv = () => exportToCSV(fileStem, headers, exportRows());
  const pdf = () => exportToPDF("DIRECT COST STATEMENT", `Project: ${projectLabel} | ${period} | ${s.rows.length} entries | Total: ${inr(s.total)}`, headers, exportRows(), fileStem);

  const tab = (on: boolean) => `px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${on ? "bg-surface-dark text-white" : "text-ink-muted hover:bg-panel"}`;
  const field = "w-full bg-page px-3 py-2.5 rounded-xl border border-divider text-sm font-semibold text-ink outline-none focus:ring-2 focus:ring-primary";

  return (
    <div className="bg-surface rounded-2xl border shadow-sm overflow-hidden">
      <div className="p-4 md:p-6 border-b bg-panel/30 flex flex-wrap gap-3 justify-between items-center">
        <div>
          <h3 className="text-lg font-bold text-ink">Direct Costs</h3>
          <p className="text-xs text-ink-muted">Spend booked against the project, grouped by head.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setManage((m) => !m)} aria-pressed={manage} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-divider text-xs font-bold text-ink hover:bg-panel cursor-pointer">
            <FolderSimple className="w-4 h-4" /> Heads ({heads.length})
          </button>
          <button onClick={csv} disabled={!s.rows.length} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-divider text-xs font-bold text-ink hover:bg-panel disabled:opacity-50 cursor-pointer">
            <Download className="w-4 h-4" /> CSV
          </button>
          <button onClick={pdf} disabled={!s.rows.length} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-divider text-xs font-bold text-ink hover:bg-panel disabled:opacity-50 cursor-pointer">
            <FileText className="w-4 h-4" /> PDF
          </button>
          <button onClick={onAdd} className="flex items-center gap-2 bg-primary text-on-primary px-4 py-2 rounded-xl text-xs font-bold hover:bg-primary/90 cursor-pointer">
            <Plus className="w-4 h-4" /> Add Direct Cost
          </button>
        </div>
      </div>

      {manage && (
        <div className="p-4 md:p-6 border-b bg-page/60 space-y-3">
          <p className="text-xs text-ink-muted">Heads are this project's names for where direct costs go, like vendors for purchases. A head in use cannot be deleted; rename it instead.</p>
          <div className="flex gap-2 max-w-md">
            <input value={newHead} maxLength={60} onChange={(e) => setNewHead(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addHead()} placeholder="New head, e.g. Site expenses" aria-label="New head name" className={field} />
            <button onClick={addHead} disabled={!cleanHeadName(newHead)} className="px-4 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50 cursor-pointer">Add</button>
          </div>
          <ul className="divide-y divide-divider border border-divider rounded-xl bg-surface max-w-xl">
            {heads.length === 0 && <li className="p-3 text-xs text-ink-muted">No heads yet.</li>}
            {heads.map((h) => {
              const used = usage.find((t) => t.id === h.id)?.entries || 0;
              return (
                <li key={h.id} className="flex items-center gap-2 p-2.5">
                  {renaming?.id === h.id ? (
                    <>
                      <input autoFocus value={renaming.name} maxLength={60} onChange={(e) => setRenaming({ id: h.id, name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") rename(); if (e.key === "Escape") setRenaming(null); }} aria-label={`Rename ${h.name}`} className={field} />
                      <button onClick={rename} aria-label="Save name" className="p-2 rounded-lg hover:bg-panel cursor-pointer"><Check className="w-4 h-4" /></button>
                      <button onClick={() => setRenaming(null)} aria-label="Cancel" className="p-2 rounded-lg hover:bg-panel cursor-pointer"><X className="w-4 h-4" /></button>
                    </>
                  ) : (
                    <>
                      <span className="flex-1 text-sm font-semibold text-ink">{h.name}</span>
                      <span className="text-[11px] text-ink-muted">{used} {used === 1 ? "entry" : "entries"}</span>
                      <HintTooltip label="Rename head">
                        <button onClick={() => setRenaming({ id: h.id, name: h.name })} aria-label={`Rename ${h.name}`} className="p-1.5 rounded-lg text-ink-muted hover:text-primary hover:bg-primary/10 cursor-pointer"><Edit3 className="w-4 h-4" /></button>
                      </HintTooltip>
                      <HintTooltip label={used ? "In use: rename it instead" : "Delete head"}>
                        <button onClick={() => removeHead(h.id)} disabled={used > 0} aria-label={`Delete ${h.name}`} className="p-1.5 rounded-lg text-ink-muted hover:text-danger hover:bg-danger/8 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </HintTooltip>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="p-4 md:p-6 space-y-4">
        <div className="flex gap-1" role="tablist" aria-label="Direct cost view">
          <button role="tab" aria-selected={view === "statement"} onClick={() => setView("statement")} className={tab(view === "statement")}>Statement</button>
          <button role="tab" aria-selected={view === "heads"} onClick={() => setView("heads")} className={tab(view === "heads")}>By head</button>
        </div>
        <LedgerFilterBar
          value={filter}
          onChange={setFilter}
          parties={partyList}
          partyLabel="Head"
          kinds={kinds}
          kindLabel="Category"
          summary={
            <span>
              Showing {s.rows.length} of {s.count} entries · {period} · Total {inr(s.total)}
            </span>
          }
        />
      </div>

      {view === "heads" ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-panel border-y text-[10px] font-black uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="p-4">Head</th>
                <th className="p-4 text-right">Entries</th>
                <th className="p-4">Last entry</th>
                <th className="p-4 text-right">Total (₹)</th>
                <th className="p-4 w-40">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {totals.filter((t) => t.entries || !filter.parties.length).map((t) => {
                const key = t.id || t.name;
                const share = s.total ? (t.total / s.total) * 100 : 0;
                return (
                  <tr key={key} className="hover:bg-panel/50">
                    <td className="p-4">
                      <button
                        onClick={() => { setFilter({ ...filter, parties: [t.id || t.name] }); setView("statement"); }}
                        disabled={!t.entries}
                        className="font-semibold text-primary hover:underline disabled:text-ink-muted disabled:no-underline cursor-pointer"
                      >
                        {t.name}
                      </button>
                    </td>
                    <td className="p-4 text-right">{t.entries}</td>
                    <td className="p-4 text-ink-muted">{t.last ? dmy(t.last) : "—"}</td>
                    <td className="p-4 text-right font-bold text-ink">{t.total.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</td>
                    <td className="p-4">
                      <div className="h-1.5 rounded-full bg-divider overflow-hidden" aria-label={`${share.toFixed(0)}% of the total`}>
                        <div className="h-full bg-primary" style={{ width: `${share}%` }} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {s.rows.length > 0 && (
              <tfoot className="border-t bg-panel/40">
                <tr>
                  <td className="p-4 font-black text-ink">Total</td>
                  <td className="p-4 text-right font-bold">{s.rows.length}</td>
                  <td />
                  <td className="p-4 text-right font-black text-ink">{s.total.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-panel border-y text-[10px] font-black uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="p-4">Date</th>
                <th className="p-4">Head</th>
                <th className="p-4">Description</th>
                <th className="p-4">Category</th>
                <th className="p-4 text-right">Amount (₹)</th>
                <th className="p-4 text-right">Running total (₹)</th>
                <th className="p-4 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {s.rows.length === 0 ? (
                <EmptyState
                  colSpan={7}
                  icon={Receipt}
                  title={direct.length ? "No direct costs match these filters" : "No direct costs recorded yet"}
                  body={direct.length ? "Clear a filter or widen the dates." : "Costs booked against the project rather than a single task appear here."}
                />
              ) : (
                s.rows.map((r) => {
                  const entry = byId.get(r.id);
                  return (
                    <tr key={r.id} className="hover:bg-panel/50">
                      <td className="p-4 font-medium whitespace-nowrap">{dmy(r.date)}</td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${r.headId || r.headName !== NO_HEAD.name ? "bg-primary/8 text-primary" : "bg-divider text-ink-muted"}`}>{r.headName}</span>
                      </td>
                      <td className="p-4">{r.description || "-"}</td>
                      <td className="p-4 text-ink-muted">{CATEGORY_LABEL[r.category] || r.category}</td>
                      <td className="p-4 text-right font-bold text-ink">{r.amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                      <td className="p-4 text-right font-mono text-ink-muted">{r.running.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                      <td className="p-4">
                        {entry && (entry as any).fromDailyLog && (
                          <span className="text-[10px] font-bold text-ink-muted whitespace-nowrap">From daily log</span>
                        )}
                        {entry && !(entry as any).fromDailyLog && (
                          <div className="flex gap-2 justify-end">
                            <HintTooltip label="Edit record">
                              <button onClick={() => onEdit(entry)} aria-label="Edit" className="p-1 text-ink-muted hover:text-primary hover:bg-primary/10 rounded cursor-pointer"><Edit3 className="w-4 h-4" /></button>
                            </HintTooltip>
                            <HintTooltip label="Delete record">
                              <button onClick={() => onDelete(entry.id)} aria-label="Delete" className="p-1 text-ink-muted hover:text-danger hover:bg-danger/8 rounded cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                            </HintTooltip>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {s.rows.length > 0 && (
              <tfoot className="border-t bg-panel/40">
                <tr>
                  <td colSpan={4} className="p-4 font-black text-ink">Total ({s.rows.length} entries)</td>
                  <td className="p-4 text-right font-black text-ink">{s.total.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
};

export default DirectCostsLedger;
