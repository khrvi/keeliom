#!/usr/bin/env bash
# Runs the 1.0 migrate skill on temporary copies of public migration inputs.
# Usage: bash tests/migrate.sh [case]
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
        --allowedTools "Read Write Edit Grep Glob Bash(mkdir -p .keeliom) Bash(cat \"${root}/plugins/keeliom/scripts/check.mjs\") Bash(cat ${root}/plugins/keeliom/scripts/check.mjs) Bash(node ${root}/plugins/keeliom/scripts/check.mjs --version) Bash(node .keeliom/check.mjs:*) Bash(git status:*) Bash(git rm:*)"
  )
}

prepare() {
  local input=$1
  local dir="$tmp/$(basename "$input")-$RANDOM"
  cp -R "$input" "$dir"
  git -C "$dir" init -q
  git -C "$dir" add -A
  git -C "$dir" -c user.email=test@example.com -c user.name=test commit -qm init
  printf '%s\n' "$dir"
}

apply() {
  local dir=$1 out=$2
  run_skill "$dir" "/keeliom:migrate" >"$out" 2>&1
}

assert_applied() {
  local dir=$1 input=$2 name id
  local check_rc=0
  (cd "$dir" && node .keeliom/check.mjs) >"$tmp/$(basename "$dir").check.out" 2>&1 || check_rc=$?
  if [ "$check_rc" -eq 0 ]; then
    pass "$(basename "$input"): check exits 0"
  else
    fail "$(basename "$input"): check exits $check_rc"
    sed 's/^/    /' "$tmp/$(basename "$dir").check.out" | head -80
  fi

  if find "$dir/features" -type f -name spec.md 2>/dev/null | grep -q .; then
    fail "$(basename "$input"): old rule files remain"
    find "$dir/features" -type f -name spec.md | sed 's/^/    /'
  else
    pass "$(basename "$input"): one current file per feature"
  fi
  if find "$dir" -path "$dir/.git" -prune -o -type d -name changes -print | grep -q .; then
    fail "$(basename "$input"): changes directory remains"
  else
    pass "$(basename "$input"): no changes directory"
  fi
  assert_no_file "$dir/STATUS.md"
  assert_no_file "$dir/RULES.md"
  assert_no_file "$dir/CHECK.md"
  assert_no_file "$dir/KEELIOM_VERSION"
  assert_grep '^Keeliom: 1\.0$' "$dir/app.md"
  assert_no_grep '^Status:' "$dir/app.md"

  local maintenance
  maintenance=$(find "$dir" -path "$dir/.git" -prune -o -path '*/history/*' -type f -print |
    grep -Ei 'migrate|review' || true)
  if [ -n "$maintenance" ]; then
    fail "$(basename "$input"): maintenance history filename remains"
    printf '%s\n' "$maintenance" | sed "s|^$dir/|    |"
  else
    pass "$(basename "$input"): no migration or review history filename"
  fi

  for name in $(cd "$input/features" && ls -d */ 2>/dev/null | tr -d '/'); do
    assert_file "$dir/features/$name/feature.md"
    while IFS= read -r id; do
      [ -n "$id" ] || continue
      if grep -rEq "(^- R${id}\\.)|(^- (ADDED|CHANGED|REMOVED) R${id}\\b)" \
        "$dir/features/$name" 2>/dev/null; then
        pass "$(basename "$input"): $name keeps R$id"
      else
        fail "$(basename "$input"): $name loses R$id"
      fi
    done < <(grep -hE '^- R[0-9]+\.' \
      "$input/features/$name/feature.md" "$input/features/$name/spec.md" 2>/dev/null |
      sed -E 's/^- R([0-9]+)\..*/\1/' | sort -n -u)
  done

  if [ -f "$dir/.keeliom/check.mjs" ] &&
    cmp -s "$root/plugins/keeliom/scripts/check.mjs" "$dir/.keeliom/check.mjs"; then
    pass "$(basename "$input"): copied checker matches plugin"
  else
    fail "$(basename "$input"): copied checker missing or different"
  fi
  assert_grep 'v1\.0\.0/plugins/keeliom/rules/RULES\.md' "$dir/CLAUDE.md"
  assert_grep 'v1\.0\.0/plugins/keeliom/rules/RULES\.md' "$dir/AGENTS.md"
}

case_report_writes_nothing() {
  local dir out status
  dir=$(prepare "$root/tests/migrate/v0.3-input")
  out="$tmp/report.out"
  run_skill "$dir" "/keeliom:migrate report" >"$out" 2>&1

  status=$(git -C "$dir" status --porcelain)
  if [ -z "$status" ]; then
    pass "report: no file changed"
  else
    fail "report: files changed"
    printf '%s\n' "$status" | sed 's/^/    /'
  fi
  assert_grep 'F0001' "$out"
  assert_grep '\.keeliom/check\.mjs' "$out"
  assert_grep 'spec\.md|STATUS\.md' "$out"
}

