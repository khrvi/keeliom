import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkProject } from '../../plugins/keeliom/scripts/check.mjs';
import { BASE_APP, makeProject, runCli } from './helpers.mjs';

const lastLine = (out) => out.trimEnd().split('\n').at(-1);

// A 0.5 app.md: no Keeliom header and no Glossary.
const OLD_APP = `# Book Library

## Overview

A small library that lends books to members.
`;

test('valid app passes', () => {
  const root = makeProject({ 'app.md': BASE_APP });
  assert.deepEqual(checkProject(root), []);
  const { code, out } = runCli(root);
  assert.equal(code, 0);
  assert.equal(lastLine(out), '0 errors, 0 warnings');
});

test('CRLF line ends and trailing spaces still parse', () => {
  const text = BASE_APP.replace('## Glossary', '## Glossary  ').replace(/\n/g, '\r\n');
  const root = makeProject({ 'app.md': text });
  assert.deepEqual(checkProject(root), []);
});

test('missing app.md', () => {
  const root = makeProject({ 'README.md': '# Book Library\n' });
  const findings = checkProject(root);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].code, 'app-header');
  assert.equal(findings[0].path, 'app.md');
  assert.equal(findings[0].severity, 'error');
  const { code, out } = runCli(root);
  assert.equal(code, 1);
  assert.match(out, /^app\.md §\S+ \[app-header\] error: /m);
  assert.equal(lastLine(out), '1 errors, 0 warnings');
});

test('missing Glossary', () => {
  const app = BASE_APP.replace(/## Glossary[\s\S]*$/, '');
  const root = makeProject({ 'app.md': app });
  const findings = checkProject(root);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].code, 'app-section');
  assert.equal(findings[0].severity, 'error');
  assert.match(findings[0].message, /Glossary/);
});

test('extra sections allowed', () => {
  const app = `${BASE_APP}\n## Users\n\nMembers and staff.\n\n## Data model\n\nBook, Member, Loan.\n`;
  const root = makeProject({ 'app.md': app });
  assert.deepEqual(checkProject(root), []);
});

for (const [name, files] of [
  ['older project with Keeliom: 0.5.0', { 'app.md': OLD_APP.replace('\n\n## Overview', '\n\nKeeliom: 0.5.0\n\n## Overview') }],
  ['older project with KEELIOM_VERSION', { 'app.md': OLD_APP, KEELIOM_VERSION: '0.5.0\n' }],
]) {
  test(name, () => {
    const root = makeProject(files);
    const findings = checkProject(root);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].code, 'version');
    assert.equal(findings[0].severity, 'error');
    assert.match(findings[0].message, /Migration required: run the migrate skill\./);
    assert.equal(runCli(root).code, 1);
  });
}

test('newer project', () => {
  const root = makeProject({ 'app.md': BASE_APP.replace('Keeliom: 1.0', 'Keeliom: 2.0') });
  const findings = checkProject(root);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].code, 'version');
  assert.match(findings[0].message, /update the keeliom plugin/);
  assert.equal(runCli(root).code, 1);
});

test('newer minor version is also newer', () => {
  const root = makeProject({ 'app.md': BASE_APP.replace('Keeliom: 1.0', 'Keeliom: 1.1') });
  const findings = checkProject(root);
  assert.deepEqual(findings.map((f) => f.code), ['version']);
  assert.match(findings[0].message, /update the keeliom plugin/);
});

test('patch ignored', () => {
  const root = makeProject({ 'app.md': BASE_APP.replace('Keeliom: 1.0', 'Keeliom: 1.0.3') });
  assert.deepEqual(checkProject(root), []);
  assert.equal(runCli(root).code, 0);
});

test('--version', () => {
  const root = makeProject({ 'app.md': BASE_APP });
  const { code, out } = runCli(root, ['--version']);
  assert.equal(code, 0);
  assert.equal(out.trim(), 'keeliom-check 1.0.0');
});

test('unknown flag', () => {
  const root = makeProject({ 'app.md': BASE_APP });
  const { code, out } = runCli(root, ['--bogus']);
  assert.equal(code, 2);
  assert.match(out, /^usage: /m);
});
