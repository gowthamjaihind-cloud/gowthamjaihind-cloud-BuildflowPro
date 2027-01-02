// Copies the cost maths into the Cloud Functions, which cannot import from src/.
// Run after changing any of these files: node scripts/sync-cost-totals.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const TARGET = "functions/src/shared/costs";
export const FILES = ["src/lib/projectCostTotals.ts", "src/lib/labourCost.ts", "src/lib/equipmentLine.ts", "src/lib/dailyLogIssues.ts", "src/lib/timeKey.ts", "src/utils/num.ts"];
export const copyOf = (file, text) => `// COPY of ${file}, made by scripts/sync-cost-totals.mjs. Do not edit here.\n${text.replace('"../utils/num"', '"./num"')}`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(join(ROOT, TARGET), { recursive: true });
  for (const f of FILES) writeFileSync(join(ROOT, TARGET, f.split("/").pop()), copyOf(f, readFileSync(join(ROOT, f), "utf8")));
}
