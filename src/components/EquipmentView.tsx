import React, { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Truck, Plus, PencilSimpleLine as Edit3, Trash as Trash2, MagnifyingGlass as Search, X } from "@phosphor-icons/react";
import { addDoc, collection, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useAuthStore } from "../store";
import { useProjectData } from "../hooks/useProjectData";
import { getTenantPath, useProjectDailyLogsQuery } from "../hooks/useDailyLogs";
import { useCanSeeMoney } from "../lib/moneyAccess";
import { equipmentUsage } from "../lib/equipmentLine";
import { confirmDialog, toast } from "../lib/feedback";
import { DialogBehaviour } from "../lib/useDialog";
import { EmptyState } from "./EmptyState";
import { Tooltip } from "./Tooltip";
import type { EquipmentItem } from "../types";

const inr = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const dmy = (d: string) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
const num = (n: number) => (Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 1 });

type Draft = { id?: string; name: string; ownership: EquipmentItem["ownership"]; hourly: string; daily: string };
const EMPTY: Draft = { name: "", ownership: "Owned", hourly: "", daily: "" };

/**
 * The project's equipment list: every machine the daily logs pick from, with
 * its ownership and rates, and how much it has been used. Add, edit and
 * delete here; the daily log's "+ New equipment" adds to the same list.
 * Rates are money, so roles that do not see money see the list without them.
 */
