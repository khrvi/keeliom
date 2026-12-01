---
name: check
description: Run the deterministic Keeliom checks and optional advisory review.
---

# Check

Run the project's copied check script. Print its output verbatim.

The script makes every structural finding. Do not recreate those checks with
model reasoning.

## Refresh the script

1. Read the plugin version with
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs" --version`.
2. Read the project version with `node .keeliom/check.mjs --version` when the
   file exists. An unreadable or missing project script needs a refresh.
3. Refresh when the project script is older or missing:
   - `mkdir -p .keeliom`
   - `cat "${CLAUDE_PLUGIN_ROOT}/scripts/check.mjs" > .keeliom/check.mjs`
   - Say that you copied `.keeliom/check.mjs`.

Compare version numbers by their release order. Ignore build metadata in the
output around `keeliom-check <version>`.

## Arguments

Translate these inputs:

- `F` followed by four digits: `--feature F00xx`.
- `summary`: `--summary`.
- `review`: request both the script output and the advisory review below.

Forward every other argument and its value to the script unchanged. This keeps
`--diff`, `--tests`, `--version` and future script flags usable.

Run the script from the project root:

```bash
node .keeliom/check.mjs <arguments>
```

Print its standard output and standard error verbatim. Keep its exit result.
Do not turn a warning into an error.

## Optional review

When `review` is present, read the relevant `feature.md` files and their Code
files after running the script. Look for contradictions, rules that disagree
with code and behavior without an observable result.

Print advisory findings in this form:

```text
path §section [review] note: message
```

Review findings are notes. They never change the script's exit result or its
error and warning counts. Do not edit files during review.

## File boundary

The only file this skill may create or replace is `.keeliom/check.mjs`.
It does not write reports or change project documentation.
