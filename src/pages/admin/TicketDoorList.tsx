import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';

import { supabase } from '@/integrations/supabase/client';

/**
 * Door list behind a shared password (Dec 30, 2026), for people at the door
 * who are not admins. Type the password (NYE) and the NYE ticket list loads
 * from the ticket-door edge function, which checks the password itself, so
 * nothing loads without it. Shows names, ticket counts and ticket type; no
 * emails and no money (that is /admin/tickets/money, its own password). The password is kept for this browser tab only.
 */
interface DoorOrder {
  id: string;
  name: string;
  card_name: string;
  tickets: number;
  tier: string;
  paid: number;
  refunded: boolean;
}

const KEY = 'comediq-door-password';

export default function TicketDoorList() {
  const [password, setPassword] = useState(() => {
    try { return sessionStorage.getItem(KEY) ?? ''; } catch { return ''; }
  });
  const [data, setData] = useState<{ title: string | null; orders: DoorOrder[] } | null>(null);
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
    setData(res as { title: string | null; orders: DoorOrder[] });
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
            type="password"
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

  const live = data.orders.filter((o) => !o.refunded);
  const q = search.trim().toLowerCase();
  const shown = data.orders
    .filter((o) => `${o.name} ${o.card_name}`.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main className="cq-sky-page min-h-screen px-5 pb-28 pt-24">
      <div className="mx-auto max-w-xl">
        <h1 className="text-2xl font-bold" style={{ color: '#0C1D3D' }}>{data.title ?? 'Door list'}</h1>
        <p className="mt-2 text-lg font-bold" style={{ color: '#0C1D3D' }}>
          {live.reduce((n, o) => n + o.tickets, 0)} people · {live.length} orders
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
                <p className="text-sm" style={{ color: '#4A5878' }}>
                  {o.tier}{o.refunded ? ' · Refunded' : ''}
                </p>
              </div>
              <span className="shrink-0 text-xl font-bold">×{o.tickets}</span>
            </li>
          ))}
        </ul>
        <Link to="/admin/tickets/money" className="mt-4 inline-block font-bold underline" style={{ color: '#1E4894' }}>
          Money
        </Link>
      </div>
    </main>
  );
}
