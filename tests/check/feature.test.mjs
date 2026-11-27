import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkProject, parseFeature } from '../../plugins/keeliom/scripts/check.mjs';
import { BASE_APP, BASE_FEATURE, CREATED_ENTRY, makeProject, runCli } from './helpers.mjs';

const lastLine = (out) => out.trimEnd().split('\n').at(-1);
const DIR = 'features/F0001-add-book';
const FILE = `${DIR}/feature.md`;

// A valid project with one feature; `extra` replaces or adds files.
function project(extra = {}, dir = DIR) {
  const files = {
    'app.md': BASE_APP,
    'src/books.js': 'export {};\n',
    [`${dir}/feature.md`]: BASE_FEATURE,
    [`${dir}/history/2026-10-30-created.md`]: CREATED_ENTRY,
    ...extra,
  };
  for (const [path, text] of Object.entries(files)) if (text === null) delete files[path];
  return makeProject(files);
}

const brief = (findings) => findings.map((f) => [f.path, f.code, f.severity]);

test('valid feature passes', () => {
  const root = project();
  assert.deepEqual(checkProject(root), []);
  const { code, out } = runCli(root);
  assert.equal(code, 0);
  assert.equal(lastLine(out), '0 errors, 0 warnings');
});

test('bad folder name', () => {
  const root = project({}, 'features/add-book');
  assert.deepEqual(brief(checkProject(root)), [['features/add-book', 'feature-folder', 'error']]);
  assert.equal(runCli(root).code, 1);
});

test('duplicate number', () => {
  const root = project({
    [`${DIR}/feature.md`]: null,
    [`${DIR}/history/2026-10-30-created.md`]: null,
    'features/F0001-a/feature.md': BASE_FEATURE,
    'features/F0001-a/history/2026-10-30-created.md': CREATED_ENTRY,
    'features/F0001-b/feature.md': BASE_FEATURE,
    'features/F0001-b/history/2026-10-30-created.md': CREATED_ENTRY,
  });
  const findings = checkProject(root).sort((a, b) => (a.path < b.path ? -1 : 1));
  assert.deepEqual(brief(findings), [
    ['features/F0001-a', 'feature-duplicate', 'error'],
    ['features/F0001-b', 'feature-duplicate', 'error'],
  ]);
});

test('missing feature.md', () => {
  const root = project({ [FILE]: null });
  assert.deepEqual(brief(checkProject(root)), [[FILE, 'feature-file', 'error']]);
});

for (const [name, from, to, quoted] of [
  ['bad status', 'Status: live', 'Status: ready', '"ready"'],
  ['live without Code', 'Code: src/books.js\n', '', '"Code"'],
  ['deprecated target', 'Status: live', 'Status: deprecated\nReplaced by: F0009', '"F0009"'],
  ['deprecated without target', 'Status: live', 'Status: deprecated', '"Replaced by"'],
]) {
  test(name, () => {
    const root = project({ [FILE]: BASE_FEATURE.replace(from, to) });
    const findings = checkProject(root);
    assert.deepEqual(brief(findings), [[FILE, 'feature-header', 'error']]);
    assert.equal(findings[0].section, 'header');
    assert.ok(findings[0].message.includes(quoted), findings[0].message);
  });
}

test('deprecated with an existing target passes', () => {
  const root = project({
    [FILE]: BASE_FEATURE.replace('Status: live', 'Status: deprecated\nReplaced by: F0002'),
    'features/F0002-add-books/feature.md': BASE_FEATURE.replace('Code: src/books.js', 'Code: src/add-books.js'),
    'src/add-books.js': 'export {};\n',
    'features/F0002-add-books/history/2026-10-30-created.md': CREATED_ENTRY,
  });
  assert.deepEqual(checkProject(root), []);
});

test('planned without Code passes', () => {
  const text = BASE_FEATURE.replace('Status: live', 'Status: planned').replace('Code: src/books.js\n', '');
  assert.deepEqual(checkProject(project({ [FILE]: text })), []);
});