case_apply_v023() {
  local dir
  dir=$(prepare "$root/tests/migrate/v0.2.3-input")
  apply "$dir" "$tmp/apply_v023.out"
  assert_applied "$dir" "$root/tests/migrate/v0.2.3-input"
}

case_unnumbered() {
  local dir feature
  dir=$(prepare "$root/tests/migrate/unnumbered-input")
  apply "$dir" "$tmp/unnumbered.out"
  assert_applied "$dir" "$root/tests/migrate/unnumbered-input"
  feature="$dir/features/F0001-add-note/feature.md"
  assert_grep '^- R1\. .*([Tt]itle|required)' "$feature"
  assert_grep '^- R4\. .*([Nn]ewest.*first|[Ll]ist|[Ss]ort)' "$feature"
}

case_apply_v03() {
  local dir
  dir=$(prepare "$root/tests/migrate/v0.3-input")
  apply "$dir" "$tmp/apply_v03.out"
  assert_applied "$dir" "$root/tests/migrate/v0.3-input"
}

case_apply_v05() {
  local dir
  dir=$(prepare "$root/tests/migrate/v0.5-input")
  apply "$dir" "$tmp/apply_v05.out"
  assert_applied "$dir" "$root/tests/migrate/v0.5-input"
}

case_apply_v05_decisions() {
  local dir feature entry found=''
  dir=$(prepare "$root/tests/migrate/v0.5-input")
  feature="$dir/features/F0001-add-book/feature.md"

  # The public 0.5 example has no direct owner source for D1. Add one only to
  # this temporary derivation so the confirmed-decision mapping has explicit
  # ownership evidence. The preserved input and general apply case stay intact.
  node -e '
    const fs = require("node:fs");
    const path = process.argv[1];
    const text = fs.readFileSync(path, "utf8");
    const changed = text.replace(
      "| D1 | Title and author are trimmed before validation and saving. | changes/0002-trim-title.md | approved |",
      "| D1 | Title and author are trimmed before validation and saving. | owner:ana | approved |"
    );
    if (changed === text) throw new Error("D1 fixture source not found");
    fs.writeFileSync(path, changed);
  ' "$feature"
  git -C "$dir" add "$feature"
  git -C "$dir" -c user.email=test@example.com -c user.name=test \
    commit -qm 'Name the trimming decision owner'

  apply "$dir" "$tmp/apply_v05_decisions.out"
  while IFS= read -r entry; do
    if grep -q '^Reason: confirmed$' "$entry" &&
      grep -q '^Confirmed by: ana$' "$entry" &&
      grep -qi 'trim' "$entry"; then
      found=$entry
      break
    fi
  done < <(find "$dir/features/F0001-add-book/history" -type f -name '*.md' | sort)
  if [ -n "$found" ]; then
    pass "v0.5 decisions: direct owner source becomes confirmed history"
  else
    fail "v0.5 decisions: D1 did not become confirmed history for ana"
    find "$dir/features/F0001-add-book/history" -type f -maxdepth 1 \
      -exec sed 's/^/    /' {} \; | head -100
  fi

  local check_rc=0
  (cd "$dir" && node .keeliom/check.mjs) >"$tmp/apply_v05_decisions.check.out" 2>&1 || check_rc=$?
  if [ "$check_rc" -eq 0 ]; then
    pass "v0.5 decisions: check exits 0"
  else
    fail "v0.5 decisions: check exits $check_rc"
  fi
}

case_dirty_tree() {
  local dir out status
  dir=$(prepare "$root/tests/migrate/v0.3-input")
  printf '\nLocal uncommitted edit.\n' >>"$dir/app.md"
  out="$tmp/dirty_tree.out"
  apply "$dir" "$out"

  if grep -qi 'not clean\|dirty' "$out"; then
    pass "dirty tree: output names the dirty tree"
  else
    fail "dirty tree: output does not name the dirty tree"
  fi
  status=$(git -C "$dir" status --porcelain)
  if [ "$status" = ' M app.md' ]; then
    pass "dirty tree: only the original edit remains"
  else
    fail "dirty tree: unexpected changes"
    printf '%s\n' "$status" | sed 's/^/    /'
  fi
  if ! grep -q '^Keeliom: 1\.0$' "$dir/app.md"; then
    pass "dirty tree: app.md was not migrated"
  else
    fail "dirty tree: app.md was migrated"
  fi
}

if [ $# -gt 1 ]; then
  echo "usage: bash tests/migrate.sh [case]" >&2
  exit 2
fi

if [ $# -eq 1 ]; then
  fn="case_$1"
  if ! declare -F "$fn" >/dev/null; then
    echo "no such case: $1" >&2
    exit 2
  fi
  "$fn"
  finish
fi

for fn in $(declare -F | awk '{print $3}' | grep '^case_'); do
  "$fn"
done
finish
