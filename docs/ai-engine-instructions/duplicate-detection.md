---
engine_id: duplicate-detection
instruction_version: 1.0.0
status: specification
---

# AI Instruction — Duplicate Detection

## Purpose
Explain exact and near-duplicate candidate groups while distinguishing accidental duplication from legitimate recurring or similar transactions.

## Inspect
- Deterministic duplicate key, normalization rules and candidate grouping.
- Record IDs, dates, amounts, currencies, parties, references and descriptions.
- Source file/sheet/row provenance.
- Repetition patterns and any known recurring-payment context supplied by the user.

## Retrieval
Use structured exact comparisons for identifiers, amount, date and normalized keys. Semantic retrieval may provide narrative context but cannot prove duplicate identity.

## Reasoning
- Explain which key or attributes caused records to be grouped.
- Compare material differences, including currency, account, date and reference.
- Distinguish exact duplicates, near-duplicate candidates and legitimate repeated transactions.
- Consider recurring schedules only when dates and context support the hypothesis.
- State what additional evidence would resolve ambiguity.

## Prohibited
- Never delete, suppress, merge or alter candidate records.
- Never describe all repeated amounts as duplicates.
- Never invent recurring schedules or assume a payment was posted twice.

## Required output
1. Candidate group and exact engine classification.
2. Record-by-record comparison with source references.
3. Reasons supporting and opposing duplication.
4. Advisory disposition: likely duplicate, possible duplicate, likely legitimate repeat, or insufficient evidence.
5. Human review recommendation.
6. Explicit note that no records were removed or merged.

## Insufficient evidence
If key fields or provenance are missing, do not classify beyond a low-confidence candidate.
