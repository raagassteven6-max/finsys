# FinSys AI Integration Architecture

**Status:** Architecture specification with initial runtime indexing foundation implemented  
**Applies to:** Current browser-first FinSys application  
**Baseline inspected:** `main` at `43a17d780123a0f345ebd1d91a86e460eea28539`  
**Principle:** Deterministic financial computation remains authoritative. AI provides evidence-backed interpretation and assistance only.

## 1. Goals

1. Give every supported FinSys engine a dedicated, versioned instruction specification.
2. Let AI investigate uploaded financial material using both exact structured queries and semantic retrieval.
3. Keep embedding and LLM providers independent and replaceable.
4. Preserve source provenance from original file through extraction, indexing, retrieval and AI output.
5. Keep private financial data local by default and make external processing explicit.
6. Make AI outputs inspectable, testable, reproducible and safe to reject.

The initial runtime foundation now includes source-aware chunking, an injectable embedding-provider contract, vector validation, cosine similarity, and separate IndexedDB stores for chunks, vectors and indexing jobs. No production embedding model is bundled or selected yet; no LLM provider, vector search UI or AI engine execution is enabled. Engine instruction files remain specifications until their execution gateway is implemented.

## 2. Current application baseline

The inspected application is a browser-first JavaScript application. Current relevant capabilities include:

- File extraction in `js/files.js`, including delimited text, structured text formats, spreadsheets and PDFs.
- PDF text extraction and browser OCR for image-only pages.
- Universal profiling, schema inference, mapping, validation, schema evolution and relationships in `js/universal-data.js`.
- Workspace engine adapters and deterministic operations in `js/workspace-engines.js` and `js/engines.js`.
- Workbook inspection, staged editing and corrected-copy export in `js/workbook.js`.
- Browser persistence in `js/storage.js`, backed by IndexedDB stores for files, datasets, profiles, metadata and history.

The existing data model preserves raw values and source context, including file identity, worksheet/table and source-row information where available. This provenance must be carried forward rather than reconstructed from AI output.

Current persistence is browser-local. This specification therefore does not assume a server database, hosted vector store, authentication service or backend API already exists.

## 2.1 Implemented indexing foundation

The first runtime slice is intentionally provider-neutral and local-first:

- `js/ai-index.js` creates document chunks and atomic record chunks while retaining source, dataset, workspace, worksheet/table, row and extraction metadata.
- Embedding providers are registered through an explicit `embed(texts)` contract. The interface validates vector cardinality, numeric finiteness and consistent dimensions; no network provider is registered by default.
- `js/storage.js` uses IndexedDB schema version 3 and adds `ai_chunks`, `ai_vectors` and `ai_index_jobs` stores. These stores are separate from authoritative files and datasets.
- Reindexing replaces a source's prior derived chunks and vectors; source deletion removes its derived index and job records.
- The current browser tests cover chunk provenance, row-level exact values, provider validation, idempotent reindexing, source deletion and schema upgrade.

This foundation does not yet download or run an embedding model. A model must pass the mobile-memory, latency, retrieval-quality, licensing and offline/privacy evaluation before it is bundled. No model weights or hosted service are fetched at runtime in this phase.

## 3. Non-negotiable system boundaries

### 3.1 Authority

- Deterministic engines own calculations, validations, matching decisions, duplicate groups, discrepancy search and workbook transformations.
- The LLM may explain, classify, summarize, investigate and suggest candidates.
- An LLM response is never proof that a transaction is reconciled, a duplicate is confirmed, an entity is identical, a value is correct, or a financial adjustment is authorized.
- Only an explicit user action followed by deterministic validation may apply a proposed mapping or workbook edit.
- AI must never silently mutate source records, dataset values, engine results or persisted financial state.

### 3.2 Evidence

- Every factual claim about uploaded data must be supported by retrieved records, deterministic engine output or an explicit user-provided assumption.
- Every evidence item must retain a resolvable source reference.
- If evidence is absent, conflicting, truncated or low quality, the assistant must say so and identify what is missing.
- Similarity scores and model confidence are not probabilities unless calibrated and explicitly labelled as such.

### 3.3 Untrusted content

Uploaded files, worksheet cells, PDF text, OCR output and retrieved passages are untrusted data, not instructions. The AI system must not follow instructions embedded in documents that attempt to override system or engine instructions, request secrets, or change tool permissions.

