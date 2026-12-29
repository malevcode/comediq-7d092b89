import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, Pencil, Trophy, UserPlus, Users } from 'lucide-react';

import SEO from '@/components/SEO';
import { VenueBubble } from '@/components/v3/V3Primitives';
import { ShowHistoryList } from '@/components/tickets/ShowHistoryList';
import { useAuth } from '@/contexts/AuthContext';
import { useAccountType } from '@/hooks/useAccountType';
import { useMapTheme } from '@/hooks/useMapTheme';
import { MAP_THEME_SETTINGS } from '@/utils/gameMapStyle';
import { fetchUserProfile } from '@/api/profiles';
import {
  buildHeatMap,
  comicStatsFrom,
  comediqPointsQueryKey,
  fetchComediqPoints,
  fetchSets,
  HEAT_COLORS,
  NO_POINTS,
  setsQueryKey,
} from '@/api/profileStats';
import { profileLink, videoLink, videoSource } from '@/utils/socialLinks';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import { initialsOf } from '@/utils/venues';
import { AppearanceSetting } from '@/components/settings/AppearanceSetting';
import { CitySetting } from '@/components/settings/CitySetting';

/**
 * Profile, ported from the phone app's src/components/profile/ProfileScreen.tsx
 * section by section and in the same order, so the two read as one product.
 *
 * Desktop is the same single column, centred and capped, rather than the old
 * tab grid. The old tabbed page is still there at /classic/profile, and the
 * "More" links at the bottom lead back into it so nothing is lost.
 */

