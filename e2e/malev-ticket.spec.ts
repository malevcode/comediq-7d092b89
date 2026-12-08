import { expect, test } from '@playwright/test';

/**
 * The Malev & Friends ticket, end to end, on a phone.
 *
 * Run at 390px because that is where nearly everybody opens it: the link goes
 * out in an Instagram story and a reminder email. The landscape ticket is a
 * desktop case, so it is checked second.
 *
 * This reserves a REAL spot against the live database, because the reserve
 * function is the thing being tested. The rows it writes are marked: the name
 * starts with "E2E TEST" and the email is @example.com, so they are obvious in
 * /admin/reservations. They are left behind on purpose, per the project's
 * add-only rule, and the run cancels its own reservation at the end so it never
 * counts towards the heads at the door.
 */

const PHONE = { width: 390, height: 844 };

function uniqueName() {
  return `E2E TEST ${Date.now().toString().slice(-6)}`;
}

test.describe('Malev & Friends ticket', () => {
  test.describe.configure({ mode: 'serial' });

  test('reserve, see the ticket, save it, reopen it, cancel it', async ({ page }) => {
    await page.setViewportSize(PHONE);

    const name = uniqueName();
    const downloads: string[] = [];
    page.on('download', (download) => downloads.push(download.suggestedFilename()));

    /* ----------------------------- reserve ----------------------------- */
    await page.goto('/MalevAndFriends');

    // The page reads the show out of the database; nothing is hardcoded.
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await page.locator("#res-name").fill(name);
    await page.locator("#res-email").fill('e2e@example.com');
    await page.getByRole('button', { name: /reserve my spot/i }).click();

    /* ------------------------------ ticket ----------------------------- */
    const ticket = page.getByTestId('show-ticket');
    await expect(ticket).toBeVisible({ timeout: 20_000 });

    // Stacked on a phone: body above, stub below, both present.
    await expect(ticket.getByTestId('show-ticket-body')).toBeVisible();
    await expect(ticket.getByTestId('show-ticket-stub')).toBeVisible();

    const bodyBox = await ticket.getByTestId('show-ticket-body').boundingBox();
    const stubBox = await ticket.getByTestId('show-ticket-stub').boundingBox();
    expect(bodyBox).not.toBeNull();
    expect(stubBox).not.toBeNull();
    // The stub sits UNDER the body, not beside it.
    expect(stubBox!.y).toBeGreaterThan(bodyBox!.y + bodyBox!.height - 1);

    // It is filled in with their details, the real date and a ticket number.
    await expect(ticket.getByTestId('ticket-name')).toHaveText(name);
    const ticketNo = (await ticket.getByTestId('ticket-no').innerText()).trim();
    expect(ticketNo).toMatch(/^\d{4}$/);
    expect(ticketNo).not.toBe('0000');
    const ticketText = (await ticket.innerText()).replace(/\s+/g, ' ');
    expect(ticketText).toContain('Malev');
    expect(ticketText).toMatch(/Show #\d+/);
    expect(ticketText).toMatch(/Sat [A-Z][a-z]{2} \d{1,2}/);
    expect(ticketText).toMatch(/\d{1,2}:\d{2} (AM|PM)/);
    expect(ticketText).toContain('Admit one');

    // Nothing scrolls sideways on a phone.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);

    await page.screenshot({ path: 'docs/design/malev-friends-ticket/shot-phone-390.png', fullPage: true });

    /* ---------------------------- the buttons --------------------------- */
    // .ics, with a 2 hour alarm in it.
    const icsDownload = page.waitForEvent('download');
    await page.getByTestId('ticket-calendar').click();
    const ics = await icsDownload;
    expect(ics.suggestedFilename()).toMatch(/\.ics$/);
    const icsPath = await ics.path();
    if (icsPath) {
      const { readFileSync } = await import('node:fs');
      const text = readFileSync(icsPath, 'utf8');
      expect(text).toContain('BEGIN:VALARM');
      expect(text).toContain('TRIGGER:-PT2H');
      expect(text).toContain('America/New_York');
      expect(text).toContain('Brooklyn Art Haus');
    }

    // A Google Calendar link with real times on it.
    const googleHref = await page.getByTestId('ticket-google-calendar').getAttribute('href');
    expect(googleHref).toContain('calendar.google.com');
    expect(googleHref).toMatch(/dates=\d{8}T\d{6}Z%2F\d{8}T\d{6}Z/);

    // Save ticket: a PNG really comes out.
    const pngDownload = page.waitForEvent('download', { timeout: 40_000 });
    await page.getByTestId('ticket-save').click();
    const png = await pngDownload;
    expect(png.suggestedFilename()).toMatch(/\.png$/);
    const pngPath = await png.path();
    if (pngPath) {
      const { statSync } = await import('node:fs');
      // A blank canvas is a few hundred bytes. A drawn ticket is far bigger.
      expect(statSync(pngPath).size).toBeGreaterThan(20_000);
    }

    /* ------------------------- reopen the link ------------------------- */
    const linkText = await page.getByTestId('ticket-link').innerText();
    const permalink = linkText.match(/\/t\/([A-Z0-9]+)/i)?.[0];
    expect(permalink).toBeTruthy();

    await page.goto(permalink!);
    const reopened = page.getByTestId('show-ticket');
    await expect(reopened).toBeVisible({ timeout: 20_000 });
    await expect(reopened.getByTestId('ticket-name')).toHaveText(name);
    await expect(reopened.getByTestId('ticket-no')).toHaveText(ticketNo);

    /* ------------------------------ cancel ----------------------------- */
    await page.getByTestId('ticket-cancel').click();
    await expect(page.getByTestId('ticket-cancelled')).toBeVisible({ timeout: 20_000 });

    // And it stays cancelled when reopened.
    await page.goto(permalink!);
    await expect(page.getByTestId('ticket-cancelled')).toBeVisible({ timeout: 20_000 });
  });

  test('the story image is 1080x1920', async ({ page }) => {
    await page.setViewportSize(PHONE);

    // Any existing ticket will do for the image; this does not reserve again.
    await page.goto('/MalevAndFriends');
    await page.locator("#res-name").fill(uniqueName());
    await page.locator("#res-email").fill('e2e@example.com');
    await page.getByRole('button', { name: /reserve my spot/i }).click();
    await expect(page.getByTestId('show-ticket')).toBeVisible({ timeout: 20_000 });

    const download = page.waitForEvent('download', { timeout: 40_000 });
    await page.getByTestId('ticket-story').click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/-story\.png$/);

    const path = await file.path();
    expect(path).toBeTruthy();

    // Measure the PNG header rather than trusting the filename.
    const { readFileSync } = await import('node:fs');
    const buffer = readFileSync(path!);
    expect(buffer.subarray(1, 4).toString()).toBe('PNG');
    expect(buffer.readUInt32BE(16)).toBe(1080);
    expect(buffer.readUInt32BE(20)).toBe(1920);

    // Tidy up after itself: this run's spot should not hold a seat.
    await page.getByTestId('ticket-cancel').click();
    await expect(page.getByTestId('ticket-cancelled')).toBeVisible({ timeout: 20_000 });
  });

  test('landscape on a desktop width, with the stub beside the body', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    await page.goto('/MalevAndFriends');
    await page.locator("#res-name").fill(uniqueName());
    await page.locator("#res-email").fill('e2e@example.com');
    await page.getByRole('button', { name: /reserve my spot/i }).click();

    const ticket = page.getByTestId('show-ticket');
    await expect(ticket).toBeVisible({ timeout: 20_000 });

    const bodyBox = await ticket.getByTestId('show-ticket-body').boundingBox();
    const stubBox = await ticket.getByTestId('show-ticket-stub').boundingBox();
    // Side by side: the stub starts to the RIGHT of the body and shares its top.
    expect(stubBox!.x).toBeGreaterThan(bodyBox!.x + bodyBox!.width - 2);
    expect(Math.abs(stubBox!.y - bodyBox!.y)).toBeLessThan(4);

    // The element, not the viewport: a full-page shot of this page is mostly
    // footer, and scrolls away from the thing being looked at.
    await ticket.screenshot({ path: 'docs/design/malev-friends-ticket/shot-desktop-1280.png' });

    await page.getByTestId('ticket-cancel').click();
    await expect(page.getByTestId('ticket-cancelled')).toBeVisible({ timeout: 20_000 });
  });
});
