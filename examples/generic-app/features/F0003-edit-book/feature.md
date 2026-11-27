# Edit book

Status: live
Code: src/books/edit-book.ts, src/screens/EditBook*

## Overview

A reader corrects a book they already added.

## Rules

### Opening the book

- R9. While the book loads, a skeleton shows. [2026-10-30-created]
- R10. `GET /books/:id` returns `200` with the book, and the form is pre-filled with its values. [2026-10-30-created]
- R15. When the book does not exist, `GET /books/:id` returns `404 book_not_found` and the screen shows "Book not found". [2026-10-30-created]
- R22. The path `/books/:id/edit` opens the edit screen directly. [2026-11-20-direct-edit-link]

### Validation

- R1. Title is required, 1–120 characters. [2026-10-30-created]
- R2. Author is required, 1–120 characters. [2026-10-30-created]
- R3. Title and author are trimmed before validation and saving. [2026-10-31-trim-title]
- R4. ISBN is optional. When present, no other book has it, as in F0001 R4. [2026-10-30-created]
- R5. ISBN is stored without spaces and hyphens. [2026-11-01-isbn-rules]
- R6. Normalization runs before the uniqueness check. [2026-11-01-isbn-rules]
- R7. Clearing the ISBN removes it from the book. [2026-11-01-isbn-rules]
- R8. After normalization, an ISBN has 10 or 13 characters: digits, with `X` allowed as the last character of an ISBN-10. [2026-11-01-isbn-rules]
- R18. A missing or blank title returns `422 title_required`. [2026-10-30-created]
- R19. A missing or blank author returns `422 author_required`. [2026-10-30-created]
- R20. An ISBN used by another book returns `422 isbn_taken`. The form shows the error under the ISBN field. [2026-10-30-created]
- R21. An ISBN that breaks R8 returns `422 isbn_invalid`. [2026-11-01-isbn-rules]

### Saving

- R17. `PATCH /books/:id` saves the changes and returns `200` with the book. [2026-10-30-created]
- R12. While the request is in flight, the save button is disabled and a spinner shows. [2026-10-30-created]
- R13. On success, the reader returns to the list and sees "Book updated". [2026-10-30-created]
- R14. On a validation error, the form keeps the entered values. [2026-10-30-created]
- R16. Cancel returns to the list and saves nothing. [2026-10-30-created]

## Out of scope

- Editing `created_at`.
- Bulk editing.
- Deleting a book: F0004.

## Details

`PATCH /books/:id` request:

```json
{ "title": "Dune", "author": "Frank Herbert", "isbn": "9780441013593" }
```

Send `"isbn": null` to clear the ISBN.

## Open questions

None
