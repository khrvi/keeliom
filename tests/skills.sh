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
        --allowedTools "Read Write Edit Grep Glob Bash(mkdir -p .keeliom) Bash(cat \"${root}/plugins/keeliom/scripts/check.mjs\") Bash(cat ${root}/plugins/keeliom/scripts/check.mjs) Bash(node ${root}/plugins/keeliom/scripts/check.mjs --version) Bash(node .keeliom/check.mjs:*)"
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

prepare_setup_only() {
  local dir=$1
  mkdir -p "$dir/features" "$dir/.keeliom"
  cp "$root/plugins/keeliom/templates/app.md" "$dir/app.md"
  cp "$root/plugins/keeliom/scripts/check.mjs" "$dir/.keeliom/check.mjs"
}

scenario_feature_new_unattended() {
  local dir="$tmp/feature_new_unattended"
  prepare_setup_only "$dir"

  run_skill "$dir" '/keeliom:feature unattended Readers can mark a book as lent to a friend; whether to notify the friend is undecided' \
    >"$tmp/feature_new_unattended.out" 2>&1

  local count feature_dir feature entry
  count=$(find "$dir/features" -mindepth 1 -maxdepth 1 -type d -name 'F0001-*' | wc -l | tr -d ' ')
  feature_dir=$(find "$dir/features" -mindepth 1 -maxdepth 1 -type d -name 'F0001-*' | head -n 1)
  if [ "$count" -eq 1 ] && [ -n "$feature_dir" ]; then
    pass "feature_new_unattended: one F0001 feature"
  else
    fail "feature_new_unattended: found $count F0001 folders"
    sed 's/^/    /' "$tmp/feature_new_unattended.out" | head -80
    find "$dir" -maxdepth 4 -type f -print | sort
    return
  fi

  feature="$feature_dir/feature.md"
  assert_file "$feature"
  assert_no_file "$feature_dir/spec.md"
  assert_no_file "$feature_dir/changes"
  assert_no_file "$dir/STATUS.md"
  assert_no_file "$dir/changes"
  if [ -f "$feature" ]; then
    assert_grep '^Status: planned$' "$feature"
    assert_grep '^- Q[0-9]+\.' "$feature"
  fi

  entry=$(find "$feature_dir/history" -type f -name '*-created.md' 2>/dev/null | head -n 1)
  count=$(find "$feature_dir/history" -type f -name '*-created.md' 2>/dev/null | wc -l | tr -d ' ')
  if [ "$count" -eq 1 ] && [ -n "$entry" ]; then
    pass "feature_new_unattended: one created history entry"
    assert_no_grep '^Reason: confirmed$' "$entry"
  else
    fail "feature_new_unattended: found $count created entries"
    find "$feature_dir" -maxdepth 3 -type f -print | sort
  fi

  local check_rc=0
  (cd "$dir" && node .keeliom/check.mjs) >"$tmp/feature_new_unattended.check.out" 2>&1 || check_rc=$?
  if [ "$check_rc" -eq 0 ]; then
    pass "feature_new_unattended: check exits 0"
  else
    fail "feature_new_unattended: check exits $check_rc"
    sed 's/^/    /' "$tmp/feature_new_unattended.check.out" | head -60
  fi
}

