---
name: migrate
description: Migrate a Keeliom 0.2, 0.3, 0.4 or 0.5 project to the 1.0 format in one pass.
---

# Migrate

Turn an older Keeliom project into the 1.0 format. The old files stay in git
history. Follow `${CLAUDE_PLUGIN_ROOT}/rules/RULES.md` for every file you
write.

## Input

- `report`: list what would change. Write nothing. Copy nothing.
- No argument: apply the migration.

## Read first

1. `${CLAUDE_PLUGIN_ROOT}/rules/RULES.md`
2. `${CLAUDE_PLUGIN_ROOT}/templates/keeliom-block.md`
3. The project's `app.md`, `KEELIOM_VERSION`, root `changes/`, and every
   feature's `feature.md`, `spec.md` and `changes/`.

## Detect

Read the plugin version from `"version"` in
`${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json`. Compare the major and minor
parts with the project. Ignore the patch.

- `app.md` has `Keeliom:` with the same major and minor as the plugin: print
  `Keeliom is already current.` and stop.
- `app.md` has `Keeliom:` newer than the plugin: print
  `Please update the keeliom plugin.` and stop.
- `app.md` has `Keeliom: 0.4.x` or `Keeliom: 0.5.x`: a 0.4/0.5 project. Each
  feature has `feature.md` and `spec.md`.
- A `KEELIOM_VERSION` file and no `Keeliom:` header: a 0.2 or 0.3 project.
  Each feature has one `feature.md`.

## Before writing

1. Run `git status --porcelain`. When it prints anything, print
   `The working tree is not clean. Commit or stash the changes, then run migrate again.`
   and stop. Write nothing.
2. When the folder is not a git repository, print
   `Migrate needs a git repository so the old files stay in history.` and stop.

In `report` mode, skip the git check. Print the plan below as three lists:
`Create`, `Change`, `Delete`. Name every file, including
`.keeliom/check.mjs`, each new history entry, each `spec.md` and `STATUS.md`.
Then stop.

## Each feature

Keep the folder name. Write one 1.0 `feature.md`.

### Header

- Title: `# <name>`, without the `F00xx —` prefix.
- `Status`:
  - `deprecated` stays `deprecated` with `Replaced by: F00xx`.
  - `live` when the project's code implements the feature and you can name
    the files. Write those paths in `Code`.
  - `planned` otherwise, including every old `draft` or `ready` feature
    without code. A `planned` feature has no `Code` line, or names its future
    paths.
- Drop `Release`, `Repositories`, `Depends on`, `Reads`, `Related` and
  `Source`.

### Overview

- 0.4/0.5: keep `Overview`.
- 0.2/0.3: write one paragraph from `Why` and `Who`.

### Rules

- Keep every rule ID and its meaning. Never renumber.
- 0.4/0.5: take the rules from `spec.md`. Put each rule under a `###` heading
  named after the `Description` subsection it cites (`§<heading>`). A rule
  that cites only a Decision goes under the heading that fits it best.
- 0.2/0.3 with `R<n>` IDs: keep them. Use `###` headings by topic.
- 0.2 rules without IDs: number them `R1`, `R2`… in their order in `Rules`.
  Then add each `In scope` or `Acceptance` item that states behavior no rule
  covers, with the next numbers.
- An `approved` or `assumed` decision that states behavior no rule covers
  becomes a new rule with the next number. Its history entry lists it as
  `ADDED R<n>`.
- Remove the old reference at the end of a rule, such as `(§Validation, D1)`
  or `See test:x`. Keep `test:` names inside the rule text when they matter.
- End every rule with a bracket that names a history entry (see below).
- A rule cites another feature as `F00xx R<n>`. Keep those citations.

### Other sections

- `Description` prose that adds context beyond the rules goes to `Details`.
  Drop prose that only restates a rule.
- `Data`, `API` and `Screens` go to `Details` when they add facts that no rule
  states: request and response shapes, field types, screen states.
- Keep `Out of scope`.
- `Open questions`: keep each open question as
  `- Q<n>. <question> Recommendation: … Owner: …`. Keep its number. Write
  `None` when there are none.
- Drop `Tasks`, `Acceptance` items already covered by rules, and the
  `Decisions` table. Decisions move to history.
- Delete `spec.md` and the feature's `changes/` folder.

## History

Write `features/F00xx-<slug>/history/` from the old `changes/` and the
Decisions table.

### Which old entries become history

