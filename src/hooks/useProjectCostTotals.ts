import { useMemo } from "react";
import { Task, CostEntry, InventoryItem, DailyLaborLog } from "../types";
import { useProjectDataQuery } from "./queries";
import { NO_COST, projectCostStats, taskCostTotals } from "../lib/projectCostTotals";

/** Cost Management's figures, from the project's records (lib/projectCostTotals.ts). */
export const useProjectCostTotals = (projectId: string) => {
  const { data: entries = [] } = useProjectDataQuery<CostEntry>(projectId, "costs");
  const { data: tasks = [] } = useProjectDataQuery<Task>(projectId, "tasks");
  const { data: inventory = [] } = useProjectDataQuery<InventoryItem>(projectId, "inventory");
  const { data: purchaseOrders = [] } = useProjectDataQuery<any>(projectId, "purchase_orders");
  const { data: grns = [] } = useProjectDataQuery<any>(projectId, "goodsReceiptNotes");
  const { data: laborLogs = [] } = useProjectDataQuery<DailyLaborLog>(projectId, "labor_logs");
  const { data: dailyLogs = [] } = useProjectDataQuery<any>(projectId, "dailyLogs");
  const { data: laborRates = [] } = useProjectDataQuery<any>(projectId, "labor_rate_cards");
  const { data: suppliers = [] } = useProjectDataQuery<any>(projectId, "suppliers");
  const { data: materialIssues = [] } = useProjectDataQuery<any>(projectId, "material_issues");
  const { data: equipmentMaster = [] } = useProjectDataQuery<any>(projectId, "equipment");

  const taskTotalsMap = useMemo(
    () => taskCostTotals({ tasks, entries, inventory, purchaseOrders, grns, laborLogs, dailyLogs, laborRates, suppliers, materialIssues, equipmentMaster }),
    [tasks, entries, dailyLogs, laborLogs, inventory, purchaseOrders, grns, materialIssues, laborRates, equipmentMaster, suppliers],
  );
  const getTaskTotals = (task: Task) => taskTotalsMap[task.id] || NO_COST;
  const stats = useMemo(
    () => projectCostStats(tasks, taskTotalsMap, laborRates, suppliers),
    [tasks, taskTotalsMap, laborRates, suppliers],
  );

  return { stats, taskTotalsMap, getTaskTotals };
};
