/**
 * Texts each mic host once a week to confirm their mics are still on.
 * Plan: docs/HOST_TEXT_CONFIRMATION_PLAN.md
 *
 *   npx tsx scripts/send-host-confirmation-texts.ts                  dry run (default): prints, sends nothing, writes nothing
 *   npx tsx scripts/send-host-confirmation-texts.ts --send           really sends (needs the Twilio env vars below)
 *   npx tsx scripts/send-host-confirmation-texts.ts --week 2027-01-03  pretend that Sunday is this week
 *
 * Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
 * To send: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM.
 * Swapping providers means replacing sendSms() and nothing else.
 *
 * WEEKLY, PER HOST — not daily, per mic. One host with eleven mics gets one
 * text listing them, on Sunday at noon New York time, rather than eleven texts
 * spread over the week.
 *
 * Who gets a text:
 *  - a host in mic_host_people with a phone number, who ticked the consent box
 *    (text_consent_at) and has not opted out (opted_out_at), and
 *  - who has at least one active mic we KNOW runs in the coming week.
 *
 * `micKnownToRunOn` is the strict predicate on purpose: a bi-weekly mic with no
 * anchor date, or a pop-up with no listed dates, is left out of the list rather
 * than claimed. Better a short list than a wrong one.
 *
 * Never twice for the same host in the same week: the unique index
 * mic_confirmation_texts_weekly_once (host_id, week_of) where kind='weekly' is
 * the backstop, and this script checks it before sending too.
 */
import { micKnownToRunOn } from '../src/utils/micOccurrences';
import type { MicFrequency } from '../src/types/openMic';

const args = process.argv.slice(2);
const SEND = args.includes('--send');
const weekArg = args.includes('--week') ? args[args.indexOf('--week') + 1] : null;

/**
 * Appended to every text. Not in the copy that was specified, and deliberate:
 * a recurring automated text needs a visible way out, and the plan doc lists
 * that as a rule we have to follow rather than a nicety. One sentence.
 */
const STOP_FOOTER = ' Reply STOP to stop.';

/**
 * Keep a text to about two SMS segments. A host with 35 mics would otherwise
 * get a nine-part text that costs nine times as much and reads like a wall, so
 * the list is cut and the rest becomes "+N more".
 */
const BODY_BUDGET = 300;

const SUPABASE_URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !KEY) {
  console.error('Missing SUPABASE_URL and/or SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

type Mic = {
  unique_identifier: string;
  open_mic: string | null;
  venue_name: string | null;
  day: string | null;
  start_time: string | null;
  frequency: string | null;
  frequency_custom_text: string | null;
  active: boolean | null;
};
type Link = { mic_id: string; host_id: string; open_mics_historical: Mic | null };
type Host = {
  id: string;
  name: string | null;
  instagram: string | null;
  phone: string;
  text_consent_at: string | null;
  opted_out_at: string | null;
};

async function rest(path: string, init: RequestInit = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: KEY!, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${path} failed: ${response.status} ${await response.text()}`);
  return response;
}

const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The Sunday that starts this week, in New York. */
function sundayInNewYork(): Date {
  if (weekArg) {
    const [y, m, d] = weekArg.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  const [y, m, d] = today.split('-').map(Number);
  const local = new Date(y, m - 1, d);
  return new Date(y, m - 1, d - local.getDay());
}

const maskPhone = (phone: string) => `***${phone.slice(-4)}`;

/** Sunday to Saturday, as seven local dates. */
function weekDays(sunday: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + i));
}

/** "7 Grisly Pear Mic (Mon)" — the name already starts with the time. */
function micLabel(mic: Mic, date: Date): string {
  const name = mic.open_mic || mic.venue_name || 'your mic';
  return `${name} (${date.toLocaleDateString('en-US', { weekday: 'short' })})`;
}

function buildBody(labels: string[]): string {
  const tail = `. Reply YES if all on, or tell us what's off.${STOP_FOOTER}`;
  const head = 'Comediq: your mics this week: ';
  const kept: string[] = [];
  for (const label of labels) {
    const candidate = [...kept, label].join(', ');
    const more = labels.length - kept.length - 1;
    const suffix = more > 0 ? ` +${more} more` : '';
    if ((head + candidate + suffix + tail).length > BODY_BUDGET && kept.length > 0) break;
    kept.push(label);
  }
  const dropped = labels.length - kept.length;
  return `${head}${kept.join(', ')}${dropped > 0 ? ` +${dropped} more` : ''}${tail}`;
}

async function sendSms(to: string, body: string): Promise<string> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM;
  if (!sid || !token || !from) throw new Error('No texting provider configured (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM).');
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
  });
  const json = (await response.json()) as { sid?: string; message?: string };
  if (!response.ok || !json.sid) throw new Error(`Twilio error ${response.status}: ${json.message ?? 'unknown'}`);
  return json.sid;
}

