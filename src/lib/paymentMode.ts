// Cash or online: how a vendor was paid.
//
// The Record Payment form asks Cash or Online. Payments recorded from chat or
// Telegram carry the method said ("UPI", "Bank Transfer", "Cheque", "Cash"),
// so this reads either into the two the owner asked for, keeping Cheque as
// itself (it is neither cash nor online).

export type PaymentMode = "Cash" | "Online";

const ONLINE = ["online", "upi", "bank transfer", "bank", "neft", "rtgs", "imps", "net banking", "card", "gpay", "phonepe", "paytm"];

/** "Cash", "Online", "Cheque", or "" when nothing was recorded. */
export function paymentModeOf(method?: string | null): PaymentMode | "Cheque" | "" {
  const m = String(method || "").trim().toLowerCase();
  if (!m) return "";
  if (m === "cash") return "Cash";
  if (m.startsWith("cheque") || m.startsWith("check") || m === "dd") return "Cheque";
  if (ONLINE.some((o) => m === o || m.startsWith(`${o} `))) return "Online";
  return "Online";
}

/** The ledger badge: "Cash", "Online · UTR 4471", "Cheque". */
export function paymentBadge(method?: string | null, reference?: string | null): string {
  const mode = paymentModeOf(method);
  if (!mode) return "";
  const ref = String(reference || "").trim();
  return ref && mode !== "Cash" ? `${mode} · Ref ${ref}` : mode;
}
