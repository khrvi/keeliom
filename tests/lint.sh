#!/usr/bin/env bash
# Deterministic checks on this repository. No network, no LLM.
# Every later section is appended under a `# --- <topic>` heading.
set -uo pipefail

here=$(cd "$(dirname "$0")" && pwd -P)
# shellcheck source=tests/lib.sh
. "$here/lib.sh"

# Every `../x/` written in the repo must resolve to a directory inside it.
# A path that escapes the repo is a reference to a private project.
assert_relative_paths_resolve() {
  local hit file rest line text ref target found=0
  while IFS= read -r hit; do
    file=${hit%%:*}
    rest=${hit#*:}
    line=${rest%%:*}
    text=${rest#*:}
    while IFS= read -r ref; do
      [ -n "$ref" ] || continue
      ref=${ref%/}
      target=$(cd "$(dirname "$file")" 2>/dev/null && cd "$(dirname "$ref")" 2>/dev/null &&
        printf '%s/%s\n' "$(pwd -P)" "$(basename "$ref")") || target=""
      case "$target" in
      "$root" | "$root"/*) ;;
      *)
        fail "relative path $ref in ${file#"$root"/}:$line does not resolve inside the repo"
        found=$((found + 1))
        ;;
      esac
    done < <(printf '%s\n' "$text" | grep -oE '\.\./[A-Za-z0-9._/-]+' || true)
  done < <(grep -rEn "${grep_excludes[@]}" '\.\./[a-z0-9_-]+/' "$@" 2>/dev/null || true)
  [ "$found" -eq 0 ] && pass "relative paths resolve inside the repo"
}

# --- privacy

assert_no_grep '/Users[/]' "$root/README.md" "$root/docs" "$root/plugins" "$root/examples" "$root/tests"
assert_relative_paths_resolve "$root/plugins" "$root/examples" "$root/tests/check"

# --- rules

rules="$root/plugins/keeliom/rules/RULES.md"
assert_file "$rules"
for heading in 'Project layout' 'Language' 'app\.md' 'feature\.md' 'History entries' \
  'What gets an entry' 'Statuses' 'Version' 'Project instructions'; do
  assert_grep "^## $heading\$" "$rules"
done

# --- check codes

# Every code in CHECK.md is emitted by check.mjs, and the reverse.
# check.mjs passes the code to `finding(path, section, code, severity, …)`
# or to `add(section, code, …)`.
check_doc="$root/plugins/keeliom/rules/CHECK.md"
check_js="$root/plugins/keeliom/scripts/check.mjs"
assert_file "$check_doc"
assert_file "$check_js"
doc_codes=$(grep -oE '\[[a-z-]+\]' "$check_doc" 2>/dev/null | tr -d '[]' | sort -u)
js_codes=$({
  grep -oE "'[a-z]+(-[a-z]+)*', '(error|warn)'" "$check_js" | sed -E "s/^'([a-z-]+)'.*/\1/"
  grep -oE "add\('[A-Za-z ]+', '[a-z]+(-[a-z]+)*'" "$check_js" | sed -E "s/.*, '([a-z-]+)'$/\1/"
} 2>/dev/null | sort -u)
if [ -z "$js_codes" ]; then
  fail "found no finding codes in check.mjs"
fi
code_gaps=0
for code in $doc_codes; do
  if ! printf '%s\n' "$js_codes" | grep -qx -- "$code"; then
    fail "CHECK.md lists [$code], which check.mjs never emits"
    code_gaps=$((code_gaps + 1))
  fi
done
for code in $js_codes; do
  if ! printf '%s\n' "$doc_codes" | grep -qx -- "$code"; then
    fail "check.mjs emits [$code], which CHECK.md does not list"
    code_gaps=$((code_gaps + 1))
  fi
done
[ "$code_gaps" -eq 0 ] && [ -n "$js_codes" ] && pass "CHECK.md and check.mjs list the same $(printf '%s\n' "$js_codes" | wc -l | tr -d ' ') codes"
for flag in '--root' '--feature' '--diff' '--summary' '--tests' '--version'; do
  assert_grep "\`$flag" "$check_doc"
done

# --- templates

# Templates hold placeholders, so check.mjs does not run on them.
# The example project proves the format end to end.
app_tpl="$root/plugins/keeliom/templates/app.md"
assert_file "$app_tpl"
assert_grep '^Keeliom: 1\.0$' "$app_tpl"
assert_grep '^Language: English$' "$app_tpl"
assert_grep '^## Overview$' "$app_tpl"
assert_grep '^## Glossary$' "$app_tpl"

feature_tpl="$root/plugins/keeliom/templates/feature/feature.md"
assert_file "$feature_tpl"
for pattern in '^Status: ' '^Code:' '^## Overview$' '^## Rules$' '^## Open questions$'; do
  assert_grep "$pattern" "$feature_tpl"
done

entry_tpl="$root/plugins/keeliom/templates/feature/history/entry.md"
assert_file "$entry_tpl"
for pattern in '^Date: ' '^Reason: ' '^Sources: ' '^## Changed$' '^## Why$'; do
  assert_grep "$pattern" "$entry_tpl"
done

block_tpl="$root/plugins/keeliom/templates/keeliom-block.md"
assert_file "$block_tpl"
if [ "$(head -n 1 "$block_tpl" 2>/dev/null)" = '<!-- keeliom:start -->' ]; then
  pass "block starts with the start marker"
else
  fail "block does not start with <!-- keeliom:start -->"
fi
if [ "$(tail -n 1 "$block_tpl" 2>/dev/null)" = '<!-- keeliom:end -->' ]; then
  pass "block ends with the end marker"
else
  fail "block does not end with <!-- keeliom:end -->"
fi
assert_grep '`app\.md`' "$block_tpl"
assert_grep '`feature\.md`' "$block_tpl"
assert_grep '/keeliom:sync' "$block_tpl"
assert_grep 'node \.keeliom/check\.mjs' "$block_tpl"
assert_grep 'https://github\.com/khrvi/keeliom/blob/v1\.0\.0/plugins/keeliom/rules/RULES\.md' "$block_tpl"

assert_no_file "$root/plugins/keeliom/templates/feature/spec.md"
assert_no_file "$root/plugins/keeliom/templates/feature/changes"
assert_no_file "$root/plugins/keeliom/templates/RULES.md"
assert_no_file "$root/plugins/keeliom/templates/CHECK.md"
assert_no_file "$root/plugins/keeliom/templates/KEELIOM_VERSION"
assert_no_file "$root/tests/fixtures"
assert_no_file "$root/tests/run.sh"

# --- example

# The example project must pass the check. Warnings are allowed.
example="$root/examples/generic-app"
if example_out=$(cd "$root" && node plugins/keeliom/scripts/check.mjs --root examples/generic-app 2>&1); then
  pass "check.mjs passes on examples/generic-app"
else
  fail "check.mjs fails on examples/generic-app:"
  printf '%s\n' "$example_out"
fi
for old in STATUS.md changes; do
  assert_no_file "$example/$old"
done
for spec in "$example"/features/*/spec.md "$example"/features/*/changes; do
  [ -e "$spec" ] && fail "old format file: ${spec#"$root"/}"
done
assert_no_grep 'Depends on|Capabilities' "$example"

# --- removed terms

# The migrate skill names the old files because it removes them.
assert_no_grep 'spec\.md|STATUS\.md|Depends on|Capabilities' \
  "$root/plugins/keeliom/rules" "$root/plugins/keeliom/templates" \
  "$root/plugins/keeliom/scripts" "$root/plugins/keeliom/README.md" \
  "$root/plugins/keeliom/skills/setup" "$root/plugins/keeliom/skills/feature" \
  "$root/plugins/keeliom/skills/sync" "$root/plugins/keeliom/skills/check"

# --- skills

assert_file "$root/plugins/keeliom/skills/check/SKILL.md"
assert_file "$root/plugins/keeliom/skills/setup/SKILL.md"
assert_file "$root/plugins/keeliom/skills/feature/SKILL.md"
assert_file "$root/plugins/keeliom/skills/migrate/SKILL.md"
assert_file "$root/plugins/keeliom/skills/sync/SKILL.md"
assert_no_file "$root/plugins/keeliom/skills/review-project"
assert_no_file "$root/plugins/keeliom/skills/upgrade"
assert_no_file "$root/plugins/keeliom/skills/bootstrap"
assert_no_file "$root/plugins/keeliom/skills/import-feature"
assert_no_file "$root/plugins/keeliom/skills/create-feature"
assert_no_file "$root/plugins/keeliom/skills/change-feature"

# --- docs

# Every relative Markdown link in the top-level docs must resolve.
assert_links_resolve() {
  local file link target found=0
  for file in "$@"; do
    while IFS= read -r link; do
      case "$link" in
      http* | '#'* | mailto:*) continue ;;
      esac
      link=${link%%#*}
      [ -n "$link" ] || continue
      target=$(cd "$(dirname "$file")" 2>/dev/null && cd "$(dirname "$link")" 2>/dev/null &&
        printf '%s/%s\n' "$(pwd -P)" "$(basename "$link")") || target=""
      case "$target" in
      "$root"/*)
        if [ ! -e "$target" ]; then
          fail "link $link in ${file#"$root"/} does not exist"
          found=1
        fi
        ;;
      *)
        fail "link $link in ${file#"$root"/} escapes the repo"
        found=1
        ;;
      esac
    done < <(grep -oE '\]\([^)]+\)' "$file" | sed -E 's/^\]\(//; s/\)$//')
  done
  [ "$found" -eq 0 ] && pass "relative links resolve"
}

assert_no_grep 'bootstrap|create-feature|change-feature|import-feature|review-project|upgrade skill|KEELIOM_VERSION|in_progress' \
  "$root/README.md" "$root"/docs/*.md "$root/plugins/keeliom/README.md"
assert_links_resolve "$root/README.md" "$root"/docs/*.md

# --- version

# plugin.json, check.mjs VERSION and the README carry the full version.
# The app template carries its major.minor form.
plugin_version=$(sed -nE 's/.*"version": "([0-9.]+)".*/\1/p' "$root/plugins/keeliom/.claude-plugin/plugin.json")
script_version=$(sed -nE "s/^export const VERSION = '([0-9.]+)';/\1/p" "$check_js")
readme_version=$(sed -nE 's/^- \*\*Version:\*\* ([0-9.]+)$/\1/p' "$root/README.md")
readme_status=$(sed -nE 's/^- \*\*Status:\*\* v([0-9.]+)$/\1/p' "$root/README.md")
template_version=$(sed -nE 's/^Keeliom: ([0-9.]+)$/\1/p' "$app_tpl" 2>/dev/null)
if [ -n "$plugin_version" ] && [ "$plugin_version" = "$script_version" ] &&
  [ "$plugin_version" = "$readme_version" ] && [ "$plugin_version" = "$readme_status" ] &&
  [ "${plugin_version%.*}" = "$template_version" ]; then
  pass "version $plugin_version matches in plugin.json, check.mjs, README and the app template"
else
  fail "versions differ: plugin.json '$plugin_version', check.mjs '$script_version', README '$readme_version'/'v$readme_status', app template '$template_version'"
fi

finish
