import { expect, test } from '@playwright/test';

/**
 * Historical mics: the dropdown arrows and the graveyard.
 *
 * The arrow bug is a geometry bug, so it is checked as geometry: measure the
 * chevron's own box against the select's box, rather than trusting that a
 * class is present.
 */

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };

/** Where the chevron sits, from the computed background-position. */
async function arrowGeometry(page: import('@playwright/test').Page, label: string) {
  return page.getByLabel(label).evaluate((node) => {
    const style = getComputedStyle(node as HTMLElement);
    const box = (node as HTMLElement).getBoundingClientRect();
    const arrowSize = parseFloat(style.backgroundSize.split(' ')[0]);

    // Chrome resolves `right 12px center` to "calc(100% - 12px)", Safari to
    // "right 12px", and a plain offset stays "12px". Read all three as the
    // inset from the RIGHT edge where the first two apply.
    const raw = style.backgroundPositionX.trim();
    const insetMatch = raw.match(/(?:calc\(100% -\s*|right\s+)([\d.]+)px/);
    const arrowLeft = insetMatch
      ? box.width - parseFloat(insetMatch[1]) - arrowSize
      : parseFloat(raw) || 0;

    return {
      width: box.width,
      appearance: style.appearance,
      hasImage: style.backgroundImage !== 'none',
      arrowLeft,
      arrowSize,
      paddingRight: parseFloat(style.paddingRight),
      raw,
    };
  });
}

test.describe('Historical mics dropdowns', () => {
  for (const [name, size] of [['phone', PHONE], ['desktop', DESKTOP]] as const) {
    test(`arrows sit inside the box on ${name}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/historical-mics');

      for (const label of ['Borough', 'Running now or not', 'Sort']) {
        const geometry = await arrowGeometry(page, label);

        // The native arrow is off and ours is drawn.
        expect(geometry.appearance, `${label} appearance`).toBe('none');
        expect(geometry.hasImage, `${label} has a chevron`).toBe(true);

        // The whole chevron is inside the box, with room at the edge.
        const arrowRight = geometry.arrowLeft + geometry.arrowSize;
        expect(arrowRight, `${label} arrow right edge`).toBeLessThanOrEqual(geometry.width - 8);
        expect(geometry.arrowLeft, `${label} arrow left edge`).toBeGreaterThan(0);

        // Text stops before the chevron starts.
        const textEndsAt = geometry.width - geometry.paddingRight;
        expect(textEndsAt, `${label} text clears the arrow`).toBeLessThanOrEqual(geometry.arrowLeft);
      }

      // And the row itself does not spill sideways.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);

      await page.screenshot({
        path: `docs/design/historical-mics/selects-${name}.png`,
        clip: { x: 0, y: 0, width: size.width, height: Math.min(520, size.height) },
      });
    });
  }

  test('the graveyard line is on the page and Not running filters', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/historical-mics');

    await expect(
      page.getByText('The mic graveyard: venues that have run comedy before'),
    ).toBeVisible();

    // Count with no filter, then with Not running. It must narrow, not grow.
    const countText = () => page.getByText(/\d+ venues?$/).first().innerText();
    await expect.poll(async () => (await countText()).trim(), { timeout: 20_000 }).toMatch(/\d+ venues?/);
    const all = Number((await countText()).match(/(\d+)/)?.[1] ?? 0);
    expect(all).toBeGreaterThan(0);

    await page.getByLabel('Running now or not').selectOption('not-running');
    await expect.poll(async () => Number((await countText()).match(/(\d+)/)?.[1] ?? -1)).toBeLessThan(all);
  });

  test('signed out sees a sign in link instead of the comment form', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/historical-mics');

    const firstExpander = page.getByRole('button', { name: /^Comments/ }).first();
    await expect(firstExpander).toBeVisible({ timeout: 20_000 });
    await firstExpander.click();

    await expect(page.getByText('to post an update.').first()).toBeVisible();
    await expect(page.getByLabel('What happened')).toHaveCount(0);
  });
});

/**
 * The map: tombstone shape, the three-colour key, and letting go of a venue.
 *
 * Mapbox needs a token from an edge function, so if the map cannot draw here
 * these skip rather than fail. The shape and the key are DOM, so they are
 * checked either way.
 */
test.describe('Historical mics map', () => {
  for (const [name, size] of [['phone', PHONE], ['desktop', DESKTOP]] as const) {
    test(`tombstone arch and controls on ${name}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/historical-mics');

      await page.getByRole('button', { name: /Switch to map view/i }).click();

      const shell = page.locator('[data-testid="venue-map-shell"]');
      await expect(shell).toBeVisible({ timeout: 20_000 });

      const shape = await shell.evaluate((node) => {
        const style = getComputedStyle(node as HTMLElement);
        const box = (node as HTMLElement).getBoundingClientRect();
        return {
          width: box.width,
          height: box.height,
          topLeft: parseFloat(style.borderTopLeftRadius),
          topRight: parseFloat(style.borderTopRightRadius),
          bottomLeft: parseFloat(style.borderBottomLeftRadius),
          bottomRight: parseFloat(style.borderBottomRightRadius),
          borderWidth: parseFloat(style.borderTopWidth),
        };
      });

      // A full arch: the top radius is half the width. Flat bottom.
      expect(Math.abs(shape.topLeft - shape.width / 2)).toBeLessThanOrEqual(2);
      expect(Math.abs(shape.topRight - shape.width / 2)).toBeLessThanOrEqual(2);
      expect(shape.bottomLeft).toBe(0);
      expect(shape.bottomRight).toBe(0);

      // A white border thick enough to read as a headstone edge.
      expect(shape.borderWidth).toBeGreaterThanOrEqual(8);
      expect(shape.borderWidth).toBeLessThanOrEqual(10);

      // Tall enough that the arch does not eat the whole map.
      expect(shape.height).toBeGreaterThan(shape.width / 2 + 120);

      // The page still does not scroll sideways.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);

      await page.screenshot({ path: `docs/design/historical-mics/map-${name}.png`, fullPage: false });
    });
  }

  test('the key says exactly the three colours, with counts', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto('/historical-mics');
    await page.getByRole('button', { name: /Switch to map view/i }).click();

    const key = page.locator('[data-testid="venue-map-key"]');
    await expect(key).toBeVisible({ timeout: 20_000 });

    const rows = key.locator('li');
    await expect(rows).toHaveCount(3);

    const text = (await key.innerText()).replace(/\s+/g, ' ');
    expect(text).toContain('Comediq featured mics');
    expect(text).toContain('Active mics');
    expect(text).toContain('Inactive mics, the graveyard');
    // Real counts, not placeholders.
    expect(text).toMatch(/\(\d+\)/);

    // The swatches are circles in the three colours, no pills, no caps.
    const swatches = await key.locator('span[aria-hidden="true"]').evaluateAll((nodes) =>
      nodes.map((node) => {
        const style = getComputedStyle(node as HTMLElement);
        return { radius: style.borderRadius, bg: style.backgroundColor };
      }),
    );
    expect(swatches).toHaveLength(3);
    for (const swatch of swatches) expect(swatch.radius).toMatch(/9999px|50%/);
    expect(swatches[0].bg).toBe('rgb(15, 42, 92)');
    expect(swatches[1].bg).toBe('rgb(143, 194, 245)');
    expect(swatches[2].bg).toBe('rgb(255, 255, 255)');
  });
});
