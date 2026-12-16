# FinSys VA Repository Review

**Review date:** 2026-12-16  
**Repository:** `raagassteven6-max/finsys`  
**Reviewed branch:** `main`  
**Product framing:** Finance Virtual Assistant (Finance VA) workflow and reconciliation support  
**Review type:** Static source and UI inspection; no application code changed

## Executive summary

FinSys VA is presented as a browser-based financial operations workspace for finance VAs. Its intended workflow is to import financial records, reconcile invoices against ledger entries, resolve vendor/entity name variations, identify duplicate transactions, calculate totals, investigate unexplained differences, and stage spreadsheet corrections. The interface has a coherent Material Design 3-inspired shell and a useful separation between UI, state, engine functions, file management, and footer/legal behavior.

The current repository, however, is best characterized as a **front-end prototype with demonstration data and simulated engine outputs**, not yet a working financial processing system. The strongest product opportunity is real: a deterministic, explainable toolkit that helps a finance VA inspect and prepare financial work without silently making accounting decisions. The immediate engineering priority should be to replace the hard-coded demonstrations with tested, data-driven workflows while preserving original files and making every result traceable.

Several high-impact gaps are directly visible in source:
- The page links to `css/styles.css`, but the repository contains `css/syles.css` (misspelled). The global stylesheet therefore appears not to load.
- The page loads `data/uploaded-files.js`, but no `data/` directory or that file appears in the default-branch root listing. This creates a missing-script request and leaves seeded file data unavailable.
- The matcher only checks invoice-number equality. Its tolerance, date-window, similarity, and client-filter controls are not used.
- The entity resolver reports 100% confidence for any input; duplicate and discrepancy engines return fixed demo text rather than analyzing records.
- The calculator always sums every ledger row, including a row already marked as a duplicate, and ignores the selected operation, grouping field, and currency.
- The patch editor only stages strings in memory. Its “write” action displays a success message and clears the queue without changing or exporting a workbook.
- The upload modal is a simulation. The separate File Manager accepts browser files but does not parse, persist, or pass them to the engines.
- Several data values are interpolated into `innerHTML` without escaping, creating a DOM-injection risk if imported or user-entered content reaches those paths.

These are not small polish items. They affect the trustworthiness of financial outputs and the truthfulness of the product's action states. The roadmap below places data integrity, honest status reporting, and testable deterministic logic ahead of adding more engines.

## 1. Scope, identity, and methodology

### Repository identity

The connected GitHub repository was resolved by its exact name to:
- Full name: `raagassteven6-max/finsys`
- URL: https://github.com/raagassteven6-max/finsys
- Visibility: public
- Default branch: `main`
- Repository description: `Finance VA Assistant Tools`
- Repository was not archived at review time.

The review was limited to this repository. No other repository was inspected.

### Files inspected

- `index.html`
- `js/state.js`
- `js/engines.js`
- `js/files.js`
- `js/ui.js`
- `js/main.js`
- `js/footer.js`
- `js/tailwind-config.js`
- `css/syles.css`
- `css/files.css`
- `css/footer.css`
- Default-branch root and directory listings for `js/`, `css/`, and `assets/`.

The root listing showed `assets/`, `css/`, `index.html`, and `js/`. No README, test directory, package manifest, or `data/` directory was visible in that listing. The HTML nevertheless references `data/uploaded-files.js`.

### Method

This is a static code review of the repository contents available through GitHub. I traced the page's script loading and UI handlers into the JavaScript implementation, compared controls and product claims with the actual functions, and checked the available state model and file-manager behavior.

No browser session, live deployment, workbook parser, backend, automated test suite, or real financial dataset was available to execute. Findings below distinguish **verified source behavior** from risks or design recommendations. A missing test suite in the inspected repository does not prove that no external tests exist.

## 2. Product overview and intended user journey

FinSys VA's stated audience is a financial analyst or finance virtual assistant handling invoices, ledger exports, vendor records, and spreadsheet corrections.

The intended workflow appears to be:

1. Import financial source files.
2. Review ledger records and reconciliation status in a dashboard.
3. Match invoices to ledger entries.
4. Normalize vendor/customer identities.
5. Detect duplicate invoices or transactions.
6. Calculate totals and grouped metrics.
7. Find combinations of transactions that explain a discrepancy.
8. Stage a correction to a spreadsheet cell.
9. Review audit information and download files.

