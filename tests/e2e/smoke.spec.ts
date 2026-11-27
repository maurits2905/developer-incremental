import { test, expect, type ConsoleMessage } from '@playwright/test';

test.describe('coreloop smoke', () => {
  test('boots, plays a basic loop, and switches panels without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m: ConsoleMessage) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

    await page.goto('/');
    await expect(page.locator('.shell')).toBeVisible();
    await expect(page.locator('.titlebar .brand')).toContainText('coreloop');

    // write some code by hand
    const writeBtn = page.locator('button:has-text("Write Code")');
    for (let i = 0; i < 20; i++) await writeBtn.click();

    // LoC should be well above zero in the sidebar registry
    const locRow = page.locator('.reg-row:has-text("Lines of Code") .rval');
    await expect(locRow).not.toHaveText('0');

    // buy the first Snippet producer (should be affordable after writing code)
    const snippet = page.locator('.buyrow', { hasText: 'Snippet' }).first();
    await snippet.click();
    await expect(page.locator('.buyrow:has-text("Snippet") .count').first()).toContainText('×1');

    // open the command palette and navigate
    await page.keyboard.press('Control+p');
    await expect(page.locator('.palette')).toBeVisible();
    await page.keyboard.press('Escape');

    // switch to Preferences and change the theme
    const acts = page.locator('.activitybar .act');
    await acts.last().click();
    await expect(page.locator('.section-title')).toContainText('Workspace Preferences');
    const themeSelect = page.locator('select').first();
    await themeSelect.selectOption('light');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // terminal panel shows log output
    await expect(page.locator('.bottompanel-body')).toContainText('[unlock]');

    expect(errors, `console errors:\n${errors.join('\n')}`).toHaveLength(0);
  });

  test('save persists across reload', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.shell')).toBeVisible();
    const writeBtn = page.locator('button:has-text("Write Code")');
    for (let i = 0; i < 30; i++) await writeBtn.click();
    // force a save via status bar
    await page.locator('.statusbar .st:has-text("saved")').click();
    await page.waitForTimeout(300);

    await page.reload();
    await expect(page.locator('.shell')).toBeVisible();
    const locRow = page.locator('.reg-row:has-text("Lines of Code") .rval');
    await expect(locRow).not.toHaveText('0');
  });
});
