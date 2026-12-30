import { useState, type FormEvent, type ReactNode } from 'react';
import { useLightPage } from '@/hooks/useLightPage';
import { ArrowRight, Check, ChevronDown, Instagram, Loader2 } from 'lucide-react';

import SEO from '@/components/SEO';
import { supabase } from '@/integrations/supabase/client';

/**
 * ShowTN / LaughPass, served at comediq.com/showtn (any casing).
 *
 * A copy of the showtn.com landing page (same words, same plans, same FAQ).
 * Both sites share this Supabase project, so the forms call the same two
 * edge functions showtn.com calls, and signups land in the same place:
 *   - waitlist-signup: saves the email, plan and zip (free and paid).
 *   - create-checkout: paid plans only, returns a Stripe Checkout url.
 * Nothing new on the backend. If showtn.com changes its copy or prices,
 * update PLANS / FAQ below to match.
 */

const PLANS = [
  { tickets: 1, price: 10, label: '$10/month: 1 ticket to a pro NYC comedy show per month' },
  { tickets: 2, price: 18, label: '$18/month: 2 tickets to pro NYC comedy shows per month' },
  { tickets: 4, price: 27, label: '$27/month: 4 tickets to pro NYC comedy shows per month' },
];

const IG_URL = 'https://www.instagram.com/comediqapp/';

const FAQ: Array<{ q: string; a: ReactNode }> = [
  {
    q: 'Can I roll over unused tickets?',
    a: 'Yes! You can roll over up to 2 tickets every month. Rollovers expire the following month, so each pass ticket is valid for up to 3 months total.',
  },
  {
    q: 'Can I share tickets with friends?',
    a: 'Absolutely. You can use your LaughPass tickets on yourself or give them to friends.',
  },
  {
    q: 'What if I want more than 4 tickets/month?',
    a: (
      <>
        Send us a DM on{' '}
        <a href={IG_URL} target="_blank" rel="noopener noreferrer" className="underline">
          Instagram @comediqapp
        </a>{' '}
        or email us at{' '}
        <a href="mailto:bookings@comediq.com" className="underline">
          bookings@comediq.com
        </a>
        .
      </>
    ),
  },
  {
    q: 'What if I want to unsubscribe?',
    a: 'Easy, no commitment. Reply "Unsubscribe," ask Gmail to unsubscribe from us, or block us like any other email list. We promise to avoid spam, only emailing you 1×/month with your tickets and relevant comedy offerings from us and our partners.',
  },
];

const inputCls =
  'rounded-xl bg-white border border-[#D9D4CA] text-[#0C1D3D] placeholder:text-[#7A8399] px-4 py-3.5 text-sm focus:outline-none focus:border-[#1E4894]';

function Expand({ title, children }: { title: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button onClick={() => setOpen(!open)} className="inline-flex items-baseline gap-1 text-left hover:text-[#0C1D3D]">
        <span>{title}</span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 self-center transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <p className="mt-1 text-xs text-[#4A5878]">{children}</p>}
    </div>
  );
}