This is a useful scope for a Finance VA product because it addresses recurring operational work: cross-file checking, exception identification, vendor-name cleanup, arithmetic, and careful correction preparation.

The core product promise should be framed as **decision support and controlled preparation**, not autonomous accounting approval. A finance VA should be able to see why a record matched, why it was flagged, what evidence supports a proposed correction, and what remains for a human reviewer.

## 3. Current architecture and feature inventory

### Front end

`index.html` is a single-page application shell. It uses:
- Tailwind CSS from a CDN.
- Shoelace web components for tabs and dropdown/menu elements.
- Google Fonts.
- Inline event handlers and dynamically generated HTML.
- Pre-rendered tab panels for the dashboard and individual engines.

The visual structure is clear and reasonably modular for a prototype. The engine drawer, tab workspace, dashboard, file manager, and legal modals give the product a recognizable operational layout.

### JavaScript modules

| File | Current responsibility | Review |
|---|---|---|
| `js/state.js` | Hard-coded ledger, invoices, patch queue | Small and readable demo state; no import pipeline or schema validation |
| `js/engines.js` | Dashboard table and engine handlers | Most engine functions are simulations or fixed-output demonstrations |
| `js/files.js` | Browser File objects, selection, download, delete | Real local file selection/download for the current page session; no durable storage or parsing |
| `js/ui.js` | Drawer, tabs, modal behavior | Straightforward UI coordination; dynamic tab label is inserted as HTML |
| `js/main.js` | Initializes the dashboard and file manager | Simple bootstrap; initialization depends on all required DOM nodes and scripts being present |
| `js/footer.js` | Footer navigation and legal modal content | Mostly presentational; privacy text describes behavior not implemented by this front end |
| `js/tailwind-config.js` | Theme configuration | Visual configuration only |

### Engine-by-engine implementation status

| Engine | UI promise | Actual implementation in `js/engines.js` | Status |
|---|---|---|---|
| Reconciliation Matcher | Exact, tolerance, date-window, fuzzy matching | Filters ledger rows if any invoice has the same invoice number | Demo only |
| Entity Resolver | Canonical entity resolution and disambiguation | Echoes the query and always reports 100% confidence | Simulated |
| Duplicate Inspector | Duplicate clustering and safe discard suggestions | Always reports one fixed invoice number as duplicated | Simulated |
| Calculator | Sum, count, average, group-by, currency | Always sums all ledger `amount_minor` values | Partial demo |
| Discrepancy Solver | Find subsets that explain a target gap | Always reports two fixed combinations matching a fixed amount | Simulated |
| Excel Patch Editor | Stage and safely write cell corrections | Stores entered strings in an in-memory queue; “apply” only displays success and clears it | Not implemented as file editing |
| File Manager | Upload, select, download, delete | Holds File objects in page memory and can download originals; demo rows can export a CSV manifest | Partial local UI |

## 4. Findings

Severity meanings:
- **Critical:** can produce a materially false financial result, falsely report a financial action as completed, or expose a serious integrity/security risk.
- **High:** core workflow is not implemented as represented, or can materially mislead the user.
- **Medium:** reliability, usability, maintainability, or control weakness that should be addressed before production.
- **Low:** smaller polish or documentation improvement.

### F-01 | Critical | Engine outputs are demonstrations, not data-driven financial results

**Evidence**
- `js/engines.js::runEntityResolver()` writes the entered query (or “ALL”) and a fixed “100% Confidence” result. It does not inspect a vendor/entity corpus or calculate a score.
- `runDuplicateScan()` always emits the same `INV-2026-001` duplicate message.
- `runGapFinderEngine()` always emits “2 Candidate Combinations” for a fixed $1,250.00 gap.
- `runAllQuickChecks()` displays a fixed diagnostic alert.
- `runMatchEngine()` only counts ledger records whose invoice number exists in the invoice array.

**Impact**
The UI can make users believe a check has been performed when the code has not analyzed the relevant records. In a finance workflow, a false positive or false assurance can lead to missed exceptions, incorrect reconciliations, or misplaced confidence.

