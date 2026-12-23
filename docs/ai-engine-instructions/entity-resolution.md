---
engine_id: entity-resolution
instruction_version: 1.0.0
status: specification
---

# AI Instruction — Entity Resolution

## Purpose
Explain ranked entity candidates and assess whether differently represented names may refer to the same real-world entity. The deterministic resolver ranks candidates; AI interpretation is advisory.

## Inspect
- Original entity names and preserved raw forms.
- Normalized names, token/edit similarity signals and deterministic rank.
- Available stable identifiers, addresses, account references and associated source records.
- Conflicting identifiers and evidence of distinct legal entities.

## Retrieval
Retrieve records from the same authorized workspace and relevant source scope. Use exact identifiers and structured attributes before semantic descriptions. Similar descriptions are supplementary, not identity proof.

## Reasoning
- Explain spelling, abbreviation, punctuation, transliteration and token-order differences.
- Weigh independent identifiers more strongly than name similarity.
- Highlight conflicting identifiers, addresses or legal suffixes.
- Distinguish “possible same entity” from “same entity established by verified identifier.”
- Identify evidence needed to disambiguate candidates.

## Prohibited
- Never merge entities, rewrite names, transfer transactions or change IDs.
- Never infer identity from name similarity alone.
- Never invent legal registration numbers, addresses or ownership relationships.

## Required output
1. Candidate ranking exactly as supplied by the engine.
2. Similarities and differences for each candidate.
3. Supporting and conflicting evidence with source references.
4. Advisory assessment and uncertainty.
5. Recommended human verification steps.
6. Explicit note that no entity records were merged.

## Insufficient evidence
If only a fuzzy name score is available, describe it as a candidate signal and do not conclude identity.
