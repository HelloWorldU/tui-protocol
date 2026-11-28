import { ProtocolStreamDecoder, type Message } from "@tui-protocol/protocol";
import {
  isSendStep,
  loadCases,
  type ConformanceCase,
  type InspectStep,
  type JsonValue,
  type Part,
  type SendStep,
} from "./cases.ts";

/** What a Block looks like to the conformance suite: its logical text and lifecycle. */
export interface BlockObservation {
  readonly text: string;
  readonly lifecycle: "mutable" | "sealed";
}

/**
 * One end-to-end connection to the receiver under test. The runner creates a
 * fresh target for every case.
 */
export interface ConformanceTarget {
  /** The optional content types this receiver advertises; cases needing others are skipped. */
  readonly optionalContentTypes: readonly string[];
  /**
   * Delivers bytes of the TUI-to-terminal stream in order and returns every
   * byte the receiver wrote toward the TUI while processing them.
   */
  write(bytes: Uint8Array): Uint8Array | Promise<Uint8Array>;
  /** Optional: a Block's logical text and lifecycle, or undefined when it does not exist. */
  inspectBlock?(
    contextId: string,
    blockId: string,
  ): BlockObservation | undefined | Promise<BlockObservation | undefined>;
  close?(): void | Promise<void>;
}

export type TargetFactory = () => ConformanceTarget | Promise<ConformanceTarget>;

export interface CaseResult {
  readonly id: string;
  readonly title: string;
  readonly status: "pass" | "fail" | "skip";
  readonly reason?: string;
  /** Inspect steps not run because the target has no inspectBlock hook. */
  readonly uninspected: number;
}

const OSC_NUMBER = 9002;
const FRAMING_VERSION = 1;
const RAW_FRAGMENT_BYTES = 3072;
const placeholder = /^\$[A-Za-z][A-Za-z0-9_-]*$/;
const encoder = new TextEncoder();

class CaseFailure extends Error {}

export async function runConformance(
  createTarget: TargetFactory,
  cases: readonly ConformanceCase[] = loadCases(),
): Promise<CaseResult[]> {
  const results: CaseResult[] = [];
  for (const conformanceCase of cases) {
    results.push(await runCase(createTarget, conformanceCase));
  }
  return results;
}

export async function runCase(
  createTarget: TargetFactory,
  conformanceCase: ConformanceCase,
): Promise<CaseResult> {
  const { id, title } = conformanceCase;
  const target = await createTarget();
  try {
    const advertised = new Set(target.optionalContentTypes);
    const missing = (conformanceCase.requires ?? []).filter((type) => !advertised.has(type));
    const present = (conformanceCase.requiresAbsent ?? []).filter((type) => advertised.has(type));
    if (missing.length > 0 || present.length > 0) {
      const reason = missing.length > 0
        ? `requires ${missing.join(", ")}`
        : `requires that ${present.join(", ")} is not advertised`;
      return { id, title, status: "skip", reason, uninspected: 0 };
    }
    const run = new CaseRun(target);
    for (const [index, step] of [...prelude(conformanceCase), ...conformanceCase.steps].entries()) {
      try {
        if (isSendStep(step)) {
          await run.send(step);
        } else {
          await run.inspect(step);
        }
      } catch (error) {
        if (error instanceof CaseFailure) {
          return { id, title, status: "fail", reason: `step ${index + 1}: ${error.message}`, uninspected: run.uninspected };
        }
        throw error;
      }
    }
    return { id, title, status: "pass", uninspected: run.uninspected };
  } finally {
    await target.close?.();
  }
}

