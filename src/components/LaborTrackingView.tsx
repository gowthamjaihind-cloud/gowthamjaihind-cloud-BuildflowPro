import { equipmentForContractors } from "../lib/equipmentLine";
import { wageRate, isLumpSum, isVariableLumpSum, labourLineWages, marginPctOf, contractorBill, LUMP_SUM_UNIT } from "../lib/labourCost";
import { atCostAmount, billRecord, kindAmount, reconcile, vendorStatement, type Adjustment, type Reentry } from "../lib/raReconcile";
import { RAVendorStatement } from "./RAVendorStatement";
import React, { useState, useEffect, useMemo } from "react";
import { useProjectLabel } from "../hooks/useProjectLabel";
import {
  db,
  collection,
  onSnapshot,
  query,
  addDoc,
  updateDoc,
  doc,
  deleteDoc,
  handleFirestoreError,
  OperationType,
  runTransaction,
  where,
  orderBy,
  getDoc,
} from "../firebase";
import { exportToCSV, exportToPDF } from "../utils/exportUtils";
import { useTranslation } from "../i18n";
import {
  Vendor,
  LaborRateCard,
  DailyLogEntry,
  LaborLogLineItem,
  DailyLaborLog,
  Task,
  VendorLedgerEntry,
  RABill,
} from "../types";
import {
  Users,
  Plus,
  MagnifyingGlass as Search,
  CurrencyInr as IndianRupee,
  Trash as Trash2,
  PencilSimple as Edit2,
  X,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
  ClockCounterClockwise as History,
  CheckCircle as CheckCircle2,
  WarningCircle as AlertCircle,
  Calendar,
  Briefcase,
  CaretRight as ChevronRight,
  Funnel as Filter,
  DownloadSimple as Download,
  FloppyDisk as Save,
  Calculator,
  ArrowsDownUp as ArrowUpDown,
  CaretUp as ChevronUp,
  CaretDown as ChevronDown,
  ArrowsLeftRight,
} from "@phosphor-icons/react";
import { motion, AnimatePresence } from "motion/react";

import { useProjectData } from "../hooks/useProjectData";
import { useTaskStore, useAuthStore } from "../store";
import { useQueryClient } from "@tanstack/react-query";
import { useTasksQuery, useProjectDataQuery } from "../hooks/queries";
import { useProjectDailyLogsQuery } from "../hooks/useDailyLogs";
import { useBreakpoint } from "../hooks/useBreakpoint";
import { toast } from "../lib/feedback";
import { Tooltip } from "./Tooltip";
import { EmptyState } from "./EmptyState";
import { DialogBehaviour } from "../lib/useDialog";

interface LaborTrackingViewProps {
  projectId: string;
}

type Tab = "rates" | "billing";

