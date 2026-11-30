import { sanitizeCommand, type PoContext, type PoDraft } from "../command/po";
import { lookupTax } from "../shared/hsnTable";

/**
 * One typed or spoken request, read into ONE prepared action. Shared by the
 * app's "Do it for me" and the Telegram/WhatsApp bot. The model chooses only
 * from this project's lists; everything is checked here. Nothing is written:
 * the caller shows a preview, and the action runs only on Confirm (run.ts),
 * after the permission check (permissions.ts). Pure, so it is unit-tested.
 */

export type Prepared =
  | { kind: "po"; draft: PoDraft; unmatched: string[]; missingVendor: boolean }
  | { kind: "payment"; amount: number; date: string; method: string; reference: string; description: string; receiptUrl?: string; duplicate?: string }
  | { kind: "vendorPayment"; vendorId: string; vendorName: string; amount: number; date: string; method: string; reference: string; description: string; balanceBefore?: number; receiptUrl?: string; duplicate?: string }
  | { kind: "vendor"; name: string; type: "Material" | "Labor" | "Both"; phone: string; gstin: string; contactPerson: string; address: string }
  | { kind: "material"; name: string; unit: string; rate: number; hsn: string; gstRate: number; taxNote?: string }
  // A direct cost: spend not tied to a task (Cost Management -> Direct Costs).
  | { kind: "directCost"; amount: number; date: string; category: string; description: string; headId: string; headName: string; newHead: boolean }
  | { kind: "approve"; poNumber: string } // approve a Draft PO ("" = list the ones waiting)
  | { kind: "log" } // a daily work report: handed to the daily-log reader (bot/aiLog.ts)
  | { kind: "question"; topic: "stock" | "progress" | "payments" | "orders" | "general"; materialIds: string[]; question: string }
  | { kind: "other"; reply: string };

export interface ParseResult { transcript: string; prepared: Prepared }

