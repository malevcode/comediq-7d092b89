import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { loadHostConfirm, saveHostConfirm, type HostConfirmMic } from '@/api/hostDirectory';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/**
 * A host fills in their own contact details, from a link in a DM.
 *
 * No sign-in: the token in the URL is the whole key. Everything the page can
 * read or write goes through host_confirm_load / host_confirm_save, which are
 * security definer and scoped to the one row holding that token — the host
 * cannot see or touch anybody else's row, and the page never learns the row id.
 *
 * Laid out as an inverse pyramid: the name is the biggest field and the
 * consent tick is the smallest, because the name is the thing we are most
 * often missing (89 of 146 hosts have no name at all).
 *
 * A "no" on a mic is logged for Adam to review. This page never switches a mic
 * off, because a host tapping the wrong row should not empty the listing.
 */

type Answer = 'yes' | 'no';

export default function HostConfirm() {
  const { token = '' } = useParams<{ token: string }>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['hostConfirm', token],
    queryFn: () => loadHostConfirm(token),
    enabled: token.length >= 32,
    retry: false,
  });

  const [name, setName] = useState('');
  const [instagram, setInstagram] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(true);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [done, setDone] = useState(false);

  // Prefill with what we already have, so a host only types what is missing.
  useEffect(() => {
    if (!data) return;
    setName(data.name ?? '');
    setInstagram(data.instagram ? `@${data.instagram}` : '');
    setPhone(data.phone ?? '');
    setEmail(data.email ?? '');
    setConsent(data.texts_on || !data.phone);
  }, [data]);

  const mics: HostConfirmMic[] = useMemo(() => data?.mics ?? [], [data]);

  const save = useMutation({
    mutationFn: () =>
      saveHostConfirm({
        token,
        name,
        instagram,
        phone,
        email,
        consent,
        off: Object.entries(answers)
          .filter(([, answer]) => answer === 'no')
          .map(([micId]) => micId),
      }),
    onSuccess: (result) => {
      if (result === 'saved') setDone(true);
    },
  });

  const field = {
    background: v3colors.white,
    border: `1px solid ${v3colors.borderField}`,
    color: v3colors.ink,
    borderRadius: 12,
    paddingInline: 14,
    width: '100%',
  };
  const label = { color: v3colors.cream, fontWeight: 600 };

  if (token.length < 32) {
    return <Shell><p className="m-0 text-[17px]" style={{ color: v3colors.cream }}>That link is not complete. Check the DM it came from.</p></Shell>;
  }
  if (isLoading) {
    return <Shell><p className="m-0 text-[17px]" style={{ color: '#AEB9D6' }}>Loading…</p></Shell>;
  }
  if (isError || !data) {
    return (
      <Shell>
        <p className="m-0 text-[17px]" style={{ color: v3colors.cream }}>
          We don't recognise that link. DM <a href="https://instagram.com/comediq.us" style={{ color: v3colors.sky }}>@comediq.us</a> and
          we'll send a new one.
        </p>
      </Shell>
    );
  }

  if (done) {
    return (
      <Shell>
        <h1 className="m-0 mb-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 34, color: v3colors.cream }}>
          You're set.
        </h1>
        <p className="m-0 text-[17px]" style={{ color: '#AEB9D6' }}>
          {consent ? 'First text comes Sunday.' : 'We saved your details. We will not text you.'}
        </p>
      </Shell>
    );
  }

  return (
    <Shell>
      <SEO title="Confirm your mic details | Comediq" noindex />

      <h1 className="m-0 mb-1" style={{ ...V3_DISPLAY_STYLE, fontSize: 30, color: v3colors.cream }}>
        Keep your {mics.length === 1 ? 'mic' : 'mics'} accurate
      </h1>
      <p className="m-0 mb-7 text-[15px]" style={{ color: '#AEB9D6' }}>
        Twenty seconds, and comics stop showing up to a mic that moved.
      </p>

      {/* Inverse pyramid: name is the biggest thing on the page. */}
      <label className="mb-1.5 block text-[17px]" style={label} htmlFor="host-name">
        Your name
      </label>
      <input
        id="host-name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="First and last"
        className="mb-6 text-[22px]"
        style={{ ...field, height: 62 }}
      />

      <label className="mb-1.5 block text-base" style={label} htmlFor="host-ig">
        Instagram
      </label>
      <input
        id="host-ig"
        value={instagram}
        onChange={(event) => setInstagram(event.target.value)}
        placeholder="@yourhandle"
        autoCapitalize="none"
        className="mb-5 text-lg"
        style={{ ...field, height: 52 }}
      />

      <label className="mb-1.5 block text-[15px]" style={label} htmlFor="host-phone">
        Phone
      </label>
      <input
        id="host-phone"
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        placeholder="(212) 555-0123"
        inputMode="tel"
        className="mb-4 text-base"
        style={{ ...field, height: 46 }}
      />

      <label className="mb-1.5 block text-sm" style={label} htmlFor="host-email">
        Email
      </label>
      <input
        id="host-email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="you@example.com"
        inputMode="email"
        autoCapitalize="none"
        className="mb-5 text-[15px]"
        style={{ ...field, height: 42 }}
      />

      <label className="mb-7 flex items-start gap-2.5 text-[13px]" style={{ color: '#AEB9D6' }}>
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          style={{ width: 17, height: 17, marginTop: 1, accentColor: v3colors.royal }}
        />
        <span>Text me once a week to confirm my mics are on. Reply STOP anytime.</span>
      </label>

      {mics.length > 0 && (
        <section className="mb-7">
          <h2 className="m-0 mb-1 text-[17px] font-semibold" style={{ color: v3colors.cream }}>
            Still running?
          </h2>
          <p className="m-0 mb-3 text-[13px]" style={{ color: '#7F8DB0' }}>
            A no just tells us to take a look. Nothing comes off the site automatically.
          </p>
          <div className="flex flex-col gap-2">
            {mics.map((mic) => (
              <div
                key={mic.mic_id}
                className="flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3"
                style={{ background: 'rgba(255,255,255,0.06)' }}
              >
                <span className="text-[15px] font-semibold" style={{ color: v3colors.cream }}>
                  {mic.name}
                </span>
                <span className="text-[13px]" style={{ color: '#AEB9D6' }}>
                  {[mic.venue, mic.day, mic.time].filter(Boolean).join(' · ')}
                </span>
                <div className="ml-auto flex gap-2">
                  {(['yes', 'no'] as const).map((choice) => {
                    const picked = answers[mic.mic_id] === choice;
                    return (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [mic.mic_id]: choice }))}
                        aria-pressed={picked}
                        className="rounded-full px-4 py-1.5 text-sm font-semibold"
                        style={{
                          background: picked ? v3colors.royal : 'rgba(255,255,255,0.10)',
                          color: picked ? v3colors.white : v3colors.cream,
                        }}
                      >
                        {choice === 'yes' ? 'Yes' : 'No'}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => save.mutate()}
        disabled={save.isPending}
        className="rounded-full px-7 py-3 text-base font-bold"
        style={{ background: save.isPending ? v3colors.busy : v3colors.royal, color: v3colors.white }}
      >
        {save.isPending ? 'Saving…' : 'Save'}
      </button>

      {save.error && (
        <p className="mt-3 text-sm" role="alert" style={{ color: '#FFB4AB' }}>
          {(save.error as Error).message}
        </p>
      )}
      {save.data === 'unknown' && (
        <p className="mt-3 text-sm" role="alert" style={{ color: '#FFB4AB' }}>
          That link is no longer valid. DM @comediq.us for a new one.
        </p>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen px-5 py-12 font-dmsans">
      <div className="mx-auto" style={{ maxWidth: 520 }}>{children}</div>
    </div>
  );
}
