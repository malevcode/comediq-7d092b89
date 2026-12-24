import { lazy, Suspense, useState } from 'react';

import { v3colors } from '@/theme/v3';

// The map pulls in Mapbox, so it loads only when this box shows.
const NyeVenueMap = lazy(() => import('@/components/NyeVenueMap'));

const VENUE_NAMES = [
  'St. Marks Comedy Club',
  'Brooklyn Art Haus',
  'Greenwich Village Comedy Club',
  'Fear City Comedy Club',
  'Broadway Comedy Club',
  'The Grisly Pear',
  "Rodney's",
  'Comic Strip Live',
  'West Side Comedy Club',
  'The Stand',
];

/**
 * Shown only after an NYE ticket is paid for. Lets the buyer start 2 free
 * months of Comediq Audience Premium with one tap, on the card they just used.
 * $0 today; the plan price is charged monthly after the trial unless they
 * cancel. The work happens in the `nye-premium-optin` edge function.
 */

const OPTIN_URL = `${
  import.meta.env.VITE_SUPABASE_URL || 'https://wwqoztrqprqksdubjwgj.supabase.co'
}/functions/v1/nye-premium-optin`;

const PLANS = [
  { key: 'p20', price: 20, label: '1 show a month' },
  { key: 'p30', price: 30, label: '1 show a month + up to 3 guests' },
  { key: 'p40', price: 40, label: 'Unlimited shows' },
  { key: 'p50', price: 50, label: 'Unlimited shows + up to 3 guests' },
];

const fmtDate = (unix: number) =>
  new Date(unix * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

export default function NyePremiumOptIn({ sessionId }: { sessionId: string }) {
  const storeKey = `nye-optin-${sessionId}`;
  const [plan, setPlan] = useState('p20');
  const [state, setState] = useState<'ask' | 'busy' | 'done' | 'declined'>(
    () => (localStorage.getItem(storeKey) === 'declined' ? 'declined' : 'ask'),
  );
  const [result, setResult] = useState<{ trial_end: number; cents: number } | null>(null);
  const [error, setError] = useState('');

  const muted = { color: '#DCE3F2' };
  const chosen = PLANS.find((p) => p.key === plan)!;

  async function start() {
    setState('busy');
    setError('');
    try {
      const res = await fetch(OPTIN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId, plan }),
      });
      const body = await res.json();
      if (!res.ok || !body.ok) throw new Error(body.error || 'Something went wrong.');
      setResult({ trial_end: body.trial_end, cents: body.cents });
      setState('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      setState('ask');
    }
  }

  if (state === 'declined') {
    return (
      <p className="mt-4 text-base" style={muted}>
        No problem, no Premium trial. See you on New Year's Eve!
      </p>
    );
  }

  if (state === 'done' && result) {
    return (
      <div className="mt-4">
        <p className="text-lg font-bold" style={{ color: v3colors.white }}>
          Your 2 free months of Audience Premium have started.
        </p>
        <p className="mt-1 text-base" style={muted}>
          $0 today. Your card will be charged ${result.cents / 100}/month starting{' '}
          {fmtDate(result.trial_end)} unless you cancel before then.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <p className="text-lg font-bold" style={{ color: v3colors.white }}>
        Bonus: 2 free months of Comediq Audience Premium
      </p>
      <p className="mt-1 text-base" style={muted}>
        Free tickets to independently produced comedy shows all over NYC, at clubs like:
      </p>
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm" style={{ color: v3colors.white }}>
        {VENUE_NAMES.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      <p className="mt-2 text-sm" style={muted}>
        ...and dozens more independently produced comedy shows each month.
      </p>

      <Suspense fallback={null}>
        <NyeVenueMap />
      </Suspense>

      <p className="mt-4 text-base" style={muted}>
        Each month's show options go out at the start of the month. Use your Comediq credits online
        to choose which shows, at which venues, you'll go to that month.
      </p>
      <p className="mt-3 text-base font-bold" style={{ color: v3colors.white }}>
        Pick a plan:
      </p>

      <div className="mt-3 flex flex-col gap-2" role="radiogroup">
        {PLANS.map((p) => (
          <button
            key={p.key}
            type="button"
            role="radio"
            aria-checked={plan === p.key}
            onClick={() => setPlan(p.key)}
            className="flex items-center justify-between rounded-2xl px-4 py-3 text-left text-base"
            style={{
              color: v3colors.white,
              background: plan === p.key ? 'rgba(143,194,245,.22)' : 'rgba(255,255,255,.04)',
              border: `1px solid ${plan === p.key ? v3colors.sky : 'rgba(255,255,255,.15)'}`,
            }}
          >
            <span>{p.label}</span>
            <span className="font-bold">${p.price}/mo</span>
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={start}
        disabled={state === 'busy'}
        className="mt-4 h-14 w-full rounded-full text-lg font-bold disabled:opacity-60"
        style={{ background: v3colors.white, color: '#1D3F8F' }}
      >
        {state === 'busy' ? 'Starting...' : 'Start my 2 free months'}
      </button>
      <button
        type="button"
        onClick={() => {
          localStorage.setItem(storeKey, 'declined');
          setState('declined');
        }}
        className="mt-2 h-11 w-full text-base underline"
        style={muted}
      >
        No thanks
      </button>

      <p className="mt-2 text-xs" style={{ color: '#AEB9D6' }}>
        $0 today, on the card you just used. After 2 months it's ${chosen.price}/month until you
        cancel. Cancel anytime before then and you pay nothing.
      </p>
      {error && (
        <p className="mt-2 text-sm" style={{ color: '#FF9B9B' }} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
