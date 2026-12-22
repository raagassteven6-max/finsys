# FinSys Universal Data Workspace and Import Guide

## Purpose

FinSys accepts structured financial and operational data from different industries. The importer is schema-driven: it does not require every dataset to be an invoice or ledger. CSV, TSV, TXT, JSON record arrays, JSONL, XML, XLSX and XLS are parsed into one or more tables. PDF files can be retained in the file manager, but PDF table extraction is not yet implemented.

## Import workflow

1. Upload a supported file in Files.
2. FinSys detects worksheet/table boundaries and profiles headers and sample values.
3. Review the suggested industry profile, field names, data types and semantic concepts.
4. Edit mappings. Unrecognized fields remain custom fields and are preserved.
5. Inspect validation findings, then explicitly import accepted records.
6. Reuse a mapping profile for matching headers in this browser; profiles are stored locally.

The default mode is **Any dataset · dynamic schema**. Ledger and invoice modes remain available as legacy adapters for existing finance workflows.

## Universal data model

A workspace can contain multiple dynamic tables alongside legacy invoice and ledger collections. Each table has a versioned schema and records. Field metadata includes stable field ID, source header, internal field name, display label, inferred or user-selected type, semantic concept or custom concept, nullable/required/unique settings, samples, distinct count, non-null count and inference confidence.

Supported field types include string, identifier, integer, decimal, boolean, date, datetime, percentage, currency, email, phone, JSON and array. Inference is advisory. Original values are not silently coerced.

Records retain original raw_values and source provenance: filename, file size, SHA-256 when Web Crypto is available, worksheet/table name, physical source row and import timestamp. Duplicate source imports are guarded within the active workspace.

## Profiles and engine compatibility

Industry suggestions include accounting, banking, property management, payroll, retail/inventory and custom. These are starting profiles, not an exhaustive industry allowlist. Users can override the profile and any field mapping.

Mapping profiles are stored in browser IndexedDB and keyed by normalized source headers. They survive page refreshes and browser restarts on the same browser profile and origin.

Engines declare semantic field requirements. FinSys can report missing or incompatible concepts and project records into semantic values through the universal adapter. Existing invoice and ledger engines continue to consume their legacy collections. Generic table compatibility does not mean every legacy engine can execute against every table; an engine must explicitly support the required concepts and business rules.

## Validation and relationships

The core supports required/unique checks, numeric/boolean/date checks, schema evolution, foreign-key reference validation and engine requirement checks. Schema evolution creates a new version instead of mutating the prior schema version. Relationship validation reports missing datasets/fields, orphan references and configured cardinality warnings.

## Money and financial correctness

Use decimal values or integer minor units with an explicit ISO 4217 currency and currency exponent for calculations. Do not assume all currencies have two decimal places. Do not infer debit/credit sign conventions, currency conversion, gross/net meaning, or tax treatment from header similarity alone. These require explicit mappings and business rules.

## Shared-workspace engine execution

Dynamic tables are now exposed inside the Matcher, Entity Resolver, Duplicate Inspector, Calculator and Discrepancy Solver pages through per-engine workspace adapters. Each page reads the selected dynamic table from the active browser-persisted workspace and exposes field selectors for the concepts it needs. The matcher supports two independently selected tables and separate match-key mappings. Its opt-in split/combined mode searches bounded signed integer-minor-unit subsets (2–4 rows) and returns one-to-many, many-to-one and many-to-many suggestions as review-only rows; it never consumes or modifies records from a suggested combination. Calculator supports sum, average and count in source units, plus auditable FX conversion using a user-supplied rate, as-of date and source. FX uses integer minor units and target-currency precision; no live rate feed is fetched and source values are never modified. Duplicate Inspector groups exact normalized selected keys and ranks near-duplicate candidate pairs using the configurable similarity threshold. Entity Resolver ranks exact and fuzzy candidates using normalized edit-distance and token-prefix similarity. Both preserve source lineage and require manual review; neither merges or changes source records automatically. Discrepancy Solver searches bounded signed subsets using currency-aware integer minor units, supports negative and zero targets, and returns source-file/row provenance. Search-node, candidate and solution caps prevent unbounded browser work; candidates never alter source records. Results include source record identifiers or source row references where available and can be exported as CSV when non-empty. Empty datasets produce an explicit no-data state, never a success report.

The pre-existing invoice/ledger engine paths remain available. The new adapters do not claim that all industry workflows are interchangeable: bank statement matching, payroll rules, property payout accounting, inventory valuation, tax handling, fuzzy entity resolution and advanced accounting policies still require dedicated domain logic and verified tests before those engines can claim support. The new shared-workspace controls read the selected browser-persisted workspace. Dataset and mapping state survive page refreshes and browser restarts on the same browser profile and origin.

## Required and Unique field constraints

**Required** means a record must contain a non-blank value for that field. **Unique** means non-blank values should not repeat within the validated table. Required violations are errors; duplicate values on a Unique field are reported as duplicate validation findings. These flags validate records; they do not rewrite original source values or silently delete rows. Review validation findings before relying on an engine result.

## Current operational limits

- Imported files, datasets, workspaces, mapping profiles, active workspace selection, patch queue, staged workbook state and the latest 500 activity events are stored locally in IndexedDB on the current browser/device; there is no cloud sync or cross-device account storage.
- Browser storage can be removed by clearing site data, using private browsing, or browser storage eviction. Export important work for backup. Quota and storage-permission failures are reported in the UI; a failed save must not be mistaken for a durable save. The IndexedDB version 1 → 2 upgrade adds the activity-history store without deleting existing user records.
- PDF and image-based table extraction is not implemented.
- Nested JSON values are preserved as structured values, but advanced nested analytics require an engine designed for them.
- Industry classification and semantic mapping are deterministic suggestions, not proof of business meaning.
- Existing finance engines are not all generalized. The compatibility layer reports requirements; each engine needs its own verified adapter and domain-specific tests.
- No automatic FX conversion or universal accounting policy engine is implied.

Always review source values, schema suggestions and validation findings before relying on financial results.
