# 03 — Distribution

- **Status:** v1.0
- **Date:** 2026-12-01
- **Related:** [`README.md`](../README.md), [`01-flow.md`](01-flow.md),
  [`02-conventions.md`](02-conventions.md)

## 1. Principle

Keeliom ships as a Claude Code plugin. The plugin holds the rules, skills,
templates and the check script. A project holds its own files and one copy of
the check script.

## 2. Repository layout

```
keeliom/
  .claude-plugin/
    marketplace.json
  plugins/
    keeliom/
      .claude-plugin/
        plugin.json
      rules/
        RULES.md
        CHECK.md
      scripts/
        check.mjs
      skills/
        setup/SKILL.md
        feature/SKILL.md
        sync/SKILL.md
        check/SKILL.md
        migrate/SKILL.md
      templates/
        app.md
        brief.md
        keeliom-block.md
        feature/feature.md
        feature/history/entry.md
  docs/
  examples/
  tests/
```

The plugin copies into the Claude Code cache as a whole. `rules/`, `scripts/`
and `templates/` stay inside `plugins/keeliom/`.

## 3. Install

```text
/plugin marketplace add khrvi/keeliom
/plugin install keeliom@keeliom
```

Shell equivalents:

```bash
claude plugin marketplace add khrvi/keeliom
claude plugin install keeliom@keeliom --scope user
```

Update:

```bash
claude plugin update keeliom@keeliom
```

The install ID is `keeliom@keeliom`.

## 4. What goes into the project

- `app.md`
- `CLAUDE.md` and `AGENTS.md`, each with the Keeliom block
- `.keeliom/check.mjs`
- `features/`
- `history/` for project-level entries, when there are any

Not copied: the rules, skills, templates, docs and examples. They live in the
installed plugin.

## 5. The check script

`setup` and `migrate` copy `scripts/check.mjs` to `.keeliom/check.mjs`. The
`check` skill refreshes the copy when the plugin is newer. Commit the copy.

- It needs Node 18 or newer and no npm packages.
- `--diff` needs Git 2.30 or newer.
- It exits with 0 when there are no errors, 1 on errors, 2 on a usage error,
  and 3 when the script itself fails.

CI example for GitHub Actions:

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0
- run: node .keeliom/check.mjs
- run: node .keeliom/check.mjs --diff origin/main
```

`--diff` needs the base branch and its history. A default checkout fetches one
commit, and `--diff` then stops with a usage error.

`--diff` only warns. A refactor changes code and rightly has no entry.

## 6. The Keeliom block

`setup` and `migrate` write one block into `CLAUDE.md` and `AGENTS.md`, between
`<!-- keeliom:start -->` and `<!-- keeliom:end -->`. The block tells the agent
to read the feature, implement its rules, record behavior changes with their
reasons, and run the check before pushing.

A file without the markers gets the block appended. A file with the markers
gets only that range replaced. Everything outside the markers belongs to the
project.

## 7. Several repositories

Each repository is its own Keeliom project with its own `app.md`,
`features/` and check script. A feature that spans repositories is split into
one feature per repository. Each may name its counterpart in `Details` as
`<repo> F00xx`.

## 8. Updating a project

1. Update the plugin.
2. Read `CHANGELOG.md`.
3. For a 0.x project, run `migrate report`, then `migrate`. See
   [`migrate.md`](migrate.md).
4. For a 1.x project, run `check`. It refreshes `.keeliom/check.mjs`.

## 9. Non-Claude Code

The rules and skills are plain Markdown. The check script runs anywhere with
Node. Point the agent at `rules/RULES.md` and `skills/<name>/SKILL.md`, and run
`node check.mjs` yourself.

## 10. Plugin notes

- The marketplace entry `name` and `plugin.json` `name` must match.
- Skills reference plugin files through `${CLAUDE_PLUGIN_ROOT}`.
- `version` in `plugin.json` controls releases.
- Validate with `claude plugin validate ./plugins/keeliom` and
  `claude plugin validate .`.

## 11. Release checklist

1. Bump `version` in `plugin.json` and `VERSION` in `scripts/check.mjs`.
2. Update the rules URL in `templates/keeliom-block.md` to the new tag.
3. Update `README.md` and `CHANGELOG.md`.
4. Run `bash tests/lint.sh` and `node --test tests/check/*.test.mjs`.
5. Run `bash tests/skills.sh` and `bash tests/migrate.sh`.
6. Run `claude plugin validate ./plugins/keeliom` and
   `claude plugin validate .`.
7. Tag `v<version>`.
