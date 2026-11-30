import { describe, it, expect } from "vitest";
import { paymentModeOf, paymentBadge } from "./paymentMode";

describe("cash or online", () => {
  it("reads the form's choice and the chat's methods into Cash / Online", () => {
    expect(paymentModeOf("Cash")).toBe("Cash");
    expect(paymentModeOf("Online")).toBe("Online");
    expect(paymentModeOf("UPI")).toBe("Online");
    expect(paymentModeOf("Bank Transfer")).toBe("Online");
    expect(paymentModeOf("Cheque")).toBe("Cheque");
    expect(paymentModeOf(undefined)).toBe("");
  });
  it("shows the reference with online payments only", () => {
    expect(paymentBadge("Online", "UTR 4471")).toBe("Online · Ref UTR 4471");
    expect(paymentBadge("Cash", "x")).toBe("Cash");
    expect(paymentBadge("", "x")).toBe("");
  });
});
