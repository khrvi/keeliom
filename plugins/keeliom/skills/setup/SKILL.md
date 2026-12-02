---
name: setup
description: Set up Keeliom or restore feature history from existing code.
---

# Setup

For a new project, create only the minimal project files. For an existing code
project, propose its features before restoring their behavior and reasons.

## Inputs

- No mode: use an existing app or application code to select restore. Use a new
  project when both are absent.
- `mode=new` and `mode=existing` select the flow explicitly.
- `unattended`: do not ask questions. Stop after the restore proposal unless
  `continue` is present.
- `feature=F00xx`: restore one proposed feature.
- `continue`: restore all remaining features in number order.
- `since=YYYY-MM-DD`: restrict history search to that date and later. With no
  date, search all available history.

Read `${CLAUDE_PLUGIN_ROOT}/rules/RULES.md` first. An older project needs
`migrate`. A newer project needs a plugin update. Stop in either case without
changing project files.

## Version

Check the version before you write anything.

1. Read the plugin version from `"version"` in
   `${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json`.
2. Read the project version from the `Keeliom:` header in `app.md`. When
   there is no `app.md` and no `KEELIOM_VERSION` file, the project is new: skip
   the rest of this section.
3. A project with a `KEELIOM_VERSION` file and no `Keeliom:` header is older.
4. Compare the major and minor parts. Ignore the patch.
   - Project older: print `Migration required: run the migrate skill.` and
     stop.
   - Project newer: print `Please update the keeliom plugin.` and stop.
   - Write nothing in either case.

## Minimal setup

Use these steps for both flows.

1. Copy `${CLAUDE_PLUGIN_ROOT}/templates/app.md` to `app.md` when it does not
   exist. For an existing project, fill `Overview` and `Glossary` from code and
   documentation. Empty sections are acceptable when no source supplies facts.
2. Ask only about template `TBD` values in interactive mode. In unattended
   mode, leave those values unchanged and list them in the response.
3. Create `features/`.
4. Create `.keeliom/`, then copy the script as separate commands:

   ```bash
   mkdir -p .keeliom
   cat "${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs" > .keeliom/check.mjs
   ```

   The copied file must match the plugin source byte for byte.
5. Copy `${CLAUDE_PLUGIN_ROOT}/templates/keeliom-block.md` into `CLAUDE.md`
   and `AGENTS.md`:
   - With `<!-- keeliom:start -->` and `<!-- keeliom:end -->`, replace only
     that complete block, including the markers.
   - Without markers, append the block after one blank line.
   - Preserve all text outside the markers.
   - Run no action that can duplicate the block. A second setup run must leave
     one block in each file.
6. Never write current template files into an older project. Do not generate a
   status report or a second rule file for a feature.

## Restore step A: propose features

Inspect the code and existing documents. Group features by reader goal. Avoid
folders based only on one class, route or implementation layer.

Propose a table with feature number, slug, one-line goal and Code paths or
globs. Every proposed Code path must match existing source files.

In interactive mode, ask the user to confirm or edit the list. In unattended
mode, use the proposal as it is. Then, in both modes:

1. Create each `features/F00xx-<slug>/feature.md`.
2. Write its title, `Status: live` and `Code:` mapping. These files keep the
   confirmed list, so a later run in a new session can resume from them.
3. List the features. Stop here unless `continue` or `feature=F00xx` was
   supplied. Do not write rules or history in this step.

## Restore step B: restore one feature

Select `feature=F00xx`, the next feature without history, or all remaining
features with `continue`. Skip a feature whose `history/` already contains an
entry. Preserve everything already restored.

### Current behavior

1. Read the feature's current Code files. Write the behavior that a reader can
   observe now.
2. Add `Overview`, grouped `Rules` and `Open questions` to its `feature.md`.
   Use `Details` for supporting data, API or screen information.
3. Number current rules from R1 unless existing history reserves higher IDs.
   Give every rule an observable result.
4. Keep `Status: live` and the confirmed Code mapping. Do not edit application
   code.

### Historical evidence

Collect evidence oldest first for each Code path:

1. Run `git log --follow` for that path. Group changes by merge commit or PR
   number in the commit message. Remove duplicate commits found through several
   paths. Honor `since` when present.
2. When `gh` is authenticated and a PR is available, read its title, body and
   review comments. Cite its number or URL.
3. Read Jira tickets only through an available Jira tool. Read Slack messages
   or design documents only when the user names those sources.
4. Read each code diff before deciding whether behavior changed. A formatting,
   rename or implementation-only change creates no history entry.

Do not turn each commit into an entry automatically. Group one behavior change
and its explanation. Use the group's change date in its history filename.
Never name excluded implementation-only commits in another entry or its search
notes. Name only the source categories and ranges searched, such as the git log
and available PR messages for the Code paths.

### Write history and citations

For each behavior-changing group:

1. Add `history/YYYY-MM-DD-<slug>.md` with the date, Changed deltas and Why.
2. Use `confirmed` only when a source names who decided and states the reason.
   Otherwise use `inferred` when a source supplies facts. Use `unknown` when no
   source gives the reason. An unknown entry states what was searched.
3. Cite the PR, ticket, commit or other source evidence. Use `Sources: None`
   when nothing explains the change.
4. Attach the latest relevant entry to every current rule it added or changed.
   Keep later behavior intact when interpreting an older change.
5. Represent behavior no longer present with a REMOVED delta. Never reuse its
   rule ID.

Rules with no identified later origin cite
`<date of first commit touching Code>-restored`. List those current rules as
ADDED in that restored entry. Do not add an entry for a refactor, formatting or
Keeliom setup.

## Finish

Run `node .keeliom/check.mjs` and print its output.

- A feature from step A that is not restored yet has no rules and no history.
  The check reports `feature-section` and `entry-missing` for it. Those errors
  are expected. List those features as not restored yet. Never write rules or
  history to silence them.
- Fix every other error before finishing.

After one feature is restored, tell the user which feature is next.
