# Receiver Integration Guide

Status: vendor kit guide, 2026-11-28. How to add the receiver side of the
protocol to a terminal. It assumes the [protocol summary](protocol-summary.md);
the [drafts](../README.md) remain authoritative. Recommendations marked as
this project's experience come from its own hosts, not from the drafts.

## Two ways in

- **Embed the reference module.** A terminal written in JavaScript or
  TypeScript, including terminals built on xterm.js, can embed the
  [terminal module](../../terminal/README.md). It parses frames, keeps the
  protocol state, enforces every content rule, and encodes responses; you
  supply rendering and history. `pnpm build:terminal` produces a standalone
  ESM build with declarations under the Apache-2.0 license. The module is
  experimental and unpublished, so pin the commit you build from.
- **Implement it natively.** A terminal in another language implements the
  drafts directly. The [conformance cases](../../conformance/README.md) are
  JSON so they can drive that implementation too.

Either way, the work splits into the protocol layer, which the module or the
drafts fully specify, and the rendering layer, which only your terminal can
provide.

## The byte path

```text
PTY output ──► mixed decoder ──┬─ ordinary bytes ──► your terminal parser
                               └─ protocol events ─► endpoint ─► adapter ─► your history
PTY input  ◄── response frames ◄───────────────────── endpoint
```

With the reference module:

```ts
import { ProtocolStreamDecoder } from "@tui-protocol/protocol";
import {
  TerminalProtocolEndpoint,
  trialSessionLimits,
  type TerminalOperationAdapter,
} from "@tui-protocol/terminal";

const adapter: TerminalOperationAdapter = {
  // Before the Session commits: refuse what the renderer cannot take.
  prepare: (operation) => (renderer.canApply(operation) ? undefined : "resource_exhausted"),
  // After commit: synchronous; schedule the rendering change.
  accept: (operation) => renderer.enqueue(operation),
};

const endpoint = new TerminalProtocolEndpoint({
  completeBaselineSupported: true,       // an assertion, see below
  optionalContentTypes: ["text/styled"], // only types you implement completely
  resourceLimits: trialSessionLimits,
  operationAdapter: adapter,
});
const decoder = new ProtocolStreamDecoder({ emitOrdinaryData: true });

function onPtyOutput(bytes: Uint8Array): void {
  for (const event of decoder.push(bytes)) {
    if (event.type === "ordinary") {
      renderer.writeOrdinary(event.data); // in order with protocol rendering
      continue;
    }
    const { responseFrames, diagnostics } = endpoint.acceptDecoded(event);
    for (const frame of responseFrames) pty.writeInput(frame);
    for (const diagnostic of diagnostics) log(diagnostic);
  }
}
```

The rules that make this correct:

- **Feed every byte once, through one decoder.** Do not also pass the same
  bytes to your parser or to `endpoint.push()`, which has its own
  protocol-only decoder.
