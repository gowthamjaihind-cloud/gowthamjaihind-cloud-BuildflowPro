import { describe, it, expect } from "vitest";
import { payableInvoices } from "./payableInvoices";

const bills = [
  { id: "b1", vendorId: "v1", invoiceNumber: "INV-101", invoiceDate: "2026-11-02", grandTotal: 60925, matchStatus: "Fully Matched", status: "posted" },
  { id: "b2", vendorId: "v1", invoiceNumber: "INV-115", invoiceDate: "2026-11-20", grandTotal: 18000, matchStatus: "Has Discrepancies" },
  { id: "b3", vendorId: "v1", invoiceNumber: "INV-120", invoiceDate: "2026-11-25", grandTotal: 5000, status: "pending_review" },
  { id: "b4", vendorId: "v2", invoiceNumber: "X-1", invoiceDate: "2026-11-21", grandTotal: 999 },
];
const receipts = [{ id: "r1", supplierId: "v1", invoiceNumber: "OLD-7", receiptDate: "2026-10-01", totalAmount: 12000 }];
const payments = [
  { id: "p1", referenceType: "PAYMENT", referenceId: "b1", amount: 40000 },
  { id: "p2", referenceType: "PAYMENT", referenceId: "r1", amount: 12000 },
  { id: "g1", referenceType: "GRN", referenceId: "b1", amount: 60925 },
];

describe("invoices a vendor payment can be made against", () => {
  it("lists the vendor's posted bills and old receipts, with what is still due, unpaid first", () => {
    const list = payableInvoices({ vendorId: "v1", bills, receipts, payments });
    expect(list.map((i) => [i.number, i.due])).toEqual([["INV-115", 18000], ["INV-101", 20925], ["OLD-7", 0]]);
    expect(list[0].label).toBe("INV-115 · ₹18,000 · unpaid · discrepancy");
    expect(list[1].label).toBe("INV-101 · ₹60,925 · ₹20,925 due");
    expect(list[2].label).toMatch(/paid$/);
  });
  it("leaves out bills still waiting for review, other vendors, and no vendor at all", () => {
    expect(payableInvoices({ vendorId: "v1", bills, receipts, payments }).some((i) => i.id === "b3" || i.id === "b4")).toBe(false);
    expect(payableInvoices({ vendorId: "", bills, receipts, payments })).toEqual([]);
  });
  it("editing a payment counts its own amount as still due", () => {
    const list = payableInvoices({ vendorId: "v1", bills, receipts, payments, exceptPaymentId: "p1" });
    expect(list.find((i) => i.id === "b1")!.due).toBe(60925);
  });
});