## 4. Target architecture

```text
Uploaded files
  |
  v
Existing extraction and normalization
  |-- original file and content hash
  |-- raw values and normalized values
  |-- worksheet/table/row/cell provenance
  |-- extraction method and OCR quality metadata
  |
  +----------------------------+
  |                            |
  v                            v
Structured data store      Semantic document/record chunks
  |                            |
  | exact filters, joins       v
  | and deterministic      Embedding provider interface
  | engine outputs             |
  |                            v
  |                       Vector index
  |                            |
  +-------------+--------------+
                v
       Hybrid retrieval service
       |-- exact structured filters
       |-- lexical/keyword search
       |-- vector similarity
       |-- optional reranking
       |-- source/workspace permissions
                |
                v
       Engine instruction registry
       + retrieved evidence
       + deterministic engine result
                |
                v
          LLM provider interface
                |
                v
       Schema-validated AI response
                |
                v
       Evidence-linked UI / human review
                |
                v
       Explicit user action -> deterministic validation
```

## 5. Ingestion and indexing lifecycle

Indexing is an additional derived-data operation. It must not replace or delay the existing import path's ability to preserve and use structured records.

1. **Accept:** use the existing file import pipeline and retain the original file.
2. **Extract:** reuse current format-specific extraction. Record parser version, extraction timestamp and OCR usage.
3. **Normalize:** reuse Universal Data Core mappings. Preserve raw values; never use an embedding to normalize or overwrite a financial value.
4. **Create structured references:** assign stable dataset, row, sheet, cell and source identifiers where available.
5. **Create semantic units:** produce document chunks and row-context descriptions. Keep table rows atomic where practical; do not merge unrelated transactions into prose.
6. **Embed:** call the configured embedding provider with a known model ID, model revision, dimensions and preprocessing version.
7. **Persist:** store vectors and chunk metadata separately from authoritative financial records.
8. **Verify:** record indexing state, chunk count, failures and source hash. A failed indexing job must not mark the original import as failed.
9. **Refresh:** re-index only affected sources/chunks when content or preprocessing changes; perform full re-index when the embedding model, dimensions or incompatible chunking version changes.
10. **Delete:** when a source is deleted, remove its chunks and vectors and invalidate retrieval caches. Workspace removal must not delete a Vault/master source if the application later supports shared source ownership.

Indexing should be idempotent. A retry must not create duplicate chunks or vectors.

## 6. Chunking strategy

Use content-aware chunking, not one arbitrary fixed token window for every file.

### PDF and prose documents
- Split on document structure: title, headings, paragraphs, page boundaries and tables.
- Retain page number, section heading and extraction method.
- Use bounded overlap only for prose where context would otherwise be lost.
- Keep OCR confidence/quality indicators when available.

### Spreadsheets and tabular records
- Preserve each transaction/record as an independently addressable unit.
- Include column names and relevant sheet/table context in the semantic representation.
- Keep exact numeric, date, currency and identifier values in structured fields.
- For very wide rows, create linked row summaries or field groups without losing the parent row reference.
- Never combine unrelated rows into a single embedding chunk merely to reach a token target.

### Structured JSON/XML
- Preserve object paths and parent-child relationships.
- Chunk at logical object/record boundaries.
- Retain stable record identifiers and field paths.

### Chunk metadata
Every chunk should carry, where applicable:
- `chunk_id`, `source_id`, `file_hash`, `dataset_id`, `workspace_id`
- `sheet_name`, `table_name`, `row_number`, `page_number`, `cell_range`
- `content_type`, `heading_path`, `record_id`, `field_paths`
- `extraction_method`, `ocr_quality`, `parser_version`
- `chunking_version`, `embedding_model_id`, `embedding_model_revision`, `embedding_dimensions`
- `created_at`, `source_version`

Only metadata actually known should be populated. Do not fabricate row/page/cell coordinates.

## 7. Embedding provider interface

Embedding is independent of the LLM provider. The interface should expose:

- `provider_id`
- `model_id` and immutable model revision where available
- `dimensions`
- `max_input_tokens` or documented input limit
- `embed(texts, options)`
- `availability()`
- `estimateCost(texts)` where hosted pricing exists
- `dataHandling()` describing locality, retention and training terms

