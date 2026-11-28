# Receiver Conformance Suite

A wire-level conformance suite for the terminal (receiver) side of the
protocol, the first piece of the terminal vendor kit planned in the
[next steps](../docs/design/next-stage-validation.md#next-steps). It plays the
TUI: it sends protocol bytes to a receiver and checks what comes back against
the [protocol drafts](../docs/README.md). The drafts stay authoritative; the
suite is experimental and follows them as they change.

## What it checks

The cases under `cases/` are language-neutral JSON, grouped by subject:

| File | Subject |
| --- | --- |
| [`01-capability.json`](cases/01-capability.json) | Negotiation, advertised optional types, retransmission, request-ID conflicts |
| [`02-context.json`](cases/02-context.json) | Context IDs, Block ID scope, idempotent and ordered closure, revoked authority |
| [`03-operations.json`](cases/03-operations.json) | The five Operations on `text/plain`, lifecycle and identity errors, the content-state precondition |
| [`04-structure.json`](cases/04-structure.json) | Closed schemas: correlated `invalid_message`, and silence without reliable identity |
| [`05-content.json`](cases/05-content.json) | Text as data, unknown and unadvertised content types |
| [`06-styled.json`](cases/06-styled.json) | `text/styled` content rules and span-aware editing |
| [`07-lines.json`](cases/07-lines.json) | `text/lines` content rules, line-aware editing, fill lines |
| [`08-framing.json`](cases/08-framing.json) | Fragmentation, invalid frames, abandoned assemblies, other traffic, the size limit |
| [`09-serialization.json`](cases/09-serialization.json) | The strict JSON profile and logical equality on retransmission |

Each case cites the draft sections it tests. Cases needing an optional
content type the receiver does not advertise are skipped, as are cases that
check the rejection of a type it does advertise.

Rendering, history, reading position, selection, copy, and search cannot be
observed on the wire. The [native behavior checklist](checklist.md) lists them
for a person to check in the running terminal.

## Run it

Against the project's reference receiver, the
[terminal module](../terminal/README.md) endpoint without a renderer:

```sh
pnpm conformance
```

Against your own receiver, write a module that exports `createTarget()` and
pass its path:

```sh
pnpm conformance --target path/to/my-target.ts
pnpm conformance --target path/to/my-target.ts --case lines.
```

`--case` runs the cases whose IDs start with the given prefix. The command
prints one line per case and exits non-zero when any case fails.

`pnpm test` runs the suite against the reference receiver with and without
optional content types, and against two deliberately broken receivers to
show that failures are detected
([`conformance.test.ts`](test/conformance.test.ts)).

## Connect a receiver

The runner creates a fresh target for every case, standing for one new
end-to-end connection
([`runner.ts`](src/runner.ts)):

```ts
interface ConformanceTarget {
  readonly optionalContentTypes: readonly string[];
  write(bytes: Uint8Array): Uint8Array | Promise<Uint8Array>;
  inspectBlock?(contextId: string, blockId: string):
    | { text: string; lifecycle: "mutable" | "sealed" }
    | undefined
    | Promise<...>;
  close?(): void | Promise<void>;
}
```

- `optionalContentTypes` is what the receiver advertises in its capability
  response; the suite checks the response against it.
- `write` delivers bytes of the TUI-to-terminal stream and returns every byte
  the receiver wrote back while processing them. Return only protocol frames:
  the suite treats any other byte as a failure.
- `inspectBlock`, if present, reports a Block's logical text (the text copy
  and search operate on) and lifecycle, or `undefined` when no such Block
  exists. Without it, inspection steps are skipped and counted in the output.

[`reference-target.ts`](src/reference-target.ts) is a complete, short
example. A receiver inside a terminal process can implement `write` by
feeding its protocol parser and collecting what it would write to the PTY.

## Case format

For a runner in another language, each file holds `{ suite, description,
cases }`; [`cases.ts`](src/cases.ts) gives the TypeScript types. A case has an
`id`, a `title` stating the expected outcome, `spec` links, optional
`requires` / `requiresAbsent` content types, an optional `prelude`, and
`steps`:

- `prelude: "capability"` first sends a capability query and expects the
  supported response; `"context"` also opens a Context and binds `$ctx`.
- A **send step** concatenates its `send` parts into one write (or one write
  per byte with `"split": "bytes"`) and lists every expected response Message
  in `expect`, or alternatives under `expect.anyOf`. Parts are:
  `message` (a Message object, serialized as JSON and framed), `json` (raw
  JSON text, framed as is), `text` (raw bytes, such as ordinary output or a
  hand-built frame), and `fragments` (selected frames of a framed Message
  with an explicit `frameId`).
- An **inspect step** names a `context` and `block` and expects
  `{ text, lifecycle }`, or `null` for no Block.

Strings of the form `$name` are placeholders. In an expected response, an
unbound placeholder captures the value, which must differ from every other
captured value; later uses must equal it. This is how cases follow the
terminal's own Context IDs. In sent Messages and quoted inside `json` text,
placeholders are replaced by their bound values. `$advertised` matches the
target's advertised optional types in any order and never `text/plain`.

Two macros build large strings: `{"$repeat": "x", "count": n}`, and
`{"$pad": "z", "toMessageBytes": n}`, which inside a sent Message pads it to
exactly `n` serialized bytes.

Responses are compared field by field after removing the optional human
`message` diagnostic, which is not part of the machine-readable contract.

## What a pass means

A pass shows that the receiver's responses and logical Block state match the
drafts for every applicable case. It does not show native behavior; for that,
use the checklist. Nor does it show resource limits beyond the framing limit,
behavior under slow consumers, or interoperability through multiplexers,
SSH, or other intermediaries. Where the drafts allow a choice, such as which
of several applicable error codes to report, the cases avoid depending on it.
A receiver can also pass while advertising no optional type; the skipped cases
show what it leaves out.
