// COPY of src/lib/projectCostTotals.ts, made by scripts/sync-cost-totals.mjs. Do not edit here.
/**
 * What a project has cost, task by task: the figures on Cost Management.
 *
 * Pure, and the ONE definition: the screens read it through
 * hooks/useProjectCostTotals.ts, and the private cost link reads the copy in
 * functions/src/shared/costs, so both always show the same rupees. After a
 * change here or in the files it imports, run `node scripts/sync-cost-totals.mjs`;
 * functions/src/costFeed/copies.test.ts fails until the copies match.
 */
import { equipmentCost } from "./equipmentLine";
import { labourLineCost, lumpSums } from "./labourCost";
import { standaloneIssues } from "./dailyLogIssues";
import { round2 } from "./num";

export interface CostTotals {
  plannedMaterial: number;
  actualMaterial: number;
  plannedLabor: number;
  actualLabor: number;
  plannedOther: number;
  actualOther: number;
  // Equipment is a breakdown that lives INSIDE actualOther/plannedOther;
  // it is not added to the totals again (no double counting).
  plannedEquipment: number;
  actualEquipment: number;
  totalPlanned: number;
  totalActual: number;
}

export const NO_COST: CostTotals = {
  plannedMaterial: 0, actualMaterial: 0, plannedLabor: 0, actualLabor: 0, plannedOther: 0,
  actualOther: 0, plannedEquipment: 0, actualEquipment: 0, totalPlanned: 0, totalActual: 0,
};

/** The project's records, each as an array of documents with their ids. */
export interface CostInputs {
  tasks: any[];
  entries: any[];
  inventory: any[];
  purchaseOrders: any[];
  grns: any[];
  laborLogs: any[];
  dailyLogs: any[];
  laborRates: any[];
  suppliers: any[];
  materialIssues: any[];
  equipmentMaster: any[];
}

/** Stock items with the average landed cost of what was received. */
export function costedInventory(rawInventory: any[], grns: any[], purchaseOrders: any[]): any[] {
  return (rawInventory || []).map((item) => {
    let totalQty = 0;
    let totalCost = 0;

    (grns || []).forEach((grn: any) => {
      const po = (purchaseOrders || []).find((p: any) => p.id === grn.poId);
      if (!po) return;

      (grn.lineItems || []).forEach((grnLine: any) => {
        if (grnLine.poLineRef === item.id) {
          const poLine = (po.lineItems || []).find((pLine: any) => pLine.itemId === item.id);
          // gst-itemized GRNs carry the ex-GST rate from the bill; value at that
          // (so material cost stays ex-GST). Legacy GRNs fall back to PO rate.
          const rate = grnLine.rate ?? poLine?.rate ?? 0;
          if (rate > 0 && grnLine.acceptedQty > 0) {
            totalQty += grnLine.acceptedQty;
            totalCost += grnLine.acceptedQty * rate;
          }
        }
      });
    });

    const seedQty = Math.max(0, item.quantity - totalQty);
    const seedUnitCost = item.unitCost || 0;

    if (seedQty > 0 && seedUnitCost > 0) {
      totalQty += seedQty;
      totalCost += seedQty * seedUnitCost;
    }

    const computedAvg = round2(totalQty > 0 ? totalCost / totalQty : (item.unitCost || 0));
    const effectiveUnitCost = item.unitCost > 0 ? item.unitCost : computedAvg;

    return {
      ...item,
      avgUnitCost: computedAvg,
      unitCost: effectiveUnitCost,
    };
  });
}

