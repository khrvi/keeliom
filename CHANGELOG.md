# Changelog

## 1.0.0 — 2026-12-03

### Added

- One `feature.md` per feature: `Status`, `Code`, `Overview`, `Rules`,
  `Open questions`, and optional `Out of scope` and `Details`.
- `history/YYYY-MM-DD-<slug>.md` entries with `Reason` (`confirmed`,
  `inferred` or `unknown`), `Confirmed by`, `Sources`, `Changed` and `Why`.
- Each rule names the history entry that added or last changed it.
- `setup` restores features and their history in an existing project, one
  feature at a time.
- `sync` records behavior changes after code-first work.
- `scripts/check.mjs`: a deterministic check for Node 18+ with no packages.
  Projects keep a copy in `.keeliom/check.mjs`.
- `--diff`, `--summary`, `--tests` and `--feature` check flags.
- `check review`: an advisory model review.
- Exit code 3 for an internal script error, and a `path-unreadable` warning
  for folders the script cannot read.

### Changed

- Statuses are `planned`, `live` and `deprecated`.
- `app.md` requires only `Overview` and `Glossary`. Other sections are free.
- `migrate` moves 0.2–0.5 projects to 1.0 in one pass and writes no migration
  entry.
- Each repository is its own Keeliom project.

### Removed

- `spec.md`, `changes/`, the Decisions table, `Tasks`, `Depends on`,
  `Capabilities`, `Check overrides` and `STATUS.md`.
- The model-run K1–K9 checks and their fixtures.

### Compatibility

From 1.0, a minor version may add optional fields or checks that warn. A
change that makes a valid 1.0 project invalid waits for 2.0.

### Verification

- [x] `bash tests/lint.sh` passes.
- [x] `node --test tests/check/*.test.mjs` passes.
- [x] `claude plugin validate plugins/keeliom` and `claude plugin validate .`
  pass.
- [x] `bash tests/skills.sh` and `bash tests/migrate.sh` pass.
- [x] No private project names or local paths in the repository.
- [ ] Owner validation on one private project. Not done before this release.

## 0.5.0 — 2026-11-26

### Added

- Whole-plan `feature` generation creates the complete required feature set.
- In-memory plan coverage assigns requirements, exclusions and unresolved
  choices before one final check.
- Optional `app.md` `Capabilities` ownership and K8 behavior dependencies.
- Generated `STATUS.md` `Warnings` column.
- K6 checks for internal closed definitions and operation outcome counters.
- Whole-plan and check regressions for the new behavior.

### Changed

- K7 reports unresolved values even when a rule has `test:<name>`.
- Unattended plan choices stay as declared questions in draft features.
- Explicit closed lists keep feature-specific field projections valid.
- Legacy migration targets 0.5.0. Existing 0.4.x projects need no file
  migration because their project format remains valid.
- New K6 internal contradictions are errors for every feature status.

### Verification

- [x] `claude plugin validate plugins/keeliom` and `claude plugin validate .`
  pass.
- [x] `bash tests/lint.sh` passes.
- [x] `bash tests/run.sh` passes every fixture.
- [x] `bash tests/skills.sh` and `bash tests/migrate.sh` pass.
- [x] `git grep -nE '/Users[/]'` returns nothing.

## 0.4.0 — 2026-11-13

### Added

- `feature.md` for people and `spec.md` for agents.
- `spec.md` rules `R<n>`, stable and never reused. Other files cite
  `F00xx R<n>`.
- `plans/` for human documents that span features.
- Generated `STATUS.md`.
- `app.md` `Check overrides` and `Language:`.
- Decision status `replaced by D<n>`.
- Skills `setup`, `feature`, `check` and `migrate`.
- Checks `K1`–`K9`.
- `tests/lint.sh`, `tests/skills.sh` and `tests/migrate.sh`.

### Changed

- The rules live in the plugin, in `rules/RULES.md` and `rules/CHECK.md`.
- Change entries have five fields: `Date`, `Reason`, `Changed`, `Decisions`
  and `Source`.
- The Decisions table is `| ID | Decision | Source | Status |`.
- `Depends on` merges behavior, data and relation references. Cycles are
  allowed.
- Statuses are `draft`, `ready`, `done` and `deprecated`.
- `Repositories` is optional with one repository. `app.md` needs the section
  when the project has code or lists more than one repository.
- The project version lives in `app.md` as `Keeliom:`.

### Removed

- The project-level `RULES.md`, `CHECK.md` and `KEELIOM_VERSION`.
- `Jobs`, `Release:`, `Acceptance`, `Reads` and `Related` as separate fields.
- The six old skills.
- The 36 `M`/`S`/`C` checks.

### Verification

- [x] `claude plugin validate plugins/keeliom` and `claude plugin validate .`
  pass.
- [x] `bash tests/lint.sh` passes.
- [x] `bash tests/run.sh` passes every fixture.
- [x] `bash tests/skills.sh` and `bash tests/migrate.sh` pass.
- [x] `git grep -nE '/Users[/]'` returns nothing.
- [ ] Owner check: `migrate` in `report` mode on the owner's private projects,
  with one proposed `feature.md` read in each. Not run in this session.

