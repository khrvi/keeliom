# Name the list error

Date: 2026-11-01
Reason: inferred
Sources: BOOK-8, code:src/books/list-books.ts@4f2a9c1

## Changed

- CHANGED R7: a failed load returned a bare `500`; now it returns `503 books_unavailable`.

## Why

Inferred from BOOK-8 and the commit. The screen could not tell a failed load
from a server bug. A named code lets it offer Retry.
