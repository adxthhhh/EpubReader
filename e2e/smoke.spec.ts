import { expect, test } from '@playwright/test';

test('library renders empty state and import button', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Folio' })).toBeVisible();
  await expect(page.getByText('Your library is empty')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import EPUB' })).toBeVisible();
});

