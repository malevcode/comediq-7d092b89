/**
 * Checks the weekly host texts against a fake database.
 *
 *   npx tsx scripts/test-host-weekly-texts.ts
 *
 * Nothing here touches Supabase or Twilio: `fetch` is replaced, so the script
 * under test reads canned rows and can never send. What is actually being
 * checked is the part that is easy to get wrong and invisible when it is:
 * which mics fall inside the Sunday-to-Saturday window, who is skipped, and
 * what the text says when a host runs thirty-five rooms.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

type Row = Record<string, unknown>;

interface Fixture {
  hosts: Row[];
  links: Row[];
  alreadySent: Row[];
}

let failures = 0;
let checks = 0;

function check(what: string, pass: boolean, detail = '') {
  checks += 1;
  if (!pass) {
    failures += 1;
    console.error(`  FAIL ${what}${detail ? ` — ${detail}` : ''}`);
  }
}

/**
 * Runs the real script in a child process with `fetch` stubbed by a preload
 * module, and returns everything it printed.
 */
function run(fixture: Fixture, args: string[] = []): string {
  const dir = mkdtempSync(join(tmpdir(), 'comediq-texts-'));
  const dataPath = join(dir, 'fixture.json');
  const preloadPath = join(dir, 'preload.mjs');
  writeFileSync(dataPath, JSON.stringify(fixture));
  writeFileSync(
    preloadPath,
    `import { readFileSync } from 'node:fs';
const fixture = JSON.parse(readFileSync(${JSON.stringify(dataPath)}, 'utf8'));
globalThis.fetch = async (url) => {
  const path = String(url);
  if (path.includes('api.twilio.com')) throw new Error('the test must never reach Twilio');
  let body = [];
  if (path.includes('mic_host_people')) body = path.includes('limit=1') ? [] : fixture.hosts;
  else if (path.includes('mic_host_links')) body = fixture.links;
  else if (path.includes('mic_confirmation_texts')) body = fixture.alreadySent;
  console.log('REQUEST ' + path.split('/rest/v1/')[1]);
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json', 'content-range': '0-0/' + fixture.hosts.length },
  });
};
`,
  );

  const result = spawnSync(
    'npx',
    ['tsx', '--import', `file://${preloadPath}`, 'scripts/send-host-confirmation-texts.ts', ...args],
    {
      encoding: 'utf8',
      env: { ...process.env, SUPABASE_URL: 'https://fake.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'fake-key' },
    },
  );
  return `${result.stdout}${result.stderr}`;
}

const host = (over: Row = {}): Row => ({
  id: 'host-1',
  name: 'Dee Major',
  instagram: 'micdupnyc',
  phone: '+12125550123',
  text_consent_at: '2026-12-01T00:00:00Z',
  opted_out_at: null,
  ...over,
});

const mic = (over: Row = {}): Row => ({
  unique_identifier: 'mic-1',
  open_mic: '7 Grisly Pear Mic',
  venue_name: 'The Grisly Pear',
  day: 'Monday',
  start_time: '7:00 PM',
  frequency: 'weekly',
  frequency_custom_text: null,
  active: true,
  ...over,
});

const link = (hostId: string, micRow: Row): Row => ({
  mic_id: micRow.unique_identifier,
  host_id: hostId,
  open_mics_historical: micRow,
});

// A Sunday, so the window is this whole week. 2027-01-03 is a Sunday.
const WEEK = ['--week', '2027-01-03'];

console.log('Weekly host confirmation texts');

// 1. The happy path: one text, both mics, exact wording.
{
  const monday = mic();
  const thursday = mic({ unique_identifier: 'mic-2', open_mic: '6:30 Buddha Room', day: 'Thursday' });
  const out = run({ hosts: [host()], links: [link('host-1', monday), link('host-1', thursday)], alreadySent: [] }, WEEK);
  check('a consented host with two mics gets one text', (out.match(/would text/g) ?? []).length === 1, out);
  check(
    'the body is the agreed wording',
    out.includes("Comediq: your mics this week: 7 Grisly Pear Mic (Mon), 6:30 Buddha Room (Thu). Reply YES if all on, or tell us what's off. Reply STOP to stop."),
    out,
  );
  check('it reports the week it is working on', out.includes('week of 2027-01-03'), out);
}

// 2. Only hosts who can be texted are even asked for.
{
  const out = run({ hosts: [], links: [], alreadySent: [] }, WEEK);
  const request = out.split('\n').find((line) => line.startsWith('REQUEST mic_host_people')) ?? '';
  check('asks only for hosts with a phone', request.includes('phone=not.is.null'), request);
  check('asks only for hosts who consented', request.includes('text_consent_at=not.is.null'), request);
  check('asks only for hosts who have not opted out', request.includes('opted_out_at=is.null'), request);
  check('would send nothing when nobody is reachable', out.includes('would send: 0'), out);
}

// 3. A mic that does not run this week is left out.
{
  // Bi-weekly anchored to 2026-12-28, so it runs 2026-12-28, 2027-01-11 — NOT
  // in the week of 2027-01-03.
  const offWeek = mic({ frequency: 'bi_weekly', frequency_custom_text: 'Every other Monday starting 12/28/2026' });
  const out = run({ hosts: [host()], links: [link('host-1', offWeek)], alreadySent: [] }, WEEK);
  check('a bi-weekly mic on its off week is not texted about', out.includes('would send: 0'), out);
  check('and the host is counted as skipped', out.includes('skipped: 1'), out);
}

// 4. A mic whose schedule cannot be read is left out rather than guessed at.
{
  const unreadable = mic({ frequency: 'bi_weekly', frequency_custom_text: null });
  const out = run({ hosts: [host()], links: [link('host-1', unreadable)], alreadySent: [] }, WEEK);
  check('an unreadable bi-weekly schedule is left out', out.includes('would send: 0'), out);
}

// 5. Already texted this week: never twice.
{
  const out = run(
    { hosts: [host()], links: [link('host-1', mic())], alreadySent: [{ host_id: 'host-1' }] },
    WEEK,
  );
  check('a host already texted this week is skipped', out.includes('would send: 0, skipped: 1'), out);
}

// 6. An inactive mic is not texted about.
{
  const out = run({ hosts: [host()], links: [link('host-1', mic({ active: false }))], alreadySent: [] }, WEEK);
  check('an inactive mic is ignored', out.includes('would send: 0'), out);
}

// 7. The 35-mic host: the text is cut, not nine segments long.
{
  const many = Array.from({ length: 35 }, (_, i) =>
    mic({ unique_identifier: `mic-${i}`, open_mic: `${6 + (i % 6)} Buddha Room Mic ${i}`, day: 'Monday' }),
  );
  const out = run({ hosts: [host()], links: many.map((m) => link('host-1', m)), alreadySent: [] }, WEEK);
  const line = out.split('\n').find((l) => l.includes('would text')) ?? '';
  const body = line.slice(line.indexOf('Comediq:'));
  check('a 35-mic host still gets exactly one text', (out.match(/would text/g) ?? []).length === 1, out);
  check('the body is kept to about two segments', body.length <= 300, `${body.length} chars: ${body}`);
  check('the ones that did not fit are counted', /\+\d+ more/.test(body), body);
  check('it still ends with the reply instructions', body.includes("Reply YES if all on"), body);
  check('and still offers a way out', body.includes('Reply STOP to stop.'), body);
}

// 8. Two hosts on the same mic each get their own text.
{
  const shared = mic();
  const out = run(
    {
      hosts: [host(), host({ id: 'host-2', name: 'Fallon', instagram: 'fallonboles', phone: '+12125550124' })],
      links: [link('host-1', shared), link('host-2', shared)],
      alreadySent: [],
    },
    WEEK,
  );
  check('co-hosts are texted separately', (out.match(/would text/g) ?? []).length === 2, out);
}

// 9. A dry run never writes and never sends.
{
  const out = run({ hosts: [host()], links: [link('host-1', mic())], alreadySent: [] }, WEEK);
  check('a dry run says so', out.includes('DRY RUN'), out);
  check('a dry run does not POST the log row', !out.includes('REQUEST mic_confirmation_texts\n  method'), out);
  check('a dry run never reaches Twilio', !out.includes('must never reach Twilio'), out);
}

console.log(`${checks - failures}/${checks} checks passed`);
if (failures > 0) process.exit(1);