**Recommendation**
Do not label these functions as completed analyses until implemented. During development, visibly mark them as “Demo output” or “Not yet connected.” Replace each with a pure function that accepts normalized input records and returns structured results, evidence, warnings, and run metadata.

### F-02 | Critical | Patch action claims success without writing a file

**Evidence**
- `addPatchProposal()` pushes raw form values into `SYSTEM_STATE.patchQueue`.
- `executeApplyPatch()` only replaces the output area with “Patched File Written Safely.” and empties the queue.
- There is no workbook parser/writer, file association, cell validation, before/after comparison, generated download, or persistence in the function.

**Impact**
The success message is factually inaccurate. A user could believe an accounting workbook has been corrected when no file has been changed or produced. Clearing the queue also discards the only in-memory representation of the proposed changes.

**Recommendation**
Until a real workbook writer exists, rename the action to “Mark proposal reviewed” or disable it. The eventual implementation should create a new output workbook, never overwrite the source by default, validate sheet and cell references, preserve formulas/styles where possible, verify each old value before applying, generate a change manifest, and offer a downloadable patched copy. Require explicit human confirmation before export.

### F-03 | Critical | Financial totals include duplicate-flagged rows

**Evidence**
- `js/state.js` seeds two ledger rows for `INV-2026-001` with identical amount/date/client; one is marked `reconciled`, the other `duplicate_flagged`.
- `runCalculatorEngine()` reduces every row in `SYSTEM_STATE.ledger` without filtering by status or deduplicating.
- The operation selector, group-by field, and currency field in `index.html` are not read by the function.

**Impact**
The sample total counts the duplicate row. More generally, summing a mixed ledger without an explicit inclusion policy can overstate totals. The displayed operation can say “count” or “average” while the result still shows a sum.

**Recommendation**
Define explicit inclusion states and calculation scope. Default to showing separate totals by status rather than silently excluding or including exceptions. Implement sum/count/average/group-by from validated parameters, label the currency, and disclose whether duplicate-flagged, voided, pending, or reversed rows are included. Add reconciliation invariants and tests for duplicate scenarios.

### F-04 | High | Matcher ignores its advertised matching controls

**Evidence**
- `index.html` exposes tolerance, date-window, similarity-threshold, and client-filter inputs.
- `runMatchEngine()` reads none of those fields. It compares only `invoice_number` equality using `SYSTEM_STATE.invoices.some(...)`.
- It does not compare amount, date, vendor/client identity, currency, or one-to-one consumption of records.

**Impact**
The interface promises multi-tier matching but returns only an invoice-number existence count. Repeated invoice numbers can all appear matched against the same invoice record. Amount or currency mismatches are not surfaced.

**Recommendation**
Implement staged matching with explainable tiers:
1. Exact composite match (normalized invoice number, party, currency, amount, date constraints).
2. Configurable tolerance match with explicit difference.
3. Candidate/fuzzy match for review only, never automatic confirmation.

Use one-to-one matching constraints or explicitly support split/merged invoices. Return unmatched records on both sides, ambiguity groups, match evidence, confidence rationale, and rule version. Treat fuzzy scores as candidate ranking, not proof.

### F-05 | High | User-controlled values are inserted into HTML without consistent escaping

**Evidence**
- `renderOverviewTable()` interpolates ledger fields such as `record_id`, `sheet_name`, `invoice_number`, and `client` directly into `innerHTML`.
- `runEntityResolver()` interpolates the query value directly into `innerHTML`.
- `updatePatchView()` interpolates sheet, cell, old value, new value, and reason-derived data into HTML.
- `ui.js::openEngineTab()` interpolates `engineName` and SVG markup into `newTab.innerHTML`.
- `files.js` demonstrates a safer pattern with its `esc()` helper for file names and metadata.

**Impact**
If a value from an uploaded financial file or a user field contains HTML/script-capable markup, it may be interpreted by the browser. This creates a DOM-based injection risk, especially once real imported records are connected.

**Recommendation**
Prefer DOM APIs and `textContent` for all data values. If templating is retained, apply a single well-tested escaping function to every untrusted text field and never treat uploaded SVG/HTML as trusted markup. Add adversarial tests with strings containing angle brackets, quotes, event-handler text, and script-like payloads.

