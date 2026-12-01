# Migrate to 1.0

- **Status:** v1.0
- **Date:** 2026-12-01
- **Related:** [`03-distribution.md`](03-distribution.md)

## Before you start

- Update the plugin.
- Commit or stash everything. `migrate` stops on a dirty git working tree.
- Read the 1.0.0 entry in [`CHANGELOG.md`](../CHANGELOG.md).
- Run `migrate report` first. It lists every file it would create, change or
  delete, and writes nothing.

## What migration does

1. Merges each feature's `feature.md` and `spec.md`, or the single 0.2/0.3
   `feature.md`, into one 1.0 `feature.md`. Rule IDs are kept. Unnumbered 0.2
   rules get numbers in their order.
2. Turns `Description` subsections into `###` rule groups. Prose and API, data
   or screen facts that add something go to `Details`.
3. Keeps `Out of scope` and open questions.
4. Turns change entries into dated history entries:
   - the first entry becomes `<date>-created`;
   - each entry that changed a requirement or decision becomes one entry;
   - format migrations, review fixes and status-only entries are dropped.
5. Folds the Decisions table into those entries. An `approved` decision with
   an `owner:<name>` source becomes `confirmed` by that person. Other
   decisions become `inferred`.
6. Points each rule at the newest entry that changed it, or at `-created`.
7. Converts root `changes/` to root `history/`.
8. Sets `Keeliom: 1.0` in `app.md` and drops its `Status`. Other sections
   stay. A missing `Overview` or `Glossary` is added.
9. Deletes `spec.md`, `changes/`, `STATUS.md` and the old project copies of
   the rules. Git keeps them.
10. Copies the check script and rewrites the Keeliom block.
11. Runs the check and fixes its errors.

`migrate` does not commit. Review the diff, then commit it.

## After

- Read each `feature.md` and its history.
- Look at `inferred` entries. When you know who decided, add a new entry or
  ask the owner to confirm in the next change.
- Set `Status: live` and `Code` for features whose code exists, if migrate
  could not find the files.