export const LaborTrackingView: React.FC<LaborTrackingViewProps> = ({
  projectId,
}) => {
  const { t } = useTranslation();
  const projectLabel = useProjectLabel(projectId);
  const { user } = useAuthStore();
  const basePath = user?.currentOrgId ? `organizations/${user.currentOrgId}/projects/${projectId}` : `projects/${projectId}`;
  const isAdminOrOwner = user?.role === "Admin" || user?.role === "Owner";

  const [activeTab, setActiveTab] = useState<Tab>("rates");
  const queryClient = useQueryClient();
  const breakpoint = useBreakpoint();

  const { data: tasks = [] } = useTasksQuery(projectId);

  const { data: allVendors } = useProjectData<Vendor>(projectId, "suppliers");
  const vendors = allVendors.filter((v) => ["Labor", "Both"].includes(v.type));
  const { data: rateCards } = useProjectData<LaborRateCard>(
    projectId,
    "labor_rate_cards",
  );
  const { data: raBills } = useProjectData<RABill>(
    projectId,
    "ra_bills",
    "billDate",
    "desc",
  );
  const { data: ledger } = useProjectData<VendorLedgerEntry>(
    projectId,
    "ledger",
  );

  const { data: dailyLogs } = useProjectDailyLogsQuery(projectId);
  const { data: legacyLaborLogs } = useProjectDataQuery<DailyLaborLog>(
    projectId,
    "labor_logs",
    "date",
    "desc"
  );

  const laborLogs = useMemo(() => {
    if (!dailyLogs || !rateCards || !tasks || !vendors) return [];
    const logs: DailyLaborLog[] = legacyLaborLogs ? [...legacyLaborLogs] : [];
    
    dailyLogs.forEach((dailyLog) => {
      const vendorItems: Record<string, LaborLogLineItem[]> = {};
      
      dailyLog.labour?.forEach((labourItem) => {
        const rateCard = rateCards.find(r => r.id === labourItem.roleId);
        if (rateCard) {
          if (!vendorItems[rateCard.vendorId]) {
            vendorItems[rateCard.vendorId] = [];
          }
          vendorItems[rateCard.vendorId].push({
            taskId: dailyLog.taskId,
            taskName: tasks.find(t => t.id === dailyLog.taskId)?.name || "Unknown Task",
            role: rateCard.role,
            headcount: labourItem.headcount,
            shifts: 1, 
            // A variable lump sum: the amount entered that day (lib/labourCost.ts).
            rate: isVariableLumpSum(rateCard) ? labourLineWages(0, rateCard, (labourItem as any).amount) : wageRate(rateCard),
            cost: labourLineWages(labourItem.headcount, rateCard, (labourItem as any).amount),
            // Equipment hired from the contractor: billed without their margin.
            ...(rateCard.noMargin ? { noMargin: true } : {}),
          });
        }
      });

      // Equipment in the log charged to a contractor goes on their RA bill,
      // at cost unless the line asked for their margin (lib/equipmentLine.ts).
      for (const [vendorId, eqs] of equipmentForContractors(dailyLog as any)) {
        if (!vendorItems[vendorId]) vendorItems[vendorId] = [];
        for (const e of eqs) {
          vendorItems[vendorId].push({
            taskId: dailyLog.taskId,
            taskName: tasks.find(t => t.id === dailyLog.taskId)?.name || "Unknown Task",
            role: `${e.name} (equipment)`,
            headcount: 0,
            shifts: 1,
            rate: e.cost,
            cost: e.cost,
            ...(e.noMargin ? { noMargin: true } : {}),
          });
        }
      }

      Object.entries(vendorItems).forEach(([vendorId, items]) => {
        const vendor = vendors.find(v => v.id === vendorId);
        const totalCost = items.reduce((sum, i) => sum + i.cost, 0);
        logs.push({
          id: `${dailyLog.id}_${vendorId}`, 
          projectId,
          vendorId,
          vendorName: vendor?.name || "Unknown",
          date: dailyLog.workDate, 
          totalCost,
          status: "Approved", 
          items,
        });
      });
    });
    
    return logs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [dailyLogs, rateCards, tasks, vendors]);

  // RA bill period: only unbilled work dated inside it goes on the bills ("" = open-ended).
  const [raFrom, setRaFrom] = useState("");
  const [raTo, setRaTo] = useState("");
  const dayOf = (v: any): string =>
    typeof v === "string" ? v.slice(0, 10) : typeof v?.seconds === "number" ? new Date(v.seconds * 1000).toISOString().slice(0, 10) : "";
  const inRaPeriod = (v: any) => {
    const d = dayOf(v);
    if (!raFrom && !raTo) return true;
    if (!d) return false;
    return (!raFrom || d >= raFrom) && (!raTo || d <= raTo);
  };

  // Modals
  const [isAddingRate, setIsAddingRate] = useState(false);
  const [isDeletingRate, setIsDeletingRate] = useState<string | null>(null);
  // Moving a rate card (e.g. a JCB hired from one contractor) to another
  // contractor: its daily-log lines then go on that contractor's RA bill.
  const [transferRate, setTransferRate] = useState<{ card: LaborRateCard; to: string; noMargin: boolean } | null>(null);
  const [editingRateId, setEditingRateId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [expandedVendorId, setExpandedVendorId] = useState<string | null>(null);

  // Form States
  const [newRate, setNewRate] = useState<Partial<LaborRateCard>>({
    vendorId: "",
    role: "",
    rate: 0,
    unit: "Shift",
  });

  // Editing an older fixed lump sum (saved with its own amount): only a card
  // that is one, and only until it is switched to "amount varies".
  const editingCard = editingRateId ? rateCards.find((r) => r.id === editingRateId) : undefined;
  const editingFixedLump = !!editingCard && isLumpSum(editingCard) && !isVariableLumpSum(editingCard);
  const fixedLumpEdit = editingFixedLump && newRate.unit === LUMP_SUM_UNIT && (newRate as any).variable !== true;
  // A fixed lump sum already on a certified RA bill keeps its amount.
  const editingLumpBilled = !!editingRateId && raBills.some((b) => (b.lumpSumIds || []).includes(editingRateId));

  /**
   * Daily logs (per contractor) already on a certified RA bill that use this
   * rate card. Moving it still works: the reconciliation (lib/raReconcile.ts)
   * takes the amount off the old contractor's next bill and the new one bills it.
   */
  const billedUsesOf = (card: LaborRateCard) => {
    const billed = new Set(raBills.filter((b) => b.vendorId === card.vendorId).flatMap((b) => [...(b.logIds || []), ...Object.keys((b as any).logAmounts || {})]));
    return (dailyLogs || []).filter((dl) => dl.labour?.some((l) => l.roleId === card.id) && billed.has(`${dl.id}_${card.vendorId}`)).length;
  };

  const handleTransferRate = async () => {
    if (!transferRate || !isAdminOrOwner || !transferRate.to || transferRate.to === transferRate.card.vendorId) return;
    const path = `${basePath}/labor_rate_cards`;
    const to = vendors.find((v) => v.id === transferRate.to);
    setIsProcessing(true);
    try {
      await updateDoc(doc(db, path, transferRate.card.id), {
        vendorId: transferRate.to,
        noMargin: transferRate.noMargin ? true : null,
        transferredFrom: transferRate.card.vendorId,
        transferredAt: new Date().toISOString(),
      } as any);
      toast.success(`${transferRate.card.role} moved to ${to?.name || "the contractor"}. It goes on their RA bill${transferRate.noMargin ? " at cost" : ""}.`);
      setTransferRate(null);
      queryClient.invalidateQueries({ queryKey: ["projectData", projectId] });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddRate = async (e: React.FormEvent) => {
    e.preventDefault();
    const path = `${basePath}/labor_rate_cards`;
    // A new lump sum is variable: its amount is entered in each daily log
    // (lib/labourCost.ts). An older fixed one being edited keeps its amount.
    const variableLump = newRate.unit === LUMP_SUM_UNIT && (!editingFixedLump || (newRate as any).variable === true);
    if (!variableLump && !(Number(newRate.rate) > 0)) {
      toast.error("Enter a rate above zero.");
      return;
    }
    const card = variableLump
      ? { ...newRate, variable: true, rate: 0, date: null }
      : newRate.unit === LUMP_SUM_UNIT ? { ...newRate } : { ...newRate, variable: null };
    // Billed at cost (no contractor margin): equipment hire. null clears it on an edit.
    (card as any).noMargin = newRate.noMargin ? true : null;
    try {
      if (editingRateId) {
        await updateDoc(doc(db, path, editingRateId), card as any);
      } else {
        await addDoc(collection(db, path), { ...card, projectId });
      }
      setIsAddingRate(false);
      setEditingRateId(null);
      setNewRate({ vendorId: "", role: "", rate: 0, unit: "Shift" });
      queryClient.invalidateQueries({ queryKey: ["projectData", projectId] });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  /** A contractor's margin on their bill (their profit), e.g. 10%. Added to their labour cost and RA bills. */
  const saveMargin = async (vendorId: string, text: string) => {
    const pct = Math.max(0, Math.min(100, parseFloat(text) || 0));
    if (pct === marginPctOf(vendorId, allVendors)) return;
    try {
      await updateDoc(doc(db, `${basePath}/suppliers`, vendorId), { contractorMarginPct: pct });
      queryClient.invalidateQueries({ queryKey: ["projectData", projectId] });
      toast.success(pct ? `Contractor margin set to ${pct}%.` : "Contractor margin removed.");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${basePath}/suppliers/${vendorId}`);
    }
  };

  const handleDeleteRABill = async (billId: string) => {
    if (!billId || isProcessing) return;
    setIsProcessing(true);
    
    try {
      const billToDel = raBills.find((b) => b.id === billId);
      if (!billToDel) throw new Error("Bill not found");
      
      const ledgerEntry = ledger.find((e) => e.referenceId === billId && e.referenceType === "LABOR_DEPLOYMENT");
      
      await runTransaction(db, async (transaction) => {
        const vendorRef = doc(db, `${basePath}/suppliers/${billToDel.vendorId}`);
        const vendorDoc = await transaction.get(vendorRef);
        if (vendorDoc.exists()) {
          transaction.update(vendorRef, {
            outstandingBalance: (vendorDoc.data().outstandingBalance || 0) - billToDel.netAmount,
          });
        }
        
        if (ledgerEntry) {
          transaction.delete(doc(db, `${basePath}/ledger/${ledgerEntry.id}`));
        }
        transaction.delete(doc(db, `${basePath}/ra_bills/${billId}`));
      });
      
      queryClient.invalidateQueries({ queryKey: ["projectData", projectId] });
    } catch (error) {
      console.error("Delete RA Bill Failed:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteRate = async (rateId: string) => {
    if (!rateId || isProcessing) return;
    setIsProcessing(true);
    const path = `${basePath}/labor_rate_cards/${rateId}`;
    try {
      await deleteDoc(
        doc(db, `${basePath}/labor_rate_cards`, rateId),
      );
      setIsDeletingRate(null);
      queryClient.invalidateQueries({ queryKey: ["projectData", projectId] });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGenerateRABill = async (
    vendor: Vendor,
    gross: number,
    net: number,
    logIds: string[],
    isChangeOrder: boolean = false,
    extra: {
      lumpSumIds?: string[]; marginPct?: number; marginAmount?: number; atCostAmount?: number; periodFrom?: string; periodTo?: string;
      logAmounts?: Record<string, number>; workKeys?: string[]; adjustments?: Adjustment[]; adjustmentAmount?: number;
    } = {},
  ) => {
    if (!isAdminOrOwner) return;
    if (isProcessing) return;
    setIsProcessing(true);

    try {
      const billNumber = `RA-${isChangeOrder ? "CO-" : ""}${vendor.name.substring(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`;
      
      await runTransaction(db, async (transaction) => {
        const vendorRef = doc(db, `${basePath}/suppliers/${vendor.id}`);
        console.log("Checking vendorRef:", vendorRef.path, vendor);
        const vendorDoc = await transaction.get(vendorRef);
        if (!vendorDoc.exists()) { console.error("Vendor not found at path:", vendorRef.path); return; }
        
        const billRef = doc(collection(db, `${basePath}/ra_bills`));
        const ledgerRef = doc(collection(db, `${basePath}/ledger`));
        
        const billData = {
          projectId,
          vendorId: vendor.id,
          vendorName: vendor.name,
          billDate: new Date().toISOString().split("T")[0],
          createdAt: new Date().toISOString(),
          billNumber,
          grossAmount: gross,
          // The contractor's margin is added, not deducted (lib/labourCost.ts).
          deductions: Math.max(0, gross + (extra.marginAmount || 0) - net),
          netAmount: net,
          status: "Certified",
          logIds: logIds,
          isChangeOrder,
          lumpSumIds: extra.lumpSumIds || [],
          marginPct: extra.marginPct || 0,
          marginAmount: extra.marginAmount || 0,
          // Equipment hire on this bill, billed at cost (no margin).
          atCostAmount: extra.atCostAmount || 0,
          // The period the bill covers: the chosen range, else the dates of the work on it.
          periodFrom: extra.periodFrom || "",
          periodTo: extra.periodTo || "",
          // What each log was billed at and the work it covered, so a later
          // edit or delete is settled on the next bill, and a re-entered day
          // is not billed twice (lib/raReconcile.ts).
          logAmounts: extra.logAmounts || {},
          workKeys: extra.workKeys || [],
          adjustmentAmount: extra.adjustmentAmount || 0,
          adjustments: (extra.adjustments || []).map((a) => ({ logId: a.logId, billNumber: a.billNumber, diff: a.diff, deleted: a.deleted })),
        };

        transaction.set(billRef, billData);

        // A bill that only gives back money (work removed after an earlier
        // bill) is a debit to the contractor's account, not a negative credit.
        transaction.set(ledgerRef, {
          projectId,
          vendorId: vendor.id,
          date: new Date().toISOString(),
          type: net >= 0 ? "CREDIT" : "DEBIT",
          amount: Math.abs(net),
          referenceType: "LABOR_DEPLOYMENT",
          referenceId: billRef.id,
          description: `RA Bill - ${billNumber}${isChangeOrder ? " (Change Order)" : ""}${extra.adjustmentAmount ? ` incl. adjustment ₹${Math.round(extra.adjustmentAmount).toLocaleString("en-IN")} to earlier bills` : ""}`,
          isChangeOrder,
        });
        
        transaction.update(vendorRef, {
          outstandingBalance: (vendorDoc.data().outstandingBalance || 0) + net,
        });
      });
      
      queryClient.invalidateQueries({ queryKey: ["projectData", projectId] });
      console.log("RA Bill generated", billNumber);
      toast.success(`RA Bill ${billNumber} generated successfully!`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${basePath}/ra_bills`);
    } finally {
      setIsProcessing(false);
    }
  };

  // --- Render Helpers ---

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filters, setFilters] = useState({
    date: "",
    vendor: "",
    task: "",
    role: "",
  });
  const [sortField, setSortField] = useState<
    "date" | "vendorName" | "totalCost"
  >("date");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  const filteredAndSortedLogs = laborLogs
    .filter((log) => {
      const matchDate = !filters.date || log.date === filters.date;
      const matchVendor = !filters.vendor || log.vendorName === filters.vendor;

      const matchesSubItems = log.items.some((item) => {
        const matchTask = !filters.task || item.taskName === filters.task;
        const matchRole = !filters.role || item.role === filters.role;
        return matchTask && matchRole;
      });

      return (
        matchDate && (filters.vendor ? matchVendor : true) && matchesSubItems
      );
    })
    .sort((a, b) => {
      let aValue: any = a[sortField];
      let bValue: any = b[sortField];

      if (sortField === "date") {
        aValue = new Date(a.date).getTime();
        bValue = new Date(b.date).getTime();
      }

      if (aValue < bValue) return sortDirection === "asc" ? -1 : 1;
      if (aValue > bValue) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

  const handleSort = (field: "date" | "vendorName" | "totalCost") => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  const SortIcon = ({ field }: { field: string }) => {
    if (sortField !== field)
      return <ArrowUpDown className="w-3 h-3 opacity-20" />;
    return sortDirection === "asc" ? (
      <ChevronUp className="w-3 h-3 text-primary" />
    ) : (
      <ChevronDown className="w-3 h-3 text-primary" />
    );
  };

  const renderRates = () => {
    const ratesByVendor = vendors.map((vendor) => ({
      vendor,
      rates: rateCards.filter((r) => r.vendorId === vendor.id),
    }));

    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 bg-panel p-6 md:p-8 rounded-[24px] md:rounded-[32px] border border-divider shadow-sm">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-ink tracking-tight leading-none mb-2">
              {t("views.laborMatrix")}
            </h2>
            <p className="text-ink-muted font-bold text-xs md:text-sm tracking-tight uppercase tracking-[0.1em]">
              {t("labor.subtitle")}
            </p>
          </div>
          <button
            onClick={() => {
              setNewRate({ vendorId: "", role: "", rate: 0, unit: "Shift" });
              setIsAddingRate(true);
            }}
            className="w-full sm:w-auto bg-primary text-on-primary px-8 py-4 rounded-2xl font-black uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:bg-primary-deep apple-transition shadow-lg shadow-primary/10 text-[10px]"
          >
            <Plus className="w-4 h-4" /> Global Rate Entry
          </button>
        </div>

        <div className="space-y-4">
          {ratesByVendor.map(({ vendor, rates }) => {
            const isExpanded = expandedVendorId === vendor.id;
            return (
              <div
                key={vendor.id}
                className="bg-surface rounded-2xl border border-divider hover:border-amber-500/20 transition-all overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.01)]"
              >
                {/* Vendor Header Row */}
                <div
                  onClick={() => setExpandedVendorId(isExpanded ? null : vendor.id)}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-4 md:p-5 gap-4 cursor-pointer select-none hover:bg-panel/20 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-surface-dark text-white rounded-xl flex items-center justify-center font-black text-base shadow-sm">
                      {vendor.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="text-base md:text-lg font-black text-ink tracking-tight leading-none mb-1.5">
                        {vendor.name}
                      </h3>
                      <div className="flex items-center gap-2">
                        <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest">
                          {rates.length} Labour Classification{rates.length !== 1 ? "s" : ""}
                        </p>
                        <div className="w-1 h-1 rounded-full bg-divider" />
                        <p className="text-[10px] font-bold text-primary uppercase tracking-widest">
                          ID: {vendor.id.slice(0, 8)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
                    <label onClick={(e) => e.stopPropagation()} className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-ink-muted"
                      title="The contractor's profit on their bill, added to their labour cost and RA bills">
                      Margin
                      <input
                        key={`${vendor.id}-${marginPctOf(vendor.id, allVendors)}`}
                        type="number" min="0" max="100" step="0.5"
                        defaultValue={marginPctOf(vendor.id, allVendors) || ""}
                        placeholder="0"
                        disabled={!isAdminOrOwner}
                        onBlur={(e) => saveMargin(vendor.id, e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                        aria-label={`Contractor margin % for ${vendor.name}`}
                        className="w-14 px-2 py-1.5 rounded-lg bg-panel border border-divider text-xs font-mono text-ink text-right disabled:opacity-60"
                      />
                      %
                    </label>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setNewRate({
                          vendorId: vendor.id,
                          role: "",
                          rate: 0,
                          unit: "Shift",
                        });
                        setIsAddingRate(true);
                      }}
                      className="bg-panel text-ink px-4 py-2 rounded-lg hover:bg-surface-dark hover:text-white apple-transition shadow-sm flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-[0.15em] border border-divider"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Rate
                    </button>
                    <div className={`p-1.5 text-ink-muted rounded-lg bg-panel/40 border border-divider/40 transition-transform duration-250 ${isExpanded ? "rotate-180 text-primary" : ""}`}>
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                {/* Rates list (Expanded view with minimal cards) */}
                {isExpanded && (
                  <div className="px-4 pb-5 pt-3 border-t border-divider/40 bg-panel/30">
                    {rates.length === 0 ? (
                      <div className="py-12 text-center bg-surface/50 border border-dashed border-divider/60 rounded-xl">
                        <div className="w-12 h-12 bg-panel rounded-xl flex items-center justify-center mx-auto mb-3">
                          <Briefcase className="w-5 h-5 text-ink-muted" />
                        </div>
                        <p className="text-[10px] font-bold text-ink-muted uppercase tracking-[0.2em]">
                          No active rate cards for this entity
                        </p>
                        <button
                          onClick={() => {
                            setNewRate({
                              vendorId: vendor.id,
                              role: "",
                              rate: 0,
                              unit: "Shift",
                            });
                            setIsAddingRate(true);
                          }}
                          className="mt-3 text-primary text-[10px] font-black uppercase tracking-widest hover:underline"
                        >
                          Initialize Rate Sheet
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {rates.map((rate) => (
                          <div
                            key={rate.id}
                            className="bg-surface p-3.5 rounded-xl border border-divider/60 hover:border-amber-500/30 transition-all flex flex-col justify-between group relative overflow-hidden shadow-sm"
                          >
                            <div className="flex justify-between items-start gap-2 mb-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="bg-panel p-1.5 rounded-lg text-primary shrink-0">
                                  <Users className="w-3.5 h-3.5" />
                                </div>
                                <Tooltip label={rate.role}>
                                  <h4 className="text-xs font-bold text-ink tracking-tight truncate">
                                    {rate.role}
                                  </h4>
                                </Tooltip>
                                {rate.noMargin && (
                                  <Tooltip label="Equipment hire: billed at cost, without the contractor's margin">
                                    <span className="shrink-0 text-[9px] font-black uppercase tracking-wider bg-panel text-ink-muted rounded px-1.5 py-0.5">No margin</span>
                                  </Tooltip>
                                )}
                              </div>

                              {isAdminOrOwner && (
                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Tooltip label={"Edit labour rate"}>
                                    <button aria-label="Edit labour rate"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setNewRate({
                                          vendorId: rate.vendorId,
                                          role: rate.role,
                                          rate: rate.rate,
                                          unit: rate.unit,
                                          ...(rate.date ? { date: rate.date } : {}),
                                          ...(rate.noMargin ? { noMargin: true } : {}),
                                          ...(rate.variable ? { variable: true } : {}),
                                        });
                                        setEditingRateId(rate.id);
                                        setIsAddingRate(true);
                                      }}
                                      className="p-1 bg-panel text-ink-muted rounded hover:bg-surface-dark hover:text-white transition-all"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                    </button>
                                  </Tooltip>
                                  <Tooltip label={"Transfer to another contractor"}>
                                    <button aria-label="Transfer to another contractor"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setTransferRate({ card: rate, to: "", noMargin: true });
                                      }}
                                      className="p-1 bg-panel text-ink-muted rounded hover:bg-surface-dark hover:text-white transition-all"
                                    >
                                      <ArrowsLeftRight className="w-3 h-3" />
                                    </button>
                                  </Tooltip>
                                  <Tooltip label={"Delete labour rate"}>
                                    <button aria-label="Delete labour rate"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setIsDeletingRate(rate.id);
                                      }}
                                      className="p-1 bg-panel text-ink-muted rounded hover:bg-danger hover:text-white transition-all"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </Tooltip>
                                </div>
                              )}
                            </div>

                            <div className="flex justify-between items-baseline border-t border-divider/30 pt-2.5 mt-1">
                              <span className="text-[8px] font-black uppercase tracking-widest text-ink-muted">
                                {isVariableLumpSum(rate) ? "Lump sum · amount per daily log" : isLumpSum(rate) ? `Lump sum${rate.date ? ` · ${rate.date}` : ""}` : "Daily Yield"}
                              </span>
                              <div className="text-right">
                                <span className="text-sm font-bold text-success font-mono">
                                  {isVariableLumpSum(rate) ? "Varies" : `₹${(Number(rate.rate) || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`}
                                </span>
                                {!isLumpSum(rate) && (
                                  <span className="text-[10px] text-ink-muted font-bold ml-1">
                                    / {rate.unit}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // RA statement for one contractor (click a contractor on RA Billing).
  const [statementVendorId, setStatementVendorId] = useState<string | null>(null);
  const renderStatement = () => {
    const vendor = allVendors.find((v) => v.id === statementVendorId);
    if (!vendor) return null;
    const isCO = (taskId: string) => tasks.find((t) => t.id === taskId)?.isChangeOrder === true;
    const statement = vendorStatement({
      logs: laborLogs.filter((l) => l.vendorId === vendor.id) as any,
      bills: raBills.filter((b) => b.vendorId === vendor.id),
      isCO,
    });
    const paid = ledger
      .filter((e) => e.vendorId === vendor.id && e.referenceType === "PAYMENT" && e.type === "DEBIT")
      .reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const billedLumps = new Set(raBills.flatMap((b) => b.lumpSumIds || []));
    const openLumpCards = rateCards.filter((r) => r.vendorId === vendor.id && isLumpSum(r) && !billedLumps.has(r.id));
    const openLumpSum = openLumpCards.reduce((a, r) => a + (Number(r.rate) || 0), 0);
    const openLumpAtCost = openLumpCards.filter((r) => r.noMargin).reduce((a, r) => a + (Number(r.rate) || 0), 0);
    return (
      <RAVendorStatement
        vendor={vendor}
        statement={statement}
        paid={paid}
        openLumpSum={openLumpSum}
        openLumpAtCost={openLumpAtCost}
        marginPct={marginPctOf(vendor.id, allVendors)}
        onClose={() => setStatementVendorId(null)}
      />
    );
  };

  const renderBilling = () => {
    // RA Bill Logic — base-contract and change-order labor are certified on
    // separate bills so a vendor can be paid for change-order work separately.
    // A single labor log can hold both kinds of line items, so we split by the
    // line item's task (task.isChangeOrder) and track "billed" per log + kind.
    // Legacy bills (isChangeOrder === undefined, created before the split)
    // covered a vendor's whole labor total, so they count as billed for BOTH
    // categories — otherwise their change-order portion would look unbilled and
    // could be double-billed. New bills set the flag explicitly to false/true.
    const baseBilledLogIds = new Set(
      raBills
        .filter((b) => b.isChangeOrder !== true)
        .flatMap((b) => b.logIds || []),
    );
    const coBilledLogIds = new Set(
      raBills
        .filter((b) => b.isChangeOrder !== false)
        .flatMap((b) => b.logIds || []),
    );
    const taskIsChangeOrder = (taskId: string) =>
      tasks.find((t) => t.id === taskId)?.isChangeOrder === true;

    const raBillsSummary = vendors.flatMap((vendor) => {
      const vendorLogs = laborLogs.filter((l) => l.vendorId === vendor.id);
      const rows: {
        vendor: Vendor;
        isChangeOrder: boolean;
        label: string;
        grossAmount: number;
        totalPaid: number;
        netPayable: number;
        logCount: number;
        logIds: string[];
        wages: number;
        lumpSum: number;
        lumpSumIds: string[];
        marginPct: number;
        marginAmount: number;
        atCost: number;
        periodFrom: string;
        periodTo: string;
        adjustments: Adjustment[];
        adjustmentAmount: number;
        reentries: Reentry[];
        logAmounts: Record<string, number>;
        workKeys: string[];
        canCertify: boolean;
      }[] = [];
      // Lump sums not yet on a bill go on the base-contract bill.
      const billedLumps = new Set(raBills.flatMap((b) => b.lumpSumIds || []));
      const openLumps = rateCards.filter((r) => r.vendorId === vendor.id && isLumpSum(r) && !billedLumps.has(r.id) && inRaPeriod(r.date));
      const marginPct = marginPctOf(vendor.id, allVendors);

      const vendorBills = raBills.filter((b) => b.vendorId === vendor.id);
      const buildRow = (
        changeOrder: boolean,
        _billedSet: Set<string>,
        label: string,
      ) => {
        // Unbilled work in the period, plus the settling of earlier bills:
        // billed logs since edited or deleted, and repeats of billed days
        // held back (lib/raReconcile.ts).
        const r = reconcile({ logs: vendorLogs, bills: vendorBills, changeOrder, isCO: taskIsChangeOrder });
        const logs = r.toBill.filter((l) => inRaPeriod(l.date)) as typeof vendorLogs;
        const wages = logs.reduce((sum, l) => sum + kindAmount(l, changeOrder, taskIsChangeOrder), 0);
        const lumps = changeOrder ? [] : openLumps;
        // Equipment hire (noMargin rate cards) is billed at cost: its daily-log
        // lines, its lump sums, and changes to billed logs that are all
        // equipment. The margin is on the rest.
        const adjAtCost = r.adjustments.reduce((s, a) => {
          const l = vendorLogs.find((x) => x.id === a.logId);
          const k = kindAmount(l, changeOrder, taskIsChangeOrder);
          return l && k > 0 && Math.abs(atCostAmount(l, changeOrder, taskIsChangeOrder) - k) < 0.5 ? s + a.diff : s;
        }, 0);
        const atCost = logs.reduce((s, l) => s + atCostAmount(l, changeOrder, taskIsChangeOrder), 0)
          + lumps.filter((rc) => rc.noMargin).reduce((a, rc) => a + (Number(rc.rate) || 0), 0)
          + adjAtCost;
        const bill = contractorBill(wages + r.adjustmentTotal, lumps.reduce((a, rc) => a + (Number(rc.rate) || 0), 0), marginPct, atCost);
        const record = billRecord(logs, r.adjustments, changeOrder, taskIsChangeOrder);
        if (Math.abs(bill.wages + bill.lumpSum) >= 0.5 || r.reentries.length > 0) {
          rows.push({
            vendor,
            isChangeOrder: changeOrder,
            label,
            grossAmount: bill.wages + bill.lumpSum,
            totalPaid: 0,
            netPayable: bill.total,
            logCount: logs.length,
            logIds: logs.map((l) => l.id),
            wages,
            lumpSum: bill.lumpSum,
            lumpSumIds: lumps.map((rc) => rc.id),
            marginPct: bill.marginPct,
            marginAmount: bill.margin,
            atCost: bill.atCost,
            adjustments: r.adjustments,
            adjustmentAmount: r.adjustmentTotal,
            reentries: r.reentries,
            logAmounts: record.logAmounts,
            workKeys: record.workKeys,
            canCertify: Math.abs(bill.wages + bill.lumpSum) >= 0.5,
            ...(() => {
              const days = [...logs.map((l) => dayOf(l.date)), ...lumps.map((rc) => dayOf(rc.date))].filter(Boolean).sort();
              return { periodFrom: raFrom || days[0] || "", periodTo: raTo || days[days.length - 1] || "" };
            })(),
          });
        }
      };

      buildRow(false, baseBilledLogIds, "Base Contract");
      buildRow(true, coBilledLogIds, "Change Orders");
      return rows;
    });

    return (
      <div className="space-y-12 md:space-y-20">
        <div className="space-y-6 md:space-y-10">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-ink tracking-tight leading-none mb-2">
              {t("views.raBillSummaries")}
            </h2>
            <p className="text-ink-muted font-bold text-xs md:text-sm tracking-tight uppercase tracking-[0.1em]">
              Running account fiscal reconciliation.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3 bg-panel p-4 rounded-2xl border border-divider">
            <label className="space-y-1">
              <span className="block text-[10px] font-black uppercase tracking-widest text-ink-muted">Bill period from</span>
              <input type="date" value={raFrom} max={raTo || undefined} onChange={(e) => setRaFrom(e.target.value)}
                className="px-3 py-2 rounded-xl bg-surface border border-divider text-sm font-bold text-ink" />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] font-black uppercase tracking-widest text-ink-muted">To</span>
              <input type="date" value={raTo} min={raFrom || undefined} onChange={(e) => setRaTo(e.target.value)}
                className="px-3 py-2 rounded-xl bg-surface border border-divider text-sm font-bold text-ink" />
            </label>
            {(raFrom || raTo) && (
              <button type="button" onClick={() => { setRaFrom(""); setRaTo(""); }} className="px-3 py-2 rounded-xl text-xs font-bold text-ink-muted hover:text-ink">
                Clear
              </button>
            )}
            <p className="text-[11px] text-ink-muted basis-full">
              {raFrom || raTo
                ? "Only unbilled work (and lump sums) dated in this period go on the bills below; the rest waits for the next bill."
                : "Choose a period to certify a bill for those dates only. Without one, all unbilled work is included."}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-6 md:gap-10">
            {raBillsSummary.map((bill) => (
              <div
                key={`${bill.vendor.id}-${bill.isChangeOrder ? "co" : "base"}`}
                className="bg-surface p-6 md:p-10 rounded-[32px] md:rounded-[48px] border border-divider/40 shadow-[0_10px_30px_rgba(0,0,0,0.02)] md:shadow-[0_20px_80px_rgba(0,0,0,0.03)] flex flex-col xl:flex-row justify-between items-start xl:items-center gap-8 md:gap-12 group hover:shadow-[0_40px_100px_rgba(0,0,0,0.06)] apple-transition relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-48 md:w-64 h-48 md:h-64 bg-panel/50 rounded-full -mr-24 md:-mr-32 -mt-24 md:-mt-32 group-hover:scale-110 apple-transition" />
                <div className="flex items-center gap-4 md:gap-8 relative z-10">
                  <div className="bg-surface-dark text-white p-4 md:p-6 rounded-[24px] md:rounded-[32px] shadow-2xl shadow-surface-dark/10 group-hover:bg-primary apple-transition">
                    <Calculator className="w-6 h-6 md:w-10 md:h-10" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5 mb-2 flex-wrap">
                      <h3 className="text-xl md:text-3xl font-black text-ink tracking-tighter leading-none truncate max-w-[160px] md:max-w-none">
                        <button
                          type="button"
                          onClick={() => setStatementVendorId(bill.vendor.id)}
                          className="underline decoration-dotted decoration-2 underline-offset-4 hover:text-primary cursor-pointer text-left"
                          title="See what is certified and what is still to certify"
                        >
                          {bill.vendor.name}
                        </button>
                      </h3>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] md:text-[10px] font-black uppercase tracking-[0.12em] ${
                          bill.isChangeOrder
                            ? "bg-primary/15 text-primary-strong"
                            : "bg-info/12 text-info"
                        }`}
                      >
                        {bill.label}
                      </span>
                    </div>
                    <p className="text-ink-muted font-bold uppercase tracking-[0.2em] text-[10px] md:text-[10px]">
                      {bill.logCount} Postings Certified
                    </p>
                    {(bill.periodFrom || bill.periodTo) && (
                      <p className="text-ink text-[11px] font-bold mt-1">Work from {bill.periodFrom || "…"} to {bill.periodTo || "…"}</p>
                    )}
                    {(bill.lumpSum > 0 || bill.marginAmount > 0 || Math.abs(bill.atCost) >= 0.5) && (
                      <p className="text-ink-muted text-[11px] font-semibold mt-1.5">
                        Wages ₹{bill.wages.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                        {bill.lumpSum > 0 && <> + lump sums ₹{bill.lumpSum.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</>}
                        {bill.marginAmount > 0 && <> + contractor margin {bill.marginPct}% ₹{bill.marginAmount.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</>}
                        {bill.marginPct > 0 && Math.abs(bill.atCost) >= 0.5 && (
                          <> (margin on ₹{(bill.wages + bill.lumpSum - bill.atCost).toLocaleString("en-IN", { maximumFractionDigits: 0 })}; equipment hire ₹{bill.atCost.toLocaleString("en-IN", { maximumFractionDigits: 0 })} at cost)</>
                        )}
                      </p>
                    )}
                    {bill.adjustments.length > 0 && (
                      <div className="mt-2 text-[11px] font-semibold bg-warning/10 border border-warning/25 rounded-xl px-3 py-2 max-w-xl">
                        <p className="font-black text-ink">
                          Adjustment to earlier bills: {bill.adjustmentAmount >= 0 ? "+" : "−"}₹{Math.abs(bill.adjustmentAmount).toLocaleString("en-IN", { maximumFractionDigits: 0 })} (before margin)
                        </p>
                        <ul className="mt-1 space-y-0.5 text-ink-muted">
                          {bill.adjustments.map((a) => (
                            <li key={a.logId}>
                              {a.billNumber}: log {a.deleted ? "deleted" : `changed from ₹${a.billed.toLocaleString("en-IN")} to ₹${a.now.toLocaleString("en-IN")}`} ({a.diff >= 0 ? "+" : "−"}₹{Math.abs(a.diff).toLocaleString("en-IN")})
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {bill.reentries.length > 0 && (
                      <div className="mt-2 text-[11px] font-semibold bg-danger/8 border border-danger/20 rounded-xl px-3 py-2 max-w-xl">
                        <p className="font-black text-danger">Not billed: already paid on an earlier bill</p>
                        <ul className="mt-1 space-y-0.5 text-ink-muted">
                          {bill.reentries.map((r) => (
                            <li key={r.logId}>
                              {r.date}: ₹{r.amount.toLocaleString("en-IN")}, same task and day as {r.billNumber}. If this is extra work, log it against the task separately or raise it with the contractor.
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-6 md:gap-12 relative z-10 w-full xl:w-auto">
                  <div className="flex-1 min-w-[100px]">
                    <p className="text-[10px] md:text-[10px] font-black uppercase tracking-[0.3em] text-ink-muted mb-2 md:mb-3">
                      Gross Amount
                    </p>
                    <p className="text-base md:text-2xl font-mono font-black text-ink tracking-tighter leading-none">
                      ₹
                      {bill.grossAmount.toLocaleString("en-IN", {
                        maximumFractionDigits: 0,
                      })}
                    </p>
                  </div>
                  <div className="flex-1 min-w-[100px]">
                    <p className="text-[10px] md:text-[10px] font-black uppercase tracking-[0.3em] text-ink-muted mb-2 md:mb-3">
                      Amount Paid
                    </p>
                    <p className="text-base md:text-2xl font-mono font-black text-success tracking-tighter leading-none">
                      ₹
                      {bill.totalPaid.toLocaleString("en-IN", {
                        maximumFractionDigits: 0,
                      })}
                    </p>
                  </div>
                  <div className="flex-1 min-w-[140px] bg-red-50/50 p-4 md:p-6 rounded-2xl md:rounded-[32px] border border-danger/20 shadow-inner">
                    <p className="text-[10px] md:text-[10px] font-black uppercase tracking-[0.3em] text-danger mb-2 md:mb-3">
                      Outstanding
                    </p>
                    <p className="text-xl md:text-2xl font-mono font-black text-danger tracking-tighter leading-none">
                      ₹
                      {bill.netPayable.toLocaleString("en-IN", {
                        maximumFractionDigits: 0,
                      })}
                    </p>
                  </div>
                </div>

                {isAdminOrOwner && bill.canCertify && (
                  <button
                    onClick={() =>
                      handleGenerateRABill(
                        bill.vendor,
                        bill.grossAmount,
                        bill.netPayable,
                        bill.logIds,
                        bill.isChangeOrder,
                        {
                          lumpSumIds: bill.lumpSumIds, marginPct: bill.marginPct, marginAmount: bill.marginAmount, atCostAmount: bill.atCost, periodFrom: bill.periodFrom, periodTo: bill.periodTo,
                          logAmounts: bill.logAmounts, workKeys: bill.workKeys, adjustments: bill.adjustments, adjustmentAmount: bill.adjustmentAmount,
                        },
                      )
                    }
                    disabled={isProcessing}
                    className="w-full xl:w-auto bg-surface-dark text-white px-8 md:px-10 py-4 md:py-5 rounded-xl md:rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] md:text-[10px] hover:bg-surface-dark/85 apple-transition shadow-lg shadow-surface-dark/10 disabled:opacity-50 relative z-10 active:scale-95"
                  >
                    {isProcessing ? "Certifying..." : "Certify RA"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6 md:space-y-10">
          <div className="flex items-center gap-4 md:gap-6">
            <div className="w-10 h-10 md:w-12 md:h-12 bg-panel flex items-center justify-center rounded-xl md:rounded-2xl">
              <History className="w-5 h-5 md:w-6 md:h-6 text-ink-muted" />
            </div>
            <div>
              <h2 className="text-2xl md:text-3xl font-black text-ink tracking-tight leading-none mb-1 md:mb-2">
                {t("views.archive")}
              </h2>
              <p className="text-ink-muted font-bold text-xs md:text-sm tracking-tight uppercase tracking-[0.1em]">
                All fiscal certifications.
              </p>
            </div>
          </div>

          {breakpoint !== "desktop" ? (
            <div className="space-y-4">
              {raBills.map((bill) => (
                <div
                  key={bill.id}
                  className="bg-surface rounded-[24px] shadow-[0_10px_40px_rgba(0,0,0,0.02)] border border-divider/40 p-5 md:p-6 relative"
                >
                  <div className="flex justify-between items-start mb-4">
                    <div className="pr-4">
                      <h4 className="font-black text-ink text-base md:text-lg tracking-tight leading-none mb-2">
                        <button type="button" onClick={() => setStatementVendorId(bill.vendorId)} className="underline decoration-dotted underline-offset-4 hover:text-primary cursor-pointer text-left">
                          {bill.vendorName}
                        </button>
                      </h4>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-primary tracking-tighter text-xs md:text-sm">
                          {bill.billNumber}
                        </span>
                        <span className="font-mono text-[10px] md:text-[10px] font-black text-ink-muted">
                          {bill.billDate}
                          {(bill.periodFrom || bill.periodTo) && ` · work ${bill.periodFrom || "…"} to ${bill.periodTo || "…"}`}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2 shrink-0">
                      <span className="bg-success/12 text-success px-3 md:px-4 py-1.5 md:py-2 rounded-lg md:rounded-xl text-[8px] md:text-[10px] font-black uppercase tracking-[0.2em] border border-emerald-100/50 shadow-sm shrink-0">
                        {bill.status}
                      </span>
                      {isAdminOrOwner && (
                        <Tooltip label={"Delete RA bill"}>
                          <button aria-label="Delete RA bill"
                            onClick={() => handleDeleteRABill(bill.id)}
                            className="p-1.5 text-ink-muted hover:text-danger bg-red-50/50 rounded-lg apple-transition shrink-0"
                          >
                            <Trash2 className="w-3.5 md:w-4 h-3.5 md:h-4" />
                          </button>
                        </Tooltip>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-between items-end mt-4 pt-4 border-t border-divider/30">
                    <div>
                      <p className="text-[10px] md:text-[10px] font-black uppercase tracking-[0.3em] text-ink-muted mb-1">
                        Gross
                      </p>
                      <p className="text-xs md:text-sm font-mono font-black text-ink-muted tracking-tighter">
                        ₹
                        {bill.grossAmount.toLocaleString("en-IN", {
                          maximumFractionDigits: 0,
                        })}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] md:text-[10px] font-black uppercase tracking-[0.3em] text-ink-muted mb-1">
                        Net Amount
                      </p>
                      <p className="text-xl md:text-2xl font-mono font-black text-ink tracking-tighter leading-none">
                        ₹
                        {bill.netAmount.toLocaleString("en-IN", {
                          maximumFractionDigits: 0,
                        })}
                      </p>
                    </div>
                  </div>
                </div>
              ))}

              {raBills.length === 0 && (
                <EmptyState
                  icon={Calculator}
                  title="No certification logs archived"
                  body="Certified RA bills are filed here once they are approved."
                />
              )}

              {raBills.length > 0 && (
                <div className="bg-surface-dark rounded-[24px] p-6 text-white mt-8">
                  <p className="text-[10px] md:text-[10px] font-black uppercase tracking-[0.3em] text-white/40 mb-4 text-center">
                    Aggregated Fiscal Output
                  </p>
                  <div className="flex justify-between items-end">
                    <div>
                      <p className="text-[8px] md:text-[10px] font-black uppercase tracking-[0.2em] text-white/30 mb-1">
                        Total Gross
                      </p>
                      <p className="text-base md:text-lg font-mono font-black text-white/40 tracking-tighter">
                        ₹
                        {raBills
                          .reduce((sum, b) => sum + b.grossAmount, 0)
                          .toLocaleString("en-IN", {
                            maximumFractionDigits: 0,
                          })}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[8px] md:text-[10px] font-black uppercase tracking-[0.2em] text-white/50 mb-1">
                        Total Net
                      </p>
                      <p className="text-2xl md:text-3xl font-mono font-black text-white tracking-tighter leading-none">
                        ₹
                        {raBills
                          .reduce((sum, b) => sum + b.netAmount, 0)
                          .toLocaleString("en-IN", {
                            maximumFractionDigits: 0,
                          })}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-surface rounded-[24px] md:rounded-[40px] shadow-[0_10px_40px_rgba(0,0,0,0.02)] md:shadow-[0_20px_80px_rgba(0,0,0,0.03)] border border-divider/40 overflow-hidden">
              <div className="overflow-x-auto scrollbar-hide">
                <table className="w-full text-left min-w-[900px] md:min-w-[1000px]">
                  <thead>
                    <tr className="bg-surface-dark text-white/75 border-b border-white/10">
                      <th className="px-6 md:px-10 py-4 md:py-6 text-[10px] md:text-[10px] font-black uppercase tracking-[0.2em] md:tracking-[0.3em] text-white/30 italic">
                        Ref No.
                      </th>
                      <th className="px-6 md:px-10 py-4 md:py-6 text-[10px] md:text-[10px] font-black uppercase tracking-[0.2em] md:tracking-[0.3em] text-white/30 italic">
                        {t("common.date")}
                      </th>
                      <th className="px-6 md:px-10 py-4 md:py-6 text-[10px] md:text-[10px] font-black uppercase tracking-[0.2em] md:tracking-[0.3em] text-white/80">
                        Vendor
                      </th>
                      <th className="px-6 md:px-10 py-4 md:py-6 text-[10px] md:text-[10px] font-black uppercase tracking-[0.2em] md:tracking-[0.3em] text-white/80 text-right">
                        Gross Amount
                      </th>
                      <th className="px-6 md:px-10 py-4 md:py-6 text-[10px] md:text-[10px] font-black uppercase tracking-[0.2em] md:tracking-[0.3em] text-white/80 text-right">
                        Net Amount
                      </th>
                      <th className="px-6 md:px-10 py-4 md:py-6 text-[10px] md:text-[10px] font-black uppercase tracking-[0.2em] md:tracking-[0.3em] text-white/80 text-center">
                        {t("common.status")}
                      </th>
                      {isAdminOrOwner && (
                        <th className="px-6 md:px-10 py-4 md:py-6 text-right"></th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-divider/40">
                    {raBills.map((bill) => (
                      <tr
                        key={bill.id}
                        className="group hover:bg-panel/50 apple-transition"
                      >
                        <td className="px-6 md:px-10 py-6 md:py-8 font-black text-primary tracking-tighter text-sm whitespace-nowrap">
                          {bill.billNumber}
                        </td>
                        <td className="px-6 md:px-10 py-6 md:py-8 font-mono text-[10px] md:text-[10px] font-black text-ink-muted group-hover:text-ink-muted apple-transition">
                          {bill.billDate}
                          {(bill.periodFrom || bill.periodTo) && (
                            <div className="mt-1 font-bold">Work {bill.periodFrom || "…"} to {bill.periodTo || "…"}</div>
                          )}
                        </td>
                        <td className="px-6 md:px-10 py-6 md:py-8">
                          <div className="font-black text-ink text-base md:text-lg tracking-tight leading-none truncate max-w-[150px] md:max-w-none">
                            <button type="button" onClick={() => setStatementVendorId(bill.vendorId)} className="underline decoration-dotted underline-offset-4 hover:text-primary cursor-pointer text-left">
                              {bill.vendorName}
                            </button>
                          </div>
                        </td>
                        <td className="px-6 md:px-10 py-6 md:py-8 text-right font-black text-ink-muted font-mono text-base md:text-lg tracking-tighter">
                          ₹
                          {bill.grossAmount.toLocaleString("en-IN", {
                            maximumFractionDigits: 0,
                          })}
                        </td>
                        <td className="px-6 md:px-10 py-6 md:py-8 text-right font-black text-ink font-mono text-xl md:text-2xl tracking-tighter">
                          ₹
                          {bill.netAmount.toLocaleString("en-IN", {
                            maximumFractionDigits: 0,
                          })}
                        </td>
                        <td className="px-6 md:px-10 py-6 md:py-8 text-center">
                          <span className="bg-success/12 text-success px-3 md:px-4 py-1.5 md:py-2 rounded-lg md:rounded-xl text-[8px] md:text-[10px] font-black uppercase tracking-[0.2em] border border-emerald-100/50 shadow-sm">
                            {bill.status}
                          </span>
                        </td>
                        {isAdminOrOwner && (
                          <td className="px-6 md:px-10 py-6 md:py-8 text-right">
                            <Tooltip label={"Delete RA bill"}>
                              <button aria-label="Delete RA bill"
                                onClick={() => handleDeleteRABill(bill.id)}
                                className="opacity-0 group-hover:opacity-100 p-2 text-ink-muted hover:text-danger apple-transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </Tooltip>
                          </td>
                        )}
                      </tr>
                    ))}
                    {raBills.length === 0 && (
                      <EmptyState
                        colSpan={!isAdminOrOwner ? 6 : 7}
                        icon={Calculator}
                        title="No certification logs archived"
                        body="Certified RA bills are filed here once they are approved."
                      />
                    )}
                  </tbody>
                  <tfoot className="bg-surface-dark border-t border-white/5">
                    <tr className="font-black text-sm">
                      <td
                        colSpan={3}
                        className="px-6 md:px-10 py-8 md:py-12 text-right uppercase tracking-[0.3em] md:tracking-[0.4em] text-white/20 text-[10px] md:text-[10px]"
                      >
                        Aggregated Fiscal Output
                      </td>
                      <td className="px-6 md:px-10 py-8 md:py-12 text-right font-black text-white/40 font-mono text-xl md:text-2xl tracking-tighter">
                        ₹
                        {raBills
                          .reduce((sum, b) => sum + b.grossAmount, 0)
                          .toLocaleString("en-IN", {
                            maximumFractionDigits: 0,
                          })}
                      </td>
                      <td className="px-6 md:px-10 py-8 md:py-12 text-right font-black text-white font-mono text-2xl md:text-4xl tracking-tighter">
                        ₹
                        {raBills
                          .reduce((sum, b) => sum + b.netAmount, 0)
                          .toLocaleString("en-IN", {
                            maximumFractionDigits: 0,
                          })}
                      </td>
                      {isAdminOrOwner && <td colSpan={2}></td>}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const getExportData = () => {
    let headers: string[] = [];
    let rows: (string | number)[][] = [];

    if (activeTab === "rates") {
      headers = ["Supplier", "Role/Trade", "Rate (₹)", "Unit"];
      rows = rateCards.map((rate) => {
        const matchingVendor = vendors.find((v) => v.id === rate.vendorId);
        return [
          matchingVendor?.name || "N/A",
          rate.role || "",
          rate.rate,
          rate.unit || "Shift",
        ];
      });
    } else {
      headers = [
        "RA Bill No",
        "Supplier",
        "Date",
        "Gross Amount (₹)",
        "Deductions (₹)",
        "Net Payable (₹)",
        "Status",
      ];
      rows = raBills.map((bill) => [
        bill.billNumber || "",
        bill.vendorName || "",
        bill.billDate || "",
        bill.grossAmount || 0,
        bill.deductions || 0,
        bill.netAmount || 0,
        bill.status || "Draft",
      ]);
    }
    return { headers, rows };
  };

  const handleExportCSV = () => {
    const { headers, rows } = getExportData();
    exportToCSV(`Labor_${activeTab}_Export`, headers, rows);
  };

  const handleExportPDF = () => {
    const { headers, rows } = getExportData();
    const formattedRows = rows.map((r) =>
      r.map((val) => typeof val === "number" ? `₹${val.toLocaleString("en-IN")}` : val)
    );
    exportToPDF(`Labor ${activeTab === "rates" ? "Pricing Matrix" : "RA Billing"} Report`, `Project: ${projectLabel}`, headers, formattedRows, `Labor_${activeTab}_Report`);
  };

  return (
    <div className="space-y-6 md:space-y-12 pb-24 md:pb-32">
      <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 md:gap-8 bg-panel p-4 md:p-6 rounded-[24px] md:rounded-[32px] border border-divider shadow-sm">
        <div className="flex flex-wrap gap-2 bg-panel/50 p-1 md:p-1.5 rounded-xl md:rounded-2xl w-full md:w-auto ring-1 ring-slate-200/50 shadow-inner">
          {(["rates", "billing"] as Tab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 md:flex-none px-4 md:px-6 py-2 md:py-2.5 rounded-lg md:rounded-xl text-[10px] md:text-[10px] font-black uppercase tracking-[0.15em] md:tracking-[0.2em] apple-transition whitespace-nowrap ${activeTab === tab ? "bg-surface text-primary shadow-sm ring-1 ring-divider" : "text-ink-muted hover:text-ink/80"}`}
            >
              {tab === "rates" ? "Pricing" : "RA Billing"}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <button
            onClick={handleExportCSV}
            className="flex-1 md:flex-none flex items-center justify-center gap-1.5 bg-surface-dark text-white px-4 md:px-5 py-2.5 md:py-3 rounded-lg md:rounded-2xl text-[10px] md:text-[10px] font-black uppercase tracking-[0.15em] hover:bg-surface-dark/85 apple-transition shadow-lg shadow-surface-dark/10"
          >
            <Download className="w-3.5 h-3.5" /> {t("common.exportCsv")}
          </button>
          <button
            onClick={handleExportPDF}
            className="flex-1 md:flex-none flex items-center justify-center gap-1.5 bg-primary text-on-primary px-4 md:px-5 py-2.5 md:py-3 rounded-lg md:rounded-2xl text-[10px] md:text-[10px] font-black uppercase tracking-[0.15em] hover:bg-primary-deep apple-transition shadow-lg shadow-primary/20"
          >
            <Download className="w-3.5 h-3.5" /> {t("common.exportPdf")}
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {activeTab === "rates" && renderRates()}
          {activeTab === "billing" && renderBilling()}
          {statementVendorId && renderStatement()}
        </motion.div>
      </AnimatePresence>

      {/* Modals */}
      <AnimatePresence>
        {isAddingRate && (
          <div className="fixed inset-0 bg-surface-dark/80 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-surface rounded-[32px] md:rounded-[40px] shadow-2xl w-full max-w-lg overflow-hidden"
            >
              <DialogBehaviour />
              <div className="bg-surface-dark p-6 md:p-10 text-white flex justify-between items-center">
                <div>
                  <h3 className="text-xl md:text-2xl font-black tracking-tight">
                    Rate Card
                  </h3>
                  <p className="text-white/40 text-[10px] md:text-xs mt-1 uppercase tracking-widest font-bold">
                    {t("views.laborMatrix")}
                  </p>
                </div>
                <button aria-label={t("common.close")}
                  type="button"
                  onClick={() => {
                    setIsAddingRate(false);
                    setEditingRateId(null);
                  }}
                  className="p-2 hover:bg-surface/10 rounded-full transition-colors"
                >
                  <X className="w-5 h-5 md:w-6 md:h-6" />
                </button>
              </div>
              <form
                onSubmit={handleAddRate}
                className="p-6 md:p-10 space-y-4 md:space-y-6 md:space-y-8"
              >
                <div className="space-y-1.5 md:space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-ink-muted ml-1">
                    Vendor
                  </label>
                  <select
                    required
                    className="w-full bg-panel border-2 border-transparent focus:border-primary rounded-xl md:rounded-2xl p-3 md:p-4 outline-none text-xs md:text-sm font-bold appearance-none"
                    value={newRate.vendorId}
                    onChange={(e) =>
                      setNewRate({ ...newRate, vendorId: e.target.value })
                    }
                  >
                    <option value="">Select Vendor</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2" role="radiogroup" aria-label="Rate type">
                  {([["Shift", "Per head (per shift)"], [LUMP_SUM_UNIT, "Lump sum"]] as const).map(([u, label]) => {
                    const on = u === LUMP_SUM_UNIT ? newRate.unit === LUMP_SUM_UNIT : newRate.unit !== LUMP_SUM_UNIT;
                    return (
                      <button key={u} type="button" role="radio" aria-checked={on}
                        onClick={() => setNewRate({ ...newRate, unit: u })}
                        className={`flex-1 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest border ${on ? "bg-surface-dark text-white border-surface-dark" : "bg-panel text-ink-muted border-divider"}`}>
                        {label}
                      </button>
                    );
                  })}
                </div>
                {newRate.unit === LUMP_SUM_UNIT && (
                  <p className="text-[11px] text-ink-muted -mt-2">
                    {fixedLumpEdit
                      ? "An older lump sum saved with a fixed amount: it counts once, and it is not picked in daily logs."
                      : "Work paid as a lump sum, not per head. No amount here: pick it in a daily log and enter that day's amount, which can differ every time. It goes into labour cost and onto this contractor's RA bill."}
                  </p>
                )}
                {editingFixedLump && newRate.unit === LUMP_SUM_UNIT && (
                  <label className={`flex items-start gap-3 bg-panel rounded-xl md:rounded-2xl p-3 md:p-4 ${editingLumpBilled ? "opacity-60" : "cursor-pointer"}`}>
                    <input
                      type="checkbox"
                      className="mt-0.5 w-4 h-4 accent-primary"
                      disabled={editingLumpBilled}
                      checked={(newRate as any).variable === true}
                      onChange={(e) => setNewRate({ ...newRate, variable: e.target.checked } as any)}
                    />
                    <span className="text-xs">
                      <span className="block font-black text-ink">Amount varies: enter it in each daily log</span>
                      <span className="block text-ink-muted font-medium mt-0.5">
                        {editingLumpBilled
                          ? "This amount is already on a certified RA bill, so it stays as it is. Add a new lump sum for further work."
                          : "Removes the fixed amount and date from this card. Pick it in daily logs and enter each day's amount."}
                      </span>
                    </span>
                  </label>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
                  <div className="space-y-1.5 md:space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-ink-muted ml-1">
                      {newRate.unit === LUMP_SUM_UNIT ? "For (description)" : "Role Type"}
                    </label>
                    <input
                      required
                      placeholder={newRate.unit === LUMP_SUM_UNIT ? "e.g. Footing shuttering" : "e.g. Mason"}
                      className="w-full bg-panel border-2 border-transparent focus:border-primary rounded-xl md:rounded-2xl p-3 md:p-4 outline-none text-xs md:text-sm font-bold"
                      value={newRate.role}
                      onChange={(e) =>
                        setNewRate({ ...newRate, role: e.target.value })
                      }
                    />
                  </div>
                  {(newRate.unit !== LUMP_SUM_UNIT || fixedLumpEdit) && (
                  <div className="space-y-1.5 md:space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-ink-muted ml-1">
                      {newRate.unit === LUMP_SUM_UNIT ? "Lump sum amount (₹)" : "Rate (₹) / Unit"}
                    </label>
                    <input
                      type="number"
                      required
                      className="w-full bg-panel border-2 border-transparent focus:border-primary rounded-xl md:rounded-2xl p-3 md:p-4 outline-none text-xs md:text-sm font-bold"
                      value={newRate.rate}
                      onChange={(e) =>
                        setNewRate({
                          ...newRate,
                          rate: parseFloat(e.target.value) || 0,
                        })
                      }
                    />
                  </div>
                  )}
                  {fixedLumpEdit && (
                    <div className="space-y-1.5 md:space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-ink-muted ml-1">
                        Date (optional)
                      </label>
                      <input
                        type="date"
                        className="w-full bg-panel border-2 border-transparent focus:border-primary rounded-xl md:rounded-2xl p-3 md:p-4 outline-none text-xs md:text-sm font-bold"
                        value={newRate.date || ""}
                        onChange={(e) => setNewRate({ ...newRate, date: e.target.value })}
                      />
                    </div>
                  )}
                </div>
                <label className="flex items-start gap-3 bg-panel rounded-xl md:rounded-2xl p-3 md:p-4 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 w-4 h-4 accent-primary"
                    checked={!!newRate.noMargin}
                    onChange={(e) => setNewRate({ ...newRate, noMargin: e.target.checked })}
                  />
                  <span className="text-xs">
                    <span className="block font-black text-ink">Equipment hire: no contractor margin</span>
                    <span className="block text-ink-muted font-medium mt-0.5">For equipment hired from this contractor (scaffolding, mixer, shuttering). It goes on their RA bill at cost; the margin applies only to the rest.</span>
                  </span>
                </label>
                <button
                  type="submit"
                  className="w-full bg-surface-dark text-white py-4 rounded-xl md:rounded-2xl text-xs md:text-sm font-black uppercase tracking-widest hover:bg-surface-dark/80 transition-all shadow-xl shadow-surface-dark/5"
                >
                  Save Rate
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {transferRate && (() => {
          const card = transferRate.card;
          const from = vendors.find((v) => v.id === card.vendorId) || allVendors.find((v) => v.id === card.vendorId);
          const others = vendors.filter((v) => v.id !== card.vendorId);
          const billedUses = billedUsesOf(card);
          return (
            <div className="fixed inset-0 bg-surface-dark/80 backdrop-blur-md z-[110] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-surface rounded-[32px] p-6 md:p-8 max-w-md w-full max-h-[90vh] overflow-y-auto"
              >
                <DialogBehaviour onClose={() => setTransferRate(null)} />
                <h3 className="text-xl font-black text-ink mb-1">Transfer to another contractor</h3>
                <p className="text-sm text-ink-muted mb-5">
                  <span className="font-bold text-ink">{card.role}</span> is under {from?.name || "this contractor"}. Moved, it goes on the chosen contractor's RA bill instead, with every daily log that uses it.
                </p>
                <label className="text-[10px] font-black uppercase tracking-widest text-ink-muted ml-1">Move to</label>
                <select
                  className="w-full bg-panel border-2 border-transparent focus:border-primary rounded-xl p-3 mt-1 mb-4 outline-none text-sm font-bold"
                  value={transferRate.to}
                  onChange={(e) => setTransferRate({ ...transferRate, to: e.target.value })}
                >
                  <option value="">Choose a contractor…</option>
                  {others.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
                <label className="flex items-start gap-3 bg-panel rounded-xl p-3 cursor-pointer mb-4">
                  <input
                    type="checkbox"
                    className="mt-0.5 w-4 h-4 accent-primary"
                    checked={transferRate.noMargin}
                    onChange={(e) => setTransferRate({ ...transferRate, noMargin: e.target.checked })}
                  />
                  <span className="text-xs">
                    <span className="block font-black text-ink">Bill at cost, no contractor margin</span>
                    <span className="block text-ink-muted font-medium mt-0.5">Usual for equipment like a JCB: the new contractor's margin is not added to it.</span>
                  </span>
                </label>
                {billedUses > 0 && (
                  <p className="text-xs font-semibold bg-warning/10 border border-warning/25 rounded-xl px-3 py-2 mb-4">
                    {billedUses} daily log{billedUses === 1 ? " is" : "s are"} already on {from?.name || "this contractor"}'s certified RA bills. Their next RA bill takes that amount off, and it is added to the new contractor's next bill.
                  </p>
                )}
                {others.length === 0 && <p className="text-xs text-ink-muted mb-4">Add another labour contractor first.</p>}
                <div className="flex gap-3">
                  <button
                    onClick={() => setTransferRate(null)}
                    className="flex-1 bg-panel text-ink py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-divider transition-all"
                  >
                    {t("common.cancel")}
                  </button>
                  <button
                    onClick={handleTransferRate}
                    disabled={isProcessing || !transferRate.to}
                    className="flex-1 bg-primary text-on-primary py-3 rounded-2xl font-black uppercase tracking-widest text-xs transition-all disabled:opacity-50"
                  >
                    {isProcessing ? "Moving..." : "Transfer"}
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}

        {isDeletingRate && (
          <div className="fixed inset-0 bg-surface-dark/80 backdrop-blur-md z-[110] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-surface rounded-[40px] p-10 max-w-md w-full text-center"
            >
              <DialogBehaviour />
              <div className="bg-danger/8 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <AlertCircle className="w-10 h-10 text-danger" />
              </div>
              <h3 className="text-2xl font-black text-ink mb-2">
                Delete Rate Card?
              </h3>
              <p className="text-ink-muted mb-8">
                This will remove this role from future labor deployment
                selections. Existing logs will not be affected.
              </p>
              <div className="flex gap-4">
                <button
                  onClick={() => setIsDeletingRate(null)}
                  className="flex-1 bg-panel text-ink py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-divider transition-all"
                >
                  {t("common.cancel")}
                </button>
                <button
                  onClick={() => handleDeleteRate(isDeletingRate)}
                  disabled={isProcessing}
                  className="flex-1 bg-danger text-on-danger py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-danger transition-all shadow-xl shadow-danger/10 disabled:opacity-50"
                >
                  {isProcessing ? "Deleting..." : "Delete Rate"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