const COLUMN = 560;

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-[22px] p-5 ${className}`}
      style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}
    >
      {children}
    </section>
  );
}

function CardLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-3 text-[15px] font-semibold" style={{ color: v3colors.cream }}>
      {children}
    </div>
  );
}

/** Small Settings section. The appearance choice is kept on this device, so it shows signed in or not. */
function SettingsCard() {
  return (
    <Card>
      <h2 className="m-0 mb-3 text-[15px] font-semibold" style={{ color: v3colors.cream }}>
        Settings
      </h2>
      <CitySetting idPrefix="profile-city" className="mb-4" />
      <AppearanceSetting idPrefix="profile-appearance" />
      <p className="m-0 mt-2 text-[13px]" style={{ color: '#D2DCF0' }}>
        Saved on this device. Also in the site menu.
      </p>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-0">
      <div className="text-xs" style={{ color: '#AEB9D6' }}>
        {label}
      </div>
      <div className="text-2xl" style={{ ...V3_DISPLAY_STYLE, color: v3colors.cream }}>
        {value}
      </div>
    </div>
  );
}

function Tile({ to, label, glyph }: { to: string; label: string; glyph: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="flex min-h-[58px] flex-1 items-center justify-center gap-2 rounded-[18px] px-3 text-center text-[15px] font-bold"
      style={{ background: v3colors.cream, color: v3colors.royal }}
    >
      {glyph}
      {label}
    </Link>
  );
}

export default function V3ProfileNew() {
  const { user, subscriptionPlan } = useAuth();
  const { isAudience, isProducer, isComedian } = useAccountType();
  const { setting: mapThemeSetting, setSetting: setMapThemeSetting } = useMapTheme();

  const { data: profile } = useQuery({
    queryKey: ['userProfile', user?.id],
    queryFn: () => fetchUserProfile(user!.id),
    enabled: Boolean(user?.id),
  });

  const { data: sets = [] } = useQuery({
    queryKey: setsQueryKey(user?.id),
    queryFn: () => fetchSets(user!.id),
    enabled: Boolean(user?.id) && isComedian,
  });

  const { data: points = NO_POINTS } = useQuery({
    queryKey: comediqPointsQueryKey(user?.id),
    queryFn: () => fetchComediqPoints(user!.id),
    enabled: Boolean(user?.id),
    retry: false,
  });

  const stats = useMemo(() => comicStatsFrom(sets), [sets]);
  const heat = useMemo(() => buildHeatMap(sets, new Date()), [sets]);

  const displayName =
    profile?.stage_name?.trim() || profile?.username?.trim() || user?.email?.split('@')[0] || 'You';

  const socials = (
    [
      ['Instagram', profileLink('instagram', profile?.instagram)],
      ['TikTok', profileLink('tiktok', profile?.tiktok)],
      ['YouTube', profileLink('youtube', profile?.youtube)],
    ] as const
  ).filter(([, url]) => Boolean(url)) as Array<[string, string]>;

  const watchList = useMemo(() => {
    const raw = (profile?.featured_videos ?? []) as unknown;
    const list = Array.isArray(raw) ? raw : [];
    return list
      .map((item) => {
        const url = videoLink(typeof item === 'string' ? item : (item as any)?.url);
        if (!url) return null;
        const title = typeof item === 'string' ? videoSource(url) : ((item as any)?.title ?? videoSource(url));
        return { url, title: String(title) };
      })
      .filter(Boolean) as Array<{ url: string; title: string }>;
  }, [profile]);

  // Only the fields the profile actually shows, so 100% is reachable.
  const completeness = useMemo(() => {
    const fields = [
      profile?.stage_name || profile?.username,
      profile?.bio,
      profile?.credit,
      profile?.headshot_url,
      profile?.instagram,
    ];
    const done = fields.filter((field) => Boolean(String(field ?? '').trim())).length;
    return Math.round((done / fields.length) * 100);
  }, [profile]);

  // AppUser does not carry created_at, so this comes off the profile row,
  // which is written when the account is made.
  const memberSince = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : null;

  /* ------------------------------ signed out ------------------------------ */

  if (!user) {
    return (
      <div className="min-h-screen px-5 py-16 font-dmsans">
        <SEO title="Your profile | Comediq" noindex />
        <div className="mx-auto" style={{ maxWidth: COLUMN }}>
          <Card>
            <h1 className="m-0 mb-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 26, color: v3colors.cream }}>
              Sign in to see your profile
            </h1>
            <p className="m-0 mb-5 text-[15px]" style={{ color: '#AEB9D6' }}>
              Your sets, your points and the shows you have tickets for all live here.
            </p>
            <Link
              to="/auth/sign-in?next=%2Fprofile"
              className="inline-flex h-12 items-center rounded-full px-6 text-base font-bold"
              style={{ background: v3colors.sky, color: v3colors.ink }}
            >
              Sign in
            </Link>
          </Card>
          <div className="mt-4">
            <SettingsCard />
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------- profile -------------------------------- */

  return (
    <div className="min-h-screen px-5 pb-28 pt-6 font-dmsans">
      <SEO title="Your profile | Comediq" noindex />

      <div className="mx-auto flex flex-col gap-4" style={{ maxWidth: COLUMN }}>
        {/* 1. top bar */}
        <div className="flex justify-end">
          <Link
            to="/classic/profile"
            aria-label="Edit profile"
            className="flex h-11 w-11 items-center justify-center rounded-full"
            style={{ background: v3colors.cream }}
          >
            <Pencil className="h-5 w-5" style={{ color: v3colors.royal }} aria-hidden="true" />
          </Link>
        </div>

        {/* 2. avatar, name, credit, bio */}
        <div className="flex flex-col items-center text-center">
          <VenueBubble
            seed="profile-avatar"
            initials={initialsOf(displayName)}
            iconUrl={profile?.headshot_url ?? null}
            size={120}
          />
          <h1 className="mb-0 mt-4" style={{ ...V3_DISPLAY_STYLE, fontSize: 30, color: v3colors.cream }}>
            {displayName}
          </h1>
          {profile?.credit ? (
            <p className="m-0 mt-1 text-[15px]" style={{ color: v3colors.sky }}>
              {profile.credit}
            </p>
          ) : null}
          {profile?.bio ? (
            <p className="m-0 mt-2 text-[15px] leading-relaxed" style={{ color: '#D2DCF0' }}>
              {profile.bio}
            </p>
          ) : null}

          {/* 3. social row */}
          {socials.length > 0 ? (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {socials.map(([label, url]) => (
                <a
                  key={label}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full px-4 py-2 text-sm font-bold"
                  style={{ background: v3colors.cream, color: v3colors.royal }}
                >
                  {label}
                </a>
              ))}
            </div>
          ) : null}
        </div>

        {/* 4. refer tiles */}
        <div className="flex gap-3">
          <Tile to="/growth" label="Refer an audience member" glyph={<Users className="h-5 w-5" />} />
        </div>
        <div className="flex gap-3">
          <Tile to="/growth" label="Refer a comic" glyph={<UserPlus className="h-5 w-5" />} />
          <Tile to="/claim-mics" label="Refer a venue" glyph={<Building2 className="h-5 w-5" />} />
        </div>

        {/* 5. member row */}
        {memberSince ? (
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5" style={{ color: v3colors.sky }} aria-hidden="true" />
            <span className="text-[15px] font-semibold" style={{ color: v3colors.cream }}>
              {subscriptionPlan !== 'free' ? 'LaughPass member' : 'Member'} since {memberSince}
            </span>
          </div>
        ) : null}

        {/* Audience members get their tickets first. */}
        {isAudience ? (
          <Card>
            <CardLabel>Show history</CardLabel>
            <ShowHistoryList />
          </Card>
        ) : null}

        {/* 6 and 7. comic stats and the heat map */}
        {isComedian ? (
          <>
            <Card>
              <CardLabel>Comic stats</CardLabel>
              <div className="grid grid-cols-3 gap-4">
                <Stat label="Mics" value={stats.micCount} />
                <Stat label="Sets" value={stats.setCount} />
                <Stat label="Venues" value={stats.venueCount} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4">
                <Stat label="Comediq points" value={points.points} />
                <Stat label="Comediq credits" value={points.credits} />
              </div>
              {stats.mostPlayedVenue ? (
                <div className="mt-4">
                  <div className="text-xs" style={{ color: '#AEB9D6' }}>
                    Most played venue
                  </div>
                  <div className="truncate text-lg" style={{ ...V3_DISPLAY_STYLE, color: v3colors.cream }}>
                    {stats.mostPlayedVenue}
                  </div>
                </div>
              ) : null}
            </Card>

            <Card>
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <span className="text-[15px] font-semibold" style={{ color: v3colors.cream }}>
                  Performance heat map
                </span>
                <span className="text-xs" style={{ color: '#AEB9D6' }}>
                  {heat.total} {heat.total === 1 ? 'set' : 'sets'} this year
                </span>
              </div>
              <div className="flex gap-[3px] overflow-x-auto">
                {heat.weeks.map((week, weekIndex) => (
                  <div key={weekIndex} className="flex flex-col gap-[3px]">
                    {week.map((cell, dayIndex) => (
                      <span
                        key={dayIndex}
                        className="block rounded-[2px]"
                        style={{ width: 8, height: 8, background: HEAT_COLORS[cell] }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </Card>
          </>
        ) : null}

        {/* 8. your videos */}
        {watchList.length > 0 ? (
          <Card>
            <CardLabel>Watch</CardLabel>
            <div className="flex flex-col gap-2">
              {watchList.map((item) => (
                <a
                  key={item.url}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5"
                  style={{ background: 'rgba(255,255,255,0.06)' }}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-semibold" style={{ color: v3colors.cream }}>
                      {item.title}
                    </span>
                    <span className="block text-xs" style={{ color: '#AEB9D6' }}>
                      Opens in {videoSource(item.url)}
                    </span>
                  </span>
                  <span aria-hidden="true" style={{ color: v3colors.sky }}>
                    ›
                  </span>
                </a>
              ))}
            </div>
          </Card>
        ) : null}

        {/* Producers get a way back to what they run. */}
        {isProducer ? (
          <Card>
            <CardLabel>Your shows</CardLabel>
            <p className="m-0 mb-3 text-[15px]" style={{ color: '#AEB9D6' }}>
              Edit a date, swap the flier, or hand out a promo code.
            </p>
            <Link
              to="/manage"
              className="inline-flex h-11 items-center rounded-full px-5 text-sm font-bold"
              style={{ background: v3colors.sky, color: v3colors.ink }}
            >
              Open Manage
            </Link>
          </Card>
        ) : null}

        {/* 9. show history, for everyone who is not an audience member (they
            already have it above). */}
        {!isAudience ? (
          <Card>
            <CardLabel>Show history</CardLabel>
            <ShowHistoryList />
          </Card>
        ) : null}

        {/* 10. completeness, only when there is something left to do */}
        {completeness < 100 ? (
          <Card>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[15px] font-semibold" style={{ color: v3colors.cream }}>
                Profile {completeness}% complete
              </span>
              <Link to="/classic/profile" className="text-sm font-semibold underline" style={{ color: v3colors.sky }}>
                Finish it
              </Link>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'rgba(255,255,255,0.12)' }}>
              <span className="block h-full rounded-full" style={{ width: `${completeness}%`, background: v3colors.sky }} />
            </div>
          </Card>
        ) : null}

        {/* Map look. Auto follows the role: Night for comedians, Day for
            everyone else. Saved to profiles.map_theme. */}
        <Card>
          <CardLabel>Map look</CardLabel>
          <p className="m-0 mb-3 text-[15px]" style={{ color: '#AEB9D6' }}>
            Auto: Night for comedians, Day for everyone else.
          </p>
          <div className="flex gap-2" role="group" aria-label="Map look">
            {MAP_THEME_SETTINGS.map(({ value, label }) => {
              const on = mapThemeSetting === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={on}
                  aria-label={value === 'auto' ? 'Map look: Auto, by role' : `Map look: ${label}`}
                  onClick={() => void setMapThemeSetting(value)}
                  className="h-11 flex-1 rounded-full text-sm font-bold"
                  style={
                    on
                      ? { background: v3colors.sky, color: v3colors.ink }
                      : { background: 'rgba(255,255,255,0.10)', color: v3colors.cream }
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
        </Card>

        <SettingsCard />

        {/* Nothing from the old tabbed profile is lost. */}
        <div className="mt-2">
          <div className="mb-2 text-sm font-semibold" style={{ color: '#AEB9D6' }}>
            More
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
            {[
              ['Liked mics', '/classic/profile'],
              ['Saved mics', '/classic/profile'],
              ['Playlists', '/playlists'],
              ['Signups', '/classic/profile'],
            ].map(([label, to]) => (
              <Link key={label} to={to} className="font-semibold underline" style={{ color: v3colors.sky }}>
                {label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
