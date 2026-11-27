# Normalize, clear and check the ISBN on edit

Date: 2026-11-01
Reason: confirmed
Confirmed by: ana
Sources: BOOK-6

## Changed

- ADDED R5: ISBN is stored without spaces and hyphens.
- ADDED R6: normalization runs before the uniqueness check.
- ADDED R7: clearing the ISBN removes it from the book.
- ADDED R8: an ISBN has 10 or 13 characters after normalization.
- ADDED R21: a wrong-length ISBN returns `422 isbn_invalid`.

## Why

BOOK-6 covered both add and edit. ana asked for the same ISBN checks in both
places. ana also asked that a reader can remove a wrong ISBN.
