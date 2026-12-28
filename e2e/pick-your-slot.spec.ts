import { expect, test, type BrowserContext, type Page } from '@playwright/test';

/**
 * Pick-your-slot at Crash Landing Comedy, on a phone: sign up, check in, tap a
 * number, move, cancel, Back.
 *
 * NOTHING HERE TOUCHES THE REAL DATABASE. Every request that leaves localhost
 * is answered by the small fake below, which copies the rules in
 * 20261203120000_allow_number_picks.sql and 20261116130000 (check_in_mic).
 * An endpoint the fake does not know gets an empty answer, never the network.
 *
 *   npx vite build
 *   PW_SHELL=/path/to/chrome npx playwright test pick-your-slot --config playwright.local.config.ts
 *
 * The direct-link cases need the fix in PR #438 (the page used to bounce first-time visitors).
 *
 * Set SHOTS=some/folder to keep a screenshot of each case.
 */

const MIC_ID = '0e94c622-2b8b-4c7c-a4d0-3f1937d3c1fd';
const PAGE = '/mic/red-eye-hell-s-kitchen/signup';
const VENUE = { latitude: 40.75773643365, longitude: -73.99256850313 };
const FAR_AWAY = { latitude: 40.6782, longitude: -73.9442 };
const ME = '11111111-1111-4111-8111-111111111111';
const RIVAL = '22222222-2222-4222-8222-222222222222';
/** Monday, 7:45 PM in New York: check-in opened at 7:30 for the 8:00 mic. */
const MIC_NIGHT = '2027-01-04T19:45:00-05:00';

test.use({
  viewport: { width: 390, height: 844 },
  timezoneId: 'America/New_York',
  geolocation: VENUE,
  permissions: ['geolocation'],
  serviceWorkers: 'block',
});

type Signup = {
  id: string;
  user_id: string;
  guest_name: string;
  status: 'confirmed' | 'cancelled';
  preferred_position: number | null;
  created_at: string;
};

function metersBetween(aLat: number, aLng: number, bLat: number, bLng: number) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(bLat - aLat) / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

class FakeDatabase {
  signups: Signup[] = [];
  checkedInAt = new Map<string, string>();

  add(userId: string, name: string, position: number | null = null, here = false) {
    const row: Signup = {
      id: `signup-${this.signups.length + 1}`,
      user_id: userId,
      guest_name: name,
      status: 'confirmed',
      preferred_position: position,
      created_at: `2027-01-02T12:00:${String(this.signups.length).padStart(2, '0')}Z`,
    };
    this.signups.push(row);
    if (here) this.checkedInAt.set(userId, '2027-01-05T00:35:00Z');
    return row;
  }

  mine() {
    return this.signups.find((s) => s.user_id === ME && s.status === 'confirmed');
  }

  lineup() {
    const live = this.signups.filter((s) => s.status === 'confirmed');
    const taken = new Set(live.map((s) => s.preferred_position).filter((n) => n !== null));
    let next = 1;
    const free = () => {
      while (taken.has(next)) next += 1;
      return next++;
    };
    const here = (s: Signup) => this.checkedInAt.get(s.user_id) ?? null;
    const slot = new Map<string, number>();
    live.filter((s) => s.preferred_position !== null).forEach((s) => slot.set(s.id, s.preferred_position!));
    live.filter((s) => s.preferred_position === null && here(s)).forEach((s) => slot.set(s.id, free()));
    let last = Math.max(0, ...slot.values());
    live.filter((s) => !slot.has(s.id)).forEach((s) => slot.set(s.id, ++last));
    return live
      .map((s) => ({
        signup_id: s.id,
        user_id: s.user_id,
        display_name: s.guest_name,
        signed_up_at: s.created_at,
        checked_in_at: here(s),
        preferred_position: s.preferred_position,
        lineup_position: slot.get(s.id)!,
      }))
      .sort((a, b) => a.lineup_position - b.lineup_position);
  }

