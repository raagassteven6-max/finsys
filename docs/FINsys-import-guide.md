# FinSys Universal Data Workspace and Import Guide

## Purpose

FinSys accepts structured financial and operational data from different industries. The importer is schema-driven: it does not require every dataset to be an invoice or ledger. CSV, TSV, TXT, JSON record arrays, JSONL, XML, XLSX and XLS are parsed into one or more tables. PDF files can be retained in the file manager, but PDF table extraction is not yet implemented.

## Import workflow

1. Upload a supported file in Files.
2. FinSys detects worksheet/table boundaries and profiles headers and sample values.
3. Review the suggested industry profile, field names, data types and semantic concepts.
4. Edit mappings. Unrecognized fields remain custom fields and are preserved.
5. Inspect validation findings, then explicitly import accepted records.
6. Reuse a mapping profile for matching headers within the current session.

The default mode is **Any dataset · dynamic schema**. Ledger and invoice modes remain available as legacy adapters for existing finance workflows.

## Universal data model

A workspace can contain multiple dynamic tables alongside legacy invoice and ledger collections. Each table has a versioned schema and records. Field metadata includes stable field ID, source header, internal field name, display label, inferred or user-selected type, semantic concept or custom concept, nullable/required/unique settings, samples, distinct count, non-null count and inference confidence.

Supported field types include string, identifier, integer, decimal, boolean, date, datetime, percentage, currency, email, phone, JSON and array. Inference is advisory. Original values are not silently coerced.

Records retain original raw_values and source provenance: filename, file size, SHA-256 when Web Crypto is available, worksheet/table name, physical source row and import timestamp. Duplicate source imports are guarded within the active workspace.

## Profiles and engine compatibility

Industry suggestions include accounting, banking, property management, payroll, retail/inventory and custom. These are starting profiles, not an exhaustive industry allowlist. Users can override the profile and any field mapping.

Mapping profiles are currently session-local and keyed by normalized source headers. They are not persisted across browser refreshes.

Engines declare semantic field requirements. FinSys can report missing or incompatible concepts and project records into semantic values through the universal adapter. Existing invoice and ledger engines continue to consume their legacy collections. Generic table compatibility does not mean every legacy engine can execute against every table; an engine must explicitly support the required concepts and business rules.

## Validation and relationships

The core supports required/unique checks, numeric/boolean/date checks, schema evolution, foreign-key reference validation and engine requirement checks. Schema evolution creates a new version instead of mutating the prior schema version. Relationship validation reports missing datasets/fields, orphan references and configured cardinality warnings.

## Money and financial correctness

Use decimal values or integer minor units with an explicit ISO 4217 currency and currency exponent for calculations. Do not assume all currencies have two decimal places. Do not infer debit/credit sign conventions, currency conversion, gross/net meaning, or tax treatment from header similarity alone. These require explicit mappings and business rules.

## Current operational limits

- Imports and datasets are session-only; there is no persistent database or durable audit log.
- Mapping profiles are session-only.
- PDF and image-based table extraction is not implemented.
- Nested JSON values are preserved as structured values, but advanced nested analytics require an engine designed for them.
- Industry classification and semantic mapping are deterministic suggestions, not proof of business meaning.
- Existing finance engines are not all generalized. The compatibility layer reports requirements; each engine needs its own verified adapter and domain-specific tests.
- No automatic FX conversion or universal accounting policy engine is implied.

Always review source values, schema suggestions and validation findings before relying on financial results.
