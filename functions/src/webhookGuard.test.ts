import { describe, it, expect } from "vitest";
import { webhookRequestProblem } from "./webhookGuard";

describe("public webhook: requests turned away before the signature check", () => {
  it("a browser or scanner opening the URL gets 405, not a crash", () => {
    expect(webhookRequestProblem("GET", undefined)).toEqual({ status: 405, text: "method not allowed" });
    expect(webhookRequestProblem("HEAD", undefined)?.status).toBe(405);
    expect(webhookRequestProblem(undefined, undefined)?.status).toBe(405);
  });
  it("a POST with no body gets 400", () => {
    expect(webhookRequestProblem("POST", undefined)).toEqual({ status: 400, text: "empty body" });
    expect(webhookRequestProblem("POST", Buffer.alloc(0))?.status).toBe(400);
  });
  it("a POST with a body goes on to the signature check", () => {
    expect(webhookRequestProblem("POST", Buffer.from('{"event":"payment.captured"}'))).toBeNull();
    expect(webhookRequestProblem("post", "{}")).toBeNull();
  });
});
