#!/usr/bin/env node
// Keeliom check: deterministic checks on a Keeliom project.
// Node 18+, standard library only.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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

const FEATURE_SECTIONS = ['Overview', 'Rules', 'Open questions'];
const STATUSES = ['planned', 'live', 'deprecated'];
const FOLDER_RE = /^F(\d{4})-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RULE_RE = /^- R(\d+)\. (.+?) \[(\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*)\]$/;
// A rule line that lost its bracket: still a rule, with entry null.
const LOOSE_RULE_RE = /^- R(\d+)\. (.+)$/;
const QUESTION_RE = /^- Q(\d+)\. .+/;
const CITE_RE = /\bF(\d{4}) R(\d+)\b/g;

export function parseFeature(text) {
  const doc = parseDoc(text);
  const h = doc.headers;
  const f = {
    status: h.Status === undefined ? null : h.Status.trim(),
    code: (h.Code ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    replacedBy: h['Replaced by'] === undefined ? null : h['Replaced by'].trim(),
    rules: [],
    questions: [],
    badRuleLines: [],
    badQuestionLines: [],
    sections: doc.sections.map((s) => s.name),
  };
  for (const section of doc.sections) {
    if (section.name === 'Rules') {
      for (const line of section.lines) {
        if (line === '' || line.startsWith('### ')) continue;
        const m = RULE_RE.exec(line) || LOOSE_RULE_RE.exec(line);
        if (m) f.rules.push({ id: Number(m[1]), text: m[2], entry: m[3] ?? null, line });
        else f.badRuleLines.push(line);
      }
    } else if (section.name === 'Open questions') {
      for (const line of section.lines) {
        if (line === '' || line === 'None' || /^\s/.test(line)) continue;
        const m = QUESTION_RE.exec(line);
        if (m) f.questions.push(Number(m[1]));
        else f.badQuestionLines.push(line);
      }
    }
  }
  return f;
}

// The `##` section that holds each line of the text, or `header` before the first one.
function sectionAt(text) {
  let name = 'header';
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      if (line.startsWith('## ')) name = line.slice(3).trim();
      return name;
    });
}

function checkFeatures(root, opts) {
  const dir = join(root, 'features');
  if (!existsSync(dir)) return [];
  const findings = [];
  const features = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    const path = `features/${ent.name}`;
    const m = FOLDER_RE.exec(ent.name);
    if (!m) {
      findings.push(finding(path, 'header', 'feature-folder', 'error', `Folder "${ent.name}" is not like F0001-add-book.`));
      continue;
    }
    const text = readText(join(dir, ent.name, 'feature.md'));
    features.push({ path, number: m[1], text, parsed: text === null ? null : parseFeature(text) });
  }

  const byNumber = new Map();
  for (const f of features) {
    if (!byNumber.has(f.number)) byNumber.set(f.number, []);
    byNumber.get(f.number).push(f);
  }
  const ruleExists = (number, id) =>
    (byNumber.get(number) ?? []).some((f) => f.parsed && f.parsed.rules.some((r) => r.id === id));

  for (const f of features) {
    const same = byNumber.get(f.number);
    if (same.length > 1) {
      const others = same.filter((o) => o !== f).map((o) => `"${o.path}"`).join(', ');
      findings.push(finding(f.path, 'header', 'feature-duplicate', 'error', `Number F${f.number} is also used by ${others}.`));
    }
    const file = `${f.path}/feature.md`;
    const p = f.parsed;
    if (!p) {
      findings.push(finding(file, 'header', 'feature-file', 'error', `"${file}" is missing.`));
      continue;
    }
    const header = (message) => findings.push(finding(file, 'header', 'feature-header', 'error', message));
    if (p.status === null) header('Missing header "Status".');
    else if (!STATUSES.includes(p.status)) header(`Status "${p.status}" is not planned, live or deprecated.`);
    if (p.status === 'live' && p.code.length === 0) header('A live feature needs a "Code" header.');
    if (p.status === 'deprecated') {
      if (p.replacedBy === null) header('A deprecated feature needs a "Replaced by" header.');
      else {
        const t = /^F(\d{4})$/.exec(p.replacedBy);
        if (!t || !byNumber.has(t[1])) header(`Replaced by "${p.replacedBy}" names no feature.`);
      }
    }
    for (const name of FEATURE_SECTIONS) {
      if (!p.sections.includes(name)) {
        findings.push(finding(file, name, 'feature-section', 'error', `Missing section "## ${name}".`));
      }
    }
    for (const line of p.badRuleLines) {
      findings.push(finding(file, 'Rules', 'rule-format', 'error', `"${line}" is not a rule line like "- R1. Text. [2026-01-31-entry]".`));
    }
    const seen = new Set();
    for (const rule of p.rules) {
      if (rule.entry === null) {
        findings.push(finding(file, 'Rules', 'rule-format', 'error', `"${rule.line}" does not end with a history entry in brackets.`));
      }
      if (seen.has(rule.id)) {
        findings.push(finding(file, 'Rules', 'rule-duplicate', 'error', `Rule ID "R${rule.id}" is used twice.`));
      }
      seen.add(rule.id);
    }
    for (const line of p.badQuestionLines) {
      findings.push(finding(file, 'Open questions', 'question-format', 'error', `"${line}" is not "None" or a question like "- Q1. Text".`));
    }
    for (const id of p.questions) {
      findings.push(finding(file, 'Open questions', 'question', 'warn', `Open question "Q${id}".`));
    }
    const sections = sectionAt(f.text);
    f.text.replace(/\r\n/g, '\n').split('\n').forEach((line, i) => {
      for (const c of line.matchAll(CITE_RE)) {
        if (!ruleExists(c[1], Number(c[2]))) {
          findings.push(finding(file, sections[i], 'rule-citation', 'error', `"${c[0]}" names no existing rule.`));
        }
      }
    });
  }

  if (!opts.feature) return findings;
  const mine = features.filter((f) => `F${f.number}` === opts.feature).map((f) => f.path);
  return findings.filter((x) => mine.some((p) => x.path === p || x.path.startsWith(`${p}/`)));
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
  findings.push(...checkFeatures(root, opts));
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