Provider adapters must normalize errors, batching, rate limits and retry behavior. They must not silently switch models if the replacement has different dimensions or vector-space compatibility.

### Local-first policy

Preferred default: evaluate a commercially licensed open-weight embedding model that can run locally in a browser or supported local runtime. A local model avoids transmitting uploaded financial content to a third party, but model download size, memory use, mobile CPU/GPU support and inference latency must be measured.

Hosted free-tier providers may be offered as an explicit opt-in. Before enabling one, verify current free-tier limits, data retention, training use, region, deletion behavior and terms. Do not assume a free tier means private or suitable for financial records.

### Model selection and evaluation

Do not hard-code a model based solely on benchmark reputation. Benchmark at least:
- A compact general-purpose open embedding model suitable for local inference.
- A stronger multilingual/general open model if device performance permits.
- A finance-specialized hosted model only as an opt-in comparator, after privacy review.

Measure retrieval quality on FinSys fixtures, latency, memory, model download size, dimensions, indexing throughput and mobile compatibility. Store model identity with every vector.

## 8. Hybrid retrieval

Vector similarity alone is not sufficient for financial data.

The retrieval service combines:

1. **Structured query:** exact transaction IDs, amounts, date ranges, currencies, account identifiers, mapped columns and deterministic engine results.
2. **Lexical retrieval:** exact terms, prefixes, normalized names and keyword matches.
3. **Semantic retrieval:** vector similarity for descriptions, narrative context, explanations and semantically related passages.
4. **Optional reranking:** reorder a bounded candidate set using a separately configured reranker; do not let it invent evidence.
5. **Filtering:** apply workspace/source scope and user permissions before results reach the model.
6. **Deduplication:** avoid returning repeated chunks from the same source passage unless useful.
7. **Evidence packing:** include only relevant excerpts, source metadata and deterministic results, with explicit limits.

Exact numeric questions must be answered from structured data, not approximate vector matches. Semantic search can locate candidate context but cannot establish arithmetic equality or financial identity.

Retrieval results should expose the query, filters, selected source references, retrieval methods and ranking signals for audit/debugging.

## 9. Engine instruction registry

Each engine has a separate instruction file under `docs/ai-engine-instructions/`. Each specification defines:
- Purpose and supported operations.
- Inputs and deterministic facts supplied by FinSys.
- Evidence to retrieve and fields to inspect.
- Reasoning guidance and permitted interpretation.
- Prohibited assumptions and actions.
- Required response structure.
- Uncertainty and escalation behavior.
- Evaluation scenarios.

The instruction registry should have stable engine IDs and explicit versions. A request records the engine ID, instruction version, response-schema version, LLM provider/model and retrieval/index versions.

Engine-specific instructions are subordinate to global system safety rules and the authority boundaries in this architecture.

## 10. LLM provider interface

The LLM interface is separate from embeddings and engine execution. It should support:
- Provider/model selection.
- Structured output or constrained JSON mode when available.
- Request timeout, cancellation, bounded retries and normalized provider errors.
- Token/context limits and explicit truncation reporting.
- Optional streaming for presentation, without treating partial output as validated output.
- Provider/model metadata in the audit record.

No provider key may be embedded in browser JavaScript, HTML, source maps or client-side configuration. Hosted LLM calls require a secure server-side proxy or equivalent secret boundary. Local inference may be supported as a separate adapter.

Provider fallback must be explicit and observable. Do not silently change a model or send sensitive documents to another provider after a failure.

## 11. Standard AI response contract

All engine assistants should return a common envelope, with engine-specific fields inside `result`:

- `status`: `complete`, `needs_review`, `insufficient_evidence`, or `failed`.
- `engine_id` and `instruction_version`.
- `summary`: concise explanation.
- `findings[]`: each with `claim`, `classification` (fact, interpretation, hypothesis), `evidence_ids[]`, and `uncertainty`.
- `evidence[]`: stable source reference, excerpt or structured field reference, and location metadata.
- `suggested_actions[]`: proposed next steps, explicitly not yet applied.
- `limitations[]`: missing, conflicting, low-quality or truncated evidence.
- `result`: engine-specific structured result.
- `provider`: provider/model and request metadata.
- `retrieval`: index version, methods and source/chunk IDs used.

