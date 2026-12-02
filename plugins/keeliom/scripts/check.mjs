#!/usr/bin/env node
// Keeliom check: deterministic checks on a Keeliom project.
// Node 18+, standard library only.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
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
  let fenced = false;
  for (const raw of lines) {
    // A fenced code block is content, never structure: its lines read as blank.
    const fence = FENCE_RE.test(raw);
    const line = fenced || fence ? '' : raw;
    if (fence) fenced = !fenced;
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
// `F0001 R2` cites a rule here. `<repo>:F0001 R2` or `<repo>/F0001 R2` cites
// a rule in another repository and is not checked.
const CITE_RE = /(?<![\w-][:/])\bF(\d{4}) R(\d+)\b/g;
const FENCE_RE = /^\s*(```|~~~)/;

export function parseFeature(text) {
  const doc = parseDoc(text);
  const h = doc.headers;
  const f = {
    title: doc.title,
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

const ENTRY_NAME_RE = /^(\d{4}-\d{2}-\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const REASONS = ['confirmed', 'inferred', 'unknown'];
const CHANGED_RE = /^- (ADDED|CHANGED|REMOVED) R(\d+)(:.*)?$/;
const CREATED_RE = /^- Created(:.*)?$/;

// `name` is the entry file name, like 2026-11-07-trim-title.md.
export function parseEntry(name, text) {
  const doc = parseDoc(text);
  const h = doc.headers;
  const value = (key) => (h[key] === undefined || h[key].trim() === '' ? null : h[key].trim());
  const e = {
    date: value('Date'),
    reason: value('Reason'),
    confirmedBy: value('Confirmed by'),
    sources: (h.Sources ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    changed: [],
    badChangedLines: [],
    hasWhy: doc.sections.some((s) => s.name === 'Why'),
  };
  for (const section of doc.sections) {
    if (section.name !== 'Changed') continue;
    for (const line of section.lines) {
      if (line === '' || /^\s/.test(line)) continue;
      const m = CHANGED_RE.exec(line);
      if (m) e.changed.push({ op: m[1], rule: Number(m[2]) });
      else if (CREATED_RE.test(line)) e.changed.push({ op: 'Created', rule: null });
      else e.badChangedLines.push(line);
    }
  }
  return e;
}

// Checks every entry file in `<root>/<rel>`. `featureMode` asks for the
// feature Changed forms; root history allows any `- ` line.
function checkEntries(root, rel, featureMode) {
  const dir = join(root, rel);
  const findings = [];
  const entries = [];
  const listing = listDir(dir);
  if (listing.error) {
    const code = featureMode ? 'entry-missing' : 'entry-name';
    findings.push(finding(rel, 'header', code, 'error', `"${rel}" cannot be read: ${listing.error}.`));
    return { findings, entries, broken: true };
  }
  for (const ent of listing.entries) {
    if (!ent.isFile() || ent.name.startsWith('.')) continue;
    const path = `${rel}/${ent.name}`;
    const m = ENTRY_NAME_RE.exec(ent.name);
    if (!m) {
      findings.push(finding(path, 'header', 'entry-name', 'error', `File "${ent.name}" is not like 2026-01-31-add-book.md.`));
      continue;
    }
    const read = readFile(join(dir, ent.name));
    if (read.error) {
      findings.push(finding(path, 'header', 'entry-header', 'error', `"${path}" cannot be read: ${read.error}.`));
      continue;
    }
    const e = parseEntry(ent.name, read.text ?? '');
    entries.push({ path, name: ent.name.slice(0, -3), entry: e });
    const add = (section, code, message, severity = 'error') =>
      findings.push(finding(path, section, code, severity, message));
    if (e.date === null) add('header', 'entry-header', 'Missing header "Date".');
    else if (e.date !== m[1]) add('header', 'entry-header', `Date "${e.date}" differs from the file name date "${m[1]}".`);
    if (e.reason === null) add('header', 'entry-header', 'Missing header "Reason".');
    else if (!REASONS.includes(e.reason)) add('header', 'entry-reason', `Reason "${e.reason}" is not confirmed, inferred or unknown.`);
    if (e.reason === 'confirmed' && e.confirmedBy === null) {
      add('header', 'entry-header', 'Reason "confirmed" needs a "Confirmed by" header naming the person.');
    }
    if (e.sources.length === 0) add('header', 'entry-sources', 'Missing header "Sources".');
    else if (e.sources.includes('None') && e.reason !== 'unknown') {
      add('header', 'entry-sources', 'Sources "None" is allowed only with Reason "unknown".');
    }
    if (e.reason === 'unknown') add('header', 'reason-unknown', 'Reason is "unknown".', 'warn');
    const bad = featureMode ? e.badChangedLines : e.badChangedLines.filter((l) => !l.startsWith('- '));
    const like = featureMode ? '"- ADDED R1: text" or "- Created"' : '"- text"';
    for (const line of bad) add('Changed', 'entry-changed', `"${line}" is not a Changed line like ${like}.`);
    if (e.changed.length + e.badChangedLines.length === 0) {
      add('Changed', 'entry-changed', 'Section "## Changed" has no lines.');
    }
    if (!e.hasWhy) add('Why', 'entry-why', 'Missing section "## Why".');
  }
  return { findings, entries };
}

// The `##` section that holds each line of the text, or `header` before the first one.
// Lines inside a fenced code block map to null.
function sectionAt(text) {
  let name = 'header';
  let fenced = false;
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      if (FENCE_RE.test(line)) {
        fenced = !fenced;
        return null;
      }
      if (fenced) return null;
      if (line.startsWith('## ')) name = line.slice(3).trim();
      return name;
    });
}

