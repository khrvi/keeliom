---
name: feature
description: Plan new features or record changes in the Keeliom 1.0 format.
---

# Feature

Create a planned feature from a request. Change an existing feature without
rewriting its history. Keep each current rule and its reason together.

## Inputs

- A brief path or ticket text creates one new feature.
- A path under `plans/` creates the complete required feature set.
- `F` followed by four digits plus a change description changes that feature.
- `unattended` leaves missing decisions as open questions.

## Read first

1. `${CLAUDE_PLUGIN_ROOT}/rules/RULES.md`
2. `app.md`
3. For a change, the existing `feature.md` and every history entry
4. The templates under `${CLAUDE_PLUGIN_ROOT}/templates/feature/`

Compare `app.md` `Keeliom:` with the plugin's major.minor version. Tell the
user to run `migrate` for an older project. Tell the user to update the plugin
for a newer project. Stop in either case.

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

## New feature

1. Take the next free four-digit feature number. Use a behavior-based slug.
2. Save pasted brief text once as `brief.md` inside the feature folder. Keep a
   source brief unchanged. Never overwrite an existing `brief.md`.
3. Write `feature.md` with `Status: planned`.
   - Explain the reader's goal in `Overview`.
   - Group observable behavior into `Rules`.
   - Keep exclusions in `Out of scope`.
   - Put supporting API, data or screen details in `Details`.
   - Put unresolved decisions in `Open questions`.
4. Ask only about missing decisions. Give each question a recommendation. In
   unattended mode, write each unresolved choice as `- Q<n>. …` instead of
   asking. Never invent an approval.
5. Write `history/YYYY-MM-DD-created.md` with today's date. The entry contains
   exactly one creation delta:

   ```markdown
   ## Changed

   - Created
   ```

   Use `Reason: confirmed` only when the input names who decided. Otherwise use
   `Reason: inferred`. Include `Confirmed by` only for a confirmed reason.
   Set `Sources` to the ticket, plan path or `brief.md`. Explain the request in
   `Why` without adding facts absent from the source.
6. Give every current rule a bracket containing this history filename without
   `.md`. Use sequential rule IDs beginning with R1.

A new feature remains `planned` until code exists.

## Change an existing feature

1. Read all current rules and history before editing. Never edit an old history
   entry.
2. Keep every surviving rule ID. Give new rules IDs above the highest ID ever
   used. Never reuse or renumber an ID.
3. Apply the behavior change in `feature.md`. Add, change or remove only the
   affected rules.
4. Confirm the change sources. Use `Reason: confirmed` only when a source names
   the decision maker. Otherwise use `inferred` or `unknown` per `RULES.md`.
5. Add one `history/YYYY-MM-DD-<slug>.md` entry for this behavior change. Its
   `Changed` section lists every affected rule as `ADDED R<n>`, `CHANGED R<n>`
   or `REMOVED R<n>`. Explain the reason and sources in that entry.
6. Point every added or changed rule's bracket at the new entry. Remove deleted
   rules from `feature.md`. Their IDs remain visible in history.
7. When a question is answered, remove it from `Open questions`. Preserve its
   answer in the new history entry. Keep unresolved choices as questions.
8. A wording-only edit needs no history entry.

Never write application code.

## Plan input

Use this flow for an existing path under `plans/`. Do not run the single-new-
feature flow once per section.

1. Read the complete plan. Inventory its requirements, exclusions, milestones
   and unresolved choices in memory. Do not write the inventory to a file.
2. Read every existing feature. Reuse features that cover the work. Create each
   missing feature with a sequential ID and a behavior-based slug. Never use
   the plan filename as a feature slug.
3. Assign every item to `Overview`, `Rules`, `Out of scope`, `Details`, an app
   exclusion, a root history entry or a declared question. Do not leave an item
   unassigned.
4. Derive an observable Rule for every behavior assigned to a feature. Give
   each new feature its `feature.md` and created history entry. Set `Sources`
   to the exact plan path. Existing feature edits follow the change flow.
5. Change only app sections needed for explicit project-wide exclusions. Record
   all those exclusion changes in one root history entry for the run. Pure
   feature generation creates no root history entry. Preserve all other app
   content.
6. Keep each unresolved plan choice as a question in the affected feature.
   Never turn an unconfirmed choice into a decision.
7. Re-read every output against the inventory. Correct omissions before the
   final check. Keep history append-only. Never edit the plan or write a
   coverage artifact.
8. Review the full set for missing behavior and inconsistent outcomes. Run the
   check once after this review.

## Finish

Run `node .keeliom/check.mjs`. Print its output. Fix every error before
finishing. Do not hide errors behind model findings.
