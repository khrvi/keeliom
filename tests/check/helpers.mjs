import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const script = join(repo, 'plugins', 'keeliom', 'scripts', 'check.mjs');
const made = [];

process.on('exit', () => {
  for (const dir of made) rmSync(dir, { recursive: true, force: true });
});

export const BASE_APP = `# Book Library

Keeliom: 1.0
Language: English

## Overview

A small library that lends books to members.

## Glossary

- Book: a title the library owns.
- Member: a person who may borrow books.
`;

export function makeProject(files) {
  const root = mkdtempSync(join(tmpdir(), 'keeliom-check-'));
  made.push(root);
  for (const [path, text] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
  return root;
}

export function runCli(root, args = []) {
  const res = spawnSync(process.execPath, [script, '--root', root, ...args], {
    encoding: 'utf8',
  });
  return { code: res.status, out: res.stdout + res.stderr };
}
