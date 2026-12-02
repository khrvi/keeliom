# Keeliom checks

`check.mjs` is a deterministic check on a Keeliom project. It needs Node 18
or newer and no npm packages. It calls no model. It never writes a file.
`RULES.md` holds the formats. This file lists the command line and every
finding the script reports.

## Command line

```
node .keeliom/check.mjs <flags>
```

Every flag is optional.

- `--root <dir>`: the project root. The default is the current directory.
- `--feature F00xx`: report findings for one feature only. Project findings
  on `app.md` and the root `history/` still appear. A value that is not a
  number like `F0001`, or that names no folder in `features/`, is a usage
  error.
- `--diff <base>`: compare the working tree with the merge base of `<base>`.
  Adds the `diff-no-entry` warning. Needs a git repository.
- `--summary`: print a table after the findings. It has one row per feature:
  status, rules, open questions, and `confirmed`, `inferred` and `unknown`
  entry counts.
- `--tests <glob>`: read the files that match `<glob>`. Adds the
  `rule-untested` warning for rules of `live` features.
- `--version`: print `keeliom-check <version>` and exit.

## Output

One line per finding, sorted by path, then section, then code:

    <path> §<section> [<code>] <severity>: <message>

`§header` means the lines above the first `##` heading. The last line counts
the findings:

    <n> errors, <m> warnings

Example:

    features/F0001-add-book/feature.md §Open questions [question] warn: Open question "Q1".
    features/F0001-add-book/feature.md §Rules [rule-entry] error: Rule "R4" names entry "2026-11-07-isbn", which is not in history/.
    1 errors, 1 warnings

## Exit codes

| Code | Meaning |
|---|---|
| `0` | No errors. Warnings may exist. |
| `1` | At least one error. |
| `2` | Usage error: an unknown flag, a missing value, a bad `--feature` value, or a bad `--diff` base. |
| `3` | Internal error: the script failed. It prints one `internal error:` line. |

## Version

The script compares the `app.md` `Keeliom:` header with its own version, as
`RULES.md §Version` says. A project with a pre-1.0 `KEELIOM_VERSION` file and
no header is older, whatever the file says. A project on another version gets
only the `version` finding. No other check runs, and `--summary` and `--tests` print nothing.

## Findings

Severity is `error` or `warn`. An error fails the run. A warning does not.

### Version

| Code | Severity | Trigger |
|---|---|---|
| [version] | error | The project version is not like `1.0`, or its major.minor differs from the script. |

### app.md

| Code | Severity | Trigger |
|---|---|---|
| [app-header] | error | `app.md` is missing or cannot be read, or it has no `Keeliom` header. |
| [app-section] | error | `app.md` has no `## Overview` or no `## Glossary` section. |

### Features

| Code | Severity | Trigger |
|---|---|---|
| [feature-folder] | error | A folder in `features/` is not named like `F0001-add-book`, or `features` itself cannot be read. |
| [feature-duplicate] | error | Two feature folders use the same number. |
| [feature-file] | error | A feature folder has no `feature.md`, or it cannot be read. |
| [feature-header] | error | `Status` is missing or not `planned`, `live` or `deprecated`; a `live` feature has no `Code`; a `deprecated` feature has no `Replaced by`, or it names no feature. |
| [feature-section] | error | `feature.md` has no `## Overview`, `## Rules` or `## Open questions` section. |

### Rules

| Code | Severity | Trigger |
|---|---|---|
| [rule-format] | error | A line in `## Rules` is not a rule like `- R1. Text. [2026-01-31-entry]`, or a rule has no bracket. |
| [rule-duplicate] | error | A rule ID is used twice in one feature. |
| [rule-entry] | error | A rule's bracket names an entry that is not in the feature's `history/`. |
| [rule-citation] | error | A `F00xx R<n>` citation in `feature.md` names no existing rule. `<repo>:F00xx R<n>` cites another repository and is not checked. |
| [rule-untested] | warn | With `--tests`: no matching file cites a `live` feature's rule as `F00xx R<n>`. |

### Open questions

| Code | Severity | Trigger |
|---|---|---|
| [question-format] | error | A line in `## Open questions` is not `None`, an indented line, or a question like `- Q1. Text`. |
| [question] | warn | The feature has an open question. One finding per question. |

### History entries

These codes apply to `features/*/history/` and to the root `history/`.

| Code | Severity | Trigger |
|---|---|---|
| [entry-missing] | error | A feature has no history entries, or its `history` folder cannot be read. |
| [entry-name] | error | An entry file is not named like `2026-01-31-add-book.md`, or the root `history` folder cannot be read. |
| [entry-header] | error | The entry cannot be read; `Date` is missing or differs from the file name date; `Reason` is missing; `Reason: confirmed` has no `Confirmed by`. |
| [entry-reason] | error | `Reason` is not `confirmed`, `inferred` or `unknown`. |
| [entry-sources] | error | `Sources` is missing, or it is `None` while `Reason` is not `unknown`. |
| [entry-changed] | error | `## Changed` has no lines; a feature entry line is not `- ADDED R<n>`, `- CHANGED R<n>`, `- REMOVED R<n>` or `- Created`; a root entry line is not a `- ` bullet; a named rule is not in `feature.md` and no entry removes it. |
| [entry-why] | error | The entry has no `## Why` section. |
| [reason-unknown] | warn | The entry has `Reason: unknown`. |

### Code

| Code | Severity | Trigger |
|---|---|---|
| [code-missing] | error | A `live` feature's `Code` entry matches no file. |
| [code-shared] | warn | Files match the `Code` of two features. Each feature gets one warning per other feature, with the file count and up to three paths. |
| [path-unreadable] | warn | A folder cannot be read, so `Code` paths under it are not checked. |
| [diff-no-entry] | warn | With `--diff`: a file under a feature's `Code` changed, and the feature has no new history entry. |

## Code paths

- `Code` entries are paths or globs relative to the project root. A leading
  `./` or `/` is ignored.
- `**` spans folders. `*` and `?` stay inside one folder name.
- A path with no glob characters matches itself and every file under it.
- Inside a git repository, git lists the files. Ignored files, such as build
  output, and deleted files do not count.
- Outside git, the script walks the folders.
- Both skip `.git`, `node_modules` and the top-level `features/` folder.

## Fenced code blocks

Lines inside a fenced code block (```` ``` ```` or `~~~`) are content. They
never start a section, and the script reads no rule, question or citation in
them.
