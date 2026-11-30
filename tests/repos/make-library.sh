#!/usr/bin/env bash
# Build a small public book-library git repository for skill scenarios.
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)
with_keeliom=0
dir=''
for arg in "$@"; do
  case "$arg" in
    --with-keeliom) with_keeliom=1 ;;
    -*) printf 'unknown option: %s\n' "$arg" >&2; exit 2 ;;
    *)
      if [ -n "$dir" ]; then
        printf 'usage: make-library.sh [--with-keeliom] <dir>\n' >&2
        exit 2
      fi
      dir=$arg
      ;;
  esac
done
if [ -z "$dir" ]; then
  printf 'usage: make-library.sh [--with-keeliom] <dir>\n' >&2
  exit 2
fi
if [ -e "$dir" ] && [ -n "$(find "$dir" -mindepth 1 -maxdepth 1 -print -quit 2>/dev/null)" ]; then
  printf 'target must be empty: %s\n' "$dir" >&2
  exit 1
fi
mkdir -p "$dir/src"
git init -q -b main "$dir"

commit_all() {
  local subject=$1
  shift
  git -C "$dir" add -A
  git -C "$dir" -c user.name='Library Test' -c user.email=library@example.com \
    commit -qm "$subject" "$@"
}

cat >"$dir/src/isbn.js" <<'EOF'
function normalizeIsbn(value) {
  return (value || '').replace(/[ -]/g, '');
}
module.exports = { normalizeIsbn };
EOF
cat >"$dir/src/books.js" <<'EOF'
const { normalizeIsbn } = require('./isbn');
function addBook(books, input) {
  const book = {
    title: input.title,
    author: input.author,
    isbn: normalizeIsbn(input.isbn),
  };
  books.push(book);
  return book;
}
module.exports = { addBook };
EOF
commit_all 'Add books'

node -e '
  const fs = require("node:fs");
  const path = process.argv[1];
  let text = fs.readFileSync(path, "utf8");
  text = text.replace("title: input.title", "title: input.title.trim()");
  text = text.replace("author: input.author", "author: input.author.trim()");
  fs.writeFileSync(path, text);
' "$dir/src/books.js"
commit_all 'Merge pull request #12 from dev/trim-title' \
  -m 'Trim title and author. LIB-7: readers pasted names with spaces.'

cat >"$dir/src/isbn.js" <<'EOF'
function compact(value) {
  return (value || '').replace(/[ -]/g, '');
}
function normalizeIsbn(value) {
  return compact(value);
}
module.exports = { normalizeIsbn };
EOF
commit_all 'Refactor isbn helpers'
git -C "$dir" tag refactor

node -e '
  const fs = require("node:fs");
  const path = process.argv[1];
  let text = fs.readFileSync(path, "utf8");
  text = text.replace(
    "  const book = {",
    "  const title = input.title.trim();\n  if (title.length > 200) throw new Error(\"Title too long\");\n  const book = {"
  );
  text = text.replace("title: input.title.trim()", "title");
  fs.writeFileSync(path, text);
' "$dir/src/books.js"
commit_all 'Change max title length to 200'
main_sha=$(git -C "$dir" rev-parse HEAD)

if [ "$with_keeliom" -eq 1 ]; then
  mkdir -p "$dir/features/F0001-add-book/history" "$dir/.keeliom"
  cp "$root/plugins/keeliom/scripts/check.mjs" "$dir/.keeliom/check.mjs"
  cat >"$dir/app.md" <<'EOF'
# Book Library

Keeliom: 1.0
Language: English

## Overview

A reader records books they own.

## Glossary

- **Book**: one title and author, with an optional ISBN.
EOF
  cat >"$dir/features/F0001-add-book/feature.md" <<'EOF'
# Add book

Status: live
Code: src/books.js, src/isbn.js

## Overview

A reader records a book they own.

## Rules

- R1. Adding a book stores its title, author and normalized ISBN. [2026-11-27-created]
- R2. Title and author are trimmed before saving. [2026-11-27-created]
- R3. A title longer than 200 characters fails with "Title too long". [2026-11-27-created]
- R4. ISBN storage removes spaces and hyphens. [2026-11-27-created]

## Open questions

None
EOF
  cat >"$dir/features/F0001-add-book/history/2026-11-27-created.md" <<EOF
# Add book

Date: 2026-11-27
Reason: inferred
Sources: code:src@${main_sha}

## Changed

- Created

## Why

Inferred from the public fixture source. The current code stores books after
trimming, normalization and title-length validation.
EOF
  commit_all 'Document add-book rules'
fi

git -C "$dir" switch -q -c dup-isbn
node -e '
  const fs = require("node:fs");
  const path = process.argv[1];
  let text = fs.readFileSync(path, "utf8");
  text = text.replace(
    "  books.push(book);",
    "  if (book.isbn && books.some((existing) => existing.isbn === book.isbn)) {\n    throw new Error(\"ISBN already exists\");\n  }\n  books.push(book);"
  );
  fs.writeFileSync(path, text);
' "$dir/src/books.js"
commit_all 'Reject duplicate ISBNs' \
  -m 'LIB-9: duplicates broke loan counts. Decided by ana.'
git -C "$dir" switch -q main
