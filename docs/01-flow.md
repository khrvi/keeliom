# 01 — Flow

- **Status:** v1.0
- **Date:** 2026-12-01
- **Related:** [`README.md`](../README.md),
  [`02-conventions.md`](02-conventions.md)

## 1. Principle

A feature has two parts:

- `feature.md`: what the feature does now.
- `history/`: why it does that, one entry per behavior change.

People and agents read the same rules. The plugin holds the rules of the
format. The project holds its features.

## 2. Three ways in

```
existing project ─ setup (restore) ─┐
new feature ────── feature ─────────┼─> feature.md + history/ ─> check
code came first ── sync ────────────┘
```

All three write the same format.

## 3. Existing project: restore

1. Run `setup` in the project.
2. It writes `app.md`, copies the check script and writes the Keeliom block.
3. It proposes a feature list: number, slug, one line and `Code` paths.
4. The team confirms or edits the list.
5. `setup feature=F00xx` restores one feature at a time:
   - it writes the current rules from code;
   - it reads git history for the `Code` paths, grouped by pull request or
     ticket;
   - it reads pull requests through `gh` and tickets through an available
     Jira tool;
   - it reads Slack or documents only when you name them;
   - it keeps only groups that changed behavior.
6. Review each feature before the next one. A stopped run resumes: features
   that already have history are skipped.

Restored reasons are mostly `inferred` or `unknown`. A rule whose origin is not
found cites a `<date>-restored` entry. `since=<date>` limits the search. The
default is all history.

## 4. New feature: plan first

1. The product owner writes a brief, a ticket or a plan.
2. Run `feature` with it.
3. It writes `feature.md` with `Status: planned` and a `-created` history
   entry.
4. It asks only about decisions the input leaves open, each with a
   recommendation.
5. In `unattended` mode, open decisions stay as `Q<n>` lines.
6. A developer implements the rules. `sync` sets `Status: live` once code
   exists.

A plan path creates every feature the plan needs in one run.

## 5. Changing a feature

- **Before code:** run `feature F00xx <change>`. It keeps rule IDs, adds new
  rules with the next numbers and writes one history entry.
- **After code:** run `sync` on the branch, pull request or commit range. It
  maps changed files to features through `Code`, compares behavior and writes
  one entry per feature. The reason comes from the pull request, the ticket
  and the commit messages. Without one, it asks you. In `unattended` mode it
  writes `unknown`.

A refactor writes nothing.

## 6. Reasons

- `confirmed`: a source states the reason and names who decided.
- `inferred`: the agent derived the reason from the sources. `Why` says how.
- `unknown`: no source gives a reason. `Why` says what was searched.

An author, merger or committer is not a decision maker by default.

## 7. Check

Run `check`, or `node .keeliom/check.mjs`, before pushing. In CI, also run
`node .keeliom/check.mjs --diff origin/main`. That command warns when code
under a feature changed with no new history entry.

`check review` adds an advisory model review: rules against each other, rules
against code, and rules that are hard to test. It never fails the run.