async function main() {
  if (SEND && !(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM)) {
    console.error('No texting provider configured, so nothing was sent. Run without --send for a dry run.');
    process.exit(1);
  }

  const sunday = sundayInNewYork();
  const weekOf = isoOf(sunday);
  const days = weekDays(sunday);
  console.log(`${SEND ? 'SENDING' : 'DRY RUN'}: weekly texts for the week of ${weekOf} (Sun ${weekOf} to Sat ${isoOf(days[6])})`);

  const hosts = (await (await rest(
    'mic_host_people?select=id,name,instagram,phone,text_consent_at,opted_out_at&phone=not.is.null&opted_out_at=is.null&text_consent_at=not.is.null',
  )).json()) as Host[];

  const links = (await (await rest(
    'mic_host_links?select=mic_id,host_id,open_mics_historical(unique_identifier,open_mic,venue_name,day,start_time,frequency,frequency_custom_text,active)',
  )).json()) as Link[];

  const alreadySent = new Set(
    ((await (await rest(`mic_confirmation_texts?kind=eq.weekly&week_of=eq.${weekOf}&select=host_id`)).json()) as {
      host_id: string;
    }[]).map((row) => row.host_id),
  );

  const micsByHost = new Map<string, Mic[]>();
  for (const link of links) {
    const mic = link.open_mics_historical;
    if (!mic || mic.active === false) continue;
    if (!micsByHost.has(link.host_id)) micsByHost.set(link.host_id, []);
    micsByHost.get(link.host_id)!.push(mic);
  }

  // The size of the whole directory, for the one line at the end that says what
  // is actually blocking. PostgREST returns it as "0-0/146" in content-range.
  const countResponse = await rest('mic_host_people?select=id&limit=1', { headers: { Prefer: 'count=exact' } });
  const total = countResponse.headers.get('content-range')?.split('/')[1] ?? '?';

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const host of hosts) {
    if (alreadySent.has(host.id)) { skipped += 1; continue; }

    const labels: string[] = [];
    for (const mic of micsByHost.get(host.id) ?? []) {
      const mapped = {
        day: mic.day,
        frequency: (mic.frequency ?? null) as MicFrequency | null,
        frequencyCustomText: mic.frequency_custom_text,
      };
      const day = days.find((date) => micKnownToRunOn(mapped, date));
      if (day) labels.push(micLabel(mic, day));
    }
    if (labels.length === 0) { skipped += 1; continue; }

    const body = buildBody(labels);
    const who = host.name ?? (host.instagram ? `@${host.instagram}` : maskPhone(host.phone));

    if (!SEND) {
      console.log(`  would text ${who} ${maskPhone(host.phone)} (${labels.length} mics): ${body}`);
      sent += 1;
      continue;
    }

    try {
      const providerId = await sendSms(host.phone, body);
      await rest('mic_confirmation_texts', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          host_id: host.id,
          phone: host.phone,
          kind: 'weekly',
          week_of: weekOf,
          body,
          status: 'sent',
          provider_id: providerId,
        }),
      });
      console.log(`  texted ${who} ${maskPhone(host.phone)} (${labels.length} mics)`);
      sent += 1;
    } catch (error) {
      console.error(`  FAILED ${who} ${maskPhone(host.phone)}: ${(error as Error).message}`);
      failed += 1;
    }
  }

  console.log(`Done. ${SEND ? 'sent' : 'would send'}: ${sent}, skipped: ${skipped}, failed: ${failed}`);
  console.log(
    `${hosts.length} of ${total} hosts in the directory can be texted today ` +
      '(a phone number, the consent box ticked, not opted out). ' +
      'Everyone else needs to fill in comediq.com/host/confirm/<their token> first — see /admin/host-data.',
  );
  if (failed > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