function prelude(conformanceCase: ConformanceCase): SendStep[] {
  if (conformanceCase.prelude === undefined) {
    return [];
  }
  const steps: SendStep[] = [{
    send: [{ message: { version: 1, kind: "capability.query", request_id: "prelude-capability", body: {} } }],
    expect: [{
      version: 1, kind: "capability.response", request_id: "prelude-capability",
      body: { outcome: "supported", optional_content_types: "$advertised" },
    }],
  }];
  if (conformanceCase.prelude === "context") {
    steps.push({
      send: [{ message: { version: 1, kind: "context.open", request_id: "prelude-context", body: {} } }],
      expect: [{
        version: 1, kind: "context.open.response", request_id: "prelude-context",
        context_id: "$ctx", body: { outcome: "opened" },
      }],
    });
  }
  return steps;
}

class CaseRun {
  readonly #target: ConformanceTarget;
  readonly #decoder = new ProtocolStreamDecoder({ emitOrdinaryData: true });
  #bindings = new Map<string, string>();
  #nextFrameId = 1;
  uninspected = 0;

  constructor(target: ConformanceTarget) {
    this.#target = target;
  }

  async send(step: SendStep): Promise<void> {
    const bytes = concat(step.send.map((part) => this.#partBytes(part)));
    const written: Uint8Array[] = [];
    if (step.split === "bytes") {
      for (let index = 0; index < bytes.length; index += 1) {
        written.push(await this.#target.write(bytes.subarray(index, index + 1)));
      }
    } else {
      written.push(await this.#target.write(bytes));
    }
    const actual = this.#decode(concat(written));
    const alternatives = Array.isArray(step.expect)
      ? [step.expect as readonly JsonValue[]]
      : (step.expect as { readonly anyOf: readonly (readonly JsonValue[])[] }).anyOf;
    const failures: string[] = [];
    for (const expected of alternatives) {
      const bindings = new Map(this.#bindings);
      const failure = matchMessages(expected, actual, bindings, this.#target.optionalContentTypes);
      if (failure === undefined) {
        this.#bindings = bindings;
        return;
      }
      failures.push(failure);
    }
    throw new CaseFailure(failures.join("; or "));
  }

  async inspect(step: InspectStep): Promise<void> {
    if (this.#target.inspectBlock === undefined) {
      this.uninspected += 1;
      return;
    }
    const contextId = this.#resolve(step.inspect.context);
    const blockId = this.#resolve(step.inspect.block);
    const observed = await this.#target.inspectBlock(contextId, blockId);
    if (step.expectBlock === null) {
      if (observed !== undefined) {
        throw new CaseFailure(`expected no Block ${JSON.stringify(blockId)}, found ${show(observed)}`);
      }
      return;
    }
    const expectedText = expandMacros(step.expectBlock.text);
    if (observed === undefined) {
      throw new CaseFailure(`expected Block ${JSON.stringify(blockId)}, found none`);
    }
    if (observed.text !== expectedText || observed.lifecycle !== step.expectBlock.lifecycle) {
      throw new CaseFailure(
        `Block ${JSON.stringify(blockId)}: expected ${show({ text: expectedText, lifecycle: step.expectBlock.lifecycle })}, found ${show(observed)}`,
      );
    }
  }

  #partBytes(part: Part): Uint8Array {
    if ("message" in part) {
      return concat(payloadFrames(this.#messageBytes(part.message), this.#takeFrameId()));
    }
    if ("json" in part) {
      // A quoted placeholder in raw JSON text becomes the bound value's JSON string.
      const json = part.json.replace(/"(\$[A-Za-z][A-Za-z0-9_-]*)"/g, (_, name: string) => JSON.stringify(this.#resolve(name)));
      return concat(payloadFrames(encoder.encode(json), this.#takeFrameId()));
    }
    if ("text" in part) {
      return encoder.encode(part.text);
    }
    const frames = payloadFrames(this.#messageBytes(part.fragments.message), part.fragments.frameId);
    return concat(part.fragments.indices.map((index) => {
      const frame = frames[index];
      if (frame === undefined) {
        throw new Error(`Case definition error: fragment ${index} does not exist.`);
      }
      return frame;
    }));
  }

  #messageBytes(message: JsonValue): Uint8Array {
    const substituted = this.#substitute(message);
    const padTarget = findPadTarget(substituted);
    if (padTarget === undefined) {
      return encoder.encode(JSON.stringify(expandMacros(substituted)));
    }
    const base = encoder.encode(JSON.stringify(expandMacros(substituted, 0))).length;
    if (base > padTarget) {
      throw new Error(`Case definition error: the unpadded Message already has ${base} bytes.`);
    }
    return encoder.encode(JSON.stringify(expandMacros(substituted, padTarget - base)));
  }

  #substitute(value: JsonValue): JsonValue {
    if (typeof value === "string") {
      return placeholder.test(value) ? this.#resolve(value) : value;
    }
    if (Array.isArray(value)) {
      return value.map((item) => this.#substitute(item));
    }
    if (value !== null && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, this.#substitute(item)]));
    }
    return value;
  }

  #resolve(value: string): string {
    if (!placeholder.test(value)) {
      return value;
    }
    const bound = this.#bindings.get(value);
    if (bound === undefined) {
      throw new Error(`Case definition error: ${value} is used before a response binds it.`);
    }
    return bound;
  }

  #takeFrameId(): number {
    return this.#nextFrameId++;
  }

  #decode(bytes: Uint8Array): Message[] {
    const messages: Message[] = [];
    for (const event of this.#decoder.push(bytes)) {
      if (event.type === "message") {
        messages.push(event.message);
      } else if (event.type === "error") {
        throw new CaseFailure(`the target wrote an invalid protocol frame or Message: ${event.reason}`);
      } else {
        throw new CaseFailure(`the target wrote non-protocol bytes ${show(new TextDecoder().decode(event.data))}`);
      }
    }
    return messages;
  }
}

/**
 * Frames one serialized payload as OSC 9002 fragments. This encoder is
 * deliberately independent of the reference codec so that cases can carry
 * payloads the codec refuses to produce, such as malformed JSON.
 */
export function payloadFrames(payload: Uint8Array, frameId: number): Uint8Array[] {
  const frames: Uint8Array[] = [];
  for (let offset = 0, index = 0; offset < payload.length; index += 1) {
    const end = Math.min(offset + RAW_FRAGMENT_BYTES, payload.length);
    const more = end < payload.length ? 1 : 0;
    const base64 = Buffer.from(payload.subarray(offset, end)).toString("base64");
    frames.push(encoder.encode(`\u001b]${OSC_NUMBER};${FRAMING_VERSION};${frameId};${index};${more};${base64}\u001b\\`));
    offset = end;
  }
  return frames;
}

function findPadTarget(value: JsonValue): number | undefined {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findPadTarget(item);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  if (value !== null && typeof value === "object") {
    const record = value as { readonly [key: string]: JsonValue };
    if (typeof record.$pad === "string" && typeof record.toMessageBytes === "number") {
      return record.toMessageBytes;
    }
    for (const item of Object.values(record)) {
      const found = findPadTarget(item);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

/**
 * Expands `{"$repeat": s, "count": n}` to `s` repeated n times, and
 * `{"$pad": s, "toMessageBytes": n}` to as many repetitions of the one-byte
 * `s` as make the serialized Message exactly n bytes.
 */
export function expandMacros(value: JsonValue, padCount?: number): JsonValue {
  if (Array.isArray(value)) {
    return value.map((item) => expandMacros(item, padCount));
  }
  if (value !== null && typeof value === "object") {
    const record = value as { readonly [key: string]: JsonValue };
    if (typeof record.$repeat === "string" && typeof record.count === "number") {
      return record.$repeat.repeat(record.count);
    }
    if (typeof record.$pad === "string") {
      if (padCount === undefined || encoder.encode(record.$pad).length !== 1) {
        throw new Error("Case definition error: $pad needs a one-byte string inside a sent Message.");
      }
      return record.$pad.repeat(padCount);
    }
    return Object.fromEntries(Object.entries(record).map(([key, item]) => [key, expandMacros(item, padCount)]));
  }
  return value;
}

function matchMessages(
  expected: readonly JsonValue[],
  actual: readonly Message[],
  bindings: Map<string, string>,
  advertised: readonly string[],
): string | undefined {
  const received = actual.map(withoutDiagnostics);
  if (expected.length !== received.length) {
    return `expected ${expected.length} response Message(s), received ${received.length}: ${show(received)}`;
  }
  for (const [index, item] of expected.entries()) {
    const failure = match(expandMacros(item), received[index], bindings, advertised, `response ${index + 1}`);
    if (failure !== undefined) {
      return `${failure} (received ${show(received[index])})`;
    }
  }
  return undefined;
}

/** The optional human diagnostic is not part of the machine-readable contract. */
function withoutDiagnostics(message: Message): unknown {
  const copy = structuredClone(message) as { kind: string; body: Record<string, unknown> };
  if (copy.kind === "protocol.error") {
    delete copy.body.message;
  }
  const error = copy.body.error as Record<string, unknown> | undefined;
  if (error !== undefined && typeof error === "object") {
    delete error.message;
  }
  return copy;
}

function match(
  expected: JsonValue,
  actual: unknown,
  bindings: Map<string, string>,
  advertised: readonly string[],
  path: string,
): string | undefined {
  if (expected === "$advertised") {
    if (!Array.isArray(actual) || actual.some((item) => typeof item !== "string")) {
      return `${path}: expected the advertised content type list`;
    }
    if (actual.includes("text/plain")) {
      return `${path}: baseline text/plain must not be listed as optional`;
    }
    const sorted = [...actual].sort();
    const wanted = [...advertised].sort();
    return sorted.length === wanted.length && sorted.every((item, index) => item === wanted[index])
      ? undefined
      : `${path}: expected optional content types ${show(wanted)}`;
  }
  if (typeof expected === "string" && placeholder.test(expected)) {
    if (typeof actual !== "string" || actual.length === 0) {
      return `${path}: expected a non-empty string for ${expected}`;
    }
    const bound = bindings.get(expected);
    if (bound !== undefined) {
      return bound === actual ? undefined : `${path}: expected ${expected} = ${show(bound)}`;
    }
    for (const [name, value] of bindings) {
      if (value === actual) {
        return `${path}: ${expected} must differ from ${name} (${show(value)})`;
      }
    }
    bindings.set(expected, actual);
    return undefined;
  }
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || actual.length !== expected.length) {
      return `${path}: expected ${show(expected)}`;
    }
    for (const [index, item] of expected.entries()) {
      const failure = match(item, actual[index], bindings, advertised, `${path}[${index}]`);
      if (failure !== undefined) return failure;
    }
    return undefined;
  }
  if (expected !== null && typeof expected === "object") {
    if (actual === null || typeof actual !== "object" || Array.isArray(actual)) {
      return `${path}: expected an object`;
    }
    const record = actual as Record<string, unknown>;
    const expectedKeys = Object.keys(expected).sort();
    const actualKeys = Object.keys(record).sort();
    if (expectedKeys.join("\u0000") !== actualKeys.join("\u0000")) {
      return `${path}: expected fields ${show(expectedKeys)}, received ${show(actualKeys)}`;
    }
    for (const key of expectedKeys) {
      const failure = match((expected as { readonly [key: string]: JsonValue })[key]!, record[key], bindings, advertised, `${path}.${key}`);
      if (failure !== undefined) return failure;
    }
    return undefined;
  }
  return expected === actual ? undefined : `${path}: expected ${show(expected)}`;
}

function concat(chunks: readonly Uint8Array[]): Uint8Array {
  const bytes = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

function show(value: unknown): string {
  const text = JSON.stringify(value) ?? String(value);
  return text.length > 300 ? `${text.slice(0, 300)}…` : text;
}
