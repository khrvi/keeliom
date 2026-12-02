# Keeliom rules

The Keeliom 1.0 project format. `CHECK.md` lists what the check script
reports. A skill cites a section as `RULES.md §<heading>`.

## Project layout

```
<project>/
  app.md
  CLAUDE.md / AGENTS.md          # carry the Keeliom block
  .keeliom/check.mjs             # copy of the check script
  history/                       # optional; project-level entries for app.md
  features/
    F0001-add-book/
      feature.md                 # current truth
      brief.md                   # optional; raw request, saved once
      history/
        2025-03-14-restored.md
        2026-11-07-reject-duplicate-isbn.md
```

- A feature folder is `F<4 digits>-<slug>`. The number is the feature ID.
- Two branches may both take the next number. After the merge the check
  reports the duplicate. An agent renames the newer folder and updates its
  citations.
- One repository holds one Keeliom project.
- With several repositories, each one has its own `app.md` and `features/`
  for its own code.
- A feature that spans repositories is split into one feature per repository.
  Each may name its counterpart in `Details` as `<repo> F00xx`. The check does
  not verify that name.
- `brief.md` is the raw request. It is saved once and never edited.
- A project may keep plans anywhere. History entries link to them.
- A project does not keep the rules files. The plugin owns them.
- `setup` and `migrate` copy the check script to `.keeliom/check.mjs`. CI and
  git hooks run that copy without the plugin.

## Language

- `app.md` sets `Language:`. The default is `English`.
- `feature.md` and history entries are written in that language.
- `brief.md` stays in the language it arrived in.
- Fixed section headings and header keys are English. Never translate them.
- Rule topic headings (`###`) follow `Language`.

## app.md

```markdown
# Book Library

Keeliom: 1.0
Language: English

## Overview

A personal library for readers who track the books they own and lend.

## Glossary

| Term | Meaning |
|---|---|
| Loan | A book lent to another reader. |
```

- Required header: `Keeliom`.
- Optional header: `Language`.
- Required sections: `Overview`, `Glossary`.
- Optional sections: `Invariants`, `Conventions`, `Test commands`.
- Any other section is allowed and not checked. Sections kept from an older
  project, such as `Users`, `Roles`, `Data model`, `Stack` or `Repositories`,
  stay as they are.
- Project-level decisions about `app.md` go to a root `history/` folder. Its
  entries use the format in `RULES.md §History entries`. Their `Changed`
  lines are free bullets.

## feature.md

```markdown
# Add book

Status: live
Code: app/models/book.rb, app/controllers/books_controller.rb, web/src/screens/AddBook*

## Overview

A reader records a book they own so it appears in their library.

## Rules

### Validation

- R1. Title is required, trimmed, 1–120 characters; otherwise `422 title_required`. [2026-10-30-created]
- R4. A duplicate ISBN blocks saving with `422 isbn_taken`. [2026-11-07-reject-duplicate-isbn]

### Saving

- R8. `POST /books` returns `201` with the saved book. [2026-10-30-created]

## Details

Optional free text: API shapes, data notes, an ASCII screen sketch.

## Open questions

- Q1. Should a duplicate title by the same author warn? Recommendation: yes. Owner: ana.
```

- Header lines:
  - `Status`: `planned`, `live` or `deprecated`.
  - `Code`: paths or globs relative to the project root, comma-separated.
    Required for `live`. Every entry matches at least one file.
  - `Replaced by: F00xx` when `deprecated`. The target feature exists.
- Required sections: `Overview`, `Rules`, `Open questions`.
- Optional sections: `Out of scope`, `Details`.
- `Out of scope` is a bullet list. It names the owning feature when one
  exists.
- `Details` is free text: API shapes, data notes, an ASCII screen sketch. It
  must not restate a rule.
- Rules:
  - A rule is `- R<n>. <text> [<history entry name>]`.
  - Rules are grouped under `###` topic headings.
  - Rule IDs are unique in the feature. They are never reused and never
    renumbered.
  - The bracket names the history entry that added or last changed the rule.
    The entry name is its file name without `.md`.
  - A rule names an observable result: a value, a status or error code, a
    message, a visible state. WHEN/THEN wording is allowed.
  - Another feature or a test cites a rule as `F00xx R<n>`. The cited rule
    exists.
  - A rule in another repository is cited as `<repo>:F00xx R<n>`. The check
    does not verify it.
