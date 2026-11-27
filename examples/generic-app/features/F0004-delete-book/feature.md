# Delete book

Status: live
Code: src/books/delete-book.ts, src/screens/DeleteBookDialog.tsx

## Overview

A reader removes a book they no longer own. The request came in as
`brief.md`.

## Rules

### Confirming

- R1. Delete opens a confirmation with Cancel and Delete buttons. [2026-10-30-created]
- R7. Cancel closes the confirmation and keeps the book. [2026-10-30-created]
- R2. While the request is in flight, the Delete button is disabled and a spinner shows. [2026-10-30-created]

### Deleting

- R3. `DELETE /books/:id` deletes the book and returns `204` with no body. [2026-10-30-created]
- R4. After success, the book leaves the list and "Book deleted" shows. [2026-11-01-success-and-failure]
- R5. When the book does not exist, `DELETE /books/:id` returns `404 book_not_found` and "Book not found" shows. [2026-10-30-created]
- R6. When the request fails, the book stays in the list and an error shows. [2026-11-01-success-and-failure]

## Out of scope

- Bulk delete.
- Undo, or restoring a deleted book.

## Open questions

None
