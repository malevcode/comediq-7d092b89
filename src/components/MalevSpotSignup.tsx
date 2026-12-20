import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';

import { joinMalevSpot } from '@/api/malevSpots';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import '@/pages/MalevAndFriends.css';

/**
 * Sign up for a 1 minute spot in the last 20 minutes of a Malev & Friends night.
 *
 * Shown above the reserve form on /MalevAndFriends. Open to any comedian.
 * Layout is an inverse pyramid: the widest, biggest field first, then each row
 * narrower and smaller, ending on the button. Blue and white only.
 */

/** The night the spots are for, New York calendar date. */
export const MALEV_SPOT_NIGHT = '2026-12-19';

/** Today in New York as YYYY-MM-DD. */
function todayInNewYork(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
}

export function MalevSpotSignup() {
  const [name, setName] = useState('');
  const [instagram, setInstagram] = useState('');
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signup = useMutation({
    mutationFn: () =>
      joinMalevSpot({
        showDate: MALEV_SPOT_NIGHT,
        name: name.trim(),
        instagram: instagram.trim().replace(/^@+/, ''),
        email: email.trim(),
      }),
    onMutate: () => setError(null),
    onSuccess: (row) => {
      if (!row) {
        setError('We could not confirm your spot was saved. Please try again.');
        return;
      }
      setDone(true);
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : 'That did not save. Please try again.');
    },
  });

  // Once the night has passed, the section goes away on its own.
  if (todayInNewYork() > MALEV_SPOT_NIGHT) return null;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (signup.isPending) return;
    if (!name.trim()) {
      setError('Add your name so we can call you up.');
      return;
    }
    if (!instagram.trim() && !email.trim()) {
      setError('Add an Instagram handle or an email so we can reach you.');
      return;
    }
    signup.mutate();
  };

  return (
    <section className="mx-auto max-w-2xl px-6 pt-10" aria-labelledby="malev-spots-heading">
      <div className="rounded-3xl p-6 sm:p-8" style={{ background: v3colors.royal }}>
        <h2
          id="malev-spots-heading"
          className="m-0"
          style={{ ...V3_DISPLAY_STYLE, fontSize: 36, lineHeight: 1.05, color: v3colors.white }}
        >
          Do a 1 minute spot tonight
        </h2>
        <p className="m-0 mt-3 text-base" style={{ color: 'rgba(255,255,255,0.88)' }}>
          This is the last Malev &amp; Friends show. The last 20 minutes are open to every comedian in the room.
          Each spot is one minute. Sign up here so we know you are coming.
        </p>

        {done ? (
          <div
            className="mt-6 rounded-2xl p-5"
            style={{ background: v3colors.white, color: v3colors.deep }}
            role="status"
            data-testid="malev-spot-success"
          >
            <p className="m-0 text-xl font-bold">You're on the list.</p>
            <p className="m-0 mt-1 text-base" style={{ color: v3colors.royal }}>
              See you tonight. Bring your one minute.
            </p>
          </div>
        ) : (
          <form className="mf-form mt-6 flex flex-col items-center gap-3" onSubmit={onSubmit} noValidate>
            <label className="w-full">
              <span className="sr-only">Your name</span>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name, as you want it said"
                autoComplete="name"
                maxLength={80}
                className="mf-field h-14 w-full rounded-xl px-4 text-lg"
              />
            </label>

            <label className="w-full sm:w-[85%]">
              <span className="sr-only">Instagram handle</span>
              <input
                type="text"
                value={instagram}
                onChange={(event) => setInstagram(event.target.value)}
                placeholder="Instagram handle"
                autoCapitalize="none"
                autoCorrect="off"
                className="mf-field h-12 w-full rounded-xl px-4 text-base"
              />
            </label>

            <label className="w-full sm:w-[70%]">
              <span className="sr-only">Email</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Email"
                autoComplete="email"
                className="mf-field h-11 w-full rounded-xl px-4 text-sm"
              />
            </label>

            <p className="m-0 w-full text-center text-xs" style={{ color: 'rgba(255,255,255,0.8)' }}>
              Instagram or email, one is enough.
            </p>

            {error ? (
              <p
                className="m-0 w-full rounded-xl px-4 py-2.5 text-center text-sm font-semibold"
                style={{ background: v3colors.white, color: v3colors.royal }}
                role="alert"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={signup.isPending}
              className="flex h-12 w-full items-center justify-center rounded-full text-base font-bold sm:w-[55%]"
              style={{
                background: signup.isPending ? v3colors.busy : v3colors.white,
                color: v3colors.royal,
              }}
            >
              {signup.isPending ? 'Signing up…' : 'Sign me up for a spot'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
