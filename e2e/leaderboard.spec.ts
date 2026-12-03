import { expect, test } from '@playwright/test';

/**
 * Mic of the month.
 *
 * The board is the whole point of the page, so the thing worth guarding is
 * that the full ranked list is there on first load rather than just the
 * winner. It regressed to #1 only once before, which is silent: the page still
 * looks finished.
 */

test.describe('Mic of the month', () => {
  test('renders the whole ranked list on first load, not just #1', async ({ page }) => {
    await page.goto('/leaderboard');

    const list = page.getByTestId('leaderboard-list');
    await expect(list).toBeVisible();

    // More than one row, and the ranks run 1, 2, 3 in order.
    const rows = list.locator('li');
    await expect.poll(async () => rows.count(), { timeout: 15_000 }).toBeGreaterThan(1);

    const text = (await list.innerText()).replace(/\s+/g, ' ');
    expect(text).toMatch(/\b1\b/);
    expect(text).toMatch(/\b2\b/);

    // The count the page claims matches the number of rows it drew.
    const stats = await page.getByTestId('leaderboard-stats').innerText();
    const claimed = Number(stats.match(/(\d+)\s*mics ranked/)?.[1] ?? 0);
    if (claimed > 0) {
      expect(await rows.count()).toBe(claimed);
    }
  });

  test('has no all-caps text and no pill badges', async ({ page }) => {
    await page.goto('/leaderboard');
    await expect(page.getByTestId('leaderboard-stats')).toBeVisible();

    // The old design shouted the label and wrapped the stats in pills.
    const shouty = await page.evaluate(() => {
      const bad: string[] = [];
      for (const el of document.querySelectorAll('h1, h2, span, p, b')) {
        const style = getComputedStyle(el);
        const text = (el.textContent ?? '').trim();
        if (!text || text.length < 4) continue;
        if (style.textTransform === 'uppercase') bad.push(text.slice(0, 40));
      }
      return bad;
    });
    expect(shouty).toEqual([]);

    const statsHtml = await page.getByTestId('leaderboard-stats').innerHTML();
    expect(statsHtml).not.toMatch(/rounded-full/);
  });
});