## 0.3.0 — 2026-11-04

### Added

- `app.md` `Status` and optional `Locales` and `Accessibility`.
- `feature.md` `Reads` for shared data.
- Decisions `Status` (`approved` or `assumed`).
- Project-level `changes/` created by `bootstrap`.
- `TBD` as the only placeholder marker.

### Changed

- `Depends on` is behavior only. `Reads` is data only. `Reads` may be cyclic.
- `Data model` uses `Entity | Owner | Key fields | Notes`.
- `Users` is a table. `Roles` is access roles only.
- Findings use `path §section [check-id] severity: message` with a quote.
- Change entries quote the changed text in `After`.
- One rule set; M19 and the version gate are removed. M20–M25 keep their IDs.

### Removed

- The `<...>` placeholder check.
- Per-version check rules.

## 0.2.3 — 2026-11-02

### Added

- `M25` project-level `changes/` check.
- `Open:` form in `app.md`.
- `Deferred to: F00xx` and `Deferred: Not planned — <reason>`.
- `test:<name>` reference in S9.
- Data model `Readers` column.
- API `Single resource`, `Collection` and `Search` rules.
- `TODO.md` for `import-first` findings.
- `tests/run.sh` fixture runner.

### Changed

- M16 scans only `Out of scope`, `Rules`, `Data`, `API` and `Tasks`.
- S5 falls back to the first change entry's `Source`.
- S7 covers `In scope`, `Data`, `API` and `Screens`.
- C1 accepts a Task only when it says `add ...`.
- `review-project` runs for features that touch shared behavior.
- 37 checks: M1–M25, S1–S9, C1–C3.

## 0.2.2 — 2026-11-02

### Added

- `feature.md` `Release` and `Repositories` header lines.
- `Repositories` table `Test commands` and `Notes` columns.
- Decisions table `Date` column.
- `Status: answered (D<n>)` for answered questions.
- `legacy §<section>` in a Decision's `From`.

### Changed

- A feature may name more than one repository. C1 runs per repository.
- `Open questions` uses `Q<n>. <question>` with indented fields.
- `Source` has three forms. The upgrade guide is not a source.
- The `upgrade` skill defaults to `report` and has a failure path.

### Fixed

- The 0.2.0 entry listed `Release`, `Repository` and `Replaced by` as template
  fields. The template did not have them. 0.2.2 adds `Release` and
  `Repositories`; `Replaced by` is required by M22 only when a feature is
  deprecated.

## 0.2.1 — 2026-11-01

### Added

- `upgrade` skill: migrate an existing project to the 0.2.0 sections and
  checks.

## 0.2.0 — 2026-11-01

### Added

- `app.md` `Roles`, `Data model`, `API conventions`, `Repositories`.
- `feature.md` `Decisions` and `Related`. `Replaced by` is required by M22
  when a feature is deprecated.
- Change entries `Keeliom`, `Corrects`, `Decisions`, `Source`.
- `CHECK.md` with 36 checks: M1–M24, S1–S9, C1–C3.
- `review-project` skill.
- Fixtures for the new checks.
- `docs/upgrade.md`.

### Changed

- The test command lives in `Repositories`. `Tests` is removed from `Stack`.
- `Related` holds feature IDs. Code paths go in `Source`.
- Status transitions include back transitions.
- The `data.md`/`api.md`/`ui.md` split moves to v0.3.

### Fixed

- The example's F0001–F0004 specs and history.
- The append-only rule with `Corrects`.

## 0.1.0 — 2026-10-30

First release.

### Added

- `app.md` — app, users, jobs, scope, non-goals, glossary, invariants, stack.
- `brief.md` — a short input from the product owner or a ticket.
- `features/F0001-name/feature.md` — the current feature spec, with a
  `Status: <value>` line under the title.
- `features/F0001-name/changes/` — append-only history with reasons.
- `RULES.md` — generation protocol: read order, intake, change rules, task
  order, status updates. It is self-contained and works without the plugin.
- `CHECK.md` — 12 checks for an LLM or a human.
- Skills: `bootstrap`, `create-feature`, `change-feature`, `import-feature`.
- Claude Code plugin marketplace at `.claude-plugin/marketplace.json` and
  `plugins/keeliom/`.
- Book Library example: F0001–F0004, with history and intake.
- Four-digit IDs `F0001`–`F9999`.
- Statuses: `draft`, `ready`, `in_progress`, `done`, `deprecated`.
- `Depends on` for real dependencies and `Related` in change entries.
- `KEELIOM_VERSION` in the project.

### Notes

- `create-feature` allocates the next feature ID and saves a pasted ticket as
  `brief.md`.
- `change-feature` allocates the next change number.
- `app.md` Stack includes a `Tests` line.
- `plugin.json` is the single source of the plugin version.

### Limitations

- No automatic CLI: validation is done by an LLM or a human via `CHECK.md`.
- No real diffs in change entries; `Reason` and `Before/After` are used.
- No modules/areas; after `F9999`, use modules.
- No `data/api/ui` split; that is v0.2.
- No Blueprint → Canon → Living Spec layers; that is v0.3.
- No tooling; intentional.
