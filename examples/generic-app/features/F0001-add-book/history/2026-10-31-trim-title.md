# Trim title and author

Date: 2026-10-31
Reason: inferred
Sources: https://example.com/library/pull/7

## Changed

- ADDED R3: title and author are trimmed before validation and saving.

## Why

Inferred from the pull request description. Readers pasted values with
leading or trailing spaces. The list then showed titles that looked the same
but were saved as different books.
