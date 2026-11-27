# Show the delete result

Date: 2026-11-01
Reason: inferred
Sources: features/F0004-delete-book/brief.md

## Changed

- ADDED R4: after success, the book leaves the list and "Book deleted" shows.
- ADDED R6: when the request fails, the book stays in the list and an error shows.

## Why

Inferred from the brief's acceptance ideas. The brief expects the book to
disappear from the list. A failed request must then leave it in place.
