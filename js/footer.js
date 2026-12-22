// FinSys VA — footer navigation and product notices.
(function () {
  const LAST_UPDATED = '23 December 2026';
  const LEGAL = {
    terms: {
      title: 'Terms of Use',
      paragraphs: [
        'FinSys VA is a browser-based financial workflow tool intended to help users import, inspect, reconcile, compare, and analyse financial records. These terms describe the expected use of the application; they do not create a service-level commitment or replace any agreement that may apply separately.',
        'You are responsible for ensuring that you have the authority and a lawful basis to access, upload, process, and retain every file and record you use with FinSys VA. Do not import information that you are not authorised to handle.',
        'You remain responsible for the completeness, accuracy, currency, classification, and interpretation of source data, field mappings, assumptions, and engine settings. Review source records and generated results before using them for bookkeeping, reporting, payment, payroll, tax, audit, or other operational decisions.',
        'Matching, duplicate detection, entity resolution, calculations, discrepancy analysis, and suggested corrections are decision-support outputs. They may be incomplete or incorrect, particularly where source data is missing, ambiguous, inconsistent, or mapped incorrectly. A suggested match is not proof that two records represent the same transaction.',
        'Do not use the application to violate applicable law, infringe another person’s rights, interfere with the application, bypass safeguards, introduce malicious content, or attempt unauthorised access to systems or data.',
        'The application and its features may change, become unavailable, or contain defects. No uptime, support response, data recovery, or feature-availability commitment is stated by this prototype. Export or retain your own authorised source files and independently preserve records required for your work.',
        'These notices do not grant rights beyond those available under applicable law. If a provision is unenforceable in a particular jurisdiction, the remaining provisions continue to apply to the extent permitted by law.'
      ]
    },
    privacy: {
      title: 'Privacy Policy',
      paragraphs: [
        'This notice explains the data handling visible in the current FinSys VA browser application. It is a product-level description, not a representation that the application has completed an independent privacy or security certification.',
        'When you import supported data, the application reads it in the browser to prepare tables, suggest or apply field mappings, validate records, and run the available financial analysis tools. Imported datasets, mapping profiles, workspace data, and execution/audit history are stored locally in your browser using IndexedDB. The current implementation does not provide a server-backed account or cloud workspace. Browser-local storage is not synced across devices and is not a substitute for a managed backup.',
        'Stored records can remain available after a refresh or browser restart on the same browser profile. Clearing site data, browser storage failures, or device loss can remove them. Do not treat browser storage as a managed backup or as a shared system of record. Export important results and retain original source files in a controlled location.',
        'The application code reviewed for this release does not implement a first-party upload endpoint, analytics account, or advertising profile. This does not mean that every network request is local: the page loads interface assets and libraries from external providers, including content delivery and font services. Those providers may receive connection information such as an IP address, browser details, and requested resource information when your browser retrieves their resources. Their handling is governed by their own notices and practices.',
        'Financial files may contain personal, employee, customer, supplier, banking, or other confidential information. Import only information you are authorised to process, limit it to what is necessary, and use a trusted device and browser. Avoid shared or public devices for sensitive work.',
        'The current application does not expose an in-product privacy request, account deletion, or persistent data-retention control. Since session data is held in browser memory, ending the page session clears that working state; this should not be confused with a verified secure-erasure process for every browser, operating system, backup, or third-party resource.',
        'No contact address or designated privacy officer is published in the current application. Do not assume that this notice establishes a formal request channel. Any additional controller identity, jurisdiction-specific rights process, or contact details must be supplied by the service operator before those details can be stated here.'
      ]
    },
    disclaimer: {
      title: 'Disclaimer',
      paragraphs: [
        'FinSys VA provides software-assisted financial data handling and analysis. It is not an accounting firm, audit firm, tax adviser, lawyer, bank, payment processor, or regulated financial institution, and the application does not provide professional accounting, assurance, tax, legal, or investment advice.',
        'Engine results depend on the source records, selected tables, field mappings, configuration, and implemented rules. Incorrect or incomplete inputs can produce misleading results. Exact matches, candidate matches, duplicate indicators, entity groupings, calculated totals, and discrepancy combinations require review in the context of the underlying documents and business process.',
        'A calculation or reconciliation result is not an audit opinion. It is not proof of payment or settlement, a fraud determination, or authorisation to post an adjustment. The application does not independently verify the authenticity of imported documents or the truth of their contents.',
        'Users should maintain appropriate approval, segregation-of-duties, review, record-retention, and backup procedures outside this prototype. Do not rely on the application as the sole control for a material financial decision.',
        'Features and supported formats are limited to what the current release actually implements. In particular, PDF parsing is outside the current supported import scope. XLSX workbook handling and structured CSV/JSON-style data workflows have distinct capabilities; consult the interface and verify each operation before relying on it.',
        'Nothing in this notice excludes or limits a right or responsibility that cannot lawfully be excluded or limited under applicable law.'
      ]
    },
    cookies: {
      title: 'Cookie and Browser Storage Notice',
      paragraphs: [
        'The current FinSys VA application uses IndexedDB in your browser to persist imported datasets, mapping profiles, workspace data, and execution/audit history. It does not intentionally use first-party cookies, localStorage, or sessionStorage for those records.',
        'Stored records are tied to the current browser profile and device; they are not cloud-synced. Removing site data or losing the device may remove them. This behaviour is not a promise of forensic or secure deletion from every browser, operating-system, backup, or third-party location.',
        'The page retrieves some interface assets and libraries from external providers, including content delivery networks and font services. Those requests are made by your browser and may be subject to the providers’ own cookie, logging, and privacy practices. FinSys VA does not control those third-party practices.',
        'This notice does not claim that every third-party dependency is cookie-free or that the application has been independently tested for all browser storage behaviour. Browser extensions, security software, hosting infrastructure, and future dependency changes may also affect network or storage behaviour.'
      ]
    }
  };

  function openLegal(key) {
    const item = LEGAL[key];
    const title = document.getElementById('legal-title');
    const body = document.getElementById('legal-body');
    if (!item || !title || !body) return;
    title.textContent = item.title;
    body.replaceChildren();
    item.paragraphs.forEach(function (copy) {
      const paragraph = document.createElement('p');
      paragraph.textContent = copy;
      body.appendChild(paragraph);
    });
    const updated = document.createElement('p');
    updated.className = 'text-xs pt-3 mt-4 border-t border-m3-surfaceVariant';
    updated.textContent = 'Last updated: ' + LAST_UPDATED + '. These product notices describe the current browser application and may be revised as its features and data practices change.';
    body.appendChild(updated);
    openModal('legal-modal');
  }

  document.addEventListener('click', function (event) {
    const legal = event.target.closest('[data-legal]');
    if (legal) {
      openLegal(legal.dataset.legal);
      return;
    }
    const nav = event.target.closest('[data-nav]');
    if (nav) {
      const button = document.getElementById('nav-' + nav.dataset.nav);
      if (button) button.click();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeModal('legal-modal');
  });

  function enrichFooter() {
    const footer = document.getElementById('app-footer');
    if (!footer) return;
    const engineList = footer.querySelector('nav[aria-label="Engines"] ul');
    if (engineList) {
      const entries = [
        ['features', 'FinSys Features'],
        ['calculator', 'Calculator & Math'],
        ['patcheditor', 'Excel Patch Editor']
      ];
      entries.forEach(function (entry) {
        if (engineList.querySelector('[data-nav="' + entry[0] + '"]')) return;
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.nav = entry[0];
        button.className = 'footer-link';
        button.textContent = entry[1];
        item.appendChild(button);
        engineList.appendChild(item);
      });
    }
    const description = footer.querySelector('.max-w-md');
    if (description) {
      description.textContent = 'A browser-based workspace for importing structured financial data, reviewing source records, mapping fields, and running reconciliation and analysis workflows. Results are decision-support outputs and should be checked against the original records before use.';
    }
    const copyright = footer.querySelector('.border-t img')?.parentElement?.querySelector('span');
    if (copyright) copyright.textContent = '© 2026 FinSys VA. All rights reserved.';
    const repeatedLegal = footer.querySelector('.border-t ul');
    if (repeatedLegal) {
      repeatedLegal.querySelectorAll('[data-legal]').forEach(function (button) {
        button.closest('li')?.remove();
      });
      const version = repeatedLegal.querySelector('li');
      if (version) version.textContent = 'Product information and policies';
      repeatedLegal.setAttribute('aria-label', 'Footer information');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', enrichFooter, { once: true });
  } else {
    enrichFooter();
  }

  window.FinSysFooter = Object.freeze({
    legalKeys: Object.freeze(Object.keys(LEGAL)),
    openLegal: openLegal
  });
})();