function checkFeatures(root, opts) {
  const dir = join(root, 'features');
  const listing = listDir(dir);
  if (listing.error) {
    return [finding('features', 'header', 'feature-folder', 'error', `"features" cannot be read: ${listing.error}.`)];
  }
  const findings = [];
  const features = [];
  for (const ent of listing.entries) {
    if (!ent.isDirectory()) continue;
    const path = `features/${ent.name}`;
    const m = FOLDER_RE.exec(ent.name);
    if (!m) {
      findings.push(finding(path, 'header', 'feature-folder', 'error', `Folder "${ent.name}" is not like F0001-add-book.`));
      continue;
    }
    const read = readFile(join(dir, ent.name, 'feature.md'));
    const text = read.text ?? null;
    features.push({ path, number: m[1], text, readError: read.error, parsed: text === null ? null : parseFeature(text) });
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
    const history = checkEntries(root, `${f.path}/history`, true);
    pushAll(findings, history.findings);
    if (!p) {
      const why = f.readError ? `"${file}" cannot be read: ${f.readError}.` : `"${file}" is missing.`;
      findings.push(finding(file, 'header', 'feature-file', 'error', why));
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
    if (history.broken) {
      // The history folder finding already explains the problem.
    } else if (history.entries.length === 0) {
      findings.push(finding(`${f.path}/history`, 'header', 'entry-missing', 'error', 'The feature has no history entries.'));
    } else {
      const names = new Set(history.entries.map((x) => x.name));
      for (const rule of p.rules) {
        if (rule.entry !== null && !names.has(rule.entry)) {
          findings.push(finding(file, 'Rules', 'rule-entry', 'error', `Rule "R${rule.id}" names entry "${rule.entry}", which is not in history/.`));
        }
      }
      const removed = new Set(
        history.entries.flatMap((x) => x.entry.changed.filter((c) => c.op === 'REMOVED').map((c) => c.rule)),
      );
      for (const x of history.entries) {
        const missing = new Set(
          x.entry.changed.filter((c) => c.rule !== null && !seen.has(c.rule) && !removed.has(c.rule)).map((c) => c.rule),
        );
        for (const id of missing) {
          findings.push(finding(x.path, 'Changed', 'entry-changed', 'error', `"R${id}" is not a rule in feature.md and no entry removes it.`));
        }
      }
    }
    for (const line of p.badQuestionLines) {
      findings.push(finding(file, 'Open questions', 'question-format', 'error', `"${line}" is not "None" or a question like "- Q1. Text".`));
    }
    for (const id of p.questions) {
      findings.push(finding(file, 'Open questions', 'question', 'warn', `Open question "Q${id}".`));
    }
    const sections = sectionAt(f.text);
    f.text.replace(/\r\n/g, '\n').split('\n').forEach((line, i) => {
      if (sections[i] === null) return;
      for (const c of line.matchAll(CITE_RE)) {
        if (!ruleExists(c[1], Number(c[2]))) {
          findings.push(finding(file, sections[i], 'rule-citation', 'error', `"${c[0]}" names no existing rule.`));
        }
      }
    });
  }
  pushAll(findings, checkCode(root, features));

  if (!opts.feature) return findings;
  const mine = features.filter((f) => `F${f.number}` === opts.feature).map((f) => f.path);
  return findings.filter((x) => mine.some((p) => x.path === p || x.path.startsWith(`${p}/`)));
}

const GLOB_TOKENS = { '**/': '(?:.*/)?', '**': '.*', '*': '[^/]*', '?': '[^/]' };
const globCache = new Map();

// `**` spans directories; `*` and `?` stay in one segment. A pattern with no
// glob characters matches itself and every file under it.
export function matchGlob(pattern, path) {
  let re = globCache.get(pattern);
  if (!re) {
    const p = pattern.replace(/^(?:\.\/|\/)+/, '').replace(/\/+$/, '');
    const body = p.replace(/\*\*\/|\*\*|\*|\?|[.+^${}()|[\]\\]/g, (t) => GLOB_TOKENS[t] ?? `\\${t}`);
    re = new RegExp(/[*?]/.test(p) ? `^${body}$` : `^${body}(?:/.*)?$`);
    globCache.set(pattern, re);
  }
  return re.test(path);
}

const SKIP_DIRS = new Set(['.git', 'node_modules']);

// Every file under `root` as a relative POSIX path, without `.git`,
// `node_modules` and the top-level `features/`. A folder that cannot be read
// is skipped, and its path goes to `unreadable`.
export function listFiles(root, unreadable = []) {
  const out = [];
  const walk = (rel) => {
    const listing = listDir(rel ? join(root, rel) : root);
    if (listing.error) {
      unreadable.push(rel || '.');
      return;
    }
    for (const ent of listing.entries) {
      const path = rel ? `${rel}/${ent.name}` : ent.name;
      if (ent.isDirectory()) {
        if (!SKIP_DIRS.has(ent.name) && path !== 'features') walk(path);
      } else {
        out.push(path);
      }
    }
  };
  walk('');
  return out.sort(byKey);
}

// The project's files. Inside a git repository, git lists them, so ignored
// files (build output, vendored folders) and deleted files do not count.
// Otherwise the folder walk of listFiles.
function projectFiles(root, unreadable = []) {
  let listed;
  try {
    const opts = { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256 * 1024 * 1024 };
    const list = (args) => execFileSync('git', ['ls-files', '-z', ...args], opts).split('\0').filter(Boolean);
    const deleted = new Set(list(['--deleted']));
    listed = list(['--cached', '--others', '--exclude-standard']).filter((p) => !deleted.has(p));
  } catch {
    return listFiles(root, unreadable);
  }
  const skipped = (p) => p.startsWith('features/') || p.split('/').some((part) => SKIP_DIRS.has(part));
  return [...new Set(listed)].filter((p) => !skipped(p)).sort(byKey);
}

// A live feature's Code entries must each match a file. A file matched by
// features with different numbers is a warning on each of them.
function checkCode(root, features) {
  const coded = features.filter((f) => f.parsed && f.parsed.code.length > 0);
  if (coded.length === 0) return [];
  const unreadable = [];
  const files = projectFiles(root, unreadable);
  const findings = unreadable.map((path) =>
    finding(path, 'header', 'path-unreadable', 'warn', `Folder "${path}" cannot be read, so Code paths under it are not checked.`),
  );
  const owners = new Map();
  for (const f of coded) {
    const file = `${f.path}/feature.md`;
    for (const pattern of f.parsed.code) {
      const hits = files.filter((path) => matchGlob(pattern, path));
      if (hits.length === 0 && f.parsed.status === 'live') {
        findings.push(finding(file, 'header', 'code-missing', 'error', `Code "${pattern}" matches no file.`));
      }
      for (const path of hits) {
        if (!owners.has(path)) owners.set(path, new Map());
        const byNumber = owners.get(path);
        if (!byNumber.has(f.number)) byNumber.set(f.number, new Set());
        byNumber.get(f.number).add(f);
      }
    }
  }
  // One warning per feature and other feature number, however many files they share.
  const shared = new Map();
  for (const [path, byNumber] of owners) {
    if (byNumber.size < 2) continue;
    for (const [number, set] of byNumber) {
      for (const f of set) {
        if (!shared.has(f)) shared.set(f, new Map());
        for (const other of byNumber.keys()) {
          if (other === number) continue;
          const paths = shared.get(f);
          if (!paths.has(other)) paths.set(other, []);
          paths.get(other).push(path);
        }
      }
    }
  }
  for (const f of coded) {
    for (const [other, paths] of shared.get(f) ?? []) {
      paths.sort(byKey);
      const message =
        paths.length === 1
          ? `File "${paths[0]}" is also in the Code of F${other}.`
          : `${paths.length} files are also in the Code of F${other}, such as ${paths
              .slice(0, 3)
              .map((p) => `"${p}"`)
              .join(', ')}.`;
      findings.push(finding(`${f.path}/feature.md`, 'header', 'code-shared', 'warn', message));
    }
  }
  return findings;
}

// A bad command line: `main` prints the message and exits 2.
export class UsageError extends Error {}

const CI_HINT =
  'In CI, fetch the base branch and its history first, for example with actions/checkout fetch-depth: 0.';

const ENTRY_PATH_RE = /^features\/([^/]+)\/history\/[^/]+\.md$/;

// Runs git in `root` and returns its NUL-separated paths. Arguments go to
// git as they are, with no shell.
function gitPaths(root, args) {
  const out = execFileSync('git', [...args, '-z'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  });
  return out.split('\0').filter(Boolean);
}

// Files changed and files added since the merge base with `commit`, both
// with untracked files, as paths relative to `root`.
function changedFiles(root, commit) {
  const diff = ['diff', '--name-only', '--relative', '--no-renames', '--merge-base', commit];
  const untracked = gitPaths(root, ['ls-files', '--others', '--exclude-standard']);
  return {
    changed: [...new Set([...gitPaths(root, diff), ...untracked])],
    added: [...new Set([...gitPaths(root, [...diff, '--diff-filter=A']), ...untracked])],
  };
}

// A changed file under a feature's Code with no new history entry in that
// feature is a warning on the feature.
export function diffFindings(root, base) {
  try {
    execFileSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: root, stdio: 'ignore' });
  } catch {
    throw new UsageError(`--diff needs a git repository, and "${root}" is not in one.`);
  }
  let commit;
  try {
    commit = execFileSync('git', ['rev-parse', '--verify', '--quiet', '--end-of-options', `${base}^{commit}`], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    throw new UsageError(`--diff base "${base}" is not a known commit or branch. ${CI_HINT}`);
  }
  let files;
  try {
    files = changedFiles(root, commit);
  } catch (err) {
    const why = String(err.stderr ?? err.message).trim().split('\n')[0];
    throw new UsageError(`--diff ${base}: git failed: ${why} ${CI_HINT}`);
  }
  const changed = files.changed.filter((p) => !p.startsWith('features/'));
  const withEntry = new Set();
  for (const path of files.added) {
    const m = ENTRY_PATH_RE.exec(path);
    if (m) withEntry.add(m[1]);
  }

  const dir = join(root, 'features');
  const findings = [];
  for (const ent of listDir(dir).entries ?? []) {
    if (!ent.isDirectory() || !FOLDER_RE.test(ent.name) || withEntry.has(ent.name)) continue;
    const text = readText(join(dir, ent.name, 'feature.md'));
    if (text === null) continue;
    const code = parseFeature(text).code;
    const hits = changed.filter((path) => code.some((pattern) => matchGlob(pattern, path)));
    if (hits.length === 0) continue;
    const list = hits.sort(byKey).map((p) => `"${p}"`).join(', ');
    findings.push(
      finding(`features/${ent.name}/feature.md`, 'header', 'diff-no-entry', 'warn', `Code changed in ${list} with no new history entry.`),
    );
  }
  return findings;
}