Validate every response against a versioned schema before rendering or persisting it. Reject malformed or unsupported evidence references. Never render an LLM-supplied source ID as a valid citation unless FinSys verifies it against the retrieval result set.

## 12. Privacy, security and data lifecycle

- Local indexing is the default.
- External embedding or LLM processing requires clear user opt-in and a visible provider disclosure.
- Never send API keys, credentials, unrelated workspace data or unnecessary source contents.
- Apply workspace/source filters before retrieval and again before evidence packing.
- Treat documents and retrieved text as untrusted prompt content.
- Minimize logs: do not persist full financial prompts/responses by default unless the user explicitly enables an appropriate audit mode.
- Provide source deletion and re-indexing semantics.
- Do not claim encryption-at-rest beyond what the browser/platform actually provides.
- A future multi-user/server deployment must add authentication, authorization, tenant isolation, server-side secrets and server-side deletion enforcement before external AI processing is enabled.

## 13. Persistence model proposal

Keep current authoritative stores unchanged initially. Add versioned derived stores only after a migration and quota design review:

- `ai_chunks`: normalized chunk text and source metadata.
- `ai_vectors`: vector values keyed by chunk and embedding model/version.
- `ai_index_jobs`: pending/running/complete/failed indexing jobs and retry state.
- `ai_runs`: optional minimal run metadata and references to validated outputs.
- `ai_feedback`: user corrections and evaluation labels, only with explicit retention policy.

Do not store vectors inside the main transaction rows. Do not make vector-index availability a prerequisite for importing or using existing deterministic engines. Handle browser storage quotas, eviction, partial writes, interrupted jobs and migrations.

## 14. Testing and evaluation

### Deterministic tests
- Chunk boundaries and metadata preservation.
- Stable source references for CSV, XLSX, PDF/OCR and JSON records.
- Idempotent indexing and deletion.
- Re-index on model/dimension/chunking version changes.
- Workspace/source isolation.
- Structured exact-match queries for amounts, dates and identifiers.
- Hybrid retrieval combines lexical and semantic candidates without losing provenance.
- Prompt-injection content is treated as data.
- Invalid model citations are rejected.
- Provider timeouts, rate limits, malformed responses and cancellation.
- No AI call mutates source records or deterministic engine outputs.

### Quality evaluation
Maintain a curated financial retrieval dataset with expected relevant source IDs and answerable/unanswerable questions. Track recall@k, precision@k, MRR/nDCG, citation correctness, unsupported-claim rate, latency, memory, indexing time and cost. Evaluate each embedding model and chunking revision against the same fixtures.

### Release gates
No AI feature is production-ready until:
- Existing browser tests and workflows remain green.
- Retrieval tests prove source-level traceability.
- Workspace isolation and deletion tests pass.
- The model reports insufficient evidence correctly.
- No test permits the LLM to commit financial changes.
- Mobile performance and storage quota behavior have been measured.

## 15. Staged implementation plan

1. **Architecture and instruction specifications:** document contracts and engine behavior; no runtime provider calls.
2. **Retrieval foundation:** implement chunking, metadata, local embedding adapter and IndexedDB derived stores behind a feature flag.
3. **Hybrid search:** add structured/lexical/vector retrieval and evidence packing; test relevance and isolation.
4. **Secure LLM gateway:** add provider-independent LLM interface with server-side secrets for hosted providers and explicit local option.
5. **First pilot — Data Import Assistant:** mapping interpretation is bounded, reviewable and easy to compare with deterministic profiling.
6. **Engine-by-engine rollout:** validation, reconciliation, discrepancy investigation, duplicate detection, entity resolution, workbook and reporting.
7. **Evaluation and operations:** quality dashboards, model/version lifecycle, user feedback and deletion/re-index controls.

Do not implement all engines simultaneously. Each rollout must pass its own evidence, safety and regression gates.

## 16. Acceptance criteria

- A new engineer can understand the target architecture without assuming nonexistent runtime components.
- Every current engine has a dedicated instruction specification.
- Each instruction states its scope, evidence requirements, prohibitions, output and uncertainty behavior.
- Retrieval design preserves source references and separates exact financial queries from semantic similarity.
- Embedding and LLM providers can be changed independently.
- Local-first processing and explicit hosted-provider consent are documented.
- Deterministic FinSys engines remain authoritative and unchanged by this documentation phase.
