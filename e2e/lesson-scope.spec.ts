import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const width of [320, 380, 1280]) {
  test(`keyboard bypass and score wording at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('.');

    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(page.getByRole('link', { name: /^Skip to/ })).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    const main = page.getByRole('main');
    await expect(main).toBeFocused();
    await expect(main).toHaveAttribute('id', 'main-content');
    await page.keyboard.press('Tab');
    expect(await main.evaluate((landmark) => landmark.contains(document.activeElement))).toBe(true);

    await page.getByRole('button', { name: 'What is the score?' }).click();
    await expect(page.getByText(/A finite zero means consistency/)).toBeVisible();
    await page.getByRole('button', { name: 'What is noise p?' }).click();
    await expect(page.getByText(/A run with no flips still gives it a score of zero/)).toBeVisible();

    const result = await new AxeBuilder({ page })
      .include('.cl-skip-link')
      .include('.help-wrap')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(result.violations).toEqual([]);
  });
}
