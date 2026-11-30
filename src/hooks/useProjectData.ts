import { useProjectDataQuery } from "./queries";

export function useProjectData<T>(
  projectId: string,
  type:
    | "inventory"
    | "suppliers"
    | "purchase_orders"
    | "goodsReceiptNotes"
    | "costs"
    | "cost_heads"
    | "labor_rate_cards"
    | "ledger"
    | "receipts"
    | "labor_logs"
    | "ra_bills"
    | "material_issues"
    | "documents"
    | "equipment"
    | "client_payments",
  orderByField?: string,
  orderDirection?: "asc" | "desc",
) {
  const { data, isLoading } = useProjectDataQuery<T>(
    projectId,
    type,
    orderByField,
    orderDirection
  );

  return { data: data || [], isLoading };
}