test('missing section', () => {
  const root = project({ [FILE]: BASE_FEATURE.replace(/## Open questions[\s\S]*$/, '') });
  const findings = checkProject(root);
  assert.deepEqual(brief(findings), [[FILE, 'feature-section', 'error']]);
  assert.match(findings[0].message, /"## Open questions"/);
});

test('rule without bracket', () => {
  const text = BASE_FEATURE.replace(/(- R1\. .*) \[2026-10-30-created\]/, '$1');
  const findings = checkProject(project({ [FILE]: text }));
  assert.deepEqual(brief(findings), [[FILE, 'rule-format', 'error']]);
  assert.equal(findings[0].section, 'Rules');
  assert.ok(findings[0].message.includes('"- R1. Title is required'), findings[0].message);
});

test('prose under Rules', () => {
  const text = BASE_FEATURE.replace('### Saving', 'Saving happens at once.\n\n### Saving');
  const findings = checkProject(project({ [FILE]: text }));
  assert.deepEqual(brief(findings), [[FILE, 'rule-format', 'error']]);
  assert.ok(findings[0].message.includes('"Saving happens at once."'), findings[0].message);
});

test('duplicate rule id', () => {
  const text = BASE_FEATURE.replace('- R2.', '- R1.');
  const findings = checkProject(project({ [FILE]: text }));
  assert.deepEqual(brief(findings), [[FILE, 'rule-duplicate', 'error']]);
  assert.match(findings[0].message, /"R1"/);
});

for (const cite of ['F0002 R9', 'F0001 R9']) {
  test(`bad citation ${cite}`, () => {
    const text = BASE_FEATURE.replace('two fields: title and ISBN.', `two fields, as in ${cite}.`);
    const findings = checkProject(project({ [FILE]: text }));
    assert.deepEqual(brief(findings), [[FILE, 'rule-citation', 'error']]);
    assert.equal(findings[0].section, 'Details');
    assert.ok(findings[0].message.includes(`"${cite}"`), findings[0].message);
  });
}

test('open question', () => {
  const text = BASE_FEATURE.replace(
    'None\n',
    '- Q1. Should a duplicate title warn?\n  Recommendation: yes. Owner: librarian.\n',
  );
  const root = project({ [FILE]: text });
  const findings = checkProject(root);
  assert.deepEqual(brief(findings), [[FILE, 'question', 'warn']]);
  assert.equal(findings[0].section, 'Open questions');
  const { code, out } = runCli(root);
  assert.equal(code, 0);
  assert.equal(lastLine(out), '0 errors, 1 warnings');
});

test('prose under Open questions', () => {
  const text = BASE_FEATURE.replace('None\n', 'We still need to ask.\n');
  const findings = checkProject(project({ [FILE]: text }));
  assert.deepEqual(brief(findings), [[FILE, 'question-format', 'error']]);
  assert.ok(findings[0].message.includes('"We still need to ask."'), findings[0].message);
});

test('crlf feature parses', () => {
  const root = project({ [FILE]: BASE_FEATURE.replace(/\n/g, '\r\n') });
  assert.deepEqual(checkProject(root), []);
});

test('cyrillic content passes', () => {
  const text = BASE_FEATURE.replace(
    'A member records a book so it appears in the library.',
    'Читатель добавляет книгу, чтобы она появилась в библиотеке.',
  ).replace('Title is required; otherwise', 'Название обязательно; иначе');
  const root = project({ [FILE]: text });
  assert.deepEqual(checkProject(root), []);
});

test('--feature filter', () => {
  // F0001 is broken; F0002 is valid and cites a real F0001 rule.
  const good = BASE_FEATURE.replace('two fields: title and ISBN.', 'two fields, as in F0001 R2.');
  const root = project({
    [FILE]: BASE_FEATURE.replace('Status: live', 'Status: ready'),
    'features/F0002-edit-book/feature.md': good.replace('Code: src/books.js', 'Code: src/edit.js'),
    'src/edit.js': 'export {};\n',
    'features/F0002-edit-book/history/2026-10-30-created.md': CREATED_ENTRY,
  });
  assert.deepEqual(brief(checkProject(root)), [[FILE, 'feature-header', 'error']]);
  assert.deepEqual(checkProject(root, { feature: 'F0002' }), []);
  const { code, out } = runCli(root, ['--feature', 'F0002']);
  assert.equal(code, 0);
  assert.doesNotMatch(out, /F0001/);
  assert.equal(lastLine(out), '0 errors, 0 warnings');
});

test('parseFeature reads header, rules, questions and sections', () => {
  const text = BASE_FEATURE.replace('None\n', '- Q2. Allow e-books?\n  Owner: librarian.\n- Q5. Limit per member?\n').replace(
    '### Saving',
    'Loose text.\n\n### Saving',
  );
  const f = parseFeature(text);
  assert.equal(f.status, 'live');
  assert.deepEqual(f.code, ['src/books.js']);
  assert.equal(f.replacedBy, null);
  assert.deepEqual(
    f.rules.map((r) => [r.id, r.entry]),
    [[1, '2026-10-30-created'], [2, '2026-10-30-created'], [3, '2026-10-30-created']],
  );
  assert.equal(f.rules[0].text, 'Title is required; otherwise `422 title_required`.');
  assert.equal(f.rules[2].line, '- R3. `POST /books` returns `201` with the saved book. [2026-10-30-created]');
  assert.deepEqual(f.questions, [2, 5]);
  assert.deepEqual(f.badRuleLines, ['Loose text.']);
  assert.deepEqual(f.badQuestionLines, []);
  assert.deepEqual(f.sections, ['Overview', 'Rules', 'Details', 'Open questions']);
  assert.deepEqual(parseFeature('# X\n\nCode: a.js,  b/*.js , \n').code, ['a.js', 'b/*.js']);
});