  /** [status, body] for a Supabase request. */
  answer(method: string, url: URL, body: any, signedIn: boolean): [number, unknown] {
    const name = url.pathname.replace('/rest/v1/', '');
    if (url.pathname === '/auth/v1/user') return [200, user];

    switch (name) {
      case 'open_mics_historical':
        if (url.searchParams.has('unique_identifier'))
          return [200, [{ unique_identifier: MIC_ID, slots_enabled: true, signup_method: 'comediq_slots', allow_number_picks: true }]];
        return [200, [micRow]];
      case 'mic_signup_events':
        return [200, [{ id: 'event-1', mic_id: MIC_ID, event_date: '2027-01-04', event_time: '8:00 PM', total_spots: 15, is_active: true }]];
      case 'profiles':
        return [200, [{ user_id: ME, username: 'testcomic', isadmin: false, subscription_plan: 'free', credits_balance: 0, is_comedian: true }]];
      case 'mic_signups':
        if (method === 'GET') return [200, this.signups];
        if (method === 'POST') return [201, [this.add(body.user_id, body.guest_name)]];
        if (method === 'PATCH') {
          const id = url.searchParams.get('id')!.replace('eq.', '');
          Object.assign(this.signups.find((s) => s.id === id)!, body);
          return [204, null];
        }
        break;
      case 'rpc/get_event_lineup_v2':
        // Granted to signed-in people only.
        return signedIn ? [200, this.lineup()] : [401, { code: '42501', message: 'permission denied' }];
      case 'rpc/check_in_mic': {
        const distance = Math.round(metersBetween(body.p_latitude, body.p_longitude, VENUE.latitude, VENUE.longitude));
        const allowed = 150 + Math.min(Math.max(body.p_accuracy_meters ?? 0, 0), 200);
        if (distance > allowed)
          return [200, { status: 'too_far', verified: false, distance_meters: distance, allowed_meters: allowed }];
        this.checkedInAt.set(ME, '2027-01-05T00:45:00Z');
        return [200, { status: 'checked_in', verified: true, distance_meters: distance }];
      }
      case 'rpc/claim_lineup_position': {
        const row = this.signups.find((s) => s.id === body.p_signup_id)!;
        if (!this.checkedInAt.has(row.user_id)) return [400, { message: 'Check in at the venue to pick your number.' }];
        const holder = this.signups.find(
          (s) => s.status === 'confirmed' && s.preferred_position === body.p_position && s.id !== row.id,
        );
        if (holder) return [400, { code: 'P0001', message: 'taken' }];
        row.preferred_position = body.p_position;
        return [200, body.p_position];
      }
    }
    if (name === 'rpc/is_mic_admin') return [200, false];
    // Mic of the Day, which the mic list draws: nothing pinned.
    if (name === 'rpc/motd_week') return [200, { today: '2027-01-04', config: {}, days: [], mine: [] }];
    return [200, name.startsWith('rpc/') ? null : []];
  }
}

const user = {
  id: ME, aud: 'authenticated', role: 'authenticated', email: 'comic@example.com', phone: '',
  user_metadata: {}, app_metadata: {}, created_at: '2026-01-01T00:00:00Z',
};

const micRow = {
  unique_identifier: MIC_ID, open_mic: 'Crash Landing Comedy', day: 'Monday', start_time: '8:00 PM',
  latest_end_time: '9:30 PM', venue_name: 'Red Eye', borough: 'Manhattan', neighborhood: "Hell's Kitchen",
  location: '355 W 41st St, New York, NY', city: 'New York', status: 'verified', signup_enabled: true,
  signup_method: 'comediq_slots', slots_enabled: true, slot_duration_minutes: 5,
  submission_date: '2026-12-30T00:00:00Z', ...VENUE,
};

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

async function open(context: BrowserContext, db: FakeDatabase, { signedIn = true } = {}) {
  await context.clock.setFixedTime(new Date(MIC_NIGHT));
  await context.route(/.*/, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname === 'localhost') return route.continue();
    if (!url.hostname.endsWith('.supabase.co')) return route.abort();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: CORS });

    let body: any = null;
    try { body = request.postDataJSON(); } catch { /* not JSON */ }
    let [status, answer] = db.answer(request.method(), url, body, signedIn);
    // .single() and .maybeSingle() ask for one object instead of a list.
    if ((request.headers()['accept'] ?? '').includes('vnd.pgrst.object') && Array.isArray(answer)) {
      if (answer.length) answer = answer[0];
      else [status, answer] = [406, { code: 'PGRST116', details: 'The result contains 0 rows' }];
    }
    return route.fulfill({
      status, headers: CORS, contentType: 'application/json', body: status === 204 ? '' : JSON.stringify(answer),
    });
  });
  if (signedIn) {
    const session = {
      access_token: `e30.${Buffer.from(JSON.stringify({ sub: ME, exp: 4102444800 })).toString('base64url')}.x`,
      refresh_token: 'x', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user,
    };
    await context.addInitScript((value) => {
      localStorage.setItem('sb-wwqoztrqprqksdubjwgj-auth-token', value);
    }, JSON.stringify(session));
  }
}

const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
};
const square = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`number ${n}([.,]|$)`) });
const checkInButton = (page: Page) => page.getByRole('button', { name: /check me in/i });

test('signed out: asks you to sign in and comes back here', async ({ context, page }) => {
  await open(context, new FakeDatabase(), { signedIn: false });
  await page.goto(PAGE);
  await expect(page.getByRole('button', { name: 'Sign In to Sign Up' })).toBeVisible();
  await shot(page, '1-signed-out');
  await page.getByRole('button', { name: 'Sign In to Sign Up' }).click();
  await expect(page).toHaveURL(new RegExp(`/auth\\?next=${encodeURIComponent(PAGE)}`));
});

