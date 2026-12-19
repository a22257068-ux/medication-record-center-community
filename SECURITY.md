# Security and privacy

**Only synthetic or authorized data. No patient records in the repository.**

| Flow | Safeguard and residual risk |
|---|---|
| Import | Local file picker; no filesystem directory scanning or source overwrite; 8 MB limit per file, bounded tables/rows/cells, UTF-8 CSV/TSV/DOCX only. File names may carry identifiers; keep them local. |
| DOCX | Bounded central-directory reading, single-disk and encrypted-entry rejection, path validation, local member verification, 5 MB decompressed XML limit, CRC check, reject entities and unsupported structures. This isn't a comprehensive antivirus or XML/ZIP audit. |
| Display | Data rendered as text with textContent; untrusted input cannot become HTML in implemented UI paths. |
| State | Data held in page memory, no browser DB or telemetry configured, clear/reset controls; OS/browser retention behavior is outside scope. |
| Transport | No external resources; restrictive CSP disallows connect-src; no application network API. Static checks only; runtime network verification remains pending. |
| Export | Explicit CSV or mapping JSON download, formula-prefix escaping, confirmation; source/IDs may appear in user exports. Do not share exports. |
| Medical scope | No drug, route, dosing, administration schedule, prescription or automatic renewal generation. Review task dates and version flags only. |
| Rights | Completely independent app and synthetic index example; no original employer template, institution identifiers, legacy code or inferred formatting rules. |

Avoid real identifiers in bug reports, screenshots, filenames, issues and commits. Report security problems with synthetic minimal reproductions; do not post a clinical record. Verify browser and real Microsoft Word behavior before any wider use. Check version conflicts and date accuracy against the source and authorized clinical records. A document deadline is not a clinical instruction.

## Publication
The private preparation ZIP is not published. The independent community edition uses MIT. Before public release, verify source rights and intended audience, review repository history, and exclude private files. Public preview must explicitly disclose the remaining browser and Word validation gaps.