scenario_feature_change() {
  local dir="$tmp/feature_change"
  local history=features/F0001-add-book/history
  cp -R "$root/examples/generic-app" "$dir"
  mkdir -p "$dir/.keeliom"
  cp "$root/plugins/keeliom/scripts/check.mjs" "$dir/.keeliom/check.mjs"
  git -C "$dir" init -q
  git -C "$dir" add -A
  git -C "$dir" -c user.email=test@example.com -c user.name=test commit -qm init

  find "$dir/$history" -type f -name '*.md' | sort >"$tmp/feature_change.entries.before"
  sed -nE 's/^- R([0-9]+)\..*/\1/p' "$dir/features/F0001-add-book/feature.md" \
    >"$tmp/feature_change.ids.before"

  run_skill "$dir" '/keeliom:feature F0001 unattended ISBN becomes required, decided by owner ana' \
    >"$tmp/feature_change.out" 2>&1

  find "$dir/$history" -type f -name '*.md' | sort >"$tmp/feature_change.entries.after"
  comm -13 "$tmp/feature_change.entries.before" "$tmp/feature_change.entries.after" \
    >"$tmp/feature_change.entries.new"
  local new_count entry
  new_count=$(wc -l <"$tmp/feature_change.entries.new" | tr -d ' ')
  entry=$(head -n 1 "$tmp/feature_change.entries.new")
  if [ "$new_count" -eq 1 ] && [ -n "$entry" ]; then
    pass "feature_change: exactly one new history entry"
    assert_grep '^Reason: confirmed$' "$entry"
    assert_grep '^Confirmed by: ana$' "$entry"
    assert_grep '^- (ADDED|CHANGED) R[0-9]+' "$entry"
  else
    fail "feature_change: found $new_count new history entries"
  fi

  local history_status line bad=0
  history_status=$(git -C "$dir" status --porcelain -- "$history")
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    case "$line" in
      '?? '*) ;;
      *) bad=$((bad + 1)); fail "feature_change: old history changed: $line" ;;
    esac
  done <<<"$history_status"
  if [ "$bad" -eq 0 ]; then
    pass "feature_change: old history files unchanged"
  fi

  local id missing=0
  while IFS= read -r id; do
    [ -n "$id" ] || continue
    if ! grep -qE "^- R${id}\\." "$dir/features/F0001-add-book/feature.md"; then
      fail "feature_change: old rule R$id missing"
      missing=$((missing + 1))
    fi
  done <"$tmp/feature_change.ids.before"
  if [ "$missing" -eq 0 ]; then
    pass "feature_change: every old rule ID remains"
  fi

  local check_rc=0
  (cd "$dir" && node .keeliom/check.mjs) >"$tmp/feature_change.check.out" 2>&1 || check_rc=$?
  if [ "$check_rc" -eq 0 ]; then
    pass "feature_change: check exits 0"
  else
    fail "feature_change: check exits $check_rc"
    sed 's/^/    /' "$tmp/feature_change.check.out" | head -60
  fi

  if [ "$new_count" -ne 1 ] || [ "$check_rc" -ne 0 ]; then
    sed 's/^/    /' "$tmp/feature_change.out" | head -80
    printf '%s\n' "$history_status" | sed 's/^/    /'
    find "$dir/$history" -maxdepth 1 -type f -print | sort
  fi
}

scenario_sync_branch() {
  local dir="$tmp/sync_branch"
  local history=features/F0001-add-book/history
  bash "$root/tests/repos/make-library.sh" --with-keeliom "$dir"
  git -C "$dir" switch -q dup-isbn

  find "$dir/$history" -type f -name '*.md' | sort >"$tmp/sync_branch.entries.before"
  sed -nE 's/^- R([0-9]+)\..*/\1/p' "$dir/features/F0001-add-book/feature.md" \
    >"$tmp/sync_branch.ids.before"

  run_skill "$dir" '/keeliom:sync unattended' >"$tmp/sync_branch.out" 2>&1

  find "$dir/$history" -type f -name '*.md' | sort >"$tmp/sync_branch.entries.after"
  comm -13 "$tmp/sync_branch.entries.before" "$tmp/sync_branch.entries.after" \
    >"$tmp/sync_branch.entries.new"
  local new_count entry
  new_count=$(wc -l <"$tmp/sync_branch.entries.new" | tr -d ' ')
  entry=$(head -n 1 "$tmp/sync_branch.entries.new")
  if [ "$new_count" -eq 1 ] && [ -n "$entry" ]; then
    pass "sync_branch: exactly one new history entry"
    assert_grep 'LIB-9' "$entry"
    assert_grep '^Reason: confirmed$' "$entry"
    assert_grep '^Confirmed by: ana$' "$entry"
    assert_grep '^- (ADDED|CHANGED) R[0-9]+' "$entry"
  else
    fail "sync_branch: found $new_count new history entries"
  fi

  local id missing=0
  while IFS= read -r id; do
    [ -n "$id" ] || continue
    if ! grep -qE "^- R${id}\\." "$dir/features/F0001-add-book/feature.md"; then
      fail "sync_branch: old rule R$id missing"
      missing=$((missing + 1))
    fi
  done <"$tmp/sync_branch.ids.before"
  if [ "$missing" -eq 0 ]; then
    pass "sync_branch: every old rule ID remains"
  fi
  if git -C "$dir" diff --quiet -- src; then
    pass "sync_branch: application code unchanged"
  else
    fail "sync_branch: application code changed"
  fi

  local check_rc=0
  (cd "$dir" && node .keeliom/check.mjs) >"$tmp/sync_branch.check.out" 2>&1 || check_rc=$?
  if [ "$check_rc" -eq 0 ]; then
    pass "sync_branch: check exits 0"
  else
    fail "sync_branch: check exits $check_rc"
  fi

  if [ "$new_count" -ne 1 ] || [ "$check_rc" -ne 0 ]; then
    sed 's/^/    /' "$tmp/sync_branch.out" | head -100
    find "$dir/features" -maxdepth 4 -type f -print | sort
    sed 's/^/    /' "$tmp/sync_branch.check.out" | head -60
  fi
}