- The first entry (`0001-*`) becomes `<its date>-created`.
- Each later entry that changed a requirement or a decision becomes one entry.
- Drop entries that only record format migrations, upgrades, review fixes,
  warning fixes, renumbering, wording or an implementation status. Git keeps
  them.
- Always drop an entry whose name or title says it is a Keeliom migration or
  upgrade, such as `0005-migrate-0.3.0`. Rules it added cite `-created`. Never
  write a history file whose name contains `migrate`, `upgrade` or `review`.
- An entry that corrects an earlier one merges into the entry it corrects.
  Use the corrected reason.

### Entry format

- File: `history/<old Date>-<old slug>.md`. Drop the old number. When two
  entries get the same name, add `-2` to the second.
- `Date`: the old `Date`.
- `Changed`:
  - `-created`: `- Created`.
  - Other entries: one `ADDED R<n>`, `CHANGED R<n>` or `REMOVED R<n>` line for
    each rule the old entry touched. Read its `Changed`, `Before` and `After`
    to find the rules.
  - When no rule can be identified, merge the entry's reason into the `Why` of
    the nearest earlier entry, and name it in the final report.
- `Why`: the old `Reason`, in plain sentences. Add each decision folded into
  the entry: what was decided and, for a replaced decision, what replaced it.

### Reason and sources

- Fold each Decision into the entry that lists it in `Decisions`. Otherwise
  fold it into the entry its `Source` names. Otherwise fold it into
  `-created`.
- `confirmed` only when the old source names the person who decided, as
  `owner:<name>`. Write that name in `Confirmed by`. An `approved` decision
  with such a source is confirmed.
- `inferred` for everything else that has a source: `assumed` decisions,
  `approved` decisions without a named person, and entries whose source is a
  brief, ticket, plan or changelog. `Why` says the reason came from the old
  Keeliom record.
- `unknown` with `Sources: None` only when the old entry gives no reason and
  no source.
- An `approved` decision with an `owner:<name>` source gets its own entry,
  `confirmed` by that person. Name it
  `<date of the entry it would fold into>-<decision slug>`. Its `Changed` lists the rules the decision covers, and its `Why` states the
  decision. Never fold it into an entry with other reasons.
- When one entry folds reasons with different values, use the weakest one:
  `unknown`, then `inferred`, then `confirmed`.
- `Sources`: the old `Source` values, comma-separated: ticket IDs, URLs, brief
  or plan paths, `owner:<name>`.

### Rule brackets

- A rule's bracket names the newest new entry whose `Changed` lists that rule.
- A rule that no later entry touched names `<date>-created`.
- Never write a migration entry.

## Project

- Root `changes/`: convert to root `history/` by the same rules. Its
  `Changed` lines are free bullets. Drop migration and upgrade entries.
  Delete `changes/`.
- `app.md`:
  - The header becomes `Keeliom: 1.0` and `Language: <old value or English>`.
    Drop `Status`.
  - Keep every section and its content.
  - When there is no `Overview`, rename `One-liner` to `Overview`. Without a
    `One-liner`, add `## Overview` with one paragraph from `Scope`.
  - When there is no `Glossary`, add `## Glossary` with `None`.
- Delete `STATUS.md`, `RULES.md`, `CHECK.md` and `KEELIOM_VERSION` when they
  exist.
- Delete with `git rm -r -q <path>`, one Bash call per `git rm`.
- Copy the check script with these two commands. Run each one as its own
  Bash call, exactly as written. Never join them with `&&`, `;` or a newline,
  and never add other commands to the call:

  ```bash
  mkdir -p .keeliom
  cat "${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs" > .keeliom/check.mjs
  ```

  The copied file must match the plugin source byte for byte.
- Write the Keeliom block from the template into `CLAUDE.md` and `AGENTS.md`.
  Replace the range between `<!-- keeliom:start -->` and
  `<!-- keeliom:end -->`, including the markers. Without markers, append the
  block after one blank line. Create a missing file. Leave every other line.

## Finish

1. Run `node .keeliom/check.mjs` as its own Bash call. Never run the plugin's
   copy of the script.
2. Fix every error in the files you wrote. Never edit application code.
3. Run it again until it reports `0 errors`.
4. Report:
   - the features migrated and their new status;
   - the entries kept, merged and dropped, per feature;
   - each `unknown` or `inferred` reason;
   - anything you could not place.
5. Do not commit. The owner reviews the diff and commits it.
