# FinSys VA Footer and Policy Review

**Reviewed:** 18 December 2026  
**Scope:** `raagassteven6-max/finsys`, branch `main`

## Footer destinations

The footer provides navigation to the dashboard, feature overview, reconciliation matcher, entity resolver, duplicate inspector, calculator, discrepancy solver, Excel patch editor, and file manager. These controls reuse the application's existing drawer navigation rather than introducing a second engine-routing mechanism.

The Legal section opens the following in-app notices:

- Terms of Use
- Privacy Policy
- Disclaimer
- Cookie and Browser Storage Notice

Repeated legal shortcuts were removed from the footer's lower utility row. The copyright attribution is now **© 2026 FinSys VA. All rights reserved.** No individual name is used.

## Product behaviour reflected in the notices

- Imported structured records and working datasets are processed by the browser application and kept in in-memory session state.
- The current implementation does not provide a server-backed account, cloud workspace, or persistent audit-history service.
- Refreshing or closing the page can clear active imported data and results. The application is not a backup or system of record.
- The page loads third-party interface assets and libraries, including content delivery and font resources. The notices therefore do not claim that every network request is local or that external providers receive no connection information.
- The current application code does not intentionally write first-party cookies or use localStorage/sessionStorage for imported financial records. Third-party dependency behaviour is outside the application's control.
- Financial analysis output is decision support and requires review against source records. It is not professional accounting, audit, tax, legal, or payment confirmation.
- PDF parsing is outside the supported import scope.

## Items not asserted because the repository does not establish them

The footer does not invent a legal entity, registered address, privacy officer, support email, designated privacy-request channel, security certification, service-level commitment, or jurisdiction-specific compliance statement. Those details must be supplied and verified by the service operator before they can be represented as facts.

The notices describe the implementation visible in this repository and should receive appropriate legal and privacy review before being treated as binding legal terms or as a substitute for a complete jurisdiction-specific privacy notice.

## Regression coverage

`tests/browser/footer.spec.js` verifies footer destinations, single branded copyright attribution, the four legal modal contents, last-updated copy, and reuse of the existing application navigation controls.