// Feature folders with a well-formed name and a feature.md, sorted by folder.
function readFeatures(root) {
  const dir = join(root, 'features');
  const out = [];
  for (const ent of listDir(dir).entries ?? []) {
    const m = ent.isDirectory() && FOLDER_RE.exec(ent.name);
    if (!m) continue;
    const text = readText(join(dir, ent.name, 'feature.md'));
    if (text !== null) out.push({ folder: ent.name, number: m[1], parsed: parseFeature(text) });
  }
  return out.sort((a, b) => byKey(a.folder, b.folder));
}

// A Markdown table with one row per feature. Reason counts come from the
// feature's history entries.
export function summaryTable(root) {
  const rows = [
    '| Feature | Status | Rules | Open questions | Confirmed | Inferred | Unknown |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ];
  for (const f of readFeatures(root)) {
    const counts = { confirmed: 0, inferred: 0, unknown: 0 };
    const dir = join(root, 'features', f.folder, 'history');
    for (const ent of listDir(dir).entries ?? []) {
      if (!ent.isFile() || !ENTRY_NAME_RE.test(ent.name)) continue;
      const text = readText(join(dir, ent.name));
      const reason = text === null ? null : parseEntry(ent.name, text).reason;
      if (reason in counts) counts[reason]++;
    }
    const p = f.parsed;
    const cells = [
      `F${f.number} ${p.title ?? ''}`.trim(),
      p.status ?? '',
      p.rules.length,
      p.questions.length,
      counts.confirmed,
      counts.inferred,
      counts.unknown,
    ];
    rows.push(`| ${cells.map((c) => String(c).replace(/\|/g, '\\|')).join(' | ')} |`);
  }
  return rows.join('\n');
}

// A warning for each rule that no file matching `glob` cites as `F00xx R<n>`.
export function testFindings(root, glob) {
  const cited = new Set();
  for (const path of projectFiles(root).filter((p) => matchGlob(glob, p))) {
    const text = readText(join(root, path));
    if (text === null) continue;
    for (const c of text.matchAll(CITE_RE)) cited.add(`F${c[1]} R${Number(c[2])}`);
  }
  const findings = [];
  for (const f of readFeatures(root)) {
    if (f.parsed.status !== 'live') continue;
    for (const rule of f.parsed.rules) {
      const cite = `F${f.number} R${rule.id}`;
      if (!cited.has(cite)) {
        findings.push(
          finding(`features/${f.folder}/feature.md`, 'Rules', 'rule-untested', 'warn', `Rule "R${rule.id}" has no test that cites "${cite}".`),
        );
      }
    }
  }
  return findings;
}

// Reads a UTF-8 file. `text` is null when nothing is there. `error` says why
// a path that exists cannot be read as a file.
function readFile(path) {
  try {
    return { text: readFileSync(path, 'utf8') };
  } catch (err) {
    return err.code === 'ENOENT' ? { text: null } : { error: describeError(err) };
  }
}

// The text of a file, or null when it is missing or cannot be read.
function readText(path) {
  return readFile(path).text ?? null;
}

// Lists a folder. `entries` is empty when nothing is there. `error` says why
// a path that exists cannot be listed.
function listDir(path) {
  try {
    return { entries: readdirSync(path, { withFileTypes: true }) };
  } catch (err) {
    return err.code === 'ENOENT' ? { entries: [] } : { error: describeError(err) };
  }
}

function describeError(err) {
  if (err.code === 'EISDIR') return 'it is a folder';
  if (err.code === 'ENOTDIR') return 'it is a file, not a folder';
  if (err.code === 'EACCES' || err.code === 'EPERM') return 'permission denied';
  return err.code ?? err.message;
}

function pushAll(target, items) {
  for (const item of items) target.push(item);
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
  // Run first, so a bad --diff is a usage error even in a broken project.
  const diff = opts.diff === undefined ? [] : diffFindings(root, opts.diff);
  const appRead = readFile(join(root, 'app.md'));
  if (appRead.error) {
    return [finding('app.md', 'header', 'app-header', 'error', `app.md cannot be read: ${appRead.error}.`)];
  }
  const appText = appRead.text;
  const app = appText === null ? null : parseDoc(appText);

  // The version comes from the app.md header, or from a pre-1.0 KEELIOM_VERSION file.
  let version = null;
  if (app && app.headers.Keeliom !== undefined) {
    version = checkVersion(app.headers.Keeliom, 'app.md');
  } else {
    // A pre-1.0 project: it has the file and no header, whatever the file says.
    if (readText(join(root, 'KEELIOM_VERSION')) !== null) {
      version = finding(
        'KEELIOM_VERSION',
        'header',
        'version',
        'error',
        'The project has a KEELIOM_VERSION file and no Keeliom header in app.md. Migration required: run the migrate skill.',
      );
    }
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
  pushAll(findings, checkEntries(root, 'history', false).findings);
  pushAll(findings, checkFeatures(root, opts));
  const mine = (x) => !opts.feature || x.path.startsWith(`features/${opts.feature}-`);
  pushAll(findings, diff.filter(mine));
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
  const root = resolve(opts.root);
  if (opts.feature !== undefined) {
    const known = (listDir(join(root, 'features')).entries ?? []).some((e) => e.name.startsWith(`${opts.feature}-`));
    const why = !/^F\d{4}$/.test(opts.feature)
      ? `--feature "${opts.feature}" is not a feature number like F0001.`
      : known
        ? null
        : `--feature ${opts.feature} names no folder in features/.`;
    if (why) {
      console.error(`usage error: ${why}`);
      return 2;
    }
  }
  let findings;
  try {
    findings = checkProject(root, { feature: opts.feature, diff: opts.diff });
  } catch (err) {
    if (err instanceof UsageError) {
      console.error(`usage error: ${err.message}`);
      return 2;
    }
    console.error(`internal error: ${err.message}`);
    return 3;
  }
  // A project on another Keeliom version gets only the version finding.
  const sameVersion = !findings.some((f) => f.code === 'version');
  if (opts.tests !== undefined && sameVersion) {
    const mine = (x) => !opts.feature || x.path.startsWith(`features/${opts.feature}-`);
    pushAll(findings, testFindings(root, opts.tests).filter(mine));
  }
  console.log(formatFindings(findings));
  if (opts.summary && sameVersion) console.log(`\n${summaryTable(root)}`);
  return findings.some((f) => f.severity === 'error') ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
