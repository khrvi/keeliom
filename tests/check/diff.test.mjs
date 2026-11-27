import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { diffFindings } from '../../plugins/keeliom/scripts/check.mjs';
import { BASE_APP, BASE_FEATURE, CREATED_ENTRY, makeProject, runCli } from './helpers.mjs';

const ADD = 'features/F0001-add-book';
const LEND = 'features/F0002-lend-book';

const CHANGE_ENTRY = `# Trim title

Date: 2026-11-27
Reason: confirmed
Confirmed by: librarian
Sources: LIB-2

## Changed

- CHANGED R1: Title is trimmed before the check.

## Why

Members typed titles with spaces.
`;

// Git with a fixed identity and no user or system config, so the tests
// do not depend on the machine.
function git(root, ...args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_AUTHOR_NAME: 'Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
  });
}

// A valid project committed on `main`, then a `work` branch checked out.
function repo(extra = {}) {
  const root = makeProject({
    'app.md': BASE_APP,
    'src/books.js': 'export {};\n',
    'src/loans.js': 'export {};\n',
    [`${ADD}/feature.md`]: BASE_FEATURE,
    [`${ADD}/history/2026-10-30-created.md`]: CREATED_ENTRY,
    [`${LEND}/feature.md`]: BASE_FEATURE.replace('# Add book', '# Lend book').replace('src/books.js', 'src/loans.js'),
    [`${LEND}/history/2026-10-30-created.md`]: CREATED_ENTRY,
    ...extra,
  });
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'initial');
  git(root, 'checkout', '-q', '-b', 'work');
  return root;
}

function write(root, path, text) {
  writeFileSync(join(root, path), text);
}

function commit(root) {
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'change');
}

const brief = (findings) => findings.map((f) => [f.path, f.code, f.severity]);

test('code change without entry', () => {
  const root = repo();
  write(root, 'src/books.js', 'export const books = [];\n');
  commit(root);
  const findings = diffFindings(root, 'main');
  assert.deepEqual(brief(findings), [[`${ADD}/feature.md`, 'diff-no-entry', 'warn']]);
  assert.match(findings[0].message, /src\/books\.js/);
  const res = runCli(root, ['--diff', 'main']);
  assert.equal(res.code, 0);
  assert.match(res.out, /\[diff-no-entry\] warn: .*src\/books\.js/);
  assert.match(res.out, /0 errors, 1 warnings/);
});

test('code change with entry', () => {
  const root = repo();
  write(root, 'src/books.js', 'export const books = [];\n');
  write(root, `${ADD}/history/2026-11-27-x.md`, CHANGE_ENTRY);
  commit(root);
  assert.deepEqual(diffFindings(root, 'main'), []);
  const res = runCli(root, ['--diff', 'main']);
  assert.equal(res.code, 0);
  assert.match(res.out, /0 errors, 0 warnings/);
});

test('an untracked entry also counts', () => {
  const root = repo();
  write(root, 'src/books.js', 'export const books = [];\n');
  commit(root);
  write(root, `${ADD}/history/2026-11-27-x.md`, CHANGE_ENTRY);
  assert.deepEqual(diffFindings(root, 'main'), []);
});

test('an entry for another feature does not count', () => {
  const root = repo();
  write(root, 'src/books.js', 'export const books = [];\n');
  write(root, `${LEND}/history/2026-11-27-x.md`, CHANGE_ENTRY);
  commit(root);
  assert.deepEqual(brief(diffFindings(root, 'main')), [[`${ADD}/feature.md`, 'diff-no-entry', 'warn']]);
});

test('an edited old entry does not count', () => {
  const root = repo();
  write(root, 'src/books.js', 'export const books = [];\n');
  write(root, `${ADD}/history/2026-10-30-created.md`, CREATED_ENTRY.replace('LIB-1', 'LIB-9'));
  commit(root);
  assert.deepEqual(brief(diffFindings(root, 'main')), [[`${ADD}/feature.md`, 'diff-no-entry', 'warn']]);
});

test('doc-only change', () => {
  const root = repo();
  write(root, `${ADD}/feature.md`, BASE_FEATURE.replace('two fields', 'two short fields'));
  commit(root);
  assert.deepEqual(diffFindings(root, 'main'), []);
  assert.equal(runCli(root, ['--diff', 'main']).code, 0);
});

test('untracked file counts', () => {
  const root = repo({ [`${ADD}/feature.md`]: BASE_FEATURE.replace('Code: src/books.js', 'Code: src/**') });
  write(root, 'src/books-extra.js', 'export {};\n');
  const findings = diffFindings(root, 'main');
  assert.deepEqual(brief(findings), [[`${ADD}/feature.md`, 'diff-no-entry', 'warn']]);
  assert.match(findings[0].message, /src\/books-extra\.js/);
});

test('uncommitted change to a tracked file counts', () => {
  const root = repo();
  write(root, 'src/loans.js', 'export const loans = [];\n');
  assert.deepEqual(brief(diffFindings(root, 'main')), [[`${LEND}/feature.md`, 'diff-no-entry', 'warn']]);
});

test('--feature keeps only that feature', () => {
  const root = repo();
  write(root, 'src/books.js', 'export const books = [];\n');
  write(root, 'src/loans.js', 'export const loans = [];\n');
  commit(root);
  const res = runCli(root, ['--diff', 'main', '--feature', 'F0002']);
  assert.equal(res.code, 0);
  assert.match(res.out, /F0002-lend-book\/feature\.md .*\[diff-no-entry\]/);
  assert.doesNotMatch(res.out, /F0001/);
});

test('diff usage errors', () => {
  const plain = makeProject({ 'app.md': BASE_APP });
  const outside = runCli(plain, ['--diff', 'main']);
  assert.equal(outside.code, 2);
  assert.match(outside.out, /^usage error: /);
  assert.doesNotMatch(outside.out, /\n\s+at /);

  const root = repo();
  for (const base of ['nope', '--output=x']) {
    const res = runCli(root, ['--diff', base]);
    assert.equal(res.code, 2);
    assert.match(res.out, /^usage error: /);
    assert.match(res.out, new RegExp(base));
    assert.doesNotMatch(res.out, /\n\s+at /);
  }
  assert.equal(existsSync(join(root, 'x')), false);
});

test('a bad --diff is a usage error even when app.md is missing', () => {
  const res = runCli(makeProject({ 'src/books.js': 'export {};\n' }), ['--diff', 'main']);
  assert.equal(res.code, 2);
  assert.match(res.out, /^usage error: /);
});
