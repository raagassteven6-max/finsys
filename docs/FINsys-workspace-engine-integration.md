# FinSys engine workspace integration audit

**Date:** 2026-12-17  
**Repository:** `raagassteven6-max/finsys`  
**Branch:** `main`

## Shared execution path

When a structured workspace table is available, the original engine buttons now call the same workspace adapter used by the Universal Workspace panel. Results are mirrored into the original engine result region, so the familiar controls remain usable without running a separate legacy data path. The workspace Run and CSV export controls remain available and use that same engine calculation. When no dynamic table is selected, the legacy invoice/ledger path remains available for legacy imports.

The adapters read `record.values` for mapped fields and retain `raw_values` and `source` provenance. They do not rewrite imported records.

## Engine-by-engine scope

| Engine | Workspace behavior | Boundaries |
|---|---|---|
| Multi-Tier Reconciliation Matcher | Selects two different tables; explicit key, amount, date and currency mappings; normalized exact keys; unique-key checks; one-to-one comparison consumption; tolerance/date checks; provenance in results. The original party filter is now mapped to a party/entity field. | The UI no longer claims fuzzy matching or a multi-tier fuzzy pass. This is deterministic exact-key reconciliation. |
| Entity Resolver | Searches the selected mapped entity field using the original query control; returns record IDs and source rows. | Literal substring search only. No fuzzy identity scoring or alias adjudication. |
| Duplicate Inspector | Groups normalized exact keys, optionally composite; reports group IDs and source provenance; leaves source records untouched. | Near-duplicate similarity scoring and automatic keep/delete are not implemented. The inactive similarity threshold control was removed. |
| Penny-Precision Calculator | Uses mapped amount and optional group/currency fields; honors original sum/count/average and currency controls. | Workspace values remain in source units. No implicit minor-unit scaling or FX conversion. |
| Discrepancy Subset Solver | Uses the mapped amount field and original target, tolerance, maximum-item and maximum-solution settings. Bounded to at most 100 candidate records and 8 items per candidate. | Positive values only; subset candidates are investigative suggestions, not accounting adjustments. |
| Safe Excel Patch Queue / Workbook editor | Separate XLSX/XLS workflow using `WorkbookProcessor`; validates workbook structure, stages edits in memory, and can export a separate corrected XLSX copy. | It is intentionally workbook-specific rather than a generic dynamic-table engine. Original upload is not overwritten. PDF extraction is out of scope. |
| Dashboard diagnostic | Reports loaded record counts only. | Not an audit engine and does not produce an audit trail or fabricate diagnostic success. |

## Regression coverage added

Browser tests exercise the original calculator, matcher, duplicate, resolver and discrepancy buttons against imported workspace tables, including mapping, tolerance, source provenance and unchanged raw values. Existing tests continue to cover one-to-one reconciliation, ambiguous keys, composite duplicate keys, empty workspace behavior, and CSV/XLSX import/workbook behavior.

## Verification status

The GitHub Actions browser-test, verify-and-deploy, and Pages workflows are being run against the latest commit. Final completion requires all jobs to conclude successfully and the live GitHub Pages response to be checked against that commit. A green earlier commit is not treated as verification of a later source revision.
