# BGE-M3 Embedding Smoke Benchmark

**Run date:** 2026-12-23  
**FinSys repo ref:** `main` at `73133c8630ec95cc38ed069089ab8d89fbb3111e` before this report  
**Provider/model:** Cloudflare Workers AI `@cf/baai/bge-m3`  
**Purpose:** Validate model availability, response shape, vector compatibility, and first-pass retrieval behavior using synthetic financial descriptions only. This is not a production-quality benchmark.

## Decision

BGE-M3 is selected as FinSys's initial embedding model for the upcoming adapter/gateway work. The runtime integration is **not yet implemented**. The current `js/ai-index.js` remains provider-neutral and has no network adapter enabled by default.

## Live model call

- Cloudflare account schema endpoint returned a successful schema for `@cf/baai/bge-m3`.
- Inference call succeeded using `{ text: string[] }`.
- Response contained 5 vectors for 5 input texts in the initial smoke test.
- Model returned **1,024 dimensions** per vector (confirmed again in the larger benchmark).
- Cloudflare reported 140 input tokens and 0.1504423 Neurons for the 5-text smoke call.
- A subsequent 14-text batch (10 synthetic records + 4 search queries) returned valid vectors; reported 308 input tokens and 0.3309731 Neurons.

## Synthetic retrieval benchmark

10 synthetic transaction-like descriptions were embedded alongside 4 natural-language queries. FinSys-style cosine similarity ranked the document vectors for each query.

| Query | Expected relevant IDs | Relevant in top 3 | Relevant in top 5 |
|---|---|---:|---:|
| Office supplies vendor invoice payment | D1, D4, D7, D9 | 3/3 | 4/4 |
| Customer receipt for consulting services | D2, D5, D8 | 3/3 | 3/3 |
| Employee salary payroll expense | D3, D6 | 1/3 | 2/2 |
| Exact invoice INV-014 stationery items | D7 | 1/3 | 1/1 |
| **Total expected relevant items** | **10** | **8/12 top-3 slots** | **10/10 in top 5** |

Observed top-5 rankings:
- Office supplies: D4 (0.775), D1 (0.761), D9 (0.744), D10 (0.679), D7 (0.634).
- Consulting receipt: D2 (0.751), D5 (0.648), D8 (0.638), D4 (0.589), D10 (0.559).
- Payroll: D6 (0.821), D10 (0.646), D4 (0.621), D3 (0.604), D1 (0.591).
- Invoice INV-014: D1 (0.688), D7 (0.670), D4 (0.638), D9 (0.577), D5 (0.564).

## Interpretation and caveats

- Positive smoke-test result: the selected model is available to this connected Cloudflare account, accepts batched text input, and emits consistent 1,024-dimensional vectors.
- All expected relevant examples appeared in top 5 for this tiny hand-authored fixture.
- Payroll recall was weaker at top 3: one expected payroll item ranked fourth. This is a reason to use a larger candidate set and hybrid/structured retrieval, not to treat vector ranking as authoritative.
- The exact invoice identifier query did not rank the exact invoice record first. Exact IDs, amounts, dates, currencies, and other financial values must use structured/lexical matching alongside vector search.
- The fixture is small, manually labeled, synthetic, and not representative enough to estimate real-world accuracy. No user financial data was sent.
- Model output vectors are truncated in the tool display, but dimensions and successful cardinality were verified in the model response and the cosine calculations were run inside the Cloudflare API execution environment.
- The reported Neuron values are the inference responses' reported usage for these calls; they are not a guarantee of remaining account allowance or a global budget-control mechanism.

## Integration requirements

1. Implement an explicit Cloudflare Workers AI embedding adapter that calls `@cf/baai/bge-m3` through a server-side Worker; never expose credentials in browser JS.
2. Validate response cardinality, 1,024 dimensions, finite numbers, and provider/model metadata before persisting.
3. Keep model ID, vector dimension, and preprocessing/chunking versions on indexed records; changing model/version requires re-indexing.
4. Add exact/keyword retrieval and candidate-set tests before calling this a FinSys retrieval feature.
5. Add a larger labeled financial fixture, including paraphrases, multilingual descriptions, near-duplicate vendors, ambiguous queries, and unanswerable questions. Measure Recall@k, MRR/nDCG, citation/source correctness, and false-positive behavior.
6. Respect the agreed Workers AI free daily allowance only; do not silently use paid fallback. Budget enforcement and exhaustion behavior belong to the gateway implementation, not this embedding smoke test.
