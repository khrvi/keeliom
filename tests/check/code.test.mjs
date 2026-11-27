import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkProject, listFiles, matchGlob } from '../../plugins/keeliom/scripts/check.mjs';
import { BASE_APP, BASE_FEATURE, CREATED_ENTRY, makeProject, runCli } from './helpers.mjs';

const ADD = 'features/F0001-add-book';
const LEND = 'features/F0002-lend-book';

// A valid project with the add-book feature; `extra` replaces or adds files.
function project(extra = {}) {
  const files = {
    'app.md': BASE_APP,
    'src/books.js': 'export {};\n',
    [`${ADD}/feature.md`]: BASE_FEATURE,
    [`${ADD}/history/2026-10-30-created.md`]: CREATED_ENTRY,
    ...extra,
  };
  for (const [path, text] of Object.entries(files)) if (text === null) delete files[path];
  return makeProject(files);
}

const brief = (findings) => findings.map((f) => [f.path, f.code, f.severity]);
const withCode = (code) => BASE_FEATURE.replace('Code: src/books.js', `Code: ${code}`);

for (const [pattern, path, want] of [
  ['src/*.js', 'src/a.js', true],
  ['src/*.js', 'src/x/a.js', false],
  ['src/*.js', 'src/ajs', false],
  ['src/**/*.js', 'src/a.js', true],
  ['src/**/*.js', 'src/x/a.js', true],
  ['src/**/*.js', 'src/x/y/a.js', true],
  ['src/**/*.js', 'lib/a.js', false],
  ['src/**', 'src/x/a.js', true],
  ['web/AddBook*', 'web/AddBook.tsx', true],
  ['web/AddBook*', 'web/AddBook/Form.tsx', false],
  ['src/?.js', 'src/a.js', true],
  ['src/?.js', 'src/ab.js', false],
  ['src/books', 'src/books', true],
  ['src/books', 'src/books/a.js', true],
  ['src/books', 'src/books/x/a.js', true],
  ['src/books', 'src/bookshelf.js', false],
  ['src/books/', 'src/books/a.js', true],
  ['src/books.js', 'src/books.js', true],
  ['src/books.js', 'src/booksxjs', false],
  ['src/(a).js', 'src/(a).js', true],
]) {
  test(`matchGlob ${pattern} ${want ? 'matches' : 'does not match'} ${path}`, () => {
    assert.equal(matchGlob(pattern, path), want);
  });
}

test('code path missing', () => {
  const root = project({ [`${ADD}/feature.md`]: withCode('src/books.js, src/nope.js') });
  assert.deepEqual(brief(checkProject(root)), [[`${ADD}/feature.md`, 'code-missing', 'error']]);
  assert.match(checkProject(root)[0].message, /src\/nope\.js/);
  assert.equal(runCli(root).code, 1);
});

test('a glob that matches no file is missing', () => {
  const root = project({ [`${ADD}/feature.md`]: withCode('web/AddBook*') });
  assert.deepEqual(brief(checkProject(root)), [[`${ADD}/feature.md`, 'code-missing', 'error']]);
});

test('planned ignores Code', () => {
  const text = withCode('src/nope.js').replace('Status: live', 'Status: planned');
  const root = project({ [`${ADD}/feature.md`]: text });
  assert.deepEqual(checkProject(root), []);
  assert.equal(runCli(root).code, 0);
});

test('shared file', () => {
  const root = project({
    [`${LEND}/feature.md`]: withCode('src/*.js').replace('# Add book', '# Lend book'),
    [`${LEND}/history/2026-10-30-created.md`]: CREATED_ENTRY,
  });
  const findings = checkProject(root).sort((a, b) => (a.path < b.path ? -1 : 1));
  assert.deepEqual(brief(findings), [
    [`${ADD}/feature.md`, 'code-shared', 'warn'],
    [`${LEND}/feature.md`, 'code-shared', 'warn'],
  ]);
  assert.match(findings[0].message, /src\/books\.js.*F0002/);
  assert.match(findings[1].message, /src\/books\.js.*F0001/);
  assert.equal(runCli(root).code, 0);
  assert.deepEqual(brief(checkProject(root, { feature: 'F0002' })), [[`${LEND}/feature.md`, 'code-shared', 'warn']]);
});

test('directory path and node_modules', () => {
  const root = project({
    'src/books.js': null,
    'src/books/a.js': 'export {};\n',
    'node_modules/x.js': 'export {};\n',
    'src/node_modules/y.js': 'export {};\n',
    '.git/config': '[core]\n',
    [`${ADD}/feature.md`]: withCode('src/books'),
  });
  assert.deepEqual(checkProject(root), []);
  assert.deepEqual(listFiles(root), ['app.md', 'src/books/a.js']);
});

test('node_modules files never satisfy Code', () => {
  const root = project({
    'node_modules/x.js': 'export {};\n',
    [`${ADD}/feature.md`]: withCode('node_modules/x.js'),
  });
  assert.deepEqual(brief(checkProject(root)), [[`${ADD}/feature.md`, 'code-missing', 'error']]);
});
