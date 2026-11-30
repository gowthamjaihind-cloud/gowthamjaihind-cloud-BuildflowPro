// The invoices a vendor payment can be made against.
//
// "Invoice (optional)" on Record Payment listed only the old material
// receipts, while invoices are now vendor bills (posted from a goods receipt
// or a scanned bill), so for most vendors the list was empty and nothing could
// be picked. This lists both, with what has been paid against each and what
// is still due, so picking one fills in the amount left.

export interface BillLikeForPay {
  id: string;
  vendorId: string;
  invoiceNumber: string;
  invoiceDate?: string;
  grandTotal: number;
  matchStatus?: string;
  status?: string;
}
export interface ReceiptLikeForPay {
  id: string;
  supplierId: string;
  invoiceNumber: string;
  receiptDate?: string;
  totalAmount: number;
  matchStatus?: string;
}
export interface PaymentLikeForPay {
  id: string;
  referenceType?: string;
  referenceId?: string;
  amount: number;
}

export interface PayableInvoice {
  id: string;
  source: "bill" | "receipt";
  number: string;
  date: string;
  total: number;
  paid: number;
  due: number;
  discrepancy: boolean;
  label: string;
}

const inr = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString("en-IN")}`;
const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The vendor's invoices, newest first: posted bills (a bill still waiting for
 * review is not owed yet) and old receipts. `exceptPaymentId` leaves out the
 * payment being edited, so its own amount counts as still due.
 */
export function payableInvoices(opts: {
  vendorId: string;
  bills: BillLikeForPay[];
  receipts: ReceiptLikeForPay[];
  payments: PaymentLikeForPay[];
  exceptPaymentId?: string | null;
}): PayableInvoice[] {
  const { vendorId } = opts;
  if (!vendorId) return [];
  const paidOn = new Map<string, number>();
  for (const p of opts.payments) {
    if (p.referenceType !== "PAYMENT" || !p.referenceId || p.id === opts.exceptPaymentId) continue;
    paidOn.set(p.referenceId, (paidOn.get(p.referenceId) || 0) + (Number(p.amount) || 0));
  }
  const make = (id: string, source: PayableInvoice["source"], number: string, date: string, total: number, status?: string): PayableInvoice => {
    const paid = r2(paidOn.get(id) || 0);
    const due = r2(Math.max(0, total - paid));
    const discrepancy = status === "Has Discrepancies";
    const state = due <= 0 ? "paid" : paid > 0 ? `${inr(due)} due` : "unpaid";
    return { id, source, number: number || "No number", date, total: r2(total), paid, due, discrepancy, label: `${number || "No number"} · ${inr(total)} · ${state}${discrepancy ? " · discrepancy" : ""}` };
  };
  const out = [
    ...opts.bills
      .filter((b) => b.vendorId === vendorId && b.status !== "pending_review")
      .map((b) => make(b.id, "bill", b.invoiceNumber, String(b.invoiceDate || ""), Number(b.grandTotal) || 0, b.matchStatus)),
    ...opts.receipts
      .filter((r) => r.supplierId === vendorId)
      .map((r) => make(r.id, "receipt", r.invoiceNumber, String(r.receiptDate || ""), Number(r.totalAmount) || 0, r.matchStatus)),
  ];
  // Unpaid first, then newest.
  return out.sort((a, b) => Number(a.due <= 0) - Number(b.due <= 0) || b.date.localeCompare(a.date));
}