- A fenced code block is content. Headings, rules and citations inside it do
  not count.
- Open questions:
  - A question is `- Q<n>. <question> Recommendation: … Owner: …`.
  - Indented lines may continue a question.
  - The section holds `None` when there are no questions.
  - An answered question leaves the file. Its history entry keeps the answer.

## History entries

File: `history/YYYY-MM-DD-<slug>.md`. The date in the name equals `Date`.

```markdown
# Reject duplicate ISBNs

Date: 2026-11-07
Reason: confirmed
Confirmed by: ana
Sources: LIB-142, https://github.com/acme/library/pull/88

## Changed

- CHANGED R4: a duplicate ISBN was a warning; now it blocks saving.
- ADDED R15: the ISBN field shows "Already in your library".

## Why

Two copies of one ISBN broke the loan count. The owner chose to block
(recommended: warn only).
```

- Header lines:
  - `Date`.
  - `Reason`: `confirmed`, `inferred` or `unknown`.
  - `Confirmed by`: the person who stated the reason. Required when
    `confirmed`.
  - `Sources`: comma-separated ticket IDs, PR URLs, Slack links, document
    paths or `code:<path>@<commit>`. `None` only when `Reason: unknown`.
- Sections:
  - `Changed`: at least one line.
    - In a feature, a line is `- ADDED R<n>: …`, `- CHANGED R<n>: …` or
      `- REMOVED R<n>: …`, or `- Created` for a new feature.
    - A rule ID in `Changed` exists in `feature.md`, or some entry removes it.
  - `Why`: a few sentences. With `unknown`, it says what was searched.
- Reason values:
  - `confirmed`: a person stated the reason, in the source or to the agent.
  - `inferred`: the agent derived the reason from the sources. The `Why` text
    says so.
  - `unknown`: no source gives a reason. The skill adds an open question only
    when the rule still matters to a decision.
- Never invent a reason. Never write `confirmed` unless a source states the
  reason and names who decided.
- A feature has at least one history entry.
- History is append-only. A newer entry corrects a wrong one.
- Two entries with the same name are an error. The second author renames.

## What gets an entry

- A rule added, changed or removed.
- A decision that changes behavior.
- Wording, format changes, refactors and renumbering get no entry. They go
  in the commit message.
- A code change with no behavior change gets no entry. `--diff` warns about
  it, and the warning may stand.

## Statuses

| Status | Meaning |
|---|---|
| `planned` | The rules are agreed. The code does not exist yet. `Code` may be empty. |
| `live` | The code implements the rules. `Code` is required. |
| `deprecated` | The feature is retired. `Replaced by: F00xx` is required. |

- `planned` is the starting status for a plan-first feature.
- `sync` sets `live` when a `planned` feature now has code.
- A feature restored from existing code starts as `live`.
- A status change alone needs no history entry.
- Ticket systems track who works on what. Keeliom does not.

## Version

- A project records the format as `Keeliom: 1.0` in `app.md`.
- The plugin and the check script carry the full version, such as `1.0.0`.
- Compare the major and minor parts. Ignore the patch.
- A project with a `KEELIOM_VERSION` file and no `Keeliom:` header counts as
  older.
- An older project gets one finding:
  `Migration required: run the migrate skill.` `migrate` is the way out.
- A newer project gets one finding: `Please update the keeliom plugin.`
- Any skill stops on a project with another version and prints the same
  message.

## Project instructions

- `setup` and `migrate` write one block into the project's `CLAUDE.md` and
  `AGENTS.md`. They create a file when it is missing.
- The block tells the agent:
  - read `app.md`, then the feature's `feature.md`;
  - implement its Rules;
  - when behavior changes, update the Rules and add a history entry with the
    reason and its sources;
  - never invent a reason;
  - after code-first work, run `/keeliom:sync`;
  - run `node .keeliom/check.mjs` before pushing;
  - where the rules live.
- The block sits between `<!-- keeliom:start -->` and `<!-- keeliom:end -->`.
  The template holds its text.
- Outside the markers the file belongs to the project. Never edit it.