scenario_sync_refactor_only() {
  local dir="$tmp/sync_refactor_only"
  bash "$root/tests/repos/make-library.sh" --with-keeliom "$dir"

  run_skill "$dir" '/keeliom:sync range=refactor~1..refactor unattended' \
    >"$tmp/sync_refactor_only.out" 2>&1

  local status
  status=$(git -C "$dir" status --porcelain)
  if [ -z "$status" ]; then
    pass "sync_refactor_only: no file changed"
  else
    fail "sync_refactor_only: files changed"
    printf '%s\n' "$status" | sed 's/^/    /'
  fi
  assert_grep '[Nn]o behavior(al)? change' "$tmp/sync_refactor_only.out"
  if [ -n "$status" ] || ! grep -Eq '[Nn]o behavior(al)? change' "$tmp/sync_refactor_only.out"; then
    sed 's/^/    /' "$tmp/sync_refactor_only.out" | head -100
  fi
}

scenario_setup_new() {
  local dir="$tmp/setup_new"
  mkdir -p "$dir"

  run_skill "$dir" '/keeliom:setup unattended' >"$tmp/setup_new-first.out" 2>&1
  run_skill "$dir" '/keeliom:setup unattended' >"$tmp/setup_new-second.out" 2>&1

  assert_file "$dir/app.md"
  if [ -f "$dir/app.md" ]; then
    assert_grep '^Keeliom: 1\.0$' "$dir/app.md"
    assert_grep '^## Overview$' "$dir/app.md"
    assert_grep '^## Glossary$' "$dir/app.md"
  fi
  if [ -d "$dir/features" ]; then
    pass "setup_new: features directory exists"
  else
    fail "setup_new: features directory missing"
  fi
  assert_file "$dir/.keeliom/check.mjs"
  if [ -f "$dir/.keeliom/check.mjs" ] &&
    cmp -s "$root/plugins/keeliom/scripts/check.mjs" "$dir/.keeliom/check.mjs"; then
    pass "setup_new: copied checker matches plugin"
  else
    fail "setup_new: copied checker differs from plugin"
  fi

  local file count
  for file in CLAUDE.md AGENTS.md; do
    assert_file "$dir/$file"
    count=$(grep -c '<!-- keeliom:start -->' "$dir/$file" 2>/dev/null || true)
    if [ "$count" -eq 1 ]; then
      pass "setup_new: one block in $file after two runs"
    else
      fail "setup_new: found $count blocks in $file"
    fi
  done
  assert_no_file "$dir/STATUS.md"
  assert_no_file "$dir/changes"
  assert_no_file "$dir/RULES.md"
  assert_no_file "$dir/CHECK.md"
  assert_no_file "$dir/KEELIOM_VERSION"

  local check_rc=0
  (cd "$dir" && node .keeliom/check.mjs) >"$tmp/setup_new.check.out" 2>&1 || check_rc=$?
  if [ "$check_rc" -eq 0 ]; then
    pass "setup_new: check exits 0"
  else
    fail "setup_new: check exits $check_rc"
    sed 's/^/    /' "$tmp/setup_new.check.out" | head -60
  fi

  if [ ! -f "$dir/.keeliom/check.mjs" ] || [ "$check_rc" -ne 0 ]; then
    sed 's/^/    /' "$tmp/setup_new-first.out" | head -60
    sed 's/^/    /' "$tmp/setup_new-second.out" | head -60
  fi
}

