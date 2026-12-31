import { useLightPage } from '@/hooks/useLightPage';
import { useState, type FormEvent } from 'react';

import { supabase } from '@/integrations/supabase/client';

/**
 * /admin/tickets for anyone who is not a signed-in admin. A shared password
 * loads the list from the ticket-door function, which checks it, so nothing
 * loads without it. The guest list is always first, money below it.
 * NYE: names, counts, type, promo code, ticket revenue without fees.
 * EPS: also emails, what each order paid, fees and a CSV.
 */
interface DoorOrder {
  id: string;
  name: string;
  card_name: string;
  tickets: number;
  tier: string;
  paid: number;
  refunded: boolean;
  promo: string;
  email: string;
  stripe_fee: number;
  waitlist?: boolean;
  number?: string;
}
interface Door { title: string | null; full: boolean; revenue: number; orders: DoorOrder[] }

const money = (n: number) => `$${n.toFixed(2)}`;

function downloadCsv(rows: DoorOrder[]) {
  const cell = (v: unknown) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const text = [
    ['Name', 'Card name', 'Email', 'Tickets', 'Type', 'Promo', 'Paid', 'Refunded'],
    ...rows.map((o) => [o.name, o.card_name, o.email, o.tickets, o.tier, o.promo, money(o.paid), o.refunded ? 'yes' : '']),
  ].map((r) => r.map(cell).join(',')).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  link.download = 'nye-guests.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

const KEY = 'comediq-door-password';

export default function TicketDoorList() {
  // The site defaults to dark, which paints typed form text white. On this white card that hid it.
  useLightPage();
  const [password, setPassword] = useState(() => {
    try { return sessionStorage.getItem(KEY) ?? ''; } catch { return ''; }
  });
  const [data, setData] = useState<Door | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'wrong' | 'error'>('idle');
  const [search, setSearch] = useState('');

  const open = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!password.trim()) return;
    setStatus('loading');
    const { data: res, error } = await supabase.functions.invoke('ticket-door', { body: { password, slug: 'nye' } });
    if (error) {
      const code = (error as { context?: Response }).context?.status;
      setStatus(code === 401 ? 'wrong' : 'error');
      return;
    }
    try { sessionStorage.setItem(KEY, password); } catch { /* storage off */ }
    setData(res as Door);
    setStatus('idle');
  };

  if (!data) {
    return (
      <main className="cq-sky-page min-h-screen px-5 pb-24 pt-24">
        <form onSubmit={open} className="mx-auto grid max-w-sm gap-3 rounded-2xl bg-white p-5" style={{ border: '1px solid #d9d4ca' }}>
          <h1 className="text-2xl font-bold" style={{ color: '#0C1D3D' }}>Door list</h1>
          <label htmlFor="door-pw" className="font-semibold" style={{ color: '#0C1D3D' }}>Password</label>
          <input
            id="door-pw"
            type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false}
            autoComplete="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="cq-door-input h-12 rounded-xl px-3 text-base"
            style={{ border: '1px solid #d9d4ca', color: '#0C1D3D', background: '#fff' }}
          />
          <button type="submit" disabled={status === 'loading'} className="h-12 rounded-xl font-bold text-white" style={{ background: '#1E4894' }}>
            {status === 'loading' ? 'Opening...' : 'Open the list'}
          </button>
          <p role="status" aria-live="polite" className="text-sm" style={{ color: '#8A1C1C' }}>
            {status === 'wrong' ? 'That password is not right.' : status === 'error' ? 'Could not load the list. Try again in a minute.' : ''}
          </p>
        </form>
      </main>
    );
  }

  const live = data.orders.filter((o) => !o.refunded && !o.waitlist);
  const collected = data.orders.reduce((n, o) => n + o.paid, 0);
  const stripeFees = data.orders.reduce((n, o) => n + o.stripe_fee, 0);
  const q = search.trim().toLowerCase();
  // Meet & greet buyers first, then everyone else, then the waitlist.
  const rank = (o: DoorOrder) => (o.waitlist ? 2 : o.tier === 'Meet & greet' ? 0 : 1);
  const greet = live.filter((o) => o.tier === 'Meet & greet').reduce((n, o) => n + o.tickets, 0);
  const shown = data.orders
    .filter((o) => `${o.name} ${o.card_name}`.toLowerCase().includes(q))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));

  return (
    <main className="cq-sky-page min-h-screen px-5 pb-28 pt-24">
      <div className="mx-auto max-w-xl">
        <h1 className="text-2xl font-bold" style={{ color: '#0C1D3D' }}>{data.title ?? 'Door list'}</h1>
        <p className="mt-2 text-lg font-bold" style={{ color: '#0C1D3D' }}>
          {live.reduce((n, o) => n + o.tickets, 0)} people · {live.length} orders · {greet} meet &amp; greet (listed first)
        </p>
        <input
          aria-label="Search names"
          placeholder="Search names"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mt-3 h-12 w-full rounded-xl px-3 text-base"
          style={{ border: '1px solid #d9d4ca', color: '#0C1D3D', background: '#fff' }}
        />
        <ul className="mt-3 divide-y rounded-2xl bg-white px-4" style={{ border: '1px solid #d9d4ca', borderColor: '#d9d4ca' }}>
          {shown.map((o) => (
            <li key={o.id} className="flex items-start justify-between gap-3 py-3" style={{ color: '#0C1D3D', opacity: o.refunded ? 0.55 : 1 }}>
              <div className="min-w-0">
                <p className="font-bold">{o.name || o.card_name || 'No name'}</p>
                {o.card_name && o.card_name !== o.name && <p className="text-sm" style={{ color: '#4A5878' }}>Card: {o.card_name}</p>}
                {o.email && <p className="break-all text-sm" style={{ color: '#4A5878' }}>{o.email}</p>}
                <p className="text-sm" style={{ color: '#4A5878' }}>
                  {o.number ? `#${o.number} · ` : ''}{o.tier}{o.promo ? ` · ${o.promo}` : ''}{data.full ? ` · ${money(o.paid)}` : ''}{o.refunded ? ' · Refunded' : ''}{o.waitlist ? ' · WAITLIST (card hold)' : ''}
                </p>
              </div>
              <span className="shrink-0 text-xl font-bold">×{o.tickets}</span>
            </li>
          ))}
        </ul>
        <section className="mt-4 rounded-2xl bg-white p-4" style={{ border: '1px solid #d9d4ca', color: '#0C1D3D' }}>
          <h2 className="text-lg font-bold">Money</h2>
          {(data.full
            ? [
                ['Ticket revenue, before fees', data.revenue],
                ['Processing fees charged', collected - data.revenue],
                ['Total collected', collected],
                ['Stripe fees', stripeFees],
                ['Net after Stripe', collected - stripeFees],
              ]
            : [['Ticket revenue, before fees', data.revenue]]
          ).map(([label, value]) => (
            <p key={label} className="flex justify-between gap-3 py-1">
              <span>{label}</span>
              <span className="font-bold tabular-nums">{money(value as number)}</span>
            </p>
          ))}
          {data.full && (
            <button type="button" onClick={() => downloadCsv(data.orders)} className="mt-3 h-12 w-full rounded-xl font-bold text-white" style={{ background: '#1E4894' }}>
              Download CSV
            </button>
          )}
        </section>
      </div>
    </main>
  );
}
