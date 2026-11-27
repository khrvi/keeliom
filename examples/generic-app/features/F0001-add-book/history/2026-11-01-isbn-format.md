# Normalize and check the ISBN

Date: 2026-11-01
Reason: confirmed
Confirmed by: ana
Sources: BOOK-6

## Changed

- ADDED R5: ISBN is stored without spaces and hyphens.
- ADDED R6: an ISBN has 10 or 13 characters after normalization.
- ADDED R7: normalization runs before the uniqueness check.
- ADDED R16: a wrong-length ISBN returns `422 isbn_invalid`.

## Why

The same ISBN typed with and without hyphens was saved twice. ana asked to
normalize it first and to reject values that cannot be an ISBN.