### F-06 | High | Import modal is not connected to file upload or parsing

**Evidence**
- The import modal's drop-zone calls `simulateFileUpload()` on click.
- `simulateFileUpload()` displays a fixed message claiming that `ledger.xlsx` with 4,280 rows was parsed and converted to cents.
- It does not open a file picker, read a File object, parse rows, validate schema, or update `SYSTEM_STATE`.
- The separate File Manager has its own file input and accepts only `.xlsx,.csv,.json,.pdf`.

**Impact**
The primary “Import Data” call to action is misleading. Files uploaded in the File Manager are not fed into the engines, so the central workflow is disconnected.

**Recommendation**
Build a single import pipeline shared by the modal and File Manager. Start with CSV and XLSX, show a preview, let the user map columns, validate required fields, normalize dates/currency/amounts, and report rejected rows with reasons. Keep source file and row provenance attached to each normalized record. PDF extraction should be a separate, confidence-aware workflow rather than silently treated as structured data.

### F-07 | High | File Manager is session-only and does not provide durable records

**Evidence**
- `FILES_STATE` is a JavaScript object with an in-memory `items` array and `Set`.
- `addFiles()` stores File objects in the current page memory.
- `deleteFile()` removes an item from that array only.
- No database, IndexedDB, server API, or durable persistence layer is present in the inspected files.
- `downloadFiles()` downloads originals when File objects exist; demo rows without file content export only a CSV manifest.

**Impact**
Refresh/navigation or closing the page can lose the file list and associated metadata. The user cannot rely on the File Manager as a persistent case workspace.

**Recommendation**
Choose and document the storage model deliberately. For a privacy-first local-first prototype, IndexedDB can persist file blobs and metadata on the user's device, with explicit clear/export controls. For team workflows, use authenticated server storage with tenant isolation, encryption, access control, retention policies, and audit events. Do not claim either model until implemented.

### F-08 | High | Privacy and audit statements exceed the implementation

**Evidence**
- `js/footer.js` says audit logs record engine runs and patches and that users may request removal through the File Manager or owner.
- `index.html` shows fixed “Runs Logged 48” and “Pending Patches 2” metrics and a static audit modal with hard-coded sample run names/times.
- No persistent audit-log implementation or data-removal workflow is present in the inspected JavaScript modules.
- No authentication, user identity management, server-side access control, or encryption implementation is visible in the inspected repository files.

**Impact**
The privacy notice and audit presentation may create an inaccurate impression of data governance and traceability. Financial data is sensitive; users need precise statements about where data goes and how it is deleted.

**Recommendation**
Make privacy copy reflect the actual storage and processing behavior. Implement an append-only audit event model recording actor, timestamp, source file hash, operation, rule/config version, affected record IDs, before/after values, and result. Provide a tested deletion/export workflow. If the app remains entirely local, say so only after verifying all dependencies and browser storage behavior.

### F-09 | High | Currency and monetary representation are underspecified

**Evidence**
- State stores integer minor units, which is a good foundation.
- UI hardcodes dollar symbols and USD examples.
- Calculator exposes a currency text field but ignores it.
- The data model uses `amount_minor` and `total_minor` without a currency code or currency exponent.
- No conversion-rate, decimal-scale, or mixed-currency guard is visible.

**Impact**
Integer cents is appropriate for two-decimal currencies, but not every currency uses two minor-unit digits. Summing values from different currencies is invalid without conversion rules. A free-text currency label does not make the calculation currency-aware.

**Recommendation**
Represent money as an amount in integer minor units plus ISO 4217 currency code and currency exponent/metadata. Never aggregate across currencies by default. Keep FX conversion separate, with rate source, timestamp, rate type, and rounding policy recorded. Validate input precision and reject ambiguous formats.

### F-10 | Medium | Stylesheet path mismatch likely breaks project styling

**Evidence**
- `index.html` references `css/styles.css`.
- The inspected `css/` directory contains `syles.css`, not `styles.css`.

**Impact**
The global styles in `syles.css` are not loaded through the referenced path. Some Tailwind classes may still render, but custom scrollbar, transition, and Shoelace tab styling will be missing.

**Recommendation**
Correct the filename or the HTML reference and add a smoke test that checks every local asset/script/style reference returns successfully.