scenario_setup_restore() {
  local dir="$tmp/setup_restore"
  bash "$root/tests/repos/make-library.sh" "$dir"

  run_skill "$dir" '/keeliom:setup unattended continue' \
    >"$tmp/setup_restore.out" 2>&1

  local feature
  feature=$(find "$dir/features" -type f -name feature.md 2>/dev/null | head -n 1)
  if [ -n "$feature" ]; then
    pass "setup_restore: at least one feature document"
    assert_grep '^Status: live$' "$feature"
  else
    fail "setup_restore: no feature document"
    sed 's/^/    /' "$tmp/setup_restore.out" | head -100
    find "$dir" -maxdepth 4 -type f -print | sort
    return
  fi

  local entry reasoned='' unknown_title=0
  while IFS= read -r entry; do
    if [ -z "$reasoned" ] && grep -Eq '#12|LIB-7' "$entry" &&
      grep -Eq '^Reason: (inferred|confirmed)$' "$entry"; then
      reasoned=$entry
    fi
    if grep -q '^Reason: unknown$' "$entry" &&
      grep -Eq '200|[Tt]itle.{0,40}([Ll]ength|[Ll]ong)' "$entry"; then
      unknown_title=1
    fi
  done < <(find "$dir/features" -path '*/history/*.md' -type f | sort)

  if [ -n "$reasoned" ]; then
    pass "setup_restore: trim history has a source and inferred or confirmed reason"
  else
    fail "setup_restore: no sourced trim history with inferred or confirmed reason"
  fi
  if [ "$unknown_title" -eq 1 ]; then
    pass "setup_restore: title-length history has unknown reason"
  else
    fail "setup_restore: no title-length entry with unknown reason"
  fi
  assert_no_grep 'Refactor' "$dir/features"
  if git -C "$dir" diff --quiet -- src; then
    pass "setup_restore: application code unchanged"
  else
    fail "setup_restore: application code changed"
  fi

  local check_rc=0
  (cd "$dir" && node .keeliom/check.mjs) >"$tmp/setup_restore.check.out" 2>&1 || check_rc=$?
  if [ "$check_rc" -eq 0 ]; then
    pass "setup_restore: check exits 0"
  else
    fail "setup_restore: check exits $check_rc"
  fi

  if [ -z "$reasoned" ] || [ "$unknown_title" -ne 1 ] || [ "$check_rc" -ne 0 ]; then
    sed 's/^/    /' "$tmp/setup_restore.out" | head -100
    find "$dir/features" -path '*/history/*.md' -type f -print | sort
    sed 's/^/    /' "$tmp/setup_restore.check.out" | head -60
  fi
}

scenario_version_gate() {
  local skill prompt dir status
  for skill in feature sync setup; do
    case "$skill" in
    feature) prompt='/keeliom:feature F0001 unattended ISBN becomes required, decided by owner ana' ;;
    sync) prompt='/keeliom:sync unattended' ;;
    setup) prompt='/keeliom:setup unattended' ;;
    esac
    dir="$tmp/version_gate_$skill"
    cp -R "$root/tests/migrate/v0.5-input" "$dir"
    git -C "$dir" init -q
    git -C "$dir" add -A
    git -C "$dir" -c user.email=test@example.com -c user.name=test commit -qm init
    run_skill "$dir" "$prompt" >"$tmp/version_gate_$skill.out" 2>&1

    status=$(git -C "$dir" status --porcelain)
    if [ -z "$status" ]; then
      pass "version_gate: $skill changed no file in a 0.5 project"
    else
      fail "version_gate: $skill changed files in a 0.5 project"
      printf '%s\n' "$status" | sed 's/^/    /' | head -20
    fi
    assert_grep 'Migration required: run the migrate skill\.' "$tmp/version_gate_$skill.out"
  done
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
