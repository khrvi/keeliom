import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { checkProject, matchGlob, summaryTable } from '../../plugins/keeliom/scripts/check.mjs';
import { BASE_APP, BASE_FEATURE, CREATED_ENTRY, makeProject, runCli } from './helpers.mjs';

const ADD = 'features/F0001-add-book';
const LEND = 'features/F0002-lend-book';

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
const git = (cwd, ...args) => execFileSync('git', args, { cwd, stdio: 'ignore' });
function commitAll(root) {
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'add', '-A');
  git(root, '-c', 'user.email=t@e.com', '-c', 'user.name=t', 'commit', '-qm', 'init');
}

test('--feature must name an existing feature number', () => {
  const root = project();
  for (const value of ['F0001-add-book', 'f0001', 'F1', 'F0009']) {
    const res = runCli(root, ['--feature', value]);
    assert.equal(res.code, 2, value);
    assert.match(res.out, /^usage error: --feature/, value);
  }
  assert.equal(runCli(root, ['--feature', 'F0001']).code, 0);
});

test('a KEELIOM_VERSION file without a Keeliom header is older', () => {
  const root = project({
    'app.md': BASE_APP.replace('Keeliom: 1.0\n', ''),
    KEELIOM_VERSION: '1.0\n',
  });
  const findings = checkProject(root);
  assert.deepEqual(brief(findings), [['KEELIOM_VERSION', 'version', 'error']]);
  assert.match(findings[0].message, /Migration required: run the migrate skill\./);
});

test('Code paths may start with ./ or /', () => {
  assert.equal(matchGlob('./src/a.ts', 'src/a.ts'), true);
  assert.equal(matchGlob('/src/a.ts', 'src/a.ts'), true);
  assert.equal(matchGlob('./src', 'src/x/a.ts'), true);
  const root = project({ [`${ADD}/feature.md`]: BASE_FEATURE.replace('Code: src/books.js', 'Code: ./src/books.js') });
  assert.deepEqual(checkProject(root), []);
});

test('in a git repository, ignored and deleted files do not match Code', () => {
  const feature = BASE_FEATURE.replace('Code: src/books.js', 'Code: **/AddBook*');
  const root = project({
    'src/books.js': null,
    'src/AddBook.js': 'export {};\n',
    '.gitignore': 'dist/\n',
    'dist/AddBook.js': 'built\n',
    [`${ADD}/feature.md`]: feature,
  });
  commitAll(root);
  assert.deepEqual(checkProject(root), []);
  rmSync(join(root, 'src/AddBook.js'));
  assert.deepEqual(brief(checkProject(root)), [[`${ADD}/feature.md`, 'code-missing', 'error']]);
});

test('fenced code blocks are not structure', () => {
  const feature = BASE_FEATURE.replace(
    'The form has two fields: title and ISBN.',
    'An example feature file:\n\n```markdown\n## Rules\n\n- R1. Shows 1. [2026-01-01-nope]\n- Not a rule.\n\nSee F0009 R1.\n```\n\n~~~\n## Open questions\n\n- Bad question line\n~~~',
  );
  const root = project({ [`${ADD}/feature.md`]: feature });
  assert.deepEqual(checkProject(root), []);
});

test('a rule in another repository is cited as <repo>:F00xx R<n>', () => {
  const feature = BASE_FEATURE.replace('The form has two fields: title and ISBN.', 'See api:F0003 R2 and api/F0004 R1.');
  assert.deepEqual(checkProject(project({ [`${ADD}/feature.md`]: feature })), []);
  const local = BASE_FEATURE.replace('The form has two fields: title and ISBN.', 'See F0003 R2.');
  assert.deepEqual(brief(checkProject(project({ [`${ADD}/feature.md`]: local }))), [
    [`${ADD}/feature.md`, 'rule-citation', 'error'],
  ]);
});

test('--tests skips planned and deprecated features', () => {
  const planned = BASE_FEATURE.replace('# Add book', '# Lend book').replace('Status: live', 'Status: planned').replace('Code: src/books.js\n', '');
  const root = project({
    'tests/a.test.js': '// F0001 R1 F0001 R2 F0001 R3\n',
    [`${LEND}/feature.md`]: planned,
    [`${LEND}/history/2026-10-30-created.md`]: CREATED_ENTRY,
  });
  const res = runCli(root, ['--tests', 'tests/**']);
  assert.equal(res.code, 0);
  assert.doesNotMatch(res.out, /rule-untested/);
});

test('--summary escapes pipes in cells', () => {
  const root = project({ [`${ADD}/feature.md`]: BASE_FEATURE.replace('# Add book', '# Import | export books') });
  const row = summaryTable(root).split('\n')[2];
  assert.match(row, /F0001 Import \\\| export books/);
  assert.equal(row.replace(/\\\|/g, '').split('|').length - 2, 7);
});
