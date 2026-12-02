# Keeliom

- **Status:** v1.0.0
- **Version:** 1.0.0
- **Date:** 2026-12-01
- **Location:** standalone repository.
- **Name:** Keeliom — Keel (stability) + Axiom (foundational truths).

## Idea

Every feature gets a short record of what it does now and why it changed.

- `feature.md` holds the current rules.
- `history/` holds one entry per behavior change: what changed, why, and
  where the reason came from.

Code shows what a feature does. Git shows which lines moved. Keeliom keeps the
reason. When the reason is lost, the entry says so.

Keeliom is Markdown, a few Claude Code skills and one check script. The check
needs Node 18+ and no packages.

## Three ways in

1. **Existing project:** `setup` reads the code, proposes features, then
   rebuilds each feature's history from git, pull requests and tickets.
2. **New feature:** `feature` writes the feature from a brief, ticket or plan
   before code. It asks only about missing decisions.
3. **Code came first:** `sync` reads a branch, pull request or commit range
   and records the behavior change and its reason.

All three write the same format.

## Project structure

```
<project>/
  app.md
  CLAUDE.md
  AGENTS.md
  .keeliom/check.mjs
  history/                      # optional; project-level entries
  features/
    F0001-add-book/
      feature.md
      brief.md                  # optional
      history/
        2026-10-30-created.md
        2026-11-07-reject-duplicate-isbn.md
```

## Files

- `app.md`: the project overview and glossary. Header: `Keeliom`, `Language`.
- `feature.md`: `Status`, `Code`, then `Overview`, `Rules`, `Open questions`,
  and optional `Out of scope` and `Details`. Each rule ends with the name of
  the history entry that explains it.
- History entry: `Date`, `Reason` (`confirmed`, `inferred` or `unknown`),
  `Confirmed by`, `Sources`, then `Changed` and `Why`.
- `.keeliom/check.mjs`: the check script, copied into the project so CI and
  git hooks can run it.

The formats live in [`RULES.md`](plugins/keeliom/rules/RULES.md). The check
codes live in [`CHECK.md`](plugins/keeliom/rules/CHECK.md).

## Principles

1. **One home per fact.** A rule is written once. Its reason is written once.
2. **Never invent a reason.** A guess is `inferred`. A missing reason is
   `unknown`.
3. **Only behavior changes get history.** Wording, format and refactors go in
   the commit message.
4. **History is append-only.** A newer entry corrects an older one.
5. **The check is deterministic.** A script checks the format. A model review
   is optional advice.
6. **A stable format.** 1.x makes no breaking change.

## Plugin

```text
/plugin marketplace add khrvi/keeliom
/plugin install keeliom@keeliom
```

Skills:

- `setup`: set up a new project, or restore features and history in an
  existing one.
- `feature`: plan a new feature, or change one, before code.
- `sync`: record a behavior change after code-first work.
- `check`: run the check script, refresh its project copy, and optionally run
  a model review.
- `migrate`: move a 0.2–0.5 project to 1.0.

## Check in CI

```bash
node .keeliom/check.mjs
node .keeliom/check.mjs --diff origin/main
```

The second command warns when code under a feature changed and the feature got
no history entry. `--diff` needs Git 2.30 or newer and the base branch's
history. On GitHub Actions, check out with `fetch-depth: 0`.

## Documents

1. [01 — Flow](docs/01-flow.md)
2. [02 — Conventions](docs/02-conventions.md)
3. [03 — Distribution](docs/03-distribution.md)
4. [Migrate to 1.0](docs/migrate.md)
5. [Plugin rules](plugins/keeliom/rules/RULES.md)
6. [Plugin skills](plugins/keeliom/skills/)
7. [Plugin templates](plugins/keeliom/templates/)
8. [Example project](examples/generic-app/)
9. [CHANGELOG](CHANGELOG.md)
10. [Archive](docs/archive/)

## Roadmap

- **v0.1–v0.3**: one large `feature.md`, model-run checks.
- **v0.4–v0.5**: `feature.md` for people, `spec.md` for agents, `changes/`.
- **v1.0**: one `feature.md`, a dated history of reasons, restore and sync,
  a deterministic check script, and a stable format.

## License

MIT. See [`LICENSE`](LICENSE).

## Repository

Standalone git repository. Tag releases as `v<version>`, for example `v1.0.0`.
