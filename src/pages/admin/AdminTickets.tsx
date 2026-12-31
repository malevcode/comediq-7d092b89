import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';

import SEO from '@/components/SEO';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import TicketDoorList from './TicketDoorList';

/**
 * Comediq ticket sales from Stripe. Data comes from the ticket-sales edge function.
 * Dec 30, 2026: anyone who is not an admin gets the password-protected door
 * list (TicketDoorList, password NYE) instead of "Not authorized".
 * The guest list shows no money. /admin/tickets/money (TicketMoney) asks for a
 * second password and renders this with `money`.
 */

interface Order {
  id: string;
  created: number;
  event: string;
  name: string;
  email: string;
  tickets: number;
  paid: number;
  status: string;
  promo: string;
  found: string;
}

const day = (o: Order) =>
  new Date(o.created * 1000).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const money = (n: number) => `$${n.toFixed(2)}`;
const COLUMNS = ['Day', 'Event', 'Name', 'Email', 'Tickets', 'Paid', 'Status', 'Promo', 'Found us'];
const cells = (o: Order) => [
  day(o), o.event, o.name, o.email, o.tickets, money(o.paid), o.status, o.promo, o.found,
];

// A leading = + - @ would run as a formula when the file is opened in a spreadsheet.
const csvCell = (v: unknown) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;

function downloadCsv(rows: Order[], money: boolean) {
  const keep = (r: unknown[]) => r.filter((_, i) => money || COLUMNS[i] !== 'Paid');
  const text = [COLUMNS, ...rows.map(cells)].map((r) => keep(r).map(csvCell).join(',')).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  link.download = 'ticket-sales.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

function Breakdown({ title, rows, group }: { title: string; rows: Order[]; group: (o: Order) => string }) {
  const totals = new Map<string, { buyers: Set<string>; tickets: number; paid: number }>();
  for (const o of rows) {
    const key = group(o);
    const t = totals.get(key) ?? { buyers: new Set<string>(), tickets: 0, paid: 0 };
    t.buyers.add(o.email.toLowerCase() || o.id);
    t.tickets += o.tickets;
    t.paid += o.paid;
    totals.set(key, t);
  }
  return (
    <section className="mb-6">
      <h2 className="font-bold mb-1">{title}</h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left border-b border-blue-200">
            <th>{title.replace('By ', '')}</th><th>Buyers</th><th>Tickets</th><th>Money</th>
          </tr>
        </thead>
        <tbody>
          {[...totals].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map(([key, t]) => (
            <tr key={key} className="border-b border-blue-100">
              <td>{key}</td><td>{t.buyers.size}</td><td>{t.tickets}</td><td>{money(t.paid)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function AdminTickets({ money: showMoney = false }: { money?: boolean }) {
  const { isAdmin, loading } = useAuth();
  const [event, setEvent] = useState('all');

  const { data, isLoading, error } = useQuery({
    queryKey: ['ticketSales'],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('ticket-sales');
      if (error) throw error;
      return data as { orders: Order[]; problems: string[] };
    },
  });

  if (loading) return <div className="p-8">Loading...</div>;
  if (!isAdmin) return <TicketDoorList />;

  const all = data?.orders ?? [];
  const events = [...new Set(all.map((o) => o.event))];
  const visible = all.filter((o) => event === 'all' || o.event === event);
  // Holds, releases and refunds are not sales, so only these are counted.
  const sold = visible.filter((o) => o.status === 'paid' || o.status === 'free');

  return (
    <main className="min-h-screen bg-white text-blue-950 p-4 pb-24 pt-24">
      <SEO title="Ticket sales" description="Admin ticket sales" noindex />
      <Link to={showMoney ? '/admin/tickets' : '/admin/tickets/money'} className="font-bold underline">
        {showMoney ? 'Guest list' : 'Money'}
      </Link>
      <h1 className="text-2xl font-black my-3">{showMoney ? 'Ticket sales' : 'Guest list'}</h1>
      {isLoading && <p>Loading from Stripe...</p>}
      {error && <p>Could not load sales: {(error as Error).message}</p>}
      {data?.problems.map((p) => <p key={p} className="mb-2 font-bold">{p}</p>)}

      <div className="flex gap-2 mb-4">
        <select
          value={event}
          onChange={(e) => setEvent(e.target.value)}
          className="flex-1 min-w-0 border border-blue-300 rounded p-2 bg-white text-blue-950"
        >
          <option value="all">Every event</option>
          {events.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
        <button onClick={() => downloadCsv(visible, showMoney)} className="rounded bg-blue-700 text-white px-3 font-bold">
          CSV
        </button>
      </div>

      {!showMoney ? (
        <>
          <p className="text-lg font-bold mb-2">{sold.reduce((n, o) => n + o.tickets, 0)} people, {sold.length} orders</p>
          {[...sold].sort((a, b) => a.name.localeCompare(b.name)).map((o) => (
            <div key={o.id} className="flex justify-between gap-3 border-b border-blue-100 py-2">
              <div className="min-w-0">
                <p className="font-bold">{o.name || 'No name'}</p>
                <p className="text-sm break-all">{o.email}</p>
              </div>
              <span className="text-xl font-bold">×{o.tickets}</span>
            </div>
          ))}
        </>
      ) : (
        <>
          <p className="text-lg font-bold mb-4">
            {sold.reduce((n, o) => n + o.tickets, 0)} tickets, {money(sold.reduce((n, o) => n + o.paid, 0))} before Stripe fees
          </p>

          <Breakdown title="By day" rows={sold} group={day} />
          <Breakdown title="By price per ticket" rows={sold} group={(o) => money(o.paid / o.tickets)} />
          <Breakdown title="By promo code" rows={sold} group={(o) => o.promo || 'none'} />
          <Breakdown title="By how they found us" rows={sold} group={(o) => o.found || 'not asked'} />

          <h2 className="font-bold mb-1">Every order</h2>
          <div className="overflow-x-auto">
            <table className="text-sm whitespace-nowrap">
              <thead>
                <tr className="text-left border-b border-blue-200">
                  {COLUMNS.map((c) => <th key={c} className="pr-3">{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {visible.map((o) => (
                  <tr key={o.id} className="border-b border-blue-100">
                    {cells(o).map((v, i) => <td key={i} className="pr-3">{v}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}
