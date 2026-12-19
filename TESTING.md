# Verification record — v0.1.0

## Executed

- Node test runner: 11 passing suites / tests (date normalization and cross-year, leap-day, invalid range, CSV parsing, customizable mapping/profiles, inclusive cutoff/exact-day, unknown date, possible duplicates, overlap and distinct sources, formula escaping, real synthetic DOCX bounded ZIP extraction, complete synthetic DOCX through XML test adapter and rejection cases).
- Single HTML build: application JavaScript syntax passes; no duplicate IDs, all literal ID references present, no external asset tags; no application network API or persistent storage pattern found.
- Synthetic fixture: new XML document with simple index columns; no institution heading or clinical administration form. ZIP extraction and CRC verified.
- Original private project not modified or read to generate this independent edition.

## Not executed

A native Chromium binary is absent from this execution environment. The browser UI, native DOMParser behavior, actual download gestures, and runtime network observation are not verified. The synthetic DOCX XML and ingestion were tested with a Python XML adapter, not Microsoft Word. No claims are made about clinical suitability or handling of real facility files.

## Before publication / browser QA checklist

- Open generated HTML on desktop and mobile-width screens. Verify the demo, mapping confirmation, batch mapping, filters and clear, using synthetic data.
- Select synthetic-review.docx and synthetic-review.csv in local browser; verify dates and 4 rows each, including the ambiguous 1/6 row.
- Verify invalid files produce explicit errors and do not silently enter the queue.
- Download an example queue and check its escaped content. Export/import a profile using reordered headers.
- Watch browser network panel while loading files and exporting: no external HTTP(S) requests initiated by app.
- Open original, independently generated DOCX in Microsoft Word; verify its simple index structure and file integrity.
- Do not use real residents or institution template when testing. No clinical application authorization.
