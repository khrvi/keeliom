import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkProject, parseEntry } from '../../plugins/keeliom/scripts/check.mjs';
import { BASE_APP, BASE_FEATURE, CREATED_ENTRY, makeProject, runCli } from './helpers.mjs';

const lastLine = (out) => out.trimEnd().split('\n').at(-1);
const DIR = 'features/F0001-add-book';
const FILE = `${DIR}/feature.md`;
const HIST = `${DIR}/history`;
const ENTRY = `${HIST}/2026-11-07-trim-title.md`;

// A later entry that trims the title (rule R1).
const TRIM_ENTRY = `# Trim the title

Date: 2026-11-07
Reason: confirmed
Confirmed by: librarian
Sources: LIB-7

## Changed

- CHANGED R1: the title is trimmed before the length check.

## Why

Titles pasted with spaces looked empty in the list.
`;

const TRIMMED_FEATURE = BASE_FEATURE.replace(
  '`422 title_required`. [2026-10-30-created]',
  '`422 title_required`. [2026-11-07-trim-title]',
);

// A valid project with one feature and two entries; `extra` replaces or adds files.
function project(extra = {}) {
  const files = {
    'app.md': BASE_APP,
    'src/books.js': 'export {};\n',
    [FILE]: TRIMMED_FEATURE,
    [`${HIST}/2026-10-30-created.md`]: CREATED_ENTRY,
    [ENTRY]: TRIM_ENTRY,
    ...extra,
  };
  for (const [path, text] of Object.entries(files)) if (text === null) delete files[path];
  return makeProject(files);
}

const brief = (findings) => findings.map((f) => [f.path, f.code, f.severity]);

test('valid entries pass', () => {
  const root = project();
  assert.deepEqual(checkProject(root), []);
  const { code, out } = runCli(root);
  assert.equal(code, 0);
  assert.equal(lastLine(out), '0 errors, 0 warnings');
});

test('bad file name', () => {
  const root = project({ [`${HIST}/0002-trim.md`]: TRIM_ENTRY });
  const findings = checkProject(root);
  assert.deepEqual(brief(findings), [[`${HIST}/0002-trim.md`, 'entry-name', 'error']]);
  assert.equal(runCli(root).code, 1);
});