const ShowTN = () => {
  useLightPage();
  const [mode, setMode] = useState<'free' | 'paid' | null>(null);
  const [email, setEmail] = useState('');
  const [zip, setZip] = useState('');
  const [plan, setPlan] = useState(1); // $18 is the default, like showtn.com
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<'free' | 'paid' | null>(null);
  const [faqOpen, setFaqOpen] = useState(false);

  const submit = async (e: FormEvent, kind: 'free' | 'paid') => {
    e.preventDefault();
    setError('');
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return setError('Please enter a valid email');
    setBusy(true);
    try {
      const p = PLANS[plan];
      const { data, error: err } = await supabase.functions.invoke('waitlist-signup', {
        body: { name: '', email: clean, plan_type: kind === 'free' ? 'free' : `paid_${p.tickets}_tickets`, zip_code: zip || undefined },
      });
      if (err) return setError('Something went wrong. Please try again.');
      if (data?.error && !String(data.error).includes('already on the waitlist')) return setError(data.error);
      if (kind === 'paid') {
        const { data: co, error: coErr } = await supabase.functions.invoke('create-checkout', {
          body: { email: clean, tier_index: plan },
        });
        if (coErr || co?.error) return setError(co?.error || 'Something went wrong. Please try again.');
        if (co?.url) {
          window.location.href = co.url;
          return;
        }
      }
      setDone(kind);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const emailRow = (
    <div className="flex gap-2">
      <input type="email" placeholder="your email" value={email} maxLength={255}
        onChange={(e) => setEmail(e.target.value)} className={`${inputCls} flex-1 min-w-0`} />
      <input type="text" inputMode="numeric" placeholder="zip" value={zip} maxLength={5}
        onChange={(e) => setZip(e.target.value.replace(/\D/g, '').slice(0, 5))} className={`${inputCls} w-[72px] px-3`} />
    </div>
  );

  const success = (title: string, sub: string) => (
    <div className="flex flex-col items-center gap-2 py-4">
      <Check className="h-8 w-8" />
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-[#5B6680]">{sub}</p>
    </div>
  );

  return (
    <main className="cq-sky-page flex flex-col">
      <SEO
        title="LaughPass: Find a Show Tonight in NYC"
        description="LaughPass: Find a show tonight in NYC. Your monthly pass to the best stand-up comedy. Free weeknight shows, half-off weekends, and a community of comedy lovers."
      />
      <div className="flex-1 flex flex-col items-center justify-center px-5 pt-16 pb-12">
        <div className="max-w-md w-full mx-auto text-center flex flex-col items-center gap-6">
          <div className="flex flex-col items-center gap-3">
            <img src="/brand/comediq-q-logo.png" alt="Comediq" className="h-11 w-11 rounded-xl object-contain" />
            <h1 className="text-4xl font-bold" style={{ fontFamily: "'Bricolage Grotesque', sans-serif", letterSpacing: "-0.03em" }}>ShowTonight</h1>
            <p className="text-lg font-medium">Your Laugh Pass to a Comedy Show TN</p>
          </div>

          <div className="flex flex-col gap-2 text-sm text-[#4A5878]">
            <p>
              New NYC comedy tix for you each month
              <br />
              emailed to your inbox from Comediq
            </p>
            <Expand title={<><strong className="text-[#0C1D3D]">Free tier:</strong> top open mics, shows in your zip code.</>}>
              Bar open mics like One and One (LES), Gutter Bar (Williamsburg), Judy Z's (West Village), KGB Bar (East Village), and many more.
            </Expand>
            <Expand title={<><strong className="text-[#0C1D3D]">Paid tier:</strong> provides you real tickets to pro shows at top clubs, bar popups, and underground venues.</>}>
              Clubs like High Line Comedy Club (Chelsea), The Stand (Gramercy), Brooklyn Art Haus (Williamsburg), The LIC Local Hostel (Queens), and dozens more.
            </Expand>
          </div>

          <div className="w-full flex flex-col gap-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5B6680]">How do you want in?</p>

            <button onClick={() => setMode(mode === 'free' ? null : 'free')}
              className="w-full rounded-xl border border-[#1E4894]/30 bg-white/80 py-3.5 text-sm font-semibold text-[#1E4894] hover:bg-white">
              Join Free: Get Monthly Open Mic Picks
            </button>
            {mode === 'free' && (done === 'free' ? success("You're in!", 'Free show picks coming your way.') : (
              <form onSubmit={(e) => submit(e, 'free')} className="flex flex-col gap-3 pt-1">
                {emailRow}
                <button type="submit" disabled={busy}
                  className="rounded-xl bg-[#1E4894] text-white font-semibold py-3.5 text-sm flex items-center justify-center gap-2 disabled:opacity-70">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Send Me Free Shows <ArrowRight className="h-4 w-4" /></>}
                </button>
              </form>
            ))}

            <button onClick={() => setMode(mode === 'paid' ? null : 'paid')}
              className="w-full rounded-xl bg-[#1E4894] text-white py-3.5 text-sm font-semibold hover:bg-[#173A7A]">
              Get Tickets: Starting at $18/month for 2 Shows
            </button>
            {mode === 'paid' && (done === 'paid'
              ? success("You're on the list!", `We'll reach out about your ${PLANS[plan].tickets}-ticket plan.`)
              : (
                <form onSubmit={(e) => submit(e, 'paid')} className="flex flex-col gap-3 pt-1">
                  <p className="text-sm text-[#4A5878]">{PLANS[plan].label}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {PLANS.map((p, i) => (
                      <button type="button" key={p.price} onClick={() => setPlan(i)}
                        className={`rounded-xl py-2.5 text-sm font-semibold border ${i === plan ? 'bg-[#1E4894] text-white border-[#1E4894]' : 'border-[#0C1D3D]/15 hover:bg-[#1E4894]/[0.06]'}`}>
                        ${p.price}
                      </button>
                    ))}
                  </div>
                  {emailRow}
                  <button type="submit" disabled={busy}
                    className="rounded-xl bg-[#1E4894] text-white font-semibold py-3.5 text-sm flex items-center justify-center gap-2 disabled:opacity-70">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Start My LaughPass <ArrowRight className="h-4 w-4" /></>}
                  </button>
                </form>
              ))}
            {error && <p className="text-sm text-red-700">{error}</p>}
          </div>

          <div className="w-full">
            <button onClick={() => setFaqOpen(!faqOpen)}
              className="w-full flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5B6680] hover:text-[#0C1D3D]">
              FAQ <ChevronDown className={`h-3.5 w-3.5 transition-transform ${faqOpen ? 'rotate-180' : ''}`} />
            </button>
            {faqOpen && (
              <div className="space-y-2 mt-3 text-left">
                {FAQ.map((f) => (
                  <details key={f.q} className="rounded-xl border border-[#0C1D3D]/15 px-4 py-3">
                    <summary className="cursor-pointer text-sm font-medium">{f.q}</summary>
                    <p className="mt-2 text-sm text-[#4A5878]">{f.a}</p>
                  </details>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-4 text-xs text-[#5B6680]">
            <a href="mailto:bookings@comediq.com" className="hover:text-[#0C1D3D]">bookings@comediq.com</a>
            <span>·</span>
            <a href={IG_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-[#0C1D3D]">
              <Instagram className="h-3.5 w-3.5" /> @comediqapp
            </a>
          </div>
        </div>
      </div>
    </main>
  );
};

export default ShowTN;
