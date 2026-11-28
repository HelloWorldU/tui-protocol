import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { loadCases } from "./cases.ts";
import { runConformance, type TargetFactory } from "./runner.ts";

// Runs the conformance cases against a target module that exports
// `createTarget()`, or against the reference endpoint when none is given.
const { values } = parseArgs({
  options: {
    target: { type: "string" },
    case: { type: "string" },
  },
});

const modulePath = values.target === undefined
  ? new URL("./reference-target.ts", import.meta.url).href
  : pathToFileURL(path.resolve(values.target)).href;
const targetModule = (await import(modulePath)) as { createTarget?: TargetFactory };
if (typeof targetModule.createTarget !== "function") {
  console.error(`${modulePath} does not export createTarget().`);
  process.exit(2);
}

const cases = loadCases().filter((candidate) => values.case === undefined || candidate.id.startsWith(values.case));
const results = await runConformance(targetModule.createTarget, cases);
for (const result of results) {
  const mark = result.status === "pass" ? "pass" : result.status === "fail" ? "FAIL" : "skip";
  const note = result.reason === undefined ? "" : ` — ${result.reason}`;
  const uninspected = result.uninspected > 0 ? ` (${result.uninspected} inspect step(s) not run)` : "";
  console.log(`${mark}  ${result.id}${note}${uninspected}`);
}
const count = (status: string) => results.filter((result) => result.status === status).length;
console.log(`\n${count("pass")} passed, ${count("fail")} failed, ${count("skip")} skipped, ${results.length} cases`);
process.exitCode = count("fail") > 0 ? 1 : 0;
