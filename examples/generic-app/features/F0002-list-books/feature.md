# List books

Status: live
Code: src/books/list-books.ts, src/screens/BookList*

## Overview

A reader sees the books they own after adding them.

## Rules

### The list

- R1. `GET /books` returns `200` with every book. [2026-10-30-created]
- R2. Books are sorted by `created_at`, newest first. [2026-10-30-created]
- R3. Every row shows the title and the author. [2026-10-30-created]
- R4. A row shows the ISBN only when the book has one. [2026-10-30-created]

### States

- R5. With no books, the list shows "No books yet". [2026-10-30-created]
- R6. While the list loads, skeleton rows show. [2026-10-30-created]
- R7. When `GET /books` fails with `503 books_unavailable`, the list shows an error and a Retry button. [2026-11-01-error-status]

## Out of scope

- Adding a book: F0001.
- Editing a book: F0003.
- Deleting a book: F0004.
- Search, filters and sorting options.

## Details

`GET /books` response `200`:

```json
[{ "id": 1, "title": "Dune", "author": "Frank Herbert", "isbn": "9780441013593", "created_at": "2026-10-30T12:00:00Z" }]
```

## Open questions

- Q1. Should the list paginate past 500 books? Recommendation: not until a reader reports a slow list. Owner: ana.