for (const [name, from, to, code, section, quoted] of [
  ['date mismatch', 'Date: 2026-11-07', 'Date: 2026-11-08', 'entry-header', 'header', '"2026-11-08"'],
  ['missing Date', 'Date: 2026-11-07\n', '', 'entry-header', 'header', '"Date"'],
  ['bad reason', 'Reason: confirmed', 'Reason: approved', 'entry-reason', 'header', '"approved"'],
  ['confirmed without person', 'Confirmed by: librarian\n', '', 'entry-header', 'header', '"Confirmed by"'],
  ['sources None needs unknown', 'Reason: confirmed\nConfirmed by: librarian\nSources: LIB-7', 'Reason: inferred\nSources: None', 'entry-sources', 'header', '"None"'],
  ['missing Sources', 'Sources: LIB-7\n', '', 'entry-sources', 'header', '"Sources"'],
  ['empty Changed', '- CHANGED R1: the title is trimmed before the length check.\n', '', 'entry-changed', 'Changed', '"## Changed"'],
  ['bad Changed line', '- CHANGED R1:', '- Trimmed R1:', 'entry-changed', 'Changed', '"- Trimmed R1:'],
  ['missing Why', /## Why[\s\S]*$/, '', 'entry-why', 'Why', '"## Why"'],
]) {
  test(name, () => {
    const root = project({ [ENTRY]: TRIM_ENTRY.replace(from, to) });
    const findings = checkProject(root);
    assert.deepEqual(brief(findings), [[ENTRY, code, 'error']]);
    assert.equal(findings[0].section, section);
    assert.ok(findings[0].message.includes(quoted), findings[0].message);
    assert.equal(runCli(root).code, 1);
  });
}

test('unknown reason', () => {
  const text = TRIM_ENTRY.replace('Reason: confirmed\nConfirmed by: librarian\nSources: LIB-7', 'Reason: unknown\nSources: None');
  const root = project({ [ENTRY]: text });
  const findings = checkProject(root);
  assert.deepEqual(brief(findings), [[ENTRY, 'reason-unknown', 'warn']]);
  const { code, out } = runCli(root);
  assert.equal(code, 0);
  assert.equal(lastLine(out), '0 errors, 1 warnings');
});

test('Changed names missing rule', () => {
  const text = TRIM_ENTRY.replace('- CHANGED R1:', '- ADDED R9: a cover photo is optional.\n- CHANGED R1:');
  const findings = checkProject(project({ [ENTRY]: text }));
  assert.deepEqual(brief(findings), [[ENTRY, 'entry-changed', 'error']]);
  assert.equal(findings[0].section, 'Changed');
  assert.ok(findings[0].message.includes('"R9"'), findings[0].message);
});

test('removed rule may be named', () => {
  const added = TRIM_ENTRY.replace('- CHANGED R1:', '- ADDED R9: a cover photo is optional.\n- CHANGED R1:');
  const removed = TRIM_ENTRY.replace('Date: 2026-11-07', 'Date: 2026-11-20').replace(
    '- CHANGED R1: the title is trimmed before the length check.',
    '- REMOVED R9: covers are no longer stored.',
  );
  const root = project({ [ENTRY]: added, [`${HIST}/2026-11-20-drop-covers.md`]: removed });
  assert.deepEqual(checkProject(root), []);
});

test('rule names missing entry', () => {
  const text = TRIMMED_FEATURE.replace('`201` with the saved book. [2026-10-30-created]', '`201` with the saved book. [2026-01-01-nope]');
  const findings = checkProject(project({ [FILE]: text }));
  assert.deepEqual(brief(findings), [[FILE, 'rule-entry', 'error']]);
  assert.equal(findings[0].section, 'Rules');
  assert.ok(findings[0].message.includes('"2026-01-01-nope"'), findings[0].message);
});

test('rule entry is looked up in its own feature', () => {
  // F0002 cites 2026-11-07-trim-title, which exists only in F0001's history.
  const root = project({
    'features/F0002-edit-book/feature.md': TRIMMED_FEATURE.replace('Code: src/books.js', 'Code: src/edit.js'),
    'src/edit.js': 'export {};\n',
    'features/F0002-edit-book/history/2026-10-30-created.md': CREATED_ENTRY,
  });
  assert.deepEqual(brief(checkProject(root)), [['features/F0002-edit-book/feature.md', 'rule-entry', 'error']]);
});

test('feature without history folder', () => {
  const text = TRIMMED_FEATURE.replace('Status: live', 'Status: planned').replace('Code: src/books.js\n', '');
  const root = project({ [FILE]: text, [`${HIST}/2026-10-30-created.md`]: null, [ENTRY]: null });
  let findings;
  assert.doesNotThrow(() => {
    findings = checkProject(root);
  });
  assert.deepEqual(brief(findings), [[HIST, 'entry-missing', 'error']]);
  const { code, out } = runCli(root);
  assert.equal(code, 1);
  assert.match(out, /\[entry-missing\] error/);
});

test('root history entry', () => {
  const entry = CREATED_ENTRY.replace('# Add book', '# Glossary: loan')
    .replace('Date: 2026-10-30', 'Date: 2026-11-01')
    .replace('- Created', '- Added term "loan".');
  const root = project({ 'history/2026-11-01-glossary.md': entry });
  assert.deepEqual(checkProject(root), []);
});

test('root history entry keeps the header checks', () => {
  const entry = CREATED_ENTRY.replace('Date: 2026-10-30', 'Date: 2026-11-02').replace('- Created', '- Added term "loan".');
  const findings = checkProject(project({ 'history/2026-11-01-glossary.md': entry }));
  assert.deepEqual(brief(findings), [['history/2026-11-01-glossary.md', 'entry-header', 'error']]);
});

test('root history entry with prose under Changed', () => {
  const entry = CREATED_ENTRY.replace('Date: 2026-10-30', 'Date: 2026-11-01').replace('- Created', 'Added term "loan".');
  const findings = checkProject(project({ 'history/2026-11-01-glossary.md': entry }));
  assert.deepEqual(brief(findings), [['history/2026-11-01-glossary.md', 'entry-changed', 'error']]);
});

test('--feature filter keeps only that feature history', () => {
  const root = project({
    [ENTRY]: TRIM_ENTRY.replace('Reason: confirmed', 'Reason: approved'),
    'features/F0002-edit-book/feature.md': BASE_FEATURE.replace('Code: src/books.js', 'Code: src/edit.js'),
    'src/edit.js': 'export {};\n',
    'features/F0002-edit-book/history/2026-10-30-created.md': CREATED_ENTRY,
  });
  assert.deepEqual(brief(checkProject(root)), [[ENTRY, 'entry-reason', 'error']]);
  assert.deepEqual(checkProject(root, { feature: 'F0002' }), []);
});

test('parseEntry reads header, Changed and Why', () => {
  const text = `# Covers

Date: 2026-11-20
Reason: inferred
Sources: LIB-9, https://github.com/example/library/pull/12

## Changed

- ADDED R4: a cover photo is optional.
- CHANGED R12
- REMOVED R2: no more ISBN check.
- Created: the feature starts here.
- Renamed R3.
Plain text.

## Why
`;
  const e = parseEntry('2026-11-20-covers.md', text);
  assert.equal(e.date, '2026-11-20');
  assert.equal(e.reason, 'inferred');
  assert.equal(e.confirmedBy, null);
  assert.deepEqual(e.sources, ['LIB-9', 'https://github.com/example/library/pull/12']);
  assert.deepEqual(e.changed, [
    { op: 'ADDED', rule: 4 },
    { op: 'CHANGED', rule: 12 },
    { op: 'REMOVED', rule: 2 },
    { op: 'Created', rule: null },
  ]);
  assert.deepEqual(e.badChangedLines, ['- Renamed R3.', 'Plain text.']);
  assert.equal(e.hasWhy, true);
  assert.equal(parseEntry('2026-11-20-covers.md', '# X\n\nDate: 2026-11-20\n').hasWhy, false);
});
