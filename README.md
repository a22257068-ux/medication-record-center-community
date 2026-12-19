# Medication Record Center
**A local-first document deadline review workspace for long-term care.**  
繁體中文｜開發預覽 v0.1.0

This independently authored community edition helps people review dates and identify ambiguous document records using their own authorized table format. It derives its goals from the maintainer's nursing workflow, but it contains no original employer document, institution-specific layout logic, provider mappings, or patient data.

**It is a document organization aid, not a medication administration record, prescribing tool, or clinically validated system.** It never authorizes renewal, provides dosing schedules, or modifies source sheets. Use synthetic or appropriately authorized data only.

## Quick start

1. Download or open `index.html` locally. No backend, build, or external asset is required.
2. Try **載入虛構示範**, review the suggested mapping, check the confirmation and import the table.
3. Or choose UTF-8 CSV, TSV, or compatible DOCX (see independently created examples).
4. Map record ID, source/group, start and end date; optionally map review date and document reference. Review all relevant table rows outside the preview. Export or load a reusable header mapping if wanted.
5. Set the reference date and deadline. Read overdue, due, unknown and overlapping dates. A possible duplicate means mapped fields match, **not** that medication orders or raw source files are identical. Review every flag manually.
6. Export the current review queue as CSV if permitted.

The app accepts only straightforward rectangular top-level Word tables. Merged cells, nested tables, tracked changes, embedded objects, ambiguous dates without year, or validation failures are rejected or marked for review rather than silently skipped. This is not a universal Word parser. The sample DOCX is a simple independently designed six-column **document index**, not a clinical sheet.

## 日期規則

- 西元完整日期，例如 2026-12-22；民國須明確標示，例如民國 115/12/22。
- 查詢截止日包含當日。可以選「僅列指定截止日」，但疑義仍需人工處理。
- 紀錄來源與代碼相同時檢查日期重疊；相同映射欄位標示「可能重複」，不刪除、不自選最新版，也不自動續期。
- 同一天可能是文件到期／需複核日，不能就此推斷醫囑停止、調整或續用。

## Data handling

All application code is in the local HTML file. There are no configured external services or external assets, and a restrictive Content Security Policy disallows network connections. Rows and mapping state exist only in the page's memory; refresh clears them. Downloads are explicit. A reusable mapping contains column headings and positions; avoid headings with confidential information. Invalid files are reported. The application has not completed independent browser security or clinical validation. See SECURITY.md.

## Developer setup

- `python3 scripts/build.py` rebuilds the single-file HTML from independent source.
- `python3 scripts/make_examples.py` recreates synthetic CSV and simple DOCX.
- `node --test tests/core.test.cjs` verifies pure JS, date boundaries, CSV, mapping and bounded DOCX ZIP extraction.
- `node --test tests/word-adapter.test.cjs` uses Python's standard-library XML parser via a test adapter to verify synthetic DOCX table mapping and rejection of unsupported structure. This does not substitute for the native browser DOM.
- `node --test tests/*.test.cjs` runs both suites in a shell with glob expansion. Node 24 and Python 3.12 were used during preparation; other versions are not verified.
- Browser smoke and Microsoft Word visual checks remain release tasks; see TESTING.md.

## Maintainer and roadmap

This project was prepared for a nurse-maintainer with practical long-term-care documentation experience. The community edition is new. It does not yet claim public usage, download counts, institutional approval, or clinical readiness.

Future work: independently designed test cases for additional table layouts, native browser end-to-end tests, accessible keyboard interaction, and safe review-workflow improvements. Report issues with synthetic reproductions only.

## License

This independently authored community edition uses the MIT License. No license is granted for any institution-owned template, document, or the separate private operational tool. See [LICENSE](LICENSE). 
