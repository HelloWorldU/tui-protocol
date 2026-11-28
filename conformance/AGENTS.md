# Conformance suite guidance

This directory checks receivers against the protocol drafts in `docs/protocol/`;
the drafts are authoritative, not the reference implementation. When a case
and the reference endpoint disagree, read the draft: fix the case if the draft
supports the endpoint, otherwise fix the endpoint and record the change.

- Keep case data language-neutral JSON and cite the draft sections each case
  tests. Avoid cases that depend on choices the drafts leave open, such as
  which of several applicable error codes a receiver reports.
- Write case titles as an observable scenario and its outcome.
- `src/` may import `@tui-protocol/protocol` and `@tui-protocol/terminal`; the
  frame encoder stays independent so cases can send payloads the codec refuses.
- Native behavior belongs in `checklist.md`, not in automated cases.
- Run root `pnpm typecheck` and `pnpm test`; `pnpm conformance` prints per-case
  results.
