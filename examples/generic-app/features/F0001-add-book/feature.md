# Add book

Status: live
Code: src/books/book.ts, src/books/add-book.ts, src/screens/AddBook*

## Overview

A reader records a book they own so it appears in their library.

## Rules

### Validation

- R1. Title is required, 1–120 characters. [2026-10-30-created]
- R2. Author is required, 1–120 characters. [2026-10-30-created]
- R3. Title and author are trimmed before validation and saving. [2026-10-31-trim-title]
- R4. ISBN is optional. When present, no other book has it. [2026-10-30-created]
- R5. ISBN is stored without spaces and hyphens. [2026-11-01-isbn-format]
- R6. After normalization, an ISBN has 10 or 13 characters: digits, with `X` allowed as the last character of an ISBN-10. [2026-11-01-isbn-format]
- R7. Normalization runs before the uniqueness check. [2026-11-01-isbn-format]
- R13. A missing or blank title returns `422 title_required`. [2026-10-30-created]
- R14. A missing or blank author returns `422 author_required`. [2026-10-30-created]
- R15. A duplicate ISBN returns `422 isbn_taken`. The form shows the error under the ISBN field. [2026-10-30-created]
- R16. An ISBN that breaks R6 returns `422 isbn_invalid`. [2026-11-01-isbn-format]

### Saving

- R8. `POST /books` saves the book and returns `201` with the book. [2026-10-30-created]

### Form

- R9. The Add book form starts empty. [2026-10-30-created]
- R10. While the request is in flight, the submit button is disabled and a spinner shows. [2026-10-30-created]
- R11. On success, the form clears and shows "Book added". [2026-10-30-created]
- R12. On a validation error, the form keeps the entered values and shows the field errors. [2026-10-30-created]

## Out of scope

- Editing a book: F0003.
- Deleting a book: F0004.
- Importing from an external source.

## Details

`POST /books` request:

```json
{ "title": "Dune", "author": "Frank Herbert", "isbn": "9780441013593" }
```

Response `201`:

```json
{ "id": 1, "title": "Dune", "author": "Frank Herbert", "isbn": "9780441013593", "created_at": "2026-10-30T12:00:00Z" }
```

## Open questions

None
