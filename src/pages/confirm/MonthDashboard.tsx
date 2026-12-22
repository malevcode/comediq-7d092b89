import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import { fetchMonth, type CheckReply, type MonthStats } from '@/api/hostChecks';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/** The month on Comediq in numbers: outreach first, then everything else that moved. */

const DIM = '#AEB9D6';
const FIRST_MONTH = '2026-12'; // when /confirm began, so nothing earlier has sends to show
const REPLY_WORDS: Record<CheckReply, string> = { on: 'all on', some: 'some nights off', skip: 'off for now', over: 'mic is over', stop: "don't message" };

const thisMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
const monthName = (month: string) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const percent = (part: number, whole: number) => (whole ? Math.round((100 * part) / whole) : 0);

function monthsSoFar(): string[] {
  const list: string[] = [];
  for (let month = thisMonth(); month >= FIRST_MONTH; ) {
    list.push(month);
    const [year, number] = month.split('-').map(Number);
    month = number === 1 ? `${year - 1}-12` : `${year}-${String(number - 1).padStart(2, '0')}`;
  }
  return list.length ? list : [FIRST_MONTH];
}

function Figure({ value, label, note }: { value: number; label: string; note?: string }) {
  return (
    <div>
      <p className="m-0 tabular-nums" style={{ ...V3_DISPLAY_STYLE, fontSize: 34, lineHeight: 1.05, color: v3colors.cream }}>{value.toLocaleString()}</p>
      <p className="m-0 mt-1 text-[15px]" style={{ color: v3colors.cream }}>{label}</p>
      {note && <p className="m-0 text-sm" style={{ color: DIM }}>{note}</p>}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-9 pt-5" style={{ borderTop: '1px solid rgba(255,255,255,0.18)' }}>
      <h2 className="m-0 mb-4 text-xl font-bold" style={{ color: v3colors.cream }}>{title}</h2>
      {children}
    </section>
  );
}

const Grid = ({ children }: { children: React.ReactNode }) => <div className="grid grid-cols-2 gap-x-5 gap-y-6 sm:grid-cols-3">{children}</div>;