test('signing up puts you on the list, with the numbers locked until you check in', async ({ context, page }) => {
  const db = new FakeDatabase();
  await open(context, db);
  await page.goto(PAGE);
  await page.getByLabel('Name').fill('Test Comic');
  await page.getByLabel('Phone number').fill('5555550100');
  await page.getByRole('button', { name: 'Sign Up', exact: true }).click();
  await expect(page.getByRole('button', { name: 'You are signed up' })).toBeVisible();
  await expect(checkInButton(page)).toBeEnabled();
  await expect(page.getByRole('button', { name: /^Take number/ })).toHaveCount(15);
  await expect(square(page, 1)).toBeDisabled();
  await expect(page.getByText('Check in at the venue to pick your number.')).toBeVisible();
  await shot(page, '2-signed-up-not-checked-in');
});

test('too far away: check-in is refused and the numbers stay locked', async ({ context, page }) => {
  const db = new FakeDatabase();
  db.add(ME, 'Test Comic');
  await open(context, db);
  await context.setGeolocation(FAR_AWAY);
  await page.goto(PAGE);
  await checkInButton(page).click();
  await expect(page.getByText('You are not at the mic yet', { exact: true })).toBeVisible();
  await expect(square(page, 1)).toBeDisabled();
  await shot(page, '3-too-far');
});

test('check in, take a number, then move to another', async ({ context, page }) => {
  const db = new FakeDatabase();
  db.add(RIVAL, 'Marta Vee', 3, true);
  db.add(ME, 'Test Comic');
  await open(context, db);
  await page.goto(PAGE);
  await checkInButton(page).click();
  await expect(page.getByText("You're checked in. Pick your slot in the list.")).toBeVisible();
  await expect(square(page, 7)).toBeEnabled();
  await shot(page, '4-checked-in');

  await square(page, 7).click();
  await expect(page.getByRole('button', { name: /You are on number 7/ })).toBeVisible();
  await shot(page, '5-took-7');

  await square(page, 9).click();
  await expect(page.getByRole('button', { name: /You are on number 9/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Take number 7' })).toBeEnabled();
  expect(db.mine()!.preferred_position).toBe(9);
  // The badge by your name says the same number as the grid.
  await expect(page.getByText('Test Comic', { exact: true }).locator('..')).toContainText('9');
  await shot(page, '6-moved-to-9');
});

test('someone else gets there first: you are told, and you keep your own number', async ({ context, page }) => {
  const db = new FakeDatabase();
  const rival = db.add(RIVAL, 'Marta Vee', null, true);
  db.add(ME, 'Test Comic', 5, true);
  await open(context, db);
  await page.goto(PAGE);
  await expect(page.getByRole('button', { name: 'Take number 3' })).toBeEnabled();
  rival.preferred_position = 3; // taken after this page loaded
  await square(page, 3).click();
  await expect(page.getByText('Someone just took #3. Pick another.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Number 3, taken by Marta Vee' })).toBeVisible();
  await expect(page.getByRole('button', { name: /You are on number 5/ })).toBeVisible();
  await shot(page, '7-slot-taken');
});

test('cancelling frees the number, and you can sign up again', async ({ context, page }) => {
  const db = new FakeDatabase();
  db.add(RIVAL, 'Marta Vee', 3, true);
  db.add(ME, 'Test Comic', 5, true);
  await open(context, db);
  await page.goto(PAGE);
  await expect(page.getByRole('button', { name: /You are on number 5/ })).toBeVisible();
  // Only your own row has a Cancel.
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Take number 5' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign Up', exact: true })).toBeEnabled();
  expect(db.mine()).toBeUndefined();
  await shot(page, '8-cancelled');

  await page.getByLabel('Name').fill('Test Comic');
  await page.getByLabel('Phone number').fill('5555550100');
  await page.getByRole('button', { name: 'Sign Up', exact: true }).click();
  await square(page, 5).click(); // still checked in, so the numbers are open
  await expect(page.getByRole('button', { name: /You are on number 5/ })).toBeVisible();
});

test('Back from a direct link goes to the mic list', async ({ context, page }) => {
  await open(context, new FakeDatabase());
  // A link tapped in a text or a story opens a tab with nothing behind it.
  await page.goto('/open-mics');
  const opened = context.waitForEvent('page');
  await page.evaluate((path) => { window.open(path, '_blank'); }, PAGE);
  const tab = await opened;
  await expect(tab.getByText('Who has signed up')).toBeVisible();
  expect(await tab.evaluate(() => history.length)).toBe(1);
  await tab.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(tab).toHaveURL(/\/open-mics/);
  await shot(tab, '9-back-from-direct-link');
});

test('Back from the mic list returns to the mic list', async ({ context, page }) => {
  await open(context, new FakeDatabase());
  await page.goto('/open-mics');
  await page.evaluate((path) => {
    // The same in-app navigation a tap on a link makes.
    history.pushState({}, '', path);
    dispatchEvent(new PopStateEvent('popstate', { state: {} }));
  }, PAGE);
  await expect(page.getByText('Who has signed up')).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/\/open-mics/);
  await expect(page.getByText('Who has signed up')).toHaveCount(0);
  await shot(page, '10-back-from-list');
});
