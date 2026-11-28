import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { ProtocolStreamDecoder, encodeMessageFrames, type Message } from "@tui-protocol/protocol";
import { isSendStep, loadCaseFiles, loadCases, type ConformanceCase, type JsonValue } from "../src/cases.ts";
import { createReferenceTarget } from "../src/reference-target.ts";
import { runConformance, type CaseResult, type ConformanceTarget } from "../src/runner.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const cases = loadCases();

function ids(results: readonly CaseResult[], status: CaseResult["status"]): string[] {
  return results.filter((result) => result.status === status).map((result) => result.id).sort();
}

function failures(results: readonly CaseResult[]): string {
  return results.filter((result) => result.status === "fail").map((result) => `${result.id}: ${result.reason}`).join("\n");
}

test("every case passes against the reference endpoint advertising text/styled and text/lines", async () => {
  const results = await runConformance(() => createReferenceTarget(["text/styled", "text/lines"]));
  assert.equal(failures(results), "");
  const expectedSkips = cases.filter((item) => (item.requiresAbsent ?? []).length > 0).map((item) => item.id).sort();
  assert.deepEqual(ids(results, "skip"), expectedSkips, "only cases needing an unadvertised type are skipped");
  assert.ok(results.every((result) => result.uninspected === 0), "the reference target inspects every Block");
});

test("every applicable case passes against the reference endpoint advertising no optional content type", async () => {
  const results = await runConformance(() => createReferenceTarget([]));
  assert.equal(failures(results), "");
  const expectedSkips = cases.filter((item) => (item.requires ?? []).length > 0).map((item) => item.id).sort();
  assert.deepEqual(ids(results, "skip"), expectedSkips, "only cases needing an optional type are skipped");
});

test("a target without the inspection hook still runs every send step and reports the inspect steps it skipped", async () => {
  const results = await runConformance(() => {
    const { inspectBlock: _, ...target } = createReferenceTarget();
    return target;
  });
  assert.equal(failures(results), "");
  assert.ok(results.some((result) => result.uninspected > 0));
});

test("a receiver that never sends protocol.error fails exactly the cases that expect one", async () => {
  const results = await runConformance(() => transformedTarget((message) => message.kind === "protocol.error" ? undefined : message));
  assert.deepEqual(ids(results, "fail"), casesExpecting((message) => message.kind === "protocol.error"));
});

test("a receiver that reports every rejected Operation as invalid_message fails exactly the cases expecting a more specific code", async () => {
  const results = await runConformance(() => transformedTarget((message) =>
    message.kind === "protocol.error" ? { ...message, body: { code: "invalid_message" } } : message));
  assert.deepEqual(
    ids(results, "fail"),
    casesExpecting((message) => message.kind === "protocol.error" && (message.body as { code?: unknown }).code !== "invalid_message"),
  );
});

test("case files are well formed: unique suite-prefixed IDs, steps, and spec links to existing draft sections", () => {
  const seen = new Set<string>();
  for (const file of loadCaseFiles()) {
    assert.ok(file.description.length > 0, `${file.suite} has a description`);
    for (const item of file.cases) {
      assert.ok(item.id.startsWith(`${file.suite}.`), `${item.id} starts with its suite name`);
      assert.ok(!seen.has(item.id), `${item.id} is unique`);
      seen.add(item.id);
      assert.ok(item.title.length > 0 && item.steps.length > 0, `${item.id} has a title and steps`);
      assert.ok(item.spec.length > 0, `${item.id} cites a draft section`);
      for (const link of item.spec) {
        const [file, anchor] = link.split("#");
        assert.ok(existsSync(`${root}${file}`), `${item.id}: ${file} exists`);
        assert.ok(anchor !== undefined && headingAnchors(`${root}${file}`).has(anchor), `${item.id}: ${link} names a heading`);
      }
    }
  }
});

/** The reference target with each response Message transformed or dropped. */
function transformedTarget(transform: (message: Message) => Message | undefined): ConformanceTarget {
  const reference = createReferenceTarget();
  const decoder = new ProtocolStreamDecoder();
  let frameId = 1;
  return {
    ...reference,
    write(bytes) {
      const output: Uint8Array[] = [];
      for (const event of decoder.push(reference.write(bytes) as Uint8Array)) {
        if (event.type !== "message") throw new Error("The reference target wrote an invalid frame.");
        const message = transform(event.message);
        if (message !== undefined) output.push(...encodeMessageFrames(message, frameId++));
      }
      return Buffer.concat(output);
    },
  };
}

/** IDs of the cases a target advertising both optional types runs that expect a matching response. */
function casesExpecting(predicate: (message: { readonly kind?: unknown; readonly body?: unknown }) => boolean): string[] {
  const contains = (messages: readonly JsonValue[]) =>
    messages.some((message) => predicate(message as { readonly kind?: unknown; readonly body?: unknown }));
  return cases
    .filter((item: ConformanceCase) => (item.requiresAbsent ?? []).length === 0)
    .filter((item: ConformanceCase) => item.steps.some((step) => {
      if (!isSendStep(step)) return false;
      return Array.isArray(step.expect)
        ? contains(step.expect as readonly JsonValue[])
        : (step.expect as { readonly anyOf: readonly (readonly JsonValue[])[] }).anyOf.every(contains);
    }))
    .map((item) => item.id)
    .sort();
}

/** Heading anchors as the documentation build generates them (myst_heading_anchors). */
function headingAnchors(file: string): Set<string> {
  const anchors = new Set<string>();
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    if (heading === null) continue;
    let slug = heading[1]!.toLowerCase().replace(/[^a-z0-9 _-]/g, "").replace(/ /g, "-");
    for (let suffix = 1; anchors.has(slug); suffix += 1) slug = `${slug.replace(/-\d+$/, "")}-${suffix}`;
    anchors.add(slug);
  }
  return anchors;
}
