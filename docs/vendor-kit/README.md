# Terminal Vendor Kit

Status: complete first version, 2026-11-28. Everything a terminal maker needs
to judge the protocol and add its receiver side, in reading order.

| Piece | What it gives you |
| --- | --- |
| [Protocol summary](protocol-summary.md) | The model, the wire, and what a terminal guarantees, in one read |
| [Side-by-side demonstration](../../prototypes/integration/tabby-demo/side-by-side.md) | One Pi session shown in a stock view and a protocol view in one Tabby window |
| [Reference implementation](../../terminal/README.md) | The terminal module: protocol state, content rules, and responses, embeddable under Apache-2.0 |
| [Integration guide](integration-guide.md) | The byte path, the adapter boundary, and what your history must do |
| [Conformance suite](../../conformance/README.md) | 75 automated wire-level cases, runnable against any receiver |
| [Native behavior checklist](../../conformance/checklist.md) | Manual checks for reading position, history, selection, copy, and search |

For motivation and evidence, start with
[why this project exists](../why-this-project.md); for the exact rules, the
[protocol drafts](../README.md).

## What adopting it asks of a terminal

- Recognize one OSC sequence and answer on the application's input.
- Keep Blocks as identifiable ranges of your own history, editable in place.
- Preserve the native behavior your users already have while those ranges
  change.

The feature is optional at both ends. A terminal that does nothing keeps
working: applications receive no answer and keep their ordinary rendering.
A terminal can also support only `text/plain` first and add the optional
content types later.

## Status

The drafts are not a stable specification, and the reference modules are
experimental and unpublished. The receiver has run in a browser host and as
a [Tabby plugin](../../prototypes/integration/tabby-demo/README.md) with the
real Pi interface, on Windows only. Multiplexers, SSH, other platforms, and
provenance of frames are open; the [summary](protocol-summary.md#not-yet-defined)
lists them. Questions and reports are welcome as issues in the
[repository](https://github.com/HelloWorldU/tui-protocol).
