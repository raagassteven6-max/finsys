import { test, expect } from '@playwright/test';

test('footer exposes every workspace destination and a single FinSys VA copyright', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('#app-footer');
  for (const key of ['features', 'overview', 'matcher', 'resolver', 'duplicates', 'calculator', 'gapfinder', 'patcheditor', 'files']) {
    await expect(footer.locator('[data-nav="' + key + '"]')).toHaveCount(1);
  }
  for (const key of ['terms', 'privacy', 'disclaimer', 'cookies']) {
    await expect(footer.locator('[data-legal="' + key + '"]')).toHaveCount(1);
  }
  await expect(footer).toContainText('© 2026 FinSys VA. All rights reserved.');
  await expect(footer).not.toContainText('Steven Raagas');
  await expect(footer.locator('.border-t ul [data-legal]')).toHaveCount(0);
});

test('all footer legal notices open complete, distinct and current content', async ({ page }) => {
  await page.goto('/');
  const cases = [
    ['terms', 'Terms of Use', 'authorised', 'source records'],
    ['privacy', 'Privacy Policy', 'stored locally in your browser using IndexedDB', 'external providers'],
    ['disclaimer', 'Disclaimer', 'not an accounting firm', 'not proof of payment'],
    ['cookies', 'Cookie and Browser Storage Notice', 'localStorage', 'third-party practices']
  ];
  for (const [key, heading, first, second] of cases) {
    await page.locator('#app-footer [data-legal="' + key + '"]').click();
    await expect(page.locator('#legal-modal')).toBeVisible();
    await expect(page.locator('#legal-title')).toHaveText(heading);
    await expect(page.locator('#legal-body')).toContainText(first);
    await expect(page.locator('#legal-body')).toContainText(second);
    await expect(page.locator('#legal-body')).toContainText('Last updated: 23 December 2026');
    await expect(page.locator('#legal-body')).not.toContainText('Steven Edward R.');
    await page.locator('#legal-modal button[aria-label="Close"]').click();
  }
});

test('footer engine links reuse the existing application navigation controls', async ({ page }) => {
  await page.goto('/');
  for (const [key, panel] of [['calculator', 'calculator'], ['patcheditor', 'patcheditor'], ['matcher', 'matcher'], ['files', 'files']]) {
    await page.locator('#app-footer [data-nav="' + key + '"]').click();
    await expect(page.locator('#nav-' + key)).toBeVisible();
    await expect(page.locator('sl-tab-panel[name="' + panel + '"]')).toHaveAttribute('aria-hidden', 'false');
  }
});
