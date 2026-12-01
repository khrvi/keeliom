# 02 — Conventions

- **Status:** v1.0
- **Date:** 2026-12-01
- **Related:** [`01-flow.md`](01-flow.md),
  [`RULES.md`](../plugins/keeliom/rules/RULES.md)

This file explains why the conventions exist. The formats live in
[`RULES.md`](../plugins/keeliom/rules/RULES.md).

## 1. One home per fact

A rule is written once, in `feature.md`. Its reason is written once, in a
history entry. The rule's bracket links the two. In 0.x, one decision was often
written in four to six places, and the copies drifted.

## 2. One file per feature

`feature.md` serves people and agents. A rule is plain enough for a person and
exact enough for an agent. `Details` holds API shapes, data notes and screen
sketches when they add facts.

## 3. Stable rule IDs

Rule IDs never change and are never reused. Other features, tests and history
entries cite `F00xx R<n>`, so a renumbered rule would break every citation.

## 4. History records reasons

A history entry is the decision record. It names the rules it changed, the
reason, how sure the reason is, and the sources. A guessed reason is marked
`inferred`, so nobody mistakes it for a decision.

## 5. Only behavior changes

Wording, format changes, refactors and renumbering get no entry. They go in
the commit message. In 0.x projects, about half of all change entries recorded
format upgrades and review fixes. Those entries buried the real reasons.

## 6. Dated names

History files are named `YYYY-MM-DD-<slug>.md`. Two branches can each add an
entry without a numbering collision. Feature folders keep their `F00xx`
numbers. A duplicate number after a merge is a check error, and an agent
renames the newer folder.

## 7. Statuses

`planned`, `live` and `deprecated`. `sync` and the check can confirm each one
against code. Readiness gates and task lists belong to the team's tickets.

## 8. Language

Headings and header keys are English. Content follows `Language` in
`app.md`.

## 9. A deterministic check

A script checks the format: IDs, links between rules and entries, entry
fields, `Code` paths. It gives the same answer every run and runs in CI. A
model review is optional and never fails a run.

## 10. A stable format

From 1.0, a minor version may add optional fields or checks that warn. A change
that makes a valid 1.0 project invalid waits for 2.0.
