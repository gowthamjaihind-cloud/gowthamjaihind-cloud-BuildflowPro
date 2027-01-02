import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
// @ts-ignore plain script, no types
import { FILES, TARGET, copyOf } from "../../../scripts/sync-cost-totals.mjs";

/** The cost link and the Cost Management screen must never disagree. */
describe("cost maths copies", () => {
  for (const f of FILES as string[]) {
    it(`${f} is copied unchanged`, () => {
      const copy = readFileSync(`${TARGET}/${f.split("/").pop()}`, "utf8");
      expect(copy === copyOf(f, readFileSync(f, "utf8")), "run: node scripts/sync-cost-totals.mjs").toBe(true);
    });
  }
});
