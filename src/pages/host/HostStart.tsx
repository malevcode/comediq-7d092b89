import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';

import SEO from '@/components/SEO';
import { SignupSheetToggle } from '@/components/host/SignupSheetToggle';
import { MicSlotSettings, useIsMicAdmin } from '@/components/host/MicSlotSettings';
import { useAuth } from '@/contexts/AuthContext';
import { useOpenMics } from '@/hooks/useOpenMics';
import { claimHostStatus } from '@/api/signups';
import { generateVenueSlug } from '@/utils/slugify';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import type { OpenMic } from '@/types/openMic';

/**
 * Take signups on Comediq in two minutes.
 *
 * Nothing here is new machinery: it is the claim flow, host_set_mic_slots and
 * SignupSheetToggle in the order a host needs them, on one page, so an
 * onboarding call is a link rather than a walkthrough.
 */

function Step({
  n,
  title,
  done,
  children,
}: {
  n: number;
  title: string;
  done?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className="rounded-[22px] p-5"
      style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}
    >
      <div className="mb-3 flex items-center gap-3">
        <span
          className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold"
          style={{ background: done ? v3colors.sky : v3colors.royal, color: done ? v3colors.ink : v3colors.white }}
        >
          {done ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> : n}
        </span>
        <h2 className="m-0 text-[17px] font-semibold" style={{ color: v3colors.cream }}>
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

export default function HostStart() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const { data: mics = [] } = useOpenMics();

  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<OpenMic | null>(null);
  // A host coming from their confirm link lands with their mic already picked.
  const [asked, setAsked] = useState(() => new URLSearchParams(window.location.search).get('mic'));
  useEffect(() => {
    const mic = asked && mics.find((row) => row.uniqueIdentifier === asked);
    if (mic) { setPicked(mic); setAsked(null); }
  }, [asked, mics]);
  const [copied, setCopied] = useState(false);

  const isMicAdmin = useIsMicAdmin(picked?.uniqueIdentifier);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return mics
      .filter((mic) =>
        [mic.openMic, mic.venueName, mic.neighborhood, mic.borough]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(q)),
      )
      .slice(0, 8);
  }, [mics, query]);

  const claim = useMutation({
    mutationFn: () => claimHostStatus(picked!.uniqueIdentifier),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['isMicAdmin'] });
      queryClient.invalidateQueries({ queryKey: ['hostStatus'] });
    },
  });

  const { data: settings } = useQuery({
    queryKey: ['micSignupSettings', picked?.uniqueIdentifier],
    queryFn: async () => {
      const { fetchMicSignupSettings } = await import('@/api/signups');
      return fetchMicSignupSettings(picked!.uniqueIdentifier);
    },
    enabled: Boolean(picked?.uniqueIdentifier),
  });

  if (loading) {
    return <div className="px-6 py-20 font-dmsans" style={{ color: v3colors.cream }}>Loading…</div>;
  }
  if (!user) {
    return <Navigate to={`/auth?redirect=${encodeURIComponent(`/host/start${window.location.search}`)}`} replace />;
  }

  const slug = picked ? generateVenueSlug(picked) : '';
  const signupLink = picked ? `https://comediq.com/mic/${slug}/signup` : '';
  const live = Boolean(settings?.slots_enabled);

  return (
    <div className="min-h-screen px-5 pb-24 pt-10 font-dmsans">
      <SEO
        title="Take signups on Comediq | Comediq for hosts"
        description="Put your open mic's signup list on Comediq in about two minutes."
      />

      <div className="mx-auto flex max-w-[560px] flex-col gap-4">
        <header>
          <h1 className="m-0 mb-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 34, color: v3colors.cream }}>
            Take signups on Comediq in 2 minutes.
          </h1>
          <p className="m-0 text-[15px]" style={{ color: '#AEB9D6' }}>
            Mics that take signups here are featured at the top of tonight's list and drawn larger on the
            map. It is free.
          </p>
        </header>

        <Step n={1} title="Find your mic" done={Boolean(picked)}>
          {picked ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[15px] font-semibold" style={{ color: v3colors.cream }}>
                {picked.openMic}
              </span>
              <span className="text-sm" style={{ color: '#AEB9D6' }}>
                {picked.venueName}
                {picked.day ? ` · ${picked.day}s` : ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPicked(null);
                  setQuery('');
                }}
                className="ml-auto text-sm font-semibold underline"
                style={{ color: v3colors.sky }}
              >
                Change
              </button>
            </div>
          ) : (
            <>
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Mic or venue name"
                aria-label="Search for your mic"
                className="w-full rounded-xl px-4 text-base"
                style={{ background: v3colors.white, border: `1px solid ${v3colors.borderField}`, color: v3colors.ink, height: 52 }}
              />
              <div className="mt-2 flex flex-col gap-1.5">
                {results.map((mic) => (
                  <button
                    key={mic.uniqueIdentifier}
                    type="button"
                    onClick={() => setPicked(mic)}
                    className="rounded-xl px-3 py-2.5 text-left"
                    style={{ background: 'rgba(255,255,255,0.06)' }}
                  >
                    <span className="block text-[15px] font-semibold" style={{ color: v3colors.cream }}>
                      {mic.openMic}
                    </span>
                    <span className="block text-sm" style={{ color: '#AEB9D6' }}>
                      {mic.venueName}
                      {mic.day ? ` · ${mic.day}s` : ''}
                    </span>
                  </button>
                ))}
                {query.trim().length >= 2 && results.length === 0 && (
                  <p className="m-0 text-sm" style={{ color: '#AEB9D6' }}>
                    Nothing matched.{' '}
                    <Link to="/add-mic" className="font-semibold underline" style={{ color: v3colors.sky }}>
                      List it first
                    </Link>
                    .
                  </p>
                )}
              </div>
            </>
          )}
        </Step>

        {picked && (
          <Step n={2} title="Claim it" done={isMicAdmin}>
            {isMicAdmin ? (
              <p className="m-0 text-[15px]" style={{ color: '#AEB9D6' }}>
                This mic is yours.
              </p>
            ) : (
              <>
                <p className="m-0 mb-3 text-[15px]" style={{ color: '#AEB9D6' }}>
                  Claiming tells us you run it, so only you can change the list.
                </p>
                <button
                  type="button"
                  disabled={claim.isPending}
                  onClick={() => claim.mutate()}
                  className="rounded-full px-5 py-2.5 text-sm font-bold"
                  style={{ background: claim.isPending ? v3colors.busy : v3colors.royal, color: v3colors.white }}
                >
                  {claim.isPending ? 'Claiming…' : 'Claim this mic'}
                </button>
                {claim.isError && (
                  <p className="mt-2 text-sm" style={{ color: '#B3261E' }} role="alert">
                    {claim.error instanceof Error ? claim.error.message : 'Could not claim that.'}
                  </p>
                )}
                {claim.isSuccess && (
                  <p className="mt-2 text-sm" style={{ color: v3colors.sky }}>
                    Claim sent. If someone already hosts it, an admin takes a look.
                  </p>
                )}
              </>
            )}
          </Step>
        )}

        {picked && isMicAdmin && (
          <>
            <Step n={3} title="Spots and set length">
              <MicSlotSettings
                micId={picked.uniqueIdentifier}
                totalSpots={picked.slotsEnabled ? 15 : 15}
                slotMinutes={picked.slotDurationMinutes ?? 5}
              />
            </Step>

            <Step n={4} title="Turn signups on" done={live}>
              <SignupSheetToggle micId={picked.uniqueIdentifier} micSlug={slug} />
            </Step>
          </>
        )}

        {picked && isMicAdmin && live && (
          <section
            className="rounded-[22px] p-5"
            style={{ background: v3colors.royal, color: v3colors.cream }}
          >
            <h2 className="m-0 mb-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 24, color: v3colors.cream }}>
              Your mic is live
            </h2>
            <p className="m-0 mb-4 text-[15px]" style={{ color: 'rgba(244,237,225,0.85)' }}>
              Comics can sign up now, and it is featured on tonight's list.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to={`/host/poster/${slug}`}
                className="rounded-full px-5 py-2.5 text-sm font-bold"
                style={{ background: v3colors.cream, color: v3colors.royal }}
              >
                Print door poster
              </Link>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(signupLink).then(
                    () => {
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 2000);
                    },
                    () => undefined,
                  );
                }}
                className="rounded-full px-5 py-2.5 text-sm font-bold"
                style={{ border: `2px solid ${v3colors.cream}`, color: v3colors.cream }}
              >
                {copied ? 'Copied' : 'Copy signup link'}
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