function Names({ label, rows }: { label: string; rows: MonthStats['new_mics'] }) {
  if (!rows.length) return null;
  return (
    <details className="mt-4">
      <summary className="min-h-[36px] cursor-pointer text-[15px] font-semibold" style={{ color: v3colors.cream }}>{label}</summary>
      <ul className="m-0 mt-1 p-0">
        {rows.map((row, index) => (
          <li key={index} className="list-none py-1.5 text-[15px]" style={{ color: v3colors.cream }}>
            {row.slug ? <Link to={`/mic/${row.slug}`} className="underline" style={{ color: v3colors.cream }}>{row.name}</Link> : row.name}
            <span style={{ color: DIM }}>{[row.day, row.venue, row.note].filter(Boolean).map((part) => ` · ${part}`).join('')}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function MonthDashboard() {
  const months = monthsSoFar();
  const [month, setMonth] = useState(months[0]);
  const { data, error } = useQuery({ queryKey: ['hostCheckMonth', month], queryFn: () => fetchMonth(month) });
  const now = month === months[0];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0" style={{ ...V3_DISPLAY_STYLE, fontSize: 28, color: v3colors.cream }}>{monthName(month)}</h2>
        {months.length > 1 && (
          <select aria-label="Month" value={month} onChange={(event) => setMonth(event.target.value)}
            style={{ background: v3colors.white, color: v3colors.ink, borderRadius: 12, height: 44, paddingInline: 12, fontSize: 16 }}>
            {months.map((value) => <option key={value} value={value}>{monthName(value)}</option>)}
          </select>
        )}
      </div>
      {error && <p role="alert" style={{ color: v3colors.cream }}>We could not load this month. Refresh to try again.</p>}
      {!data && !error && <p style={{ color: DIM }}>Adding it up…</p>}
      {data && <Numbers data={data} now={now} />}
    </div>
  );
}

function Numbers({ data, now }: { data: MonthStats; now: boolean }) {
  const waiting = data.mics_messaged - data.mics_answered;
  const whole = Math.max(now ? data.mics_total : 0, data.mics_messaged, 1);
  const left = whole - data.mics_messaged;
  const answers = (Object.keys(REPLY_WORDS) as CheckReply[]).filter((key) => data.replies[key]).map((key) => `${data.replies[key]} ${REPLY_WORDS[key]}`).join(', ');
  const shows = data.new_shows_ours.filter((show) => !/^test\b/i.test(show.name));
  const bars = [
    { label: 'answered', value: data.mics_answered, color: v3colors.sky },
    { label: 'no answer yet', value: waiting, color: '#3D6FC4' },
    ...(now ? [{ label: 'not messaged', value: left, color: 'rgba(255,255,255,0.16)' }] : []),
  ];

  return (
    <>
      <p className="mb-3 mt-4 text-[17px]" style={{ color: v3colors.cream }}>
        {data.mics_messaged === 0 ? 'No hosts messaged yet this month.'
          : `We asked about ${data.mics_messaged} mics and heard back on ${data.mics_answered}, or ${percent(data.mics_answered, data.mics_messaged)}%.`}
      </p>
      <div className="flex h-7 gap-0.5 overflow-hidden rounded-md" role="img" aria-label={bars.map((bar) => `${bar.value} ${bar.label}`).join(', ')}>
        {bars.filter((bar) => bar.value > 0).map((bar) => <div key={bar.label} style={{ width: `${(100 * bar.value) / whole}%`, minWidth: 3, background: bar.color }} />)}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[15px]" style={{ color: v3colors.cream }}>
        {bars.map((bar) => (
          <span key={bar.label} className="inline-flex items-center gap-2">
            <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 3, background: bar.color }} />
            {bar.value} {bar.label}
          </span>
        ))}
      </div>

      <Group title="Hosts">
        <Grid>
          <Figure value={data.hosts_messaged} label="hosts messaged" />
          <Figure value={data.hosts_answered} label="hosts answered" note={answers || undefined} />
          <Figure value={data.hosts_messaged - data.hosts_answered} label="no answer yet" />
          <Figure value={data.phones} label="new phone numbers" />
          <Figure value={data.emails} label="new emails" />
          <Figure value={data.mics_claimed} label="mics claimed by hosts" />
        </Grid>
      </Group>

      <Group title="Mics">
        <Grid>
          <Figure value={data.mics_confirmed} label="confirmed on" />
          <Figure value={data.nights_off} label="nights marked off" />
          <Figure value={data.new_mics.length} label="new mics" />
          <Figure value={data.cancelled.length} label="mics ended" />
          <Figure value={data.mics_changed} label="changed time, place or price" />
          {now && <Figure value={data.mics_total} label="active in NYC today" />}
        </Grid>
        <Names label="See the new mics" rows={data.new_mics} />
        <Names label="See the mics that ended" rows={data.cancelled} />
      </Group>

      <Group title="Shows">
        <Grid>
          <Figure value={shows.length} label="new shows added on Comediq" />
          <Figure value={data.new_shows_clubs} label="new shows from club calendars" />
        </Grid>
        <Names label="See the new shows" rows={shows} />
      </Group>

      <Group title="Comics">
        <Grid>
          <Figure value={data.signups} label="mic signups on Comediq" note={`at ${data.signup_mics} ${data.signup_mics === 1 ? 'mic' : 'mics'}`} />
          <Figure value={data.checkins} label="check-ins at mics" />
          {data.new_accounts !== null && <Figure value={data.new_accounts} label="new accounts" note="Only admins see this" />}
        </Grid>
      </Group>

      {data.helpers.length > 0 && (
        <Group title="Who's helping">
          <ul className="m-0 p-0">
            {data.helpers.map((helper, index) => (
              <li key={index} className="flex list-none justify-between gap-4 py-2 text-[17px]" style={{ color: v3colors.cream }}>
                <span className="min-w-0 break-words">{helper.name}{helper.me ? ' (you)' : ''}</span>
                <span className="shrink-0 tabular-nums" style={{ color: DIM }}>{helper.sent} sent, {helper.answered} answered</span>
              </li>
            ))}
          </ul>
        </Group>
      )}
    </>
  );
}