export function taskCostTotals(d: CostInputs): Record<string, CostTotals> {
  const { tasks, entries, dailyLogs, laborLogs, materialIssues, laborRates, equipmentMaster, suppliers } = d;
  const inventory = costedInventory(d.inventory, d.grns, d.purchaseOrders);
  const totals: Record<string, CostTotals> = {};

  // Bottom-up calculation: first leaf nodes, then parents
  const getTotals = (taskId: string): CostTotals => {
    if (totals[taskId]) return totals[taskId];

    const task = tasks.find((t) => t.id === taskId);
    if (!task) return NO_COST;

    const children = tasks.filter((t) => t.parentId === taskId);

    let plannedMaterial = 0;
    let actualMaterial = 0;
    let plannedLabor = 0;
    let actualLabor = 0;
    let plannedOther = 0;
    let actualOther = 0;
    let plannedEquipment = 0;
    let actualEquipment = 0;

    const isOverhead = task.name === "Project Overhead" && task.isSystemGenerated;
      const budgetEntries = entries.filter((e) => (e.taskId === taskId || (isOverhead && !e.taskId)) && e.type === "Budget");
      const actualEntries = entries.filter((e) => (e.taskId === taskId || (isOverhead && !e.taskId)) && e.type === "Actual" && !e.isAccrual);

      const budgetMat = budgetEntries.filter((e) => e.category === "Material").reduce((sum, e) => sum + e.amount, 0);
      const budgetLab = budgetEntries.filter((e) => e.category === "Labor").reduce((sum, e) => sum + e.amount, 0);
      const budgetOther = budgetEntries.filter((e) => e.category !== "Material" && e.category !== "Labor").reduce((sum, e) => sum + e.amount, 0);

      plannedMaterial = (task.plannedMaterialCost || 0) + budgetMat;
      plannedLabor = (task.plannedLaborCost || 0) + budgetLab;
      plannedOther = (task.plannedOtherCost || 0) + budgetOther;

      const entryMat = actualEntries.filter((e) => e.category === "Material").reduce((sum, e) => sum + e.amount, 0);
      const logMat = dailyLogs.filter((log: any) => log.taskId === taskId).reduce((sum: number, log: any) => {
        return (
          sum +
          (log.materials || []).reduce((s: number, m: any) => {
            const invItem = inventory.find((i) => i.id === m.materialId);
            const unitCost = invItem ? (invItem.avgUnitCost || invItem.unitCost || 0) : 0;
            return s + m.quantity * unitCost;
          }, 0)
        );
      }, 0);
      const issueMat = standaloneIssues(materialIssues, dailyLogs)
        .filter((iss: any) => iss.taskId === taskId)
        .reduce((sum: number, iss: any) => {
          if (iss.items && Array.isArray(iss.items)) {
            return sum + iss.items.reduce((s: number, it: any) => s + (it.totalPrice || 0), 0);
          } else if (iss.materialId) {
            const invItem = inventory.find((i) => i.id === iss.materialId);
            const unitCost = invItem ? (invItem.avgUnitCost || invItem.unitCost || 0) : 0;
            return sum + (iss.quantity || 0) * unitCost;
          }
          return sum;
        }, 0);
      actualMaterial = entryMat + logMat + issueMat;

      const entryLab = actualEntries.filter((e) => e.category === "Labor").reduce((sum, e) => sum + e.amount, 0);
      const logLab = laborLogs.filter((log) => log.items.some((item) => item.taskId === taskId)).reduce((sum, log) => sum + log.items.filter((item) => item.taskId === taskId).reduce((s, i) => s + i.cost, 0), 0);
      const dailyLogLab = dailyLogs.filter((log: any) => log.taskId === taskId).reduce((sum: number, log: any) => {
        return sum + (log.labour || []).reduce((s: number, l: any) => {
          // Wages (or a variable lump sum's amount) plus the contractor's margin (lib/labourCost.ts).
          return s + labourLineCost(l.headcount || 0, laborRates.find((r: any) => r.id === l.roleId), suppliers, l.amount);
        }, 0);
      }, 0);
      actualLabor = entryLab + logLab + dailyLogLab;

      const entryOther = actualEntries
        .filter((e) => e.category !== "Material" && e.category !== "Labor")
        .reduce((sum, e) => sum + e.amount, 0);
      // Equipment usage cost from daily logs, recomputed live from the master
      // rate that matches each line's unit (mirrors how labour is costed above).
      // Folded into "Other / Direct Cost" so every downstream total stays
      // internally consistent without introducing a new category column.
      const dailyLogEquip = dailyLogs
        .filter((log: any) => log.taskId === taskId)
        .reduce((sum: number, log: any) => {
          return (
            sum +
            (log.equipment || []).reduce((s: number, eq: any) => {
              const master = equipmentMaster.find((m: any) => m.id === eq.equipmentId);
              // Hours/days at the master's rate; a lump sum at its amount (lib/equipmentLine.ts).
              return s + equipmentCost(eq, master);
            }, 0)
          );
        }, 0);
      actualEquipment = dailyLogEquip;
      plannedEquipment = (task as any).plannedEquipmentCost || 0;
      // actualOther keeps equipment inside it so the grand totals below stay
      // correct; the equipment breakdown is surfaced separately for reporting.
      actualOther = entryOther + dailyLogEquip;

    if (children.length > 0) {
      children.forEach((child) => {
        const childTotals = getTotals(child.id);
        plannedMaterial += childTotals.plannedMaterial;
        actualMaterial += childTotals.actualMaterial;
        plannedLabor += childTotals.plannedLabor;
        actualLabor += childTotals.actualLabor;
        plannedOther += childTotals.plannedOther;
        actualOther += childTotals.actualOther;
        plannedEquipment += childTotals.plannedEquipment;
        actualEquipment += childTotals.actualEquipment;
      });
    }

    const totalPlanned = plannedMaterial + plannedLabor + plannedOther;
    const totalActual = actualMaterial + actualLabor + actualOther;

    totals[taskId] = {
      plannedMaterial,
      actualMaterial,
      plannedLabor,
      actualLabor,
      plannedOther,
      actualOther,
      plannedEquipment,
      actualEquipment,
      totalPlanned,
      totalActual,
    };
    return totals[taskId];
  };

  tasks.forEach((t) => getTotals(t.id));
  return totals;
}