export const EquipmentView: React.FC<{ projectId: string }> = ({ projectId }) => {
  const user = useAuthStore((s) => s.user);
  const seeMoney = useCanSeeMoney();
  const canManage = ["Owner", "Admin", "Project Manager", "Project Director"].includes(String(user?.role || ""));
  const queryClient = useQueryClient();
  const { data: items = [], isLoading } = useProjectData<EquipmentItem>(projectId, "equipment");
  const { data: dailyLogs } = useProjectDailyLogsQuery(projectId);
  const usage = useMemo(() => equipmentUsage(dailyLogs as any), [dailyLogs]);

  const [search, setSearch] = useState("");
  const [ownership, setOwnership] = useState<"all" | "Owned" | "Rented">("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...items]
      .filter((e) => (ownership === "all" || e.ownership === ownership) && (!q || e.name.toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [items, search, ownership]);
  const totalCost = rows.reduce((s, e) => s + (usage.get(e.id)?.cost || 0), 0);

  const path = getTenantPath(user, projectId, "equipment");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["projectData", projectId, "equipment"] });

  const save = async () => {
    if (!draft || !path) return;
    const name = draft.name.trim();
    if (!name) { toast.error("Enter the equipment's name."); return; }
    const clash = items.find((e) => e.id !== draft.id && e.name.trim().toLowerCase() === name.toLowerCase());
    if (clash) { toast.error(`"${clash.name}" is already on the list.`); return; }
    const hourly = parseFloat(draft.hourly);
    const daily = parseFloat(draft.daily);
    // A blank rate is removed (null), so an item can exist before its cost is known.
    const rates = seeMoney
      ? { hourlyRate: Number.isFinite(hourly) && hourly >= 0 ? hourly : null, dailyRate: Number.isFinite(daily) && daily >= 0 ? daily : null }
      : {};
    setSaving(true);
    try {
      if (draft.id) {
        await updateDoc(doc(db, path, draft.id), { name, ownership: draft.ownership, ...rates } as any);
        toast.success(`${name} updated.`);
      } else {
        const clean = Object.fromEntries(Object.entries(rates).filter(([, v]) => v !== null));
        await addDoc(collection(db, path), { name, ownership: draft.ownership, ...clean, createdAt: new Date().toISOString() });
        toast.success(`${name} added to the equipment list.`);
      }
      setDraft(null);
      refresh();
    } catch (e) {
      console.error("Saving equipment failed", e);
      toast.error("Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (e: EquipmentItem) => {
    if (!path) return;
    const used = usage.get(e.id)?.logs || 0;
    const ok = await confirmDialog({
      title: `Delete ${e.name}?`,
      body: used
        ? `It is on ${used} daily log${used === 1 ? "" : "s"}. Those logs keep its name and the cost recorded on them, but it can no longer be picked in new logs.`
        : "It is not on any daily log. It will no longer be offered in daily logs.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteDoc(doc(db, path, e.id));
      toast.success(`${e.name} deleted.`);
      refresh();
    } catch (err) {
      console.error("Deleting equipment failed", err);
      toast.error("Couldn't delete. Please try again.");
    }
  };

  const usedText = (id: string) => {
    const u = usage.get(id);
    if (!u) return "Not used yet";
    const parts = [u.hours ? `${num(u.hours)} h` : "", u.days ? `${num(u.days)} d` : "", u.lumpSums ? `${u.lumpSums} lump sum${u.lumpSums === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ");
    return `${parts} (${u.logs} log${u.logs === 1 ? "" : "s"})`;
  };

  const edit = (e: EquipmentItem) =>
    setDraft({ id: e.id, name: e.name, ownership: e.ownership, hourly: e.hourlyRate != null ? String(e.hourlyRate) : "", daily: e.dailyRate != null ? String(e.dailyRate) : "" });

  const input = "w-full mt-1 bg-panel border border-divider focus:border-primary rounded-xl p-3 outline-none text-sm font-bold tabular-nums";

  return (
    <div className="space-y-6">
      <div className="bg-surface border border-divider rounded-2xl p-5 md:p-8 flex flex-col md:flex-row md:items-center gap-4 justify-between shadow-sm">
        <div>
          <h2 className="text-2xl md:text-3xl font-black tracking-tight text-ink">Equipment</h2>
          <p className="text-sm text-ink-muted font-medium mt-1">
            The machines your daily logs pick from: owned or rented, their hourly and daily rates, and how much each has been used.
          </p>
        </div>
        <button
          onClick={() => setDraft({ ...EMPTY })}
          className="shrink-0 inline-flex items-center justify-center gap-2 bg-primary text-on-primary px-5 py-3 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-primary-deep transition-colors"
        >
          <Plus className="w-4 h-4" weight="bold" /> Add equipment
        </button>
      </div>

      <div className="bg-surface border border-divider rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 flex flex-col sm:flex-row gap-3 sm:items-center border-b border-divider">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search equipment…"
              aria-label="Search equipment"
              className="w-full pl-9 pr-3 py-2.5 bg-panel rounded-xl outline-none text-sm font-semibold border border-transparent focus:border-primary"
            />
          </div>
          <div className="flex bg-panel p-1 rounded-xl border border-divider" role="tablist" aria-label="Ownership">
            {(["all", "Owned", "Rented"] as const).map((o) => (
              <button
                key={o}
                role="tab"
                aria-selected={ownership === o}
                onClick={() => setOwnership(o)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${ownership === o ? "bg-surface shadow-sm text-primary" : "text-ink-muted hover:text-ink"}`}
              >
                {o === "all" ? "All" : o}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <p className="p-8 text-sm text-ink-muted">Loading…</p>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No equipment yet"
            body="Add the machines used on this project, such as an excavator, a mixer or a pump, with their rates. Daily logs then pick from this list."
            action={{ label: "Add equipment", onClick: () => setDraft({ ...EMPTY }) }}
          />
        ) : rows.length === 0 ? (
          <EmptyState variant="filtered" icon={Search} title="Nothing matches" body="Clear the search or pick All." action={{ label: "Show all", onClick: () => { setSearch(""); setOwnership("all"); } }} />
        ) : (
          <>
          {/* Below 1280 px: one card per item, so nothing is squeezed or runs off the edge. */}
          <ul className="xl:hidden divide-y divide-divider">
            {rows.map((e) => {
              const u = usage.get(e.id);
              return (
                <li key={e.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-ink break-words">{e.name}</p>
                      <span className={`inline-block mt-1 px-2 py-0.5 rounded text-xs font-semibold ${e.ownership === "Rented" ? "bg-warning/12 text-ink" : "bg-primary/8 text-primary"}`}>{e.ownership}</span>
                    </div>
                    {canManage && (
                      <div className="flex gap-1 shrink-0">
                        <button onClick={() => edit(e)} aria-label={`Edit ${e.name}`} className="p-2 text-ink-muted hover:text-primary hover:bg-primary/10 rounded"><Edit3 className="w-4 h-4" /></button>
                        <button onClick={() => remove(e)} aria-label={`Delete ${e.name}`} className="p-2 text-ink-muted hover:text-danger hover:bg-danger/8 rounded"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    )}
                  </div>
                  {seeMoney && (
                    <p className="text-xs text-ink-muted tabular-nums">
                      {e.hourlyRate != null ? `${inr(e.hourlyRate)} / hour` : "No hourly rate"} · {e.dailyRate != null ? `${inr(e.dailyRate)} / day` : "No daily rate"}
                    </p>
                  )}
                  <p className="text-xs text-ink-muted">
                    {usedText(e.id)}{u?.lastUsed ? ` · last ${dmy(u.lastUsed)}` : ""}
                    {seeMoney && u ? <span className="font-bold text-ink"> · {inr(u.cost)}</span> : null}
                  </p>
                </li>
              );
            })}
            {seeMoney && (
              <li className="p-4 flex justify-between bg-panel font-black text-ink text-sm">
                <span>Total ({rows.length} shown)</span><span>{inr(totalCost)}</span>
              </li>
            )}
          </ul>
          <div className="hidden xl:block overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="bg-panel border-b border-divider text-[10px] font-black uppercase tracking-wider text-ink-muted whitespace-nowrap">
                  <th className="p-4">Equipment</th>
                  <th className="p-4">Owned / rented</th>
                  {seeMoney && <th className="p-4 text-right">₹ / hour</th>}
                  {seeMoney && <th className="p-4 text-right">₹ / day</th>}
                  <th className="p-4">Used</th>
                  {seeMoney && <th className="p-4 text-right">Cost so far</th>}
                  <th className="p-4">Last used</th>
                  <th className="p-4 w-20"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {rows.map((e) => {
                  const u = usage.get(e.id);
                  return (
                    <tr key={e.id} className="hover:bg-panel/50">
                      <td className="p-4 font-bold text-ink min-w-[14rem]">{e.name}</td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${e.ownership === "Rented" ? "bg-warning/12 text-ink" : "bg-primary/8 text-primary"}`}>{e.ownership}</span>
                      </td>
                      {seeMoney && <td className="p-4 text-right tabular-nums">{e.hourlyRate != null ? inr(e.hourlyRate) : <span className="text-ink-muted">—</span>}</td>}
                      {seeMoney && <td className="p-4 text-right tabular-nums">{e.dailyRate != null ? inr(e.dailyRate) : <span className="text-ink-muted">—</span>}</td>}
                      <td className="p-4 text-ink-muted whitespace-nowrap">{usedText(e.id)}</td>
                      {seeMoney && <td className="p-4 text-right font-bold whitespace-nowrap tabular-nums">{u ? inr(u.cost) : ""}</td>}
                      <td className="p-4 whitespace-nowrap text-ink-muted">{u?.lastUsed ? dmy(u.lastUsed) : ""}</td>
                      <td className="p-4">
                        {canManage && (
                          <div className="flex gap-1 justify-end">
                            <Tooltip label="Edit equipment">
                              <button onClick={() => edit(e)} aria-label={`Edit ${e.name}`} className="p-1.5 text-ink-muted hover:text-primary hover:bg-primary/10 rounded"><Edit3 className="w-4 h-4" /></button>
                            </Tooltip>
                            <Tooltip label="Delete equipment">
                              <button onClick={() => remove(e)} aria-label={`Delete ${e.name}`} className="p-1.5 text-ink-muted hover:text-danger hover:bg-danger/8 rounded"><Trash2 className="w-4 h-4" /></button>
                            </Tooltip>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {seeMoney && (
                <tfoot>
                  <tr className="bg-panel border-t-2 border-divider">
                    <td className="p-4 font-black text-ink" colSpan={5}>Total ({rows.length} item{rows.length === 1 ? "" : "s"} shown)</td>
                    <td className="p-4 text-right font-black text-ink">{inr(totalCost)}</td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          </>
        )}
      </div>

      {draft && (
        <div className="fixed inset-0 bg-surface-dark/80 backdrop-blur-md z-[110] flex items-center justify-center p-4">
          <div className="bg-surface rounded-[28px] p-6 md:p-8 max-w-md w-full max-h-[90vh] overflow-y-auto">
            <DialogBehaviour onClose={() => setDraft(null)} />
            <div className="flex justify-between items-start mb-5">
              <h3 className="text-xl font-black text-ink">{draft.id ? "Edit equipment" : "Add equipment"}</h3>
              <button aria-label="Close" onClick={() => setDraft(null)} className="p-1.5 rounded-full hover:bg-panel"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <label className="block">
                <span className="text-[10px] font-black uppercase tracking-widest text-ink-muted ml-1">Name</span>
                <input autoFocus className={input} placeholder="e.g. Excavator (JCB)" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </label>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-ink-muted ml-1">Owned or rented</span>
                <div className="flex gap-2 mt-1">
                  {(["Owned", "Rented"] as const).map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setDraft({ ...draft, ownership: o })}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest border ${draft.ownership === o ? "bg-surface-dark text-white border-surface-dark" : "border-divider text-ink-muted hover:text-ink"}`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              </div>
              {seeMoney && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-[10px] font-black uppercase tracking-widest text-ink-muted ml-1">₹ / hour (optional)</span>
                    <input type="number" min="0" className={input} value={draft.hourly} onChange={(e) => setDraft({ ...draft, hourly: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-black uppercase tracking-widest text-ink-muted ml-1">₹ / day (optional)</span>
                    <input type="number" min="0" className={input} value={draft.daily} onChange={(e) => setDraft({ ...draft, daily: e.target.value })} />
                  </label>
                </div>
              )}
              {seeMoney && draft.id && (usage.get(draft.id)?.logs || 0) > 0 && (
                <p className="text-xs font-semibold bg-warning/10 border border-warning/25 rounded-xl px-3 py-2">
                  A new rate also changes the cost of hours and days already logged with it. Lump sums keep the amount entered on the day.
                </p>
              )}
              <p className="text-[11px] text-ink-muted">Both rates are optional. If you pay a different amount each time, leave them blank and enter that day's amount in the daily log as a lump sum.</p>
              <button
                onClick={save}
                disabled={saving}
                className="w-full bg-surface-dark text-white py-3.5 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-surface-dark/80 disabled:opacity-50"
              >
                {saving ? "Saving…" : draft.id ? "Save changes" : "Add to list"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EquipmentView;
