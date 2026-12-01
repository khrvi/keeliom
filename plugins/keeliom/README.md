# Keeliom plugin

Per-feature rules and the history of why they changed.

## Install

```text
/plugin marketplace add khrvi/keeliom
/plugin install keeliom@keeliom
```

## Skills

- `setup`: set up a new project, or restore features and history in an
  existing one.
- `feature`: plan a new feature, or change one, before code.
- `sync`: record a behavior change after code-first work.
- `check`: run the check script and refresh its project copy. `review` adds
  an advisory model review.
- `migrate`: move a 0.2–0.5 project to 1.0.

## Rules

`rules/RULES.md` holds the formats and statuses. `rules/CHECK.md` lists the
check script's flags and finding codes.

## Script

`scripts/check.mjs` is the check. It needs Node 18+ and no packages. `setup`
and `migrate` copy it to `.keeliom/check.mjs` in the project.

## Templates

`templates/` shows the shape of the project files:

- `app.md`
- `brief.md`
- `keeliom-block.md`
- `feature/feature.md`
- `feature/history/entry.md`

## Docs

The docs live in the Keeliom repository under `docs/`. The plugin does not
bundle them: files above the plugin directory are not copied into the Claude
Code cache.
