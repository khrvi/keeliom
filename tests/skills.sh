#!/usr/bin/env bash
# Runs plugin skills against temporary projects.
# Usage: bash tests/skills.sh [scenario]
set -uo pipefail

here=$(cd "$(dirname "$0")" && pwd -P)
# shellcheck source=tests/lib.sh
. "$here/lib.sh"

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

run_skill() {
  local dir=$1 prompt=$2
  (
    cd "$dir" &&
      claude -p "$prompt" --plugin-dir "$root/plugins/keeliom" \
        --add-dir "$root/plugins/keeliom" \
        --restricted --tools "Read,Write,Edit,Grep,Glob,Bash" \
        --permission-mode acceptEdits --permission-prompts host \
        --allowedTools "Read Write Edit Grep Glob Bash(mkdir -p .keeliom) Bash(cp ${root}/plugins/keeliom/scripts/check.mjs .keeliom/check.mjs) Bash(node ${root}/plugins/keeliom/scripts/check.mjs --version) Bash(node .keeliom/check.mjs:*)"
  )
}

scenario_check_copies_script() {
  local dir="$tmp/check_copies_script"
  cp -R "$root/examples/generic-app" "$dir"
  rm -rf "$dir/.keeliom"

  run_skill "$dir" "/keeliom:check" >"$tmp/check_copies_script.out" 2>&1

  assert_file "$dir/.keeliom/check.mjs"
  if [ -f "$dir/.keeliom/check.mjs" ] &&
    cmp -s "$root/plugins/keeliom/scripts/check.mjs" "$dir/.keeliom/check.mjs"; then
    pass "check_copies_script: copied script matches the plugin"
  else
    fail "check_copies_script: copied script differs from the plugin"
  fi
  assert_grep '0 errors' "$tmp/check_copies_script.out"

  if diff -r -x .keeliom "$root/examples/generic-app" "$dir" \
    >"$tmp/check_copies_script.diff" 2>&1; then
    pass "check_copies_script: no other file changed"
  else
    fail "check_copies_script: other files changed"
    sed 's/^/    /' "$tmp/check_copies_script.diff" | head -40
  fi

  if [ ! -f "$dir/.keeliom/check.mjs" ] ||
    ! grep -q '0 errors' "$tmp/check_copies_script.out"; then
    sed 's/^/    /' "$tmp/check_copies_script.out" | head -80
  fi
}

scenario_check_reports_errors() {
  local dir="$tmp/check_reports_errors"
  local feature="$dir/features/F0001-add-book/feature.md"
  cp -R "$root/examples/generic-app" "$dir"
  rm -rf "$dir/.keeliom"

  # Keep the bracket syntax valid. Name an entry that does not exist, so this
  # exercises rule-entry instead of the rule-format check for a missing bracket.
  node -e '
    const fs = require("node:fs");
    const path = process.argv[1];
    const text = fs.readFileSync(path, "utf8");
    const changed = text.replace("[2026-10-30-created]", "[2026-10-30-missing]");
    if (changed === text) throw new Error("fixture citation not found");
    fs.writeFileSync(path, changed);
  ' "$feature"

  run_skill "$dir" "/keeliom:check" >"$tmp/check_reports_errors.out" 2>&1

  assert_grep '\[rule-entry\]' "$tmp/check_reports_errors.out"
  if ! grep -q '\[rule-entry\]' "$tmp/check_reports_errors.out"; then
    sed 's/^/    /' "$tmp/check_reports_errors.out" | head -80
  fi
}

if [ $# -gt 1 ]; then
  echo "usage: bash tests/skills.sh [scenario]" >&2
  exit 2
fi

if [ $# -eq 1 ]; then
  fn="scenario_$1"
  if ! declare -F "$fn" >/dev/null; then
    echo "no such scenario: $1" >&2
    exit 2
  fi
  "$fn"
  finish
fi

for fn in $(declare -F | awk '{print $3}' | grep '^scenario_'); do
  "$fn"
done
finish
