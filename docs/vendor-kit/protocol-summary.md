# Protocol Summary for Terminal Makers

Status: vendor kit overview, 2026-11-28. This is a map of the
[protocol drafts](../README.md), written for someone deciding whether to
implement the terminal side. It defines nothing: each section links to the
draft that does, and the drafts win where this summary is shorter.

## The problem in one paragraph

An application such as an AI agent revises content it already printed: a
thinking indicator becomes a result, a tool call's progress becomes its
output. Once those rows are in scrollback they have no identity the
application can address, so today it either redraws, which disturbs the
reader's position and selection, or owns the whole viewport and
reimplements scrolling, selection, search, and copy. This protocol lets the
application name its content as Blocks and change them, while the terminal
keeps rendering, history, and native interaction. The
[project narrative](../why-this-project.md) gives the evidence.

## Who owns what

| The application owns | The terminal owns |
| --- | --- |
| Which Blocks exist and their content | Where Blocks appear in history and how they are drawn |
| When content changes and when it is final | Layout, wrapping, reflow on resize |
| Its fallback when the terminal does not support the protocol | Reading position, tail following, selection, copy, search |
| | Scrollback capacity and what is trimmed |

The application never moves the reader's viewport or sees terminal
interaction state. See the
[responsibility boundaries in RFC 0001](../rfcs/0001-mutable-terminal-history-and-reading-anchors.md#responsibility-boundaries).

## The model

- A **Context** is one application's namespace and authority. The terminal
  assigns its ID when the application opens it; closing it seals everything
  inside. ([Contexts](../protocol/contexts.md))
- A **Block** is one identifiable piece of content in a Context: an ID, a
  content snapshot, and a lifecycle, `mutable` or `sealed`. Blocks appear in
  history in the order they were appended.
- An **Operation** changes Blocks. There are five
  ([Operations](../protocol/operations.md)):

| Operation | Effect |
| --- | --- |
| Append | Create a Block at the end of history, mutable or already sealed |
| Update | Replace a mutable Block's complete content |
| Extend | Add text at a mutable Block's end |
| ReplaceSuffix | Keep a prefix of a mutable Block's text and replace the rest |
| Seal | Make a Block permanently unchangeable |

Extend and ReplaceSuffix name the Operation that produced the content they
build on, so a fragment never lands on content it was not written for. A
mismatch is rejected and the application resynchronizes with Update.
([Content-state identity](../protocol/operations.md#content-state-identity))

## A session on the wire

```text
TUI → terminal   capability.query                 Is the protocol supported?
terminal → TUI   capability.response  supported   Yes; optional types: text/styled, text/lines
TUI → terminal   context.open
terminal → TUI   context.open.response  opened    context_id chosen by the terminal
TUI → terminal   block.append, block.extend, ...  No response on success
terminal → TUI   protocol.error                   Only when an Operation is rejected
TUI → terminal   context.close
terminal → TUI   context.close.response  closed   Remaining Blocks are sealed
```

Each Message is one UTF-8 JSON object
([serialization](../protocol/serialization.md)), Base64-encoded into one or
more OSC frames ([framing](../protocol/framing.md)):

```text
ESC ] 9002 ; 1 ; frame_id ; fragment_index ; more ; base64-json ESC \
```

The application writes frames on its output stream; the terminal answers on
the application's input stream, never on screen. OSC `9002` is provisional.
Messages are capped at 1 MiB and split into 3072-byte fragments. Ordinary
output and protocol frames interleave in byte order, and ordinary output
stays ordinary terminal history between Blocks.
([Message kinds](../protocol/wire-format.md#2-message-kinds),
[schemas](../protocol/message-schemas.md))

## Content types

- `text/plain` is the baseline every supporting terminal implements. Escape
  sequences inside it are data, never executed.
  ([Plain text](../protocol/plain-text.md))
- `text/styled` adds per-span colors and emphasis.
  ([Styled text](../protocol/styled-text.md))
- `text/lines` adds per-line wrap mode, a continuation prefix for wrapped
  rows (hanging indents, quote markers), and full-width fill lines, which the
  terminal applies at every width.
  ([Line layout text](../protocol/lines-text.md))

A terminal advertises only the optional types it fully implements; the
application uses only what was advertised.
([Capabilities](../protocol/capabilities.md#4-complete-type-support))

## What the terminal guarantees

- **Reading stays put.** When an Operation changes a Block the user is not
  reading, the line being read stays on the same viewport row. A user at the
  bottom keeps following new output.
- **History stays whole.** Every Block and every piece of ordinary output
  appears once, in order; an Update is not realized by replaying old content.
- **Native interaction keeps working.** Selection, copy, and search act on
  each Block's logical text and follow content as it moves or reflows.
- **Capacity stays the terminal's.** Trimming may remove old Blocks; a fully
  trimmed Block cannot be edited again.

See [terminal-native behavior](../protocol/terminal-native-behavior.md) for
the exact rules, including what happens to a selection inside a changed Block.

## Failures and fallback

- Operations are one-way and atomic: success is silent, and a rejected
  Operation changes nothing and returns a `protocol.error` with a stable code.
  ([Error codes](../protocol/error-codes.md))
- Malformed bytes without a trustworthy identity are dropped without a
  response, and parsing resumes at the next frame.
- A terminal that does not know OSC `9002` ignores it, the query goes
  unanswered, and the application keeps its ordinary rendering. Nothing
  changes for terminals that do nothing.
- If ordinary terminal controls overwrite or clear a Block's rows so that its
  rendering can no longer be trusted, the owning Context is invalidated and
  later Operations on it are rejected.
  ([Frame-external invalidation](../protocol/contexts.md#8-frame-external-invalidation))

## Not yet defined

- Authentication and provenance: any process that can write to the terminal
  can send frames. ([Framing security boundary](../protocol/framing.md#9-security-boundary))
- Forwarding through multiplexers, SSH, and nested terminals.
- A coordinated, stable OSC number and selection among protocol versions.
- Behavior for abandoned Contexts and slow consumers.

The drafts are not a stable specification. RFC 0001–0003, which define the
model and both optional types, are Accepted; the wire details may still
change before a stable release.
