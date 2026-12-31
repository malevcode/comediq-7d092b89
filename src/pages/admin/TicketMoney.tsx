import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';

import SEO from '@/components/SEO';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import AdminTickets from './AdminTickets';

/**
 * /admin/tickets/money: ticket money behind its own password, checked by the
 * ticket-door edge function. Admins then get the full report; anyone else gets
 * the NYE totals and what each order paid.
 */
interface Row { id: string; name: string; card_name: string; tickets: number; paid: number }

const money = (n: number) => `$${n.toFixed(2)}`;

export default function TicketMoney() {
  const { isAdmin, loading } = useAuth();
  const [password, setPassword] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [message, setMessage] = useState('');

  const open = async (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    setMessage('Opening...');
    const { data, error } = await supabase.functions.invoke('ticket-door', {
      body: { password, slug: 'nye', money: true },
    });
    if (error) {
      const wrong = (error as { context?: Response }).context?.status === 401;
      setMessage(wrong ? 'That password is not right.' : 'Could not load. Try again in a minute.');
      return;
    }
    setRows((data as { orders: Row[] }).orders);
  };

  if (loading) return <div className="p-8">Loading...</div>;
  if (rows && isAdmin) return <AdminTickets money />;

  return (
    <main className="min-h-screen bg-white text-blue-950 p-4 pb-24 pt-24">
      <SEO title="Ticket money" description="Ticket money" noindex />
      <div className="mx-auto max-w-xl">
        <Link to="/admin/tickets" className="font-bold underline">Guest list</Link>
        <h1 className="text-2xl font-black my-3">Ticket money</h1>
        {!rows ? (
          <form onSubmit={open} className="grid gap-3">
            <label htmlFor="money-pw" className="font-semibold">Password</label>
            <input id="money-pw" type="password" autoComplete="off" value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 rounded border border-blue-300 bg-white px-3 text-base text-blue-950" />
            <button type="submit" className="h-12 rounded bg-blue-700 font-bold text-white">Show money</button>
            <p role="status">{message}</p>
          </form>
        ) : (
          <>
            <p className="text-lg font-bold mb-3">
              {rows.reduce((n, r) => n + r.tickets, 0)} tickets, {money(rows.reduce((n, r) => n + r.paid, 0))} before Stripe fees
            </p>
            {rows.map((r) => (
              <p key={r.id} className="flex justify-between gap-3 border-b border-blue-100 py-2">
                <span>{r.name || r.card_name || 'No name'} ×{r.tickets}</span>
                <span className="tabular-nums">{money(r.paid)}</span>
              </p>
            ))}
          </>
        )}
      </div>
    </main>
  );
}
