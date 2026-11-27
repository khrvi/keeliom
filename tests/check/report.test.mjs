import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listFiles, summaryTable, testFindings } from '../../plugins/keeliom/scripts/check.mjs';
import { BASE_APP, BASE_FEATURE, CREATED_ENTRY, makeProject, runCli } from './helpers.mjs';

const ADD = 'features/F0001-add-book';
const LEND = 'features/F0002-lend-book';
const HEADER = '| Feature | Status | Rules | Open questions | Confirmed | Inferred | Unknown |';

function project(extra = {}) {
  const files = {
    'app.md': BASE_APP,
    'src/books.js': 'export {};\n',
    [`${ADD}/feature.md`]: BASE_FEATURE,
    [`${ADD}/history/2026-10-30-created.md`]: CREATED_ENTRY,
    ...extra,
  };
  return makeProject(files);
}

const entry = (date, reason) => `# Change

Date: ${date}
Reason: ${reason}
Sources: ${reason === 'unknown' ? 'None' : 'LIB-2'}

## Changed

- CHANGED R1: wording.

## Why

A reason.
`;

const ONE_QUESTION = BASE_FEATURE.replace('## Open questions\n\nNone', '## Open questions\n\n- Q1. Should ISBN be optional?');

const LEND_FEATURE = `# Lend book

Status: planned

## Overview

A member borrows a book.

## Rules

- R1. A member may hold three books at once. [2026-11-01-created]

## Open questions

None
`;

test('summary row', () => {
  const root = project({
    [`${ADD}/feature.md`]: ONE_QUESTION,
    [`${ADD}/history/2026-11-01-x.md`]: entry('2026-11-01', 'inferred'),
    [`${ADD}/history/2026-11-02-y.md`]: entry('2026-11-02', 'unknown'),
  });
  assert.deepEqual(summaryTable(root).split('\n'), [
    HEADER,
    '| --- | --- | --- | --- | --- | --- | --- |',
    '| F0001 Add book | live | 3 | 1 | 1 | 1 | 1 |',
  ]);
});

test('summary rows are sorted by folder', () => {
  const root = project({
    [`${LEND}/feature.md`]: LEND_FEATURE,
    [`${LEND}/history/2026-11-01-created.md`]: CREATED_ENTRY.replace('2026-10-30', '2026-11-01'),
  });
  const rows = summaryTable(root).split('\n').slice(2);
  assert.deepEqual(rows, [
    '| F0001 Add book | live | 3 | 0 | 1 | 0 | 0 |',
    '| F0002 Lend book | planned | 1 | 0 | 1 | 0 | 0 |',
  ]);
});

test('summary prints after the findings and writes nothing', () => {
  const root = project();
  const before = listFiles(root);
  const { code, out } = runCli(root, ['--summary']);
  assert.equal(code, 0);
  assert.deepEqual(listFiles(root), before);
  const lines = out.trim().split('\n');
  assert.deepEqual(lines, ['0 errors, 0 warnings', '', HEADER, '| --- | --- | --- | --- | --- | --- | --- |', '| F0001 Add book | live | 3 | 0 | 1 | 0 | 0 |']);
});

test('untested rules', () => {
  const root = project({ 'tests/a.test.js': "test('F0001 R1 title is required', () => {});\n" });
  const got = testFindings(root, 'tests/**/*.test.js').map((f) => [f.path, f.code, f.severity, f.message]);
  assert.deepEqual(
    got.map(([path, code, severity]) => [path, code, severity]),
    [
      [`${ADD}/feature.md`, 'rule-untested', 'warn'],
      [`${ADD}/feature.md`, 'rule-untested', 'warn'],
    ],
  );
  assert.match(got[0][3], /\bR2\b/);
  assert.match(got[1][3], /\bR3\b/);
});

test('a citation outside the glob does not count', () => {
  const root = project({ 'docs/notes.md': 'F0001 R1 F0001 R2 F0001 R3\n', 'tests/a.test.js': '' });
  assert.equal(testFindings(root, 'tests/**/*.test.js').length, 3);
});

test('--tests warns and exits 0', () => {
  const root = project({ 'tests/a.test.js': "test('F0001 R1', () => {});\n" });
  const { code, out } = runCli(root, ['--tests', 'tests/**/*.test.js']);
  assert.equal(code, 0);
  assert.match(out, /\[rule-untested\] warn: .*R2/);
  assert.match(out, /0 errors, 2 warnings/);
});
