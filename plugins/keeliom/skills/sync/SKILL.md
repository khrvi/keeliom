---
name: sync
description: Record behavior changes from code-first work in Keeliom history.
---

# Sync

Catch up after code changed before the feature documents. Update only behavior
and its reasons. Leave application code unchanged.

## Inputs

- With no branch or range, compare the current branch with the repository's
  default branch at their merge base.
- A branch name compares that branch with the default branch.
- `range=<a>..<b>` compares exactly that commit range.
- `pr=<n>` reads the pull request through `gh`. Use its title, body, review
  comments, base, head and changed files as sources.
- `unattended` leaves unmapped files and unknown reasons explicit.

Also read `app.md`, every affected `feature.md` and those features' history.
Follow `${CLAUDE_PLUGIN_ROOT}/rules/RULES.md`.

## Version

Check the version before you write anything.

1. Read the plugin version from `"version"` in
   `${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json`.
2. Read the project version from the `Keeliom:` header in `app.md`.
3. A project with a `KEELIOM_VERSION` file and no `Keeliom:` header is older.
4. Compare the major and minor parts. Ignore the patch.
   - Project older: print `Migration required: run the migrate skill.` and
     stop.
   - Project newer: print `Please update the keeliom plugin.` and stop.
   - Write nothing in either case.

## Select changes

1. Compute changed paths for the selected comparison. Include committed code.
   Do not include unrelated changes that entered only through the base branch.
2. Map each changed path to features through their `Code` paths and globs.
3. A file claimed by several features needs a behavior comparison for each
   affected feature. Existing `code-shared` warnings are not proof that the
   behavior belongs everywhere.
4. For an unmapped path, propose an existing feature's `Code` addition or a new
   feature. Ask which owner applies. In unattended mode, list the path and write
   nothing for it.
5. Compare behavior at both ends of the comparison. Read diffs and relevant
   current code. Use the PR, linked tickets and commit messages as evidence.

Do not infer a behavior change from formatting, renaming, restructuring or a
pure refactor. For those changes, write nothing and say `No behavior change.`
Group one feature's related commit changes into one comparison.

## Update each mapped feature

For each feature with an actual behavior change:

1. Preserve every surviving rule ID. Give new rules IDs above the highest ID
   ever used. Never renumber or reuse an ID.
2. Update the observable rules in `feature.md`. Remove obsolete rules. Put
   supporting technical detail in `Details` when it is not a rule.
3. Write one new `history/YYYY-MM-DD-<slug>.md` entry for all behavior changes
   in this comparison. List each affected rule as `ADDED R<n>`, `CHANGED R<n>`
   or `REMOVED R<n>`.
4. Point each added or changed rule's bracket at this entry. Keep existing
   brackets on untouched rules. Never edit old history.
5. Record the answer to every affected open question. Remove an answered
   question from `feature.md` and preserve its answer in the new entry.
6. When a planned feature now has code, set `Status: live` and ensure its Code
   paths name the actual files. Do not mark a feature live from documents alone.

If every mapped file is a pure refactor or wording change, make no edits.

## Reason and sources

Use evidence in this order: PR body, linked ticket, commit messages and the
code itself. Cite the identifiers and URLs that supplied the reason.

- Use `confirmed` only when a source names who decided and states the reason.
  Put that person in `Confirmed by`.
- Use `inferred` when a source supplies facts but no named decision maker.
  Say which facts support the inference in `Why`.
- Ask the developer when no source explains the reason. In unattended mode,
  use `unknown`. State what you searched in `Why`. Use `Sources: None` when no
  source explains the change.
- Never infer a named approval from an author, merger or committer.

One entry may cite both identifying sources and explanatory sources. Keep
unrelated commits out of its reason.

## Finish

Run `node .keeliom/check.mjs`. Print its output and fix every error. A
code-shared finding needs an explicit ownership review; it is never an error
by itself. Do not create an entry for the check, formatting or a refactor.