### F-11 | Medium | Referenced seed-data script is absent from the visible repository tree

**Evidence**
- `index.html` loads `data/uploaded-files.js`.
- The default-branch root listing contains `assets/`, `css/`, `index.html`, and `js/`; no `data/` directory is listed.
- `js/files.js` gracefully falls back to an empty list when `window.UPLOADED_FILES` is absent, but the browser still attempts to load the missing script.

**Impact**
The app may emit a 404 and any intended demo file records are unavailable. It also indicates that the repository's file inventory and page dependencies are out of sync.

**Recommendation**
Either add the intended seed file or remove the script reference. Add a dependency/reference check to CI.

### F-12 | Medium | Script initialization and error handling are brittle

**Evidence**
- `js/main.js` assigns `window.onload` directly and calls all initializers without checking for missing DOM elements or reporting failures.
- `js/files.js::initFileManager()` assumes the upload button, file input, download button, select-all checkbox, and table body all exist.
- Most engine functions assume expected state and DOM elements are present.

**Impact**
A single missing element or script failure can prevent initialization or cause runtime errors without a user-friendly recovery path. Direct assignment to `window.onload` can overwrite another load handler added by a dependency or future module.

**Recommendation**
Use `DOMContentLoaded` with explicit initialization functions and guarded module boundaries. Validate required DOM elements at startup, report missing dependencies clearly, and avoid silent partial initialization.

### F-13 | Medium | No visible automated test or build setup

**Evidence**
The inspected root listing did not show a package manifest, test directory, CI workflow, or project README. No automated tests were visible in the inspected tree.

**Impact**
Financial calculations and matching rules can regress without detection. The repository currently offers no visible reproducible verification path for contributors.

**Recommendation**
Add a minimal test harness for pure engine functions. Establish fixtures for duplicate invoices, partial payments, split transactions, date boundaries, currency mismatches, invalid input, negative/credit values, and ambiguous entity matches. Add CI checks for syntax, tests, asset references, and formatting.

### F-14 | Medium | UX status and sample metrics look live but are hard-coded

**Evidence**
- Header says “Engine Active.”
- Dashboard shows fixed reconciled amount, match rate, discrepancy gap, duplicate savings, and unresolved-party counts.
- Sidebar shows fixed run/patch counts and green audit status.
- These values are not calculated by the inspected state or engine functions.

**Impact**
Users may confuse illustrative values with actual imported data. This weakens trust even before engine accuracy is addressed.

**Recommendation**
Use an explicit “Sample workspace” state when demo data is loaded. In production, derive metrics from the active dataset and display the reporting period, currency, record count, last successful run, and stale/error status. Never display a success indicator merely because the page loaded.

### F-15 | Medium | Accessibility and keyboard interaction need a pass

**Evidence**
- Most controls are native buttons and inputs, which is a positive baseline.
- The custom drawer and modals rely on CSS class toggles; no focus trap, focus restoration, or drawer dialog semantics are visible in the inspected code.
- The modal close behavior handles Escape only for the legal modal.
- Several interactive controls are driven by inline handlers.

**Impact**
Keyboard and assistive-technology users may lose context when drawers/tabs/modals open. Inline event handlers also make behavior harder to test and maintain.

**Recommendation**
Add focus management, clear accessible names, consistent Escape handling, focus restoration, visible focus indicators, and keyboard tests for drawer/tab/modal workflows. Move inline handlers toward event listeners as modules are refactored.

## 5. Strengths worth preserving

1. **Deterministic-first direction.** A financial workflow benefits from transparent rules and reproducible outputs. The product's emphasis on integer minor-unit arithmetic is sound, provided currency precision is modeled correctly.
2. **Separation of concerns.** The split between state, engine logic, file management, UI shell, and footer is a useful starting point.
3. **Human-review posture in legal copy.** The disclaimer correctly says matches and discrepancy results should be reviewed before action. The implementation should make that principle real.
4. **Patch queue concept.** Staging proposed changes before applying them is safer than editing source workbooks immediately. Keep the queue, but connect it to actual file operations and verification.
5. **File Manager safety helpers.** `files.js` includes a basic HTML-escaping helper and downloads original File objects rather than rewriting them. This is a useful pattern to extend.
6. **Readable UI organization.** The dashboard, engine navigation, and distinct work panels give the eventual system a comprehensible workflow.
7. **Small initial state model.** The seed records are simple enough to become focused unit-test fixtures once the demo-only functions are replaced.

