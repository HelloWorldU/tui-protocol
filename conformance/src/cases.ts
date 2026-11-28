import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * The JSON case format. README.md documents it for implementations in other
 * languages; these types are the TypeScript runner's reading of it.
 */
export interface CaseFile {
  readonly suite: string;
  readonly description: string;
  readonly cases: readonly ConformanceCase[];
}

export interface ConformanceCase {
  /** Stable identifier, `<suite>.<scenario>`. */
  readonly id: string;
  /** The observable scenario and its expected outcome. */
  readonly title: string;
  /** Draft sections the case tests, as repository-relative links with anchors. */
  readonly spec: readonly string[];
  /** Optional content types the target must advertise; otherwise the case is skipped. */
  readonly requires?: readonly string[];
  /** Optional content types the target must not advertise; otherwise the case is skipped. */
  readonly requiresAbsent?: readonly string[];
  /** `capability` sends a query first; `context` also opens a Context bound to `$ctx`. */
  readonly prelude?: "capability" | "context";
  readonly steps: readonly Step[];
}

export type Step = SendStep | InspectStep;

export interface SendStep {
  /** Parts concatenated into one byte chunk of the TUI-to-terminal stream. */
  readonly send: readonly Part[];
  /** `bytes` delivers the chunk one byte per write. */
  readonly split?: "bytes";
  /** Every Message the terminal writes back while processing the chunk, in order. */
  readonly expect: readonly JsonValue[] | { readonly anyOf: readonly (readonly JsonValue[])[] };
}

export interface InspectStep {
  readonly inspect: { readonly context: string; readonly block: string };
  /** The Block's logical text and lifecycle, or null when no such Block exists. */
  readonly expectBlock: { readonly text: JsonValue; readonly lifecycle: "mutable" | "sealed" } | null;
}

export type Part =
  | { readonly message: JsonValue }
  | { readonly json: string }
  | { readonly text: string }
  | { readonly fragments: { readonly message: JsonValue; readonly frameId: number; readonly indices: readonly number[] } };

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

const casesDirectory = fileURLToPath(new URL("../cases/", import.meta.url));

/** Loads every case file shipped with the suite, in file-name order. */
export function loadCaseFiles(directory = casesDirectory): readonly CaseFile[] {
  return readdirSync(directory)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => JSON.parse(readFileSync(`${directory}/${name}`, "utf8")) as CaseFile);
}

export function loadCases(directory = casesDirectory): readonly ConformanceCase[] {
  return loadCaseFiles(directory).flatMap((file) => file.cases);
}

export function isSendStep(step: Step): step is SendStep {
  return "send" in step;
}