- **Keep one order.** Ordinary output and Block changes must reach history in
  byte-stream order. If your parser is asynchronous, queue protocol rendering
  behind it. ([Ordered application](../protocol/wire-requirements.md#3-ordered-application))
- **Answer the application, not the screen.** Response frames go to the PTY's
  input, as if typed. Write each response's frames contiguously, so no
  keystroke lands between fragments of one Message.
  ([Fragments are consecutive](../protocol/framing.md#4-single-frame-and-fragmented-messages))
- **Finish in order.** At end of stream, deliver `decoder.finish()` events
  first, then call `endpoint.finish()`, which closes the connection's open
  Contexts. A new connection gets a new endpoint.

## What you assert

`completeBaselineSupported: true` makes the endpoint answer capability
queries with `supported`. It is your claim that the terminal implements the
whole baseline, including the native behavior below, not something the
module can detect. Parsing Messages is not enough.
([Baseline completeness](../protocol/capabilities.md#2-baseline-completeness))
List an optional type only when its layout, reflow, and copy and search
projections are complete too. A terminal that is not ready leaves the flag
off; applications then fall back exactly as in a terminal that ignores the
protocol.

## The adapter boundary

The endpoint calls the adapter for each Block Operation that passed protocol
validation ([host adapter boundary](../../terminal/README.md#host-adapter-boundary)):

1. `prepare(operation)` runs before the Session commits. Return `undefined`
   to proceed, or `resource_exhausted` or `internal_error` to reject with no
   state change. This is where capacity checks belong, including rejecting
   edits to a Block that scrollback trimming has fully evicted.
   ([Scrollback capacity](../protocol/terminal-native-behavior.md#5-scrollback-capacity))
2. `accept(operation)` runs after the commit. It must not fail; schedule the
   rendering change and return. A thrown exception stops the endpoint.
3. If rendering later fails and history may be inconsistent, call
   `endpoint.abort(reason)`. The endpoint then refuses further input; retire
   the connection rather than continuing on uncertain state.
   ([Unrecoverable execution failure](../protocol/contexts.md#12-unrecoverable-execution-failure))

The adapter receives copies of committed Operations. Session snapshots,
`endpoint.context(id)`, are for diagnosis; your history is the source of
truth for what is displayed.

## What your history must do

These obligations are what `completeBaselineSupported` promises. The
[native behavior checklist](../../conformance/checklist.md) turns each into a
manual check.

| Obligation | Draft |
| --- | --- |
| Show each Block at its append position, between surrounding ordinary output | [Mixed ordinary output](../protocol/terminal-native-behavior.md#11-mixed-ordinary-output) |
| Change a Block in place, in scrollback too, without replaying old content | [Update](../protocol/operations.md#update) |
| Keep a reader's line on the same viewport row when other Blocks change height | [Logical reading anchor](../protocol/terminal-native-behavior.md#2-logical-reading-anchor) |
| Keep tail following at the bottom | [Tail following](../protocol/terminal-native-behavior.md#3-tail-following-behavior) |
| Reflow Blocks on resize without changing their content | [Resize and reflow](../protocol/terminal-native-behavior.md#6-resize-and-reflow) |
| Select, copy, and search on each Block's logical text | [Selection](../protocol/terminal-native-behavior.md#7-selection-and-copying), [search](../protocol/terminal-native-behavior.md#8-search) |
| Leave the input line, cursor, and composition alone | [Active input](../protocol/terminal-native-behavior.md#10-active-input-state) |
| Invalidate a Context when ordinary controls overwrite or clear its Blocks | [Invalidation](../protocol/contexts.md#8-frame-external-invalidation) |

To invalidate, call `endpoint.invalidateContext(id)`; later Operations on
that Context report `context_not_open`. Deciding which controls touch which
Block rows is your renderer's job, since only it knows where Blocks are.

A terminal's own buffer is the natural place for this. This project's hosts
had to reach into private xterm.js structures because xterm.js has no public
API for editing history lines; a terminal that owns its buffer does not need
that workaround. ([History API research](../design/next-stage-validation.md#next-steps))

## Applications that also draw with ANSI

Agent applications often keep their own editor and status line at the bottom
of the screen while their transcript goes into Blocks. The drafts do not
define screen regions; how a terminal keeps both coherent is its own design.
This project's experience, from running the stock Pi interface: keep Blocks
above an application-owned bottom region, infer that region from where the
application draws, restore the application's cursor after inserting Block
rows, and treat erases inside the region as legitimate. A resize that makes
the application clear the screen can re-materialize the Blocks instead of
invalidating them. See [region ownership](../design/host-region-ownership.md)
and the [Tabby plugin](../../prototypes/integration/tabby-demo/README.md).

## Lifetime and resources

- **Closed Contexts.** Their Blocks stay in history. Once your rendering no
  longer needs the Session's copy, `endpoint.reclaimClosedContext(id)`
  releases its memory without allowing the ID to be reused.
  ([Closed-Context reclamation](../design/trial-resource-budgets.md#closed-context-reclamation))
- **Budgets.** `resourceLimits` bounds retained protocol state;
  `trialSessionLimits` is a tested starting point, not a production sizing.
  `PendingInputBudget` bounds bytes you queue before processing. Exhausting
  identity or replay records stops the endpoint, because forgetting them
  would break the protocol's no-reuse rules.
  ([Trial resource budgets](../design/trial-resource-budgets.md))

## Transport and security considerations

- Support is end to end. A multiplexer or remote hop that drops OSC `9002` in
  either direction leaves the query unanswered, which is safe: the
  application falls back. One that forwards the exchange but redraws the
  screen itself, as multiplexers do, could break the history the outer
  terminal keeps. This project has not tested either path.
  ([Connection scope](../protocol/capabilities.md#6-connection-scope))
- The protocol has no provenance yet: any process writing to the terminal can
  send frames, as with other OSC features. Content cannot run terminal
  controls, since it is always data, and a Context cannot touch another
  Context's Blocks. This project's suggestion is a per-profile setting to turn
  the receiver off. ([Framing security boundary](../protocol/framing.md#9-security-boundary))
- Responses travel on the application's input. They are protocol frames, not
  text, and must not be shown or echoed.

## Lessons from this project's hosts

- Decode UTF-8 with a streaming decoder. Session chunks split characters,
  and per-chunk decoding corrupts them.
- A write path that reports completion before the parser has run can make a
  renderer sample a stale cursor. Wait for parser completion before
  measuring screen state. ([Tabby desktop evidence](../../prototypes/integration/tabby-demo/README.md#desktop-evidence-2026-10-26))
- Check compatibility before activating. If the host's internals are not what
  you tested, leave the query unanswered so applications fall back, instead
  of half-working.

## Verify

1. Wrap your receiver as a [conformance target](../../conformance/README.md#connect-a-receiver):
   `write` feeds bytes to your parser and returns what it would write to the
   PTY input. Run `pnpm conformance --target your-target.ts`.
2. Work through the [native behavior checklist](../../conformance/checklist.md)
   in the running terminal, at more than one width.
3. Try a real application: the
   [multi-round example](../../examples/multi-round/README.md) and, for
   region ownership, the [Pi stock-UI trial](../../prototypes/integration/pi-stock-ui/README.md).
