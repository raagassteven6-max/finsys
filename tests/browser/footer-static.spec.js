import { test, expect } from '@playwright/test';

test('served footer source contains the FinSys VA attribution and all static destinations', async ({ page }) => {
  const response = await page.request.get('/');
  expect(response.ok()).toBeTruthy();
  const html = await response.text();
  expect(html).toContain('&copy; 2026 FinSys VA. All rights reserved.');
  expect(html).not.toContain('Steven Edward R.');
  for (const key of ['features', 'overview', 'matcher', 'resolver', 'duplicates', 'calculator', 'gapfinder', 'patcheditor', 'files']) {
    expect(html).toContain('data-nav="' + key + '"');
  }
  for (const key of ['terms', 'privacy', 'disclaimer', 'cookies']) {
    expect(html).toContain('data-legal="' + key + '"');
  }
});
