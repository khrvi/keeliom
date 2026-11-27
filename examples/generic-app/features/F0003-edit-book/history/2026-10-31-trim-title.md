# Trim title and author on edit

Date: 2026-10-31
Reason: inferred
Sources: https://example.com/library/pull/7

## Changed

- ADDED R3: title and author are trimmed before validation and saving.

## Why

Inferred from the pull request that added F0001 R3. It changed both the add
and the edit paths, so an edited book is stored the same way as a new one.
