import { expect, test } from '@playwright/test';

const DOIS = [
  '10.1007/978-3-642-10366-7_35',
  '10.1007/978-3-031-91820-9_10',
  '10.1109/tifs.2020.3045904',
  '10.1007/s00145-026-09584-7',
  '10.1109/tifs.2022.3215913',
  '10.46586/tches.v2024.i4.335-354',
];

test('Further reading is visible outside main with pinned matching links', async ({ page }) => {
  await page.goto('.');
  const section = page.locator('#further-reading');
  await expect(section.getByRole('heading', { name: 'Further reading' })).toBeVisible();
  expect(await section.evaluate((node) => node.closest('main') === null)).toBe(true);
  const links = section.locator('a');
  await expect(links).toHaveCount(8);
  await expect(links.nth(0)).toHaveText('Official source (no DOI)');
  await expect(links.nth(0)).toHaveAttribute('href', 'https://eprint.iacr.org/2026/472');
  for (const [index, doi] of DOIS.entries()) {
    const linkIndex = index < 4 ? index + 1 : index + 2;
    await expect(links.nth(linkIndex)).toHaveText(`doi:${doi}`);
    await expect(links.nth(linkIndex)).toHaveAttribute('href', `https://doi.org/${doi}`);
  }
  await expect(links.nth(5)).toHaveText('Official source (no DOI)');
  await expect(links.nth(5)).toHaveAttribute('href', 'https://eprint.iacr.org/2026/1712');
  await expect(section.locator('ul > li')).toHaveCount(8);
});

test('Further reading remains visible when a Challenge deep link is active', async ({ page }) => {
  await page.goto('./#challenge');
  await expect(page.locator('#student-code')).toBeVisible({ timeout: 180_000 });
  await expect(page.locator('#further-reading')).toBeVisible();
  await expect(page.locator('#further-reading ul > li')).toHaveCount(8);
  await expect(page.locator('#challenge')).toHaveAttribute('data-runner-release', '2026.12.10.1');
});
