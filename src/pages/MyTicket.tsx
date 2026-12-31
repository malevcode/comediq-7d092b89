import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';

import SEO from '@/components/SEO';
import './my-ticket.css';

/**
 * /myticket?t=<code>: one buyer's NYE ticket. The code comes from their email
 * and is checked by the my-ticket function. ?demo=1 shows a made-up sample.
 */
interface Ticket {
  name: string;
  tickets: number;
  tier: string;
  number: string;
  status: 'valid' | 'refunded' | 'waitlist';
}

const API = `${import.meta.env.VITE_SUPABASE_URL || 'https://wwqoztrqprqksdubjwgj.supabase.co'}/functions/v1/my-ticket`;
const SAMPLE: Ticket = { name: 'Sample Buyer', tickets: 2, tier: 'Meet & greet', number: '3F9A2C', status: 'valid' };

export default function MyTicket() {
  const [params] = useSearchParams();
  const code = params.get('t') ?? '';
  const demo = params.get('demo') === '1';
  const [ticket, setTicket] = useState<Ticket | null>(demo ? SAMPLE : null);
  const [message, setMessage] = useState(
    demo ? '' : code ? 'Getting your ticket...' : 'Open the ticket link in your email to see your ticket.',
  );

  useEffect(() => {
    if (demo || !code) return;
    fetch(`${API}?t=${encodeURIComponent(code)}`)
      .then(async (r) => {
        if (r.ok) setTicket(await r.json());
        else setMessage(r.status === 404 ? 'We could not find that ticket. Use the link in your email.' : 'Could not load. Try again in a minute.');
      })
      .catch(() => setMessage('Could not load. Check your connection and try again.'));
  }, [code, demo]);

  return (
    <main className="mt-root">
      <SEO title="Your ticket" description="Your NYE comedy ticket" noindex />
      {!ticket ? (
        <p className="mt-message" role="status">{message}</p>
      ) : (
        <>
          <article className="mt-ticket">
            <header className="mt-top">
              {demo && <p className="mt-sample">Sample, not a real ticket</p>}
              <p className="mt-kicker">New Year's Eve · Thu Dec 31</p>
              <h1>Neuburger, Malev, &amp; Friends</h1>
              <p>7:00 PM show · arrive by 6:45</p>
            </header>
            <section className="mt-body">
              <p className="mt-label">Name at the door</p>
              <p className="mt-name">{ticket.name}</p>
              {ticket.status === 'valid' ? (
                <p className="mt-admit">Admits {ticket.tickets}</p>
              ) : (
                <p className="mt-admit">{ticket.status === 'waitlist' ? 'Waitlist: not a seat yet' : 'Refunded: not valid'}</p>
              )}
              <p>{ticket.tier} · Ticket #{ticket.number}</p>
            </section>
            <section className="mt-stub">
              {ticket.status === 'valid' && <QRCodeSVG value={window.location.href} size={168} fgColor="#0C1D3D" bgColor="#FFFFFF" marginSize={2} />}
              <p>Say your name at the door. Your whole group is on that one name.</p>
            </section>
          </article>
          <div className="mt-info">
            <p><a href="https://maps.google.com/?q=Grisly+Pear+Midtown+243+W+54th+St+New+York">Grisly Pear Midtown, 243 W 54th St</a></p>
            <p>21+ only. 2 drink/item minimum per guest. No refunds or exchanges.</p>
            <p><a href="/playbill">Meet the lineup</a></p>
          </div>
        </>
      )}
    </main>
  );
}
