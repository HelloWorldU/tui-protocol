# Documentation

This directory is the authoritative index for project documentation. The
repository README is a short introduction; design reasoning and research live
here.

For an introduction and grouped reading entry points, start with the
[documentation home](index.md).

## Current documents

| Document | Kind | Status |
|---|---|---|
| [Why this project exists](why-this-project.md) | Project narrative | Five-minute evidence summary for newcomers |
| [Building the documentation website](site.md) | Documentation tooling | Local preview and GitHub Pages |
| [RFC 0001: Mutable Terminal History and Reading Anchors](rfcs/0001-mutable-terminal-history-and-reading-anchors.md) | Requirements RFC | Accepted |
| [RFC 0002: Styled Text Content](rfcs/0002-styled-text-content.md) | Content-type RFC | Accepted |
| [RFC 0003: Line Layout Attributes](rfcs/0003-line-layout-attributes.md) | Content-type RFC | Accepted |
| [Operation semantics](protocol/operations.md) | Protocol draft | Draft |
| [Capability negotiation](protocol/capabilities.md) | Protocol draft | Draft |
| [Wire format requirements](protocol/wire-requirements.md) | Protocol draft | Draft |
| [Logical wire message model](protocol/wire-format.md) | Protocol draft | Draft |
| [Concrete message schemas](protocol/message-schemas.md) | Protocol draft | Draft |
| [Error codes](protocol/error-codes.md) | Protocol draft | Draft |
| [JSON serialization](protocol/serialization.md) | Protocol draft | Draft |
| [OSC carrier and framing](protocol/framing.md) | Protocol draft | Draft |
| [Content representation](protocol/content-representation.md) | Protocol draft | Draft |
| [Plain text content](protocol/plain-text.md) | Protocol draft | Draft |
| [Styled text content](protocol/styled-text.md) | Protocol draft | Draft |
| [Line layout text content](protocol/lines-text.md) | Protocol draft | Draft |
| [Protocol Context semantics](protocol/contexts.md) | Protocol draft | Draft |
| [Terminal-native behavior](protocol/terminal-native-behavior.md) | Protocol draft | Draft |
| [First prototype design notes](design/first-prototype.md) | Design note | Working note |
| [Next-stage validation plan](design/next-stage-validation.md) | Engineering assessment and priorities | Working plan; current state and ordered next steps (updated 2026-11-28) |
| [Pi rendering architecture](design/pi-rendering-architecture.md) | Upstream architecture research and integration assessment | Source trace at 0.86.1; 0.87 developments recorded 2026-09-25; trial evidence linked separately |
| [Pi stock-UI protocol trial](design/pi-stock-ui-trial.md) | Design note | Working draft; component-suppression patch points verified 2026-09-26 |
| [Pi stock-UI trial prototype](../prototypes/integration/pi-stock-ui/README.md) | Application integration experiment | Path B verified 2026-10-03; styled assistant Blocks 2026-10-19; text/lines assistant Blocks browser-verified 2026-10-24 (six checks through ConPTY) |
| [Tabby demo plugin](../prototypes/integration/tabby-demo/README.md) | Terminal integration prototype | Experimental; Tabby 1.0.238 desktop-verified: ordinary shell, sequential SDK applications, 20-round Pi, resize, and side-by-side recording; private-xterm and unlimited-session limits remain |
| [Stock and protocol side-by-side demonstration](../prototypes/integration/tabby-demo/side-by-side.md) | Paired demonstration | Verified 2026-10-27; one runtime and one tool call, real Tabby split view, resize, reading, search, and copy; presentation recording pending |
| [Terminal-host region ownership](design/host-region-ownership.md) | Design note | Implemented and browser-verified 2026-10-03 |
| [Adoption path and cold start](design/adoption-path.md) | Strategy note | Working note; what broad adoption means and the realistic ladder |
| [Pi session integration](../prototypes/integration/pi-session/README.md) | Application integration experiment | Local fixtures and finite OpenAI subscription trial through ConPTY/xterm; completion, search, cancellation, and recorded transport failure |
| [Pi reading UX comparison](../prototypes/integration/pi-session/ux/README.md) | Paired application/renderer experiment | Three fixed scenarios; regular Pi vs experimental protocol frontend, captured before PTY |
| [Pi entered-prompt multi-round trial](../prototypes/integration/pi-session/multi-round/README.md) | Interactive application experiment | Finite supporting-host trial: local native/lifecycle checks and a separate four-prompt subscription checkpoint |
| [Pi coding trial](../prototypes/integration/pi-session/coding/README.md) | Coding workflow experiment | Generated project: read, reproduce, edit, test, and follow up through the supporting terminal |
| [Block model prototype](../prototypes/block-model/README.md) | Executable prototype | Experimental |
| [xterm lines host](../prototypes/integration/xterm-lines-host/README.md) | Terminal-side integration prototype | Experimental; Pi's text/lines content matches Pi's layout at 60 and 36 columns, browser-verified 2026-10-20 |
| [Line layout prototype](../prototypes/line-layout/README.md) | Executable prototype | Experimental; RFC 0003 layout engine reproduces Pi's layout at 36 and 60 columns |
| [TypeScript TUI SDK](../sdk/README.md) | Application-facing API | Experimental; local JavaScript build, unpublished |
| [Streaming text example](../examples/streaming-text/README.md) | SDK application example | Experimental; built JavaScript and application-owned fallback |
| [Terminal host example](../examples/terminal-host/README.md) | Terminal integration example | Experimental; depends on prototype xterm adapter |
| [Multi-round application example](../examples/multi-round/README.md) | Interactive SDK application example | Experimental; three simulated rounds through bundled ConPTY |
| [Ingress pressure experiment](../prototypes/integration/ingress-pressure/README.md) | Integration measurement | Experimental; in-process backlog under a controlled render stall |
| [PTY pressure experiment](../prototypes/integration/pty-pressure/README.md) | Transport integration measurement | Experimental; browser byte credits and bundled-ConPTY pause/resume |
| [Producer-side ConPTY waiting](../prototypes/integration/pty-pressure/upstream.md) | Transport isolation measurement | Experimental; normal versus paused reads with independent producer timing |
| [Browser hold and producer waiting](../prototypes/integration/pty-pressure/composed.md) | Transport integration measurement | Experimental; larger browser workload with overlapping producer write delay |
| [Stalled browser consumption](../prototypes/integration/pty-pressure/stalled.md) | Transport failure experiment | Experimental; local consumption timeout and child shutdown |
| [Trial resource budgets](design/trial-resource-budgets.md) | Implementation policy | Experimental; retained-state and pending-input accounting |
| [Trial content samples](design/trial-content-samples.md) | Integration evidence | Experimental; fixed text corpus, resize, and safe rejection boundaries |
| [Renderer-owned layout and reflow](design/renderer-layout-and-reflow.md) | Integration evidence and design inference | Working note 2026-10-19; Pi's markdown layout at one width versus terminal reflow at others |
| [Terminal protocol module](../terminal/README.md) | Terminal-facing execution | Experimental; local JavaScript build, unpublished |
| [Terminal vendor kit](vendor-kit/README.md) | Entry point for terminal makers | First complete version 2026-11-28 |
| [Protocol summary for terminal makers](vendor-kit/protocol-summary.md) | Vendor kit: overview of the drafts | Map only; the drafts are authoritative |
| [Receiver integration guide](vendor-kit/integration-guide.md) | Vendor kit: host-adapter guide | Byte path, adapter boundary, history obligations, this project's host lessons |
| [Receiver conformance suite](../conformance/README.md) | Vendor kit: automated wire-level checks | Experimental; 75 JSON cases pass against the reference endpoint, 2026-11-28 |
| [Native behavior checklist](../conformance/checklist.md) | Vendor kit: manual checks | Experimental; reading, history, selection, copy, and search in a running terminal |
| [Terminal protocol endpoint](../prototypes/integration/protocol-endpoint/README.md) | Experiment record | Implementation and tests moved to terminal/ |
| [PTY transport probe](../prototypes/integration/pty-transport/README.md) | Transport integration probe | Experimental; tested system/bundled ConPTY outcomes recorded |
| [Real PTY demonstration](../prototypes/integration/pty-demo/README.md) | Process-to-browser integration prototype | Experimental; fixed Windows bundled-ConPTY scenario |
| [xterm protocol endpoint](../prototypes/integration/xterm-protocol-endpoint/README.md) | Integration prototype | Experimental |
| [xterm browser protocol endpoint](../prototypes/integration/xterm-browser-protocol-endpoint/README.md) | Browser integration prototype | Experimental |
| [xterm browser selection and copy](../prototypes/integration/xterm-browser-selection/README.md) | Browser integration prototype | Experimental |
| [xterm browser search](../prototypes/integration/xterm-browser-search/README.md) | Browser integration prototype | Experimental |
| [xterm browser content metadata](../prototypes/integration/xterm-browser-metadata/README.md) | Browser integration prototype | Experimental |
| [xterm browser active input state](../prototypes/integration/xterm-browser-input-state/README.md) | Browser integration prototype | Experimental |
| [Protocol session prototype](../prototypes/protocol-session/README.md) | Experiment record | Implementation and tests moved to terminal/ |
| [Shared TypeScript protocol code](../protocol/README.md) | Shared implementation | Experimental; included in SDK build, unpublished |
| [xterm-headless OSC spike](../prototypes/xterm-headless/README.md) | Feasibility spike | Experimental |
| [Prior art and project evidence](prior-art.md) | Research note | Living document |
| [RFC process](rfcs/README.md) | Project policy | Active |

