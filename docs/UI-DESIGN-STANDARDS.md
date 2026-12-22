# FinSys UI Design Standards

## Product direction
FinSys is a task-oriented financial data workspace. Use plain language and make the next safe action obvious. Avoid developer-centric labels, unexplained abbreviations, marketing slogans, and claims that imply automated results are final accounting decisions.

## Page anatomy
Each engine page should present, in order:
1. A task-oriented title and one-sentence explanation.
2. Required input/data context and a visible empty state when no dataset is loaded.
3. Clearly labeled settings with units, examples, and optional/required status.
4. One primary action, with secondary reset/export actions visually quieter.
5. Results with counts, scope, warnings, and next steps.
6. A review reminder for suggested matches, discrepancy explanations, and corrections.

## Language
- Prefer verbs users recognize: Import, Review, Match, Find duplicates, Calculate, Export.
- Explain a technical term at first use; keep field labels short and helper text informative.
- Say what an operation uses and what it returns. Do not promise a match, audit, or correction is authoritative.
- Errors should identify the affected task, explain what happened in plain language, and offer a safe recovery action.
- Distinguish no data, loading, processing, success, partial result, and failure.

## Visual system
- Shared semantic tokens define surface, text, muted text, border, focus, primary action, warning, error, and success.
- Use a consistent spacing rhythm, readable sans-serif typography, aligned field labels, restrained borders, and modest elevation.
- Tables prioritize row/column labels, numeric alignment, readable density, and horizontal scrolling on narrow screens.
- Keep primary actions consistent and avoid pill-shaped buttons everywhere.
- Mobile layout should stack form groups and preserve comfortable touch targets.

## Interaction and accessibility
- Inputs always have a visible label; helper text is linked where possible.
- Custom selects support mouse, keyboard, Escape, focus, selected state, and outside-click dismissal.
- Dialogs should have clear titles, close controls, bounded scrolling, and a safe focus/escape behavior.
- Never rely on color alone to communicate status. Provide visible focus and reduced-motion support.
- Test responsive layouts, keyboard navigation, long labels, empty states, errors, and data-heavy tables.

## Financial safety
- Label suggested results as suggestions and retain source context.
- Show units, currency, tolerance, and rate date/source where applicable.
- Make destructive or file-writing actions clear and require review before committing them.
- Preserve source files and communicate limitations of parsing, mappings, and calculated results.

## Implementation status
The shared design foundation and custom select are in place as a first systemwide consistency pass. Page-by-page content and workflow review remains an iterative quality process and should be checked with representative users and real data before declaring the product fully production-polished.
