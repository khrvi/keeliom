# Generic example — Book Library

A neutral example for Keeliom 1.0. It is not a real app. The files under
`src/` are stubs so that each feature's `Code` paths match files.

## Structure

```
generic-app/
  app.md
  CLAUDE.md
  AGENTS.md
  history/
    2026-11-02-no-accounts.md
  features/
    F0001-add-book/
      feature.md
      history/
        2026-10-30-created.md
        2026-10-31-trim-title.md
        2026-11-01-isbn-format.md
    F0002-list-books/
      feature.md
      history/
        2026-10-30-created.md
        2026-11-01-error-status.md
    F0003-edit-book/
      feature.md
      history/
        2026-10-30-created.md
        2026-10-31-trim-title.md
        2026-11-01-isbn-rules.md
        2026-11-20-direct-edit-link.md
    F0004-delete-book/
      brief.md
      feature.md
      history/
        2026-10-30-created.md
        2026-11-01-success-and-failure.md
  src/
    books/
    screens/
```

`feature.md` holds the current rules. Each rule names the history entry that
added or last changed it. The history entry holds the reason and its sources.
The plugin is installed separately. See
[`../../docs/03-distribution.md`](../../docs/03-distribution.md).

## What to look at

- A `confirmed` entry names who decided:
  `features/F0003-edit-book/history/2026-11-20-direct-edit-link.md`.
- An `inferred` entry cites a pull request:
  `features/F0001-add-book/history/2026-10-31-trim-title.md`.
- An `unknown` entry says what was searched:
  `features/F0002-list-books/history/2026-10-30-created.md`.
- A removed rule keeps its ID. F0003 has no R11. Its entry says `REMOVED R11`.
- One feature cites another feature's rule. F0003 R4 cites `F0001 R4`.
- A root entry records a decision about `app.md`:
  `history/2026-11-02-no-accounts.md`.
- F0004 started from `brief.md`. The brief stays as it arrived.

## Validation

From the repository root:

    node plugins/keeliom/scripts/check.mjs --root examples/generic-app

It exits `0` and prints two warnings:

    features/F0002-list-books/feature.md §Open questions [question] warn: Open question "Q1".
    features/F0002-list-books/history/2026-10-30-created.md §header [reason-unknown] warn: Reason is "unknown".
    0 errors, 2 warnings
