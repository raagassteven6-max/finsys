# BGE-M3 Synthetic Retrieval Benchmark — 2026-12-23

**Repository:** `raagassteven6-max/finsys`, `main`  
**Model:** Cloudflare Workers AI `@cf/baai/bge-m3`  
**Run type:** Live inference, synthetic financial-like examples only  
**Purpose:** Confirm response validity and inspect semantic ranking; not a production accuracy claim.

## Request and validation

One batch embedded 10 synthetic records and 4 synthetic queries (14 total), using Cloudflare's documented `{ text: string[] }` input.

- Wall time measured by the connected API execution: **557 ms** (single call; not a latency distribution).
- Cloudflare response shape: `result.data` is a 14-item array; `shape: [14, 1024]`; pooling `cls`.
- All vectors had exactly 1,024 finite numeric values.
- Cloudflare response metadata: **280 input tokens**, **0.3008846 Neurons** for this call.
- No customer/user data was sent.

## Synthetic document fixture

| ID | Text |
|---|---|
| D1 | Office stationery supplier invoice payment for printer paper and pens |
| D2 | Customer cash receipt for consulting services revenue |
| D3 | Monthly employee salary and payroll expense payment |
| D4 | Purchase of office supplies and desk materials from vendor |
| D5 | Consulting fee received from client by bank transfer |
| D6 | Payroll salary disbursement to staff for monthly wages |
| D7 | Invoice INV-SYN-014 for stationery items purchased for office |
| D8 | Receipt issued for professional advisory and consulting work |
| D9 | Payment of vendor bill for paper, folders and office consumables |
| D10 | Bank service charge and monthly account maintenance fee |

## Queries and relevance labels

Labels were authored before ranking for this small synthetic fixture:

| Query | Relevant IDs |
|---|---|
| office supply invoice vendor payment | D1, D4, D7, D9 |
| consulting client receipt revenue | D2, D5, D8 |
| employee payroll salary expense | D3, D6 |
| exact invoice INV-SYN-014 stationery | D7 |

Cosine similarity was computed between each query vector and the 10 document vectors. Metrics below are query-level; Recall@k is relevant items retrieved / total relevant items. MRR uses the first relevant rank. nDCG@5 uses binary relevance and the ideal ranking for each query.

## Results

| Query | Top 5 | Recall@3 | Recall@5 | MRR | nDCG@5 |
|---|---|---:|---:|---:|---:|
| Office supplies | D1, D9, D4, D7, D3 | 0.75 | 1.00 | 1.00 | 1.00 |
| Consulting receipt | D2, D8, D5, D3, D4 | 1.00 | 1.00 | 1.00 | 1.00 |
| Payroll salary | D3, D6, D9, D1, D10 | 1.00 | 1.00 | 1.00 | 1.00 |
| Exact invoice | D7, D1, D9, D4, D2 | 1.00 | 1.00 | 1.00 | 1.00 |
| **Macro average** | — | **0.9375** | **1.0000** | **1.0000** | **1.0000** |

## Exact identifiers and financial values

The exact invoice string happened to rank D7 first in this query, but that is not proof that embeddings can guarantee exact identifier retrieval. Similarity can return semantically related or near-matching records and is not a deterministic equality check. Invoice IDs, account IDs, dates, amounts, currency, row keys and other exact fields must be queried through structured/lexical matching; vector search should expand semantic candidates only.

## Limits / next evaluation

- 10 documents and 4 queries are tiny and manually labeled; high scores are fixture-specific, not expected real-world performance.
- Only one timing sample was captured; no p50/p95, concurrency, large-corpus or mobile-memory measurements.
- No paraphrase robustness, multilingual, noisy OCR, duplicate vendor, ambiguous, adversarial or no-answer query set here.
- This is a model smoke/retrieval experiment, not a user-facing FinSys retrieval integration. No embedding adapter or gateway was added in this run.
- Hybrid retrieval remains required: exact structured filters + lexical retrieval + semantic vector ranking, with provenance/citation validation.
- Cloudflare documents BGE-M3 as hosted, zero-data-retention and 60,000-token context. See [model page](https://developers.cloudflare.com/ai/models/%40cf/baai/bge-m3/).
- Cloudflare's pricing docs (last updated **December 14, 2026**) describe 10,000 Neurons/day free allocation, reset at 00:00 UTC; requests beyond free quota fail on Free plan. This test's usage is a response-level measure, not a reliable account-wide budget counter. See [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/).

## Reproduction outline

1. Submit the table's 10 document texts followed by the 4 query texts in one `POST /accounts/{account_id}/ai/run/@cf/baai/bge-m3` request with JSON `{ "text": texts }`.
2. Verify `result.data.length === 14`, `result.shape === [14, 1024]`, every vector length 1,024 and every element finite.
3. Compute cosine similarity from query vectors at indices 10–13 against document vectors at indices 0–9.
4. Sort documents descending by cosine, then compute Recall@3/5, MRR and binary nDCG@5 using relevance labels above.
5. Record response `result.meta.input_tokens` and `result.meta.neurons` when supplied; measure wall time around the request. Repeat many times and report distributions before making latency claims.