## 6. Recommended target architecture

A practical next architecture can remain lightweight while separating financial rules from browser rendering.

### A. Import and normalization layer

- File adapters: CSV, XLSX, JSON initially; PDF as a later extraction workflow.
- Schema/column mapping and preview.
- Normalized records with immutable source provenance: file ID/hash, sheet, row, original values.
- Strict date, amount, currency, and identifier validation.
- Rejected-row report; never silently discard malformed data.

### B. Domain model

Use explicit entities:
- `SourceFile`
- `LedgerEntry`
- `Invoice`
- `Party` / canonical vendor or customer
- `MatchCandidate` and `MatchDecision`
- `DuplicateCandidate`
- `DiscrepancyCase`
- `PatchProposal`
- `AuditEvent`

Money should be `{ minorUnits, currencyCode, exponent }`, not a bare integer with an implied dollar/cents unit.

### C. Pure deterministic engines

Each engine should accept typed normalized inputs and configuration and return structured results. It should not directly read DOM elements or write HTML.

Example result contract:
- run ID and engine/rule version
- input record IDs and source references
- parameters used
- matched/flagged/unmatched outputs
- evidence and arithmetic explanation
- warnings and validation errors
- duration and completion status

### D. Review and action layer

- Candidate results are not silently promoted to confirmed matches.
- Human approval is required for ambiguous matches and patch proposals.
- Patch execution verifies old values and writes a new file.
- A before/after diff and audit record accompany every export.
- Original source files remain immutable.

### E. Workspace and storage

Choose local-first or multi-user server storage intentionally. Do not mix claims from both. Persist a workspace manifest linking files, normalized records, engine runs, and review decisions.

## 7. Prioritized implementation roadmap

### Phase 0 | Trust and prototype correctness

1. Fix `css/styles.css` path mismatch.
2. Resolve missing `data/uploaded-files.js` reference.
3. Label all fixed sample values and simulated engine results as demo content.
4. Disable or rename the fake patch “write” action.
5. Correct calculator behavior or clearly mark unsupported operation choices disabled.
6. Remove the misleading “100% Confidence” and fixed “Engine Active” claims.

**Exit criteria:** no false claim that a file was parsed, a patch was written, or a live audit occurred.

### Phase 1 | Data foundation

1. Implement shared import pipeline for CSV and XLSX.
2. Add column mapping, validation preview, and row-level error report.
3. Normalize money, currency, dates, invoice numbers, and party names.
4. Preserve original source references and raw values.
5. Add a workspace dataset selector and explicit sample-data mode.

**Exit criteria:** a user can import a file, inspect normalized rows, and trace every row to its source.

### Phase 2 | Core reconciliation engines

1. Implement exact matching with composite keys.
2. Add amount/date tolerance matching with explicit evidence.
3. Add one-to-one, split, and partial-payment handling.
4. Implement duplicate candidate detection using configurable composite rules.
5. Implement entity resolution with normalization, aliases, and explainable candidate scores.
6. Implement calculator operations and currency-safe aggregation.
7. Implement bounded discrepancy search with input limits and transparent candidate explanations.

**Exit criteria:** engine outputs are pure, deterministic, explainable, and covered by unit tests.

### Phase 3 | Safe correction and audit

1. Add workbook export using a proven XLSX library.
2. Validate sheet/cell references and expected old values.
3. Generate patched copies, not destructive overwrites.
4. Provide change diff and downloadable audit manifest.
5. Persist audit events and review decisions.

**Exit criteria:** every correction is reversible, traceable, and verifiably present in the exported file.

### Phase 4 | Production readiness

1. Implement selected local-first or authenticated multi-user storage model.
2. Add privacy, retention, deletion, and access-control controls.
3. Add automated CI, dependency pinning, error monitoring, and recovery behavior.
4. Complete accessibility and responsive workflow testing.
5. Document supported file formats, limits, matching policies, and known limitations.

**Exit criteria:** documented operating model, repeatable test suite, and no unsupported security/privacy claims.

