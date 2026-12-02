import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkProject } from '../../plugins/keeliom/scripts/check.mjs';
import { BASE_APP, BASE_FEATURE, CREATED_ENTRY, makeProject, runCli } from './helpers.mjs';

const ADD = 'features/F0001-add-book';
const LEND = 'features/F0002-lend-book';

function project(extra = {}) {
  return makeProject({
    'app.md': BASE_APP,
    'src/books.js': 'export {};\n',
    [`${ADD}/feature.md`]: BASE_FEATURE,
    [`${ADD}/history/2026-10-30-created.md`]: CREATED_ENTRY,
    ...extra,
  });
}

const brief = (findings) => findings.map((f) => [f.path, f.code, f.severity]);
const noStack = (out) => assert.doesNotMatch(out, /\n\s+at /);

// Replaces the file or folder at `path` with an empty file or folder.
function replace(root, path, kind) {
  rmSync(join(root, path), { recursive: true, force: true });
  if (kind === 'file') writeFileSync(join(root, path), '');
  else mkdirSync(join(root, path), { recursive: true });
}

test('features is a file', () => {
  const root = project();
  replace(root, 'features', 'file');
  assert.deepEqual(brief(checkProject(root)), [['features', 'feature-folder', 'error']]);
  const res = runCli(root);
  assert.equal(res.code, 1);
  noStack(res.out);
});

test('feature.md is a folder', () => {
  const root = project();
  replace(root, `${ADD}/feature.md`, 'dir');
  const findings = checkProject(root);
  assert.deepEqual(brief(findings), [[`${ADD}/feature.md`, 'feature-file', 'error']]);
  assert.match(findings[0].message, /cannot be read/);
  noStack(runCli(root).out);
});

test('feature history is a file', () => {
  const root = project();
  replace(root, `${ADD}/history`, 'file');
  assert.deepEqual(brief(checkProject(root)), [[`${ADD}/history`, 'entry-missing', 'error']]);
  noStack(runCli(root).out);
});

test('root history is a file', () => {
  const root = project({ history: '' });
  assert.deepEqual(brief(checkProject(root)), [['history', 'entry-name', 'error']]);
  noStack(runCli(root).out);
});

test('app.md is a folder', () => {
  const root = project();
  replace(root, 'app.md', 'dir');
  const findings = checkProject(root);
  assert.deepEqual(brief(findings), [['app.md', 'app-header', 'error']]);
  assert.match(findings[0].message, /cannot be read/);
  noStack(runCli(root).out);
});

test('unreadable folder is a warning', { skip: process.getuid?.() === 0 }, () => {
  const root = project({ 'data/pg/x': '' });
  chmodSync(join(root, 'data/pg'), 0o000);
  try {
    const findings = checkProject(root);
    assert.deepEqual(brief(findings), [['data/pg', 'path-unreadable', 'warn']]);
    const res = runCli(root);
    assert.equal(res.code, 0);
    noStack(res.out);
  } finally {
    chmodSync(join(root, 'data/pg'), 0o755);
  }
});

test('--tests skips links that are not readable files', () => {
  const root = project({ 'tests/a.test.js': '// F0001 R1\n', 'tests/real/b.js': '' });
  symlinkSync(join(root, 'nowhere'), join(root, 'tests/broken.js'));
  symlinkSync(join(root, 'tests/real'), join(root, 'tests/dirlink'));
  const res = runCli(root, ['--tests', 'tests/**']);
  assert.equal(res.code, 0);
  noStack(res.out);
  assert.match(res.out, /\[rule-untested\] warn: Rule "R2"/);
});

test('shared folder gives one warning per feature pair', () => {
  const files = {};
  for (let i = 0; i < 50; i++) files[`src/lib/f${i}.js`] = '';
  const lend = BASE_FEATURE.replace('# Add book', '# Lend book').replace('Code: src/books.js', 'Code: src/lib');
  const root = project({
    ...files,
    [`${ADD}/feature.md`]: BASE_FEATURE.replace('Code: src/books.js', 'Code: src/books.js, src/lib'),
    [`${LEND}/feature.md`]: lend,
    [`${LEND}/history/2026-10-30-created.md`]: CREATED_ENTRY,
  });
  const findings = checkProject(root).sort((a, b) => (a.path < b.path ? -1 : 1));
  assert.deepEqual(brief(findings), [
    [`${ADD}/feature.md`, 'code-shared', 'warn'],
    [`${LEND}/feature.md`, 'code-shared', 'warn'],
  ]);
  assert.match(findings[0].message, /^50 files are also in the Code of F0002, such as "src\/lib\/f0\.js"/);
  assert.match(findings[1].message, /^50 files are also in the Code of F0001/);
});

test('unknown --diff base explains the CI fetch', () => {
  const root = project();
  for (const args of [['init', '-q', '-b', 'main'], ['add', '-A']]) {
    runGit(root, args);
  }
  runGit(root, ['-c', 'user.email=t@e.com', '-c', 'user.name=t', 'commit', '-qm', 'init']);
  const res = runCli(root, ['--diff', 'origin/main']);
  assert.equal(res.code, 2);
  assert.match(res.out, /fetch-depth: 0/);
});

import { execFileSync } from 'node:child_process';
function runGit(cwd, args) {
  execFileSync('git', args, { cwd, stdio: 'ignore' });
}
