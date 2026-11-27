#!/usr/bin/env node
// Keeliom check: deterministic checks on a Keeliom project.
// Node 18+, standard library only.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const VERSION = '1.0.0';

const USAGE =
  'usage: check.mjs [--root <dir>] [--feature F00xx] [--diff <base>] [--summary] [--tests <glob>] [--version]';

const APP_HEADERS = ['Keeliom'];
const APP_SECTIONS = ['Overview', 'Glossary'];

export function parseDoc(text) {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''));
  const doc = { title: null, headers: {}, sections: [] };
  let current = null;
  for (const line of lines) {
    if (line.startsWith('## ')) {
      current = { name: line.slice(3).trim(), lines: [] };
      doc.sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else if (doc.title === null && line.startsWith('# ')) {
      doc.title = line.slice(2).trim();
    } else {
      const m = /^([A-Za-z][A-Za-z ]*):\s*(.*)$/.exec(line);
      if (m) doc.headers[m[1]] = m[2];
    }
  }
  return doc;
}

function readText(path) {
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

function finding(path, section, code, severity, message) {
  return { path, section, code, severity, message };
}

// Returns a `version` finding, or null when the project matches this script.
function checkVersion(value, path) {
  const ours = VERSION.split('.').slice(0, 2).map(Number);
  const m = /^(\d+)\.(\d+)(?:\.\d+)?$/.exec(value.trim());
  if (!m) {
    return finding(path, 'header', 'version', 'error', `Keeliom version "${value}" is not like 1.0.`);
  }
  const theirs = [Number(m[1]), Number(m[2])];
  const cmp = theirs[0] - ours[0] || theirs[1] - ours[1];
  if (cmp === 0) return null;
  const said = `Project uses Keeliom ${value.trim()}; this check is ${ours.join('.')}.`;
  if (cmp < 0) {
    return finding(path, 'header', 'version', 'error', `${said} Migration required: run the migrate skill.`);
  }
  return finding(path, 'header', 'version', 'error', `${said} Please update the keeliom plugin.`);
}

export function checkProject(root, opts = {}) {
  void opts;
  const appText = readText(join(root, 'app.md'));
  const app = appText === null ? null : parseDoc(appText);

  // The version comes from the app.md header, or from a pre-1.0 KEELIOM_VERSION file.
  let version = null;
  if (app && app.headers.Keeliom !== undefined) {
    version = checkVersion(app.headers.Keeliom, 'app.md');
  } else {
    const old = readText(join(root, 'KEELIOM_VERSION'));
    if (old !== null) version = checkVersion(old, 'KEELIOM_VERSION');
  }
  if (version) return [version];

  const findings = [];
  if (!app) {
    findings.push(finding('app.md', 'header', 'app-header', 'error', 'app.md is missing.'));
    return findings;
  }
  for (const key of APP_HEADERS) {
    if (app.headers[key] === undefined) {
      findings.push(finding('app.md', 'header', 'app-header', 'error', `Missing header "${key}".`));
    }
  }
  const names = new Set(app.sections.map((s) => s.name));
  for (const name of APP_SECTIONS) {
    if (!names.has(name)) {
      findings.push(finding('app.md', name, 'app-section', 'error', `Missing section "## ${name}".`));
    }
  }
  return findings;
}

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export function formatFindings(findings) {
  const sorted = [...findings].sort(
    (a, b) => byKey(a.path, b.path) || byKey(a.section, b.section) || byKey(a.code, b.code),
  );
  const out = sorted.map((f) => `${f.path} §${f.section} [${f.code}] ${f.severity}: ${f.message}`);
  const errors = findings.filter((f) => f.severity === 'error').length;
  out.push(`${errors} errors, ${findings.length - errors} warnings`);
  return out.join('\n');
}

export function main(argv) {
  const opts = { root: process.cwd() };
  const valued = { '--root': 'root', '--feature': 'feature', '--diff': 'diff', '--tests': 'tests' };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--version') {
      console.log(`keeliom-check ${VERSION}`);
      return 0;
    } else if (arg === '--summary') {
      opts.summary = true;
    } else if (valued[arg] && i + 1 < argv.length) {
      opts[valued[arg]] = argv[++i];
    } else {
      console.error(USAGE);
      return 2;
    }
  }
  const findings = checkProject(resolve(opts.root), { feature: opts.feature });
  console.log(formatFindings(findings));
  return findings.some((f) => f.severity === 'error') ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