## 8. Quick wins

| Priority | Change | Why it matters |
|---|---|---|
| P0 | Mark dashboard numbers and engine outputs as sample/demo | Prevents demo values being mistaken for live financial findings |
| P0 | Remove “Patched File Written Safely” until a file is actually written | Prevents false action confirmation |
| P0 | Fix stylesheet filename/reference | Restores intended styling |
| P0 | Remove or satisfy missing seed-script reference | Eliminates avoidable 404 and inconsistent startup |
| P1 | Add HTML escaping/DOM text insertion to engine renderers | Protects imported financial data from markup injection |
| P1 | Filter calculator inputs and implement selected operation | Corrects visible mismatch between control and result |
| P1 | Connect File Manager uploads to one shared dataset/import flow | Makes uploaded files useful to the engines |
| P1 | Add a README with setup, supported formats, data flow, and demo limitations | Gives contributors a reliable starting point |

## 9. Testing plan

### Unit tests for money and normalization
- Zero, negative, very large, and invalid amounts.
- Thousands separators, decimal separators, parentheses for negatives.
- Currency exponents including zero-, two-, and three-decimal currencies.
- Mixed-currency aggregation rejection.
- Date parsing across locale formats and timezone boundaries.

### Matcher tests
- Exact match.
- Same invoice number but different vendor.
- Same invoice number but different amount/currency.
- Date just inside/outside configured window.
- Tolerance just inside/outside boundary.
- Duplicate candidate on either side.
- One-to-one assignment, partial payments, and split invoice cases.
- Unmatched invoice and unmatched ledger entry reporting.

### Duplicate/entity tests
- Repeated invoice number with different vendors.
- Same vendor and amount with different invoice IDs.
- Normalized punctuation, legal suffixes, abbreviations, and whitespace.
- Similar names that must remain distinct.
- Empty and ambiguous queries.
- Candidate score explanation and human-confirmation requirement.

### Discrepancy tests
- Exact single-item and multi-item solutions.
- No solution.
- Multiple solutions.
- Negative credits/refunds.
- Repeated values and maximum-item limits.
- Large input limits and timeout/cancellation behavior.

### Patch/export tests
- Valid and invalid sheet/cell references.
- Old-value mismatch (stale proposal).
- Formula cells and formatting preservation.
- Multiple patches to same cell.
- Exported file opens and contains expected values.
- Source file remains byte-for-byte unchanged.
- Audit manifest matches the actual workbook diff.

### Security and UI tests
- HTML/script-like strings in vendor names, invoice numbers, sheet names, and patch reasons.
- Oversized files and unsupported file types.
- Empty/corrupt workbooks.
- Refresh behavior and persistence expectations.
- Keyboard navigation and focus restoration for drawer, tabs, and modals.
- Missing asset/script smoke test.

## 10. Open questions and explicit limitations

These are not asserted as defects without more evidence:
- Whether a backend, private deployment configuration, or additional untracked modules exist outside the inspected repository snapshot.
- Whether the deployed app has authentication, server-side storage, or additional safeguards not present in these repository files.
- Whether PDF/XLSX parsing is planned in another branch or external service. No such implementation was visible on `main`.
- Whether the current fixed data is intended solely as a visual demo. The source behavior is demonstrative, but product intent should be confirmed during implementation.
- Runtime compatibility and actual browser behavior were not tested in a live browser.
- No automated tests were run because no visible test/build setup was present in the inspected tree.

## 11. Overall assessment

FinSys VA has a coherent product direction: a deterministic financial operations workbench that can help VAs reconcile, investigate, and prepare corrections with less spreadsheet drudgery. The interface and module boundaries provide a reasonable prototype foundation.

The main risk is the gap between the product language and the implementation. Several controls imply sophisticated matching, confidence scoring, audit logging, parsing, and workbook patching, while the current JavaScript returns fixed demonstrations or in-memory UI state. For financial software, that gap must be closed before expanding the feature list.

**Recommended next move:** build the shared import/normalization layer and pure, tested money/matching primitives first. Then connect the dashboard and engines to real normalized records. Only after that should discrepancy solving, patch export, persistence, and audit controls be promoted as operational capabilities.

---

**Analysis: GPT-6**
