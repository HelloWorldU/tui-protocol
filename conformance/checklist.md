# Native Behavior Checklist

The automated cases observe only bytes and logical Block state. The behaviors
below happen in the terminal's own history, viewport, and interaction, so a
person checks them in the running terminal. Each item names its draft section;
the section is authoritative where this summary is shorter.

Drive the terminal with any application that speaks the protocol, for example
the [multi-round example](../examples/multi-round/README.md) or a short script
using the [TUI SDK](../sdk/README.md). Use enough content to scroll several
screens, and repeat the checks after a resize.

## Reading and following

1. **Reading anchor while another Block grows.** Scroll up so an earlier
   Block's line sits mid-viewport, then Extend or Update a different Block.
   The line you were reading stays on the same viewport row.
   ([Logical reading anchor](../docs/protocol/terminal-native-behavior.md#2-logical-reading-anchor))
2. **Tail following.** At the bottom, Append and Extend Blocks. The viewport
   keeps showing the newest content and never switches to history reading.
   ([Tail-following behavior](../docs/protocol/terminal-native-behavior.md#3-tail-following-behavior))
3. **ReplaceSuffix in the anchored Block.** Read a position in a Block's
   retained prefix, then ReplaceSuffix that Block. The position stays put; a
   reader inside the removed suffix lands at the replacement boundary.
   ([Updating the anchored Block](../docs/protocol/terminal-native-behavior.md#4-updating-the-anchored-block))
4. **Resize while reading.** Resize the window narrower and wider while
   reading history. The same logical line stays on the same row, or the
   closest row in a smaller viewport, and the terminal stays in history
   reading. ([Resize and reflow](../docs/protocol/terminal-native-behavior.md#6-resize-and-reflow))

## History integrity

5. **No duplication or loss.** After many Updates to an earlier Block, scroll
   through the whole history. Each Block and each piece of ordinary output
   appears exactly once, in order.
   ([Update history integrity](../docs/protocol/operations.md#3-history-integrity))
6. **Ordinary output between Blocks.** Print ordinary text between two Blocks,
   then grow the earlier Block. The ordinary text moves with later content and
   never joins a Block's line.
   ([Mixed ordinary output](../docs/protocol/terminal-native-behavior.md#11-mixed-ordinary-output))
7. **Capacity eviction.** With a small scrollback limit, push an early Block out
   of history, then Update it. The Update reports `resource_exhausted` and the
   Block does not reappear. A reader whose anchor was trimmed stays in history
   reading at the nearest later content.
   ([Scrollback capacity](../docs/protocol/terminal-native-behavior.md#5-scrollback-capacity))
8. **Frame-external invalidation.** Clear the screen with ordinary terminal
   controls while a Context owns visible Blocks. If the terminal can no longer
   trust those Blocks' rendering, later Operations on that Context report
   `context_not_open`.
   ([Frame-external invalidation](../docs/protocol/contexts.md#8-frame-external-invalidation))

## Selection, copy, and search

9. **Selection survives other changes.** Select text in one Block, then Append,
   Seal, or Extend other Blocks and resize. The selection stays on the same
   text and copies it.
   ([Selection and copying](../docs/protocol/terminal-native-behavior.md#7-selection-and-copying))
10. **Selection cleared by replacement.** Select text in a Block, then Update
    it. The selection disappears; copy never returns the old text.
11. **Copy across Block boundaries.** Select across two adjacent Blocks and
    across a Block and ordinary output. The copy separates them with exactly
    one LF.
12. **Search follows content.** Search for a word, then Update its Block so
    the word disappears and appears in another Block. Old matches vanish and
    the new one is found.
    ([Search](../docs/protocol/terminal-native-behavior.md#8-search))
13. **Active input.** While typing in the application's input line, update an
    earlier Block. The typed text, cursor, and any input-method composition are
    unchanged.
    ([Active input state](../docs/protocol/terminal-native-behavior.md#10-active-input-state))

## Optional content types

14. **`text/styled`.** Styles paint on the right characters, move with them on
    resize, and do not affect copy or search, which use the plain logical
    text. ([Styled text projections](../docs/protocol/styled-text.md#4-terminal-native-projections))
15. **`text/lines` layout.** At several widths, word-wrapped lines break at
    spaces, continuation prefixes appear on wrapped rows only, and fill lines
    span the full width.
    ([Wrap mode](../docs/protocol/lines-text.md#2-wrap-mode),
    [Continuation prefix](../docs/protocol/lines-text.md#3-continuation-prefix),
    [Fill line](../docs/protocol/lines-text.md#4-fill-line))
16. **`text/lines` projections.** Copying across a soft-wrapped row returns the
    logical text with no prefix and no inserted line break; search matches
    across soft breaks and never matches a prefix.
    ([Line projections](../docs/protocol/lines-text.md#6-terminal-native-projections))