export function projectCostStats(tasks: any[], taskTotals: Record<string, CostTotals>, laborRates: any[], suppliers: any[]) {
  const getTaskTotals = (t: any) => taskTotals[t.id] || NO_COST;
  // Task-based costs
  const rootTasks = tasks.filter((t) => !t.parentId);

  let budgetedTasks = 0;
  let actualTasks = 0;

  // Category breakdown
  let materialPlanned = 0;
  let materialActual = 0;
  let laborPlanned = 0;
  let laborActual = 0;
  let otherPlanned = 0;
  let otherActual = 0;
  let equipmentPlanned = 0;
  let equipmentActual = 0;

  rootTasks.forEach((t) => {
    const totals = getTaskTotals(t);
    budgetedTasks += totals.totalPlanned;
    actualTasks += totals.totalActual;
    materialPlanned += totals.plannedMaterial;
    materialActual += totals.actualMaterial;
    laborPlanned += totals.plannedLabor;
    laborActual += totals.actualLabor;
    otherPlanned += totals.plannedOther;
    otherActual += totals.actualOther;
    equipmentPlanned += totals.plannedEquipment;
    equipmentActual += totals.actualEquipment;
  });

  // Lump-sum labour (a rate card that is just an amount) belongs to no task:
  // it counts once, at the project level, with the contractor's margin.
  const lumpSumLabor = lumpSums(laborRates, suppliers).reduce((a, l) => a + l.cost, 0);
  laborActual += lumpSumLabor;

  const totalBudgeted = budgetedTasks;
  const totalActual = actualTasks + lumpSumLabor;

  // Equipment lives inside "other"; subtract it so the chart's Direct Cost bar
  // and Equipment bar don't double-count.
  const directPlanned = otherPlanned - equipmentPlanned;
  const directActual = otherActual - equipmentActual;

  const chartData = [
    { name: "Material", Budget: materialPlanned, Actual: materialActual },
    { name: "Labour", Budget: laborPlanned, Actual: laborActual },
    { name: "Equipment", Budget: equipmentPlanned, Actual: equipmentActual },
    { name: "Direct Cost", Budget: directPlanned, Actual: directActual },
  ];

  return {
    totalBudgeted,
    totalActual,
    chartData,
    budgetedTasks,
    actualTasks,
    materialPlanned,
    materialActual,
    laborPlanned,
    laborActual,
    otherPlanned,
    otherActual,
    equipmentPlanned,
    equipmentActual,
    lumpSumLabor,
  };
}
