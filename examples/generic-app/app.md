# Book Library

Keeliom: 1.0
Language: English

## Overview

A small personal library. A reader adds the books they own, sees them in a
list, edits them and deletes them.

Not in this app: borrowing or lending, user accounts, external book search,
reading progress.

## Glossary

| Term | Meaning |
|---|---|
| Reader | The one person who uses the library. |
| Book | A single title owned by the reader. |
| ISBN | Optional identifier of a book. |

## Invariants

- A book always has a title and an author.
- When a book has an ISBN, no other book has the same ISBN.
- Any reader may edit or delete any book. There are no accounts.

## Conventions

- A single resource is a JSON object. A collection is a JSON array.
- An error body is `{ "error": "<code>" }` with the status from the feature rule.
- Field names are snake_case.

## Stack

- Language: TypeScript
- Database: SQLite

## Data model

| Entity | Owner | Key fields |
|---|---|---|
| Book | F0001 | id, title, author, isbn, created_at |