RFC 0001 is the current foundation of the project. It defines the problem,
project goals, initial responsibility boundaries, and the minimal Block and
Operation model. Detailed agreed semantics are consolidated under
`docs/protocol/` while they remain drafts.

## Repository layout

The three reusable TypeScript modules are private pnpm workspace packages:
`@tui-protocol/protocol`, `@tui-protocol/sdk`, and `@tui-protocol/terminal`.
Run `pnpm install` at the root before using source commands. Cross-module
imports use those public entries; local imports stay relative. Source entries
resolve to TypeScript, while the SDK and terminal build commands produce
self-contained JavaScript distributions. These names do not imply publication.

The current top-level layout is:

```text
docs/
  index.md        Documentation home and grouped reading entry points
  README.md       Documentation index
  design/         Working design notes for experiments
  prior-art.md    Verified related work and project evidence
  protocol/       Draft consolidated protocol semantics
  rfcs/           Numbered design proposals and decisions

protocol/         Shared Message validation, serialization, and framing
sdk/              Application-facing client and local build
terminal/         Terminal Session, Endpoint, and host adapter contract
examples/         Runnable application and terminal-host examples
prototypes/       Executable semantic and implementation experiments
scripts/          Shared build tooling and repository checks
  docs/           Website build commands, checks, and tooling tests
```

`prototypes/` contains semantic models, xterm.js integration experiments, and
retained experiment records. Shared codec and terminal execution code now live
in `protocol/` and `terminal/`. Module tests live with their modules; composed
experiments live under `prototypes/integration/`. A future `spec/` or top-level
`tests/` directory needs actual normative documents or reusable conformance
fixtures; neither exists today.

## Document authority

Documents have different roles:

1. An accepted specification under `spec/` will define normative protocol
   behavior.
2. Drafts under `docs/protocol/` consolidate currently agreed semantics but
   remain non-normative.
3. RFCs record why a design was proposed, accepted, rejected, or replaced.
4. Research notes summarize evidence and may evolve as new sources appear.
5. The root README is informative and must point to the deeper documents
   rather than duplicate them.

Until a specification exists, RFC 0001 is the primary statement of the
project's motivation and goals. It is Accepted: substantial changes to its
framing are proposed in a new RFC, while the detailed semantics under
`docs/protocol/` remain living drafts.
