# FinSys VA import guide

1. Open Files and upload CSV, JSON record arrays, XLSX or XLS.
2. Select ledger or invoice type and a worksheet for workbooks.
3. Review suggested column mappings and correct them as needed.
4. Inspect normalized accepted rows and row-level rejection reasons.
5. Explicitly import accepted rows, then use Workspace dataset to switch imported datasets or empty sample mode.

Fields: invoice/document number, party, amount, currency, date, record ID and status. Invoice number, party, amount and date are required. Blank currency defaults to USD and must be verified. Dates use ISO YYYY-MM-DD or YYYY/MM/DD; ambiguous locale dates are rejected. Money uses integer minor units, ISO currency and currency exponent. Negative credits remain negative. Ambiguous separators and excess precision are rejected.

Each accepted row stores source filename, file size, SHA-256 when Web Crypto is available, worksheet, physical source row and original raw values. CSV and XLSX share the same mapping and normalization pipeline. Duplicate workbook headers block import. PDF is stored only.

Data and file objects are session-only and clear on refresh. No FX conversion, durable audit history, database or server-side storage is implemented. Review mappings and rejected rows before import.