const clip = (s: unknown, n: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const money = (v: unknown) => {
  const n = Math.round(Number(v) * 100) / 100;
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const METHODS = ["Bank Transfer", "Cheque", "Cash", "UPI"];
/** The categories the app's Add Direct Cost form offers (CostManagement.tsx). */
export const COST_CATEGORIES = ["Labor", "Equipment", "Subcontractor", "Transport", "Other"];
const GST = [0, 0.25, 3, 5, 12, 18, 28];

export function buildActionPrompt(ctx: PoContext, text: string | null): string {
  const list = (rows: string[]) => (rows.length ? rows.join("\n") : "(none)");
  return `You turn a construction company's typed or spoken request into ONE action in their project management app.
The request may be in English, Tamil, Hindi, or a mix (written in any script, or spoken).
${text === null ? "The request is the attached audio. Write what was said, in its original language, as \"transcript\"." : `REQUEST: ${clip(text, 1500)}`}
Today is ${ctx.today}. Dates are day first in India ("5/12" is 5 December). Amounts are rupees; "1.5 lakh" = 150000, "2 crore" = 20000000, "50k" = 50000.

HEADS for direct costs (id | name):
${list((ctx.heads || []).map((h) => `${h.id} | ${h.name}`))}

VENDORS (id | name):
${list(ctx.vendors.map((v) => `${v.id} | ${v.name}`))}

MATERIALS (id | name | unit | usual rate | HSN):
${list(ctx.materials.map((m) => `${m.id} | ${m.name} | ${m.unit} | ${m.rate || "?"} | ${m.hsn || "-"}`))}

Choose "intent":
- "create_po": order/buy/raise a PO for materials. Fill "vendorId" (from VENDORS, by meaning and spelling; null if none), "items": one entry for EVERY material asked for, never fewer (an order for cement and steel has two) [{"itemId" from MATERIALS, "name" as the user said it, "qty" in its unit, "nos", "rate" only if a price per unit is said else null, "rateIncludesGst", "hsn", "gstRate"}], "expectedDeliveryDate" (YYYY-MM-DD, not before today, or null), "notes". Materials that match nothing go in "unmatched".
  "rateIncludesGst": true when the user says the price INCLUDES GST ("325 including GST", "with GST", "inclusive", "GST included", "all-in with tax"); false when they say excluding GST, plus GST, or say nothing. Give "rate" exactly as said; do NOT remove the GST yourself.
  Steel bars asked for as a NUMBER of bars ("12mm 150 nos", "100 rods of 16mm", "8mm - 40 numbers"): choose the material of that size, put the count in "nos" and leave "qty" null. Do NOT convert to kg or tonnes yourself; the app does it. Otherwise "nos" is null.
  "hsn" and "gstRate": only for a chosen material whose HSN above is "-": the Indian HSN code (4, 6 or 8 digits) and the current GST rate (%) you believe apply. Otherwise null.
- "vendor_payment": money PAID BY US to a vendor/supplier/subcontractor ("paid ABC Traders 1.2 lakh", "payment made to ..."). Fill "vendorId" (from VENDORS, by meaning and spelling; null if none matches), "amount", "date" (YYYY-MM-DD, today if not said, never in the future), "method" (one of ${METHODS.join(", ")}), "reference", "description".
- "client_payment": money RECEIVED from the client/owner for this project (never a payment made to a vendor). Fill "amount", "date" (YYYY-MM-DD, today if not said, never in the future), "method" (one of ${METHODS.join(", ")}), "reference" (cheque/UTR/transaction number or ""), "description".
- "direct_cost": an expense to record in the project's costs that is not a vendor payment or a purchase order ("make a direct cost entry", "add expense", "miscellaneous 2135", "diesel 4000 for the JCB", "tea and snacks for workers 600"). Fill "amount", "date" (YYYY-MM-DD, today if not said, never in the future), "category" (one of ${COST_CATEGORIES.join(", ")}: "Other" for miscellaneous, petty and general expenses), "description" (what it was for, in English, e.g. "Miscellaneous"), "headId" (the head from HEADS it belongs under, by meaning and spelling, or null), and "headName" (only when no head in HEADS fits and the user names one, e.g. "under Site expenses" or "as miscellaneous" -> "Miscellaneous"; else "").
- "add_vendor": add a new vendor/supplier/subcontractor. Fill "vendor": {"name","type" ("Material", "Labor" or "Both"),"phone","gstin","contactPerson","address"} ("" for anything not said).
- "add_material": add a new material to the project's inventory. Fill "material": {"name","unit" (bag, kg, MT, cft, cum, sqft, rmt, nos, litre, load),"rate" (or 0),"hsn" (the Indian HSN code for it, 4-8 digits, said or your best knowledge),"gstRate" (its current GST rate: ${GST.join(", ")})}.
- "approve_po": approve a purchase order, or see which are waiting for approval ("approve PO 12", "pending approvals"). Fill "poNumber" with the number said (e.g. "PO-2026-0012" or just "12"), or "" for all waiting.
- "daily_log": a report of work done today on site (progress %, labour, materials used, equipment). Fill nothing else.
- "question": the user asks about this project's data. Fill "topic": "stock" (material quantities left), "progress" (schedule, % done, delays), "payments" (client payments, balance), "orders" (purchase orders and deliveries), or "general"; "materialIds" for any materials named; "question" restated briefly in English.
- "other": anything else. Put a one-sentence "reply" saying what you can do: purchase orders and approving them, payments to vendors and from the client, direct cost entries, new vendors and materials, daily logs, and questions about stock, progress, payments and orders.
Never invent an id.

Answer with JSON only:
{"intent":"...","transcript":"","poNumber":"","vendorId":null,"items":[],"expectedDeliveryDate":null,"notes":"","unmatched":[],"amount":0,"date":null,"method":"","reference":"","description":"","category":"","headId":null,"headName":"","vendor":{},"material":{},"topic":"","materialIds":[],"question":"","reply":""}`;
}

export function sanitizeAction(raw: any, ctx: PoContext, typedText: string | null): ParseResult {
  const transcript = typedText ?? clip(raw?.transcript, 1500);
  const out = (prepared: Prepared): ParseResult => ({ transcript, prepared });
  const intent = String(raw?.intent || "");

  if (intent === "create_po") {
    const r = sanitizeCommand({ ...raw, intent: "create_po" }, ctx, typedText);
    if (r.kind === "po") return out({ kind: "po", draft: r.draft, unmatched: r.unmatched, missingVendor: r.missingVendor });
  }
  if (intent === "client_payment") {
    const amount = money(raw.amount);
    const d = String(raw.date || "");
    const date = /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= ctx.today ? d : ctx.today;
    if (amount) {
      return out({
        kind: "payment",
        amount,
        date,
        method: METHODS.includes(raw.method) ? raw.method : "Bank Transfer",
        reference: clip(raw.reference, 60),
        description: clip(raw.description, 200) || "Client payment",
      });
    }
    return out({ kind: "other", reply: "How much was received? For example: \"Received 2 lakh from the client by UPI today, ref 4471\"." });
  }
  if (intent === "vendor_payment") {
    const amount = money(raw.amount);
    const d = String(raw.date || "");
    const v = ctx.vendors.find((x) => x.id === String(raw.vendorId ?? ""));
    if (!amount) return out({ kind: "other", reply: "How much was paid, and to which vendor? For example: \"Paid ABC Traders 1.2 lakh by UPI today, ref 4471\"." });
    if (!v) return out({ kind: "other", reply: "Which vendor was paid? It must already be in this project's vendors (Procurement → Vendors). Say the name as it appears there." });
    return out({
      kind: "vendorPayment", vendorId: v.id, vendorName: v.name, amount,
      date: /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= ctx.today ? d : ctx.today,
      method: METHODS.includes(raw.method) ? raw.method : "Bank Transfer",
      reference: clip(raw.reference, 60), description: clip(raw.description, 200),
    });
  }
  if (intent === "direct_cost") {
    const amount = money(raw.amount);
    if (!amount) return out({ kind: "other", reply: "How much was spent, and on what? For example: \"Direct cost 2,135 for miscellaneous on 14/11\"." });
    const d = String(raw.date || "");
    // The head: one of the project's by id, else by the name said (any
    // spelling of an existing one), else a new head to add on Confirm.
    const heads = ctx.heads || [];
    const said = clip(raw.headName, 60);
    const head = heads.find((h) => h.id === String(raw.headId ?? "")) || (said ? heads.find((h) => h.name.trim().toLowerCase() === said.toLowerCase()) : undefined);
    return out({
      kind: "directCost",
      amount,
      date: /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= ctx.today ? d : ctx.today,
      category: COST_CATEGORIES.includes(raw.category) ? raw.category : "Other",
      description: clip(raw.description, 200) || "Direct cost",
      headId: head?.id || "",
      headName: head?.name || said,
      newHead: !head && !!said,
    });
  }
  if (intent === "add_vendor") {
    const v = raw.vendor || {};
    const name = clip(v.name, 80);
    const gstin = clip(v.gstin, 15).toUpperCase();
    if (name) {
      return out({
        kind: "vendor",
        name,
        type: ["Material", "Labor", "Both"].includes(v.type) ? v.type : "Material",
        phone: clip(v.phone, 20).replace(/[^\d+ ]/g, ""),
        gstin: /^[0-9]{2}[A-Z0-9]{13}$/.test(gstin) ? gstin : "",
        contactPerson: clip(v.contactPerson, 60),
        address: clip(v.address, 200),
      });
    }
  }
  if (intent === "add_material") {
    const m = raw.material || {};
    const name = clip(m.name, 80);
    if (name) {
      const said = clip(m.hsn, 8).replace(/\D/g, "");
      // Sitetru's checked list first; otherwise the model's HSN/GST, marked for checking.
      const listed = lookupTax(name);
      const aiHsn = [4, 6, 8].includes(said.length) ? said : "";
      const aiGst = GST.includes(Number(m.gstRate)) ? Number(m.gstRate) : 0;
      return out({
        kind: "material",
        name,
        unit: clip(m.unit, 12) || "nos",
        rate: money(m.rate),
        ...(listed
          ? { hsn: aiHsn.slice(0, 4) === listed.hsn ? aiHsn : listed.hsn, gstRate: listed.gstRate, taxNote: "from Sitetru's checked list" }
          : { hsn: aiHsn, gstRate: aiGst, ...(aiHsn ? { taxNote: "AI suggestion, please check" } : {}) }),
      });
    }
  }
  if (intent === "approve_po") return out({ kind: "approve", poNumber: clip(raw.poNumber, 20).toUpperCase() });
  if (intent === "daily_log") return out({ kind: "log" });
  if (intent === "question") {
    const topics = ["stock", "progress", "payments", "orders", "general"] as const;
    const ids = new Set(ctx.materials.map((m) => m.id));
    return out({
      kind: "question",
      topic: (topics as readonly string[]).includes(raw.topic) ? raw.topic : "general",
      materialIds: (Array.isArray(raw.materialIds) ? raw.materialIds : []).map(String).filter((x: string) => ids.has(x)).slice(0, 10),
      question: clip(raw.question, 300) || transcript.slice(0, 300),
    });
  }
  return out({
    kind: "other",
    reply: clip(raw?.reply, 300) || "I can prepare purchase orders, record client payments and direct costs, add vendors and materials, log daily work, and answer questions about stock, progress, payments and orders. For example: \"Order 100 bags of cement from ABC Traders\".",
  });
}

/**
 * Whether a reading by the smaller, cheaper model (Flash-Lite) is too weak to
 * show, so the request is read again by full Flash: it gave up, or a purchase
 * order is missing its vendor or a material, or a voice note came back with no
 * words. null when the reading is good enough to preview. The preview and
 * Confirm still guard every action either way.
 */
export function needsBetterRead(r: ParseResult, fromAudio: boolean): string | null {
  const p = r.prepared;
  if (fromAudio && !r.transcript.trim()) return "no transcript";
  if (p.kind === "other") return "gave up";
  if (p.kind === "po") {
    if (!p.draft.items.length) return "no material matched";
    if (p.missingVendor) return "no vendor matched";
    if (p.unmatched.length) return "some materials unmatched";
  }
  return null;
}

/** Which permission each prepared action needs (permissions.ts). */
export function actionFor(p: Prepared): import("./permissions").Action | null {
  switch (p.kind) {
    case "po": return "po.create";
    case "approve": return "po.approve";
    case "payment": return "payment.create";
    case "vendorPayment": return "vendorpay.create";
    case "vendor": return "vendor.create";
    case "material": return "material.create";
    case "directCost": return "cost.create";
    case "log": return "log.create";
    case "question": return p.topic === "payments" || p.topic === "orders" ? "ask.money" : "ask.site";
    default: return null;
  }
}
