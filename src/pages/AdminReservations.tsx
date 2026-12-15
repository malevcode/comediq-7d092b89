import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { useAuth } from '@/contexts/AuthContext';
import { SELECT_CLASS_COMPACT, selectStyle } from '@/theme/selectStyle';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import {
  checkInReservation,
  fetchAllReservations,
  fetchNextMalevShowV2,
  formatShowDate,
  formatStoryDue,
  setStoryPosted,
  type ReservationSource,
} from '@/api/showReservations';

/**
 * Who has reserved a spot, for Adam.
 *
 * Gated the way the other admin screen is (AdminInterface): `isAdmin` off
 * AuthContext, which reads profiles.isadmin. The table's RLS says the same
 * thing, so a non-admin who reached this route would see an empty list anyway.
 */

const SOURCES: Array<{ value: 'all' | ReservationSource; label: string }> = [
  { value: 'all', label: 'Every source' },
  { value: 'storytime', label: 'StoryTime' },
  { value: 'promo', label: 'Other promo code' },
  { value: 'direct', label: 'No code' },
  { value: 'waitlist', label: 'Waitlist email' },
];

export default function AdminReservations() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [showFilter, setShowFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | ReservationSource>('all');

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['adminReservations'],
    queryFn: fetchAllReservations,
    enabled: isAdmin,
  });

  const togglePosted = useMutation({
    mutationFn: ({ id, posted }: { id: string; posted: boolean }) => setStoryPosted(id, posted),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['adminReservations'] }),
  });

  // The door needs the NEXT night, not every night ever, so that is what the
  // page opens on. Any other show is still one dropdown away.
  const { data: nextShow } = useQuery({
    queryKey: ['malevShow', 'next'],
    queryFn: fetchNextMalevShowV2,
    enabled: isAdmin,
  });

  useEffect(() => {
    if (nextShow?.id) setShowFilter((current) => (current === 'all' ? nextShow.id : current));
  }, [nextShow?.id]);

  const checkIn = useMutation({
    mutationFn: ({ id, inDoor }: { id: string; inDoor: boolean }) => checkInReservation(id, inDoor),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['adminReservations'] }),
  });

  // One entry per show that actually has reservations, newest date first.
  const shows = useMemo(() => {
    const seen = new Map<string, string>();
    for (const row of rows) {
      if (!row.show_id) continue;
      const label = row.audience_shows
        ? `${formatShowDate(row.audience_shows.show_date)} · ${row.audience_shows.venue_name}`
        : row.show_id;
      seen.set(row.show_id, label);
    }
    return [...seen.entries()].sort((a, b) => b[1].localeCompare(a[1]));
  }, [rows]);

  const visible = useMemo(
    () =>
      rows.filter((row) => {
        if (showFilter === 'waitlist' && row.show_id) return false;
        if (showFilter !== 'all' && showFilter !== 'waitlist' && row.show_id !== showFilter) return false;
        if (sourceFilter !== 'all' && row.source !== sourceFilter) return false;
        return true;
      }),
    [rows, showFilter, sourceFilter],
  );

  // A cancelled reservation does not count towards the heads at the door. That
  // is what "cancelling frees the spot" means in practice: there is no counter
  // to decrement anywhere, every count filters on cancelled_at instead.
  const heads = useMemo(
    () => visible.reduce((total, row) => total + (row.show_id && !row.cancelled_at ? row.party_size : 0), 0),
    [visible],
  );

  if (!isAdmin) {
    return <div className="p-8 font-dmsans">Not authorized. You are not an admin.</div>;
  }

  // The shared dropdown look, so the arrow sits inside the box here too.
  const selectBase = {
    border: `1px solid ${v3colors.borderField}`,
    color: v3colors.ink,
    background: v3colors.white,
  };

  return (
    <div className="min-h-screen font-dmsans" style={{ background: v3colors.cream }}>
      <SEO title="Reservations | Comediq admin" noindex />

      <div className="mx-auto max-w-6xl px-6 py-10">
        <h1 className="m-0 mb-1" style={{ ...V3_DISPLAY_STYLE, fontSize: 36, color: v3colors.ink }}>
          Reservations
        </h1>
        <p className="m-0 mb-6 text-base" style={{ color: v3colors.muted }}>
          {isLoading
            ? 'Loading…'
            : `${visible.length} ${visible.length === 1 ? 'reservation' : 'reservations'}, ${heads} ${
                heads === 1 ? 'head' : 'heads'
              } counted`}
        </p>

        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
          <div>
            <label htmlFor="filter-show" className="mb-1.5 block text-sm font-semibold" style={{ color: v3colors.ink }}>
              Show
            </label>
            <select
              id="filter-show"
              value={showFilter}
              onChange={(event) => setShowFilter(event.target.value)}
              className={SELECT_CLASS_COMPACT}
              style={selectStyle(selectBase)}
            >
              <option value="all">Every show</option>
              {shows.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
              <option value="waitlist">No show (waitlist emails)</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-source" className="mb-1.5 block text-sm font-semibold" style={{ color: v3colors.ink }}>
              Source
            </label>
            <select
              id="filter-source"
              value={sourceFilter}
              onChange={(event) => setSourceFilter(event.target.value as 'all' | ReservationSource)}
              className={SELECT_CLASS_COMPACT}
              style={selectStyle(selectBase)}
            >
              {SOURCES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          className="overflow-x-auto rounded-2xl"
          style={{ background: v3colors.white, border: `1px solid ${v3colors.border}` }}
        >
          <table className="w-full border-collapse text-left text-base">
            <thead>
              <tr style={{ borderBottom: `1px solid ${v3colors.border}` }}>
                {['Show', 'Name', 'Ticket no.', 'Status', 'Door', 'IG handle', 'Party', 'Source', 'Story due', 'Story posted'].map((head) => (
                  <th key={head} className="whitespace-nowrap px-4 py-3 text-sm font-semibold" style={{ color: v3colors.muted }}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-6" style={{ color: v3colors.muted }}>
                    {isLoading ? 'Loading…' : 'Nothing here yet.'}
                  </td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr key={row.id} style={{ borderBottom: `1px solid ${v3colors.borderSoft}` }}>
                    <td className="px-4 py-3">
                      {row.audience_shows
                        ? formatShowDate(row.audience_shows.show_date)
                        : <span style={{ color: v3colors.muted }}>Waitlist</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold">{row.name ?? '—'}</span>
                      <span className="block text-sm" style={{ color: v3colors.muted }}>
                        {row.email}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {row.ticket_serial
                        ? String(row.ticket_serial).padStart(4, '0')
                        : <span style={{ color: v3colors.muted }}>—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className="font-semibold"
                        style={{
                          color: row.cancelled_at
                            ? '#B3261E'
                            : row.checked_in_at
                              ? v3colors.royal
                              : v3colors.muted,
                        }}
                      >
                        {row.cancelled_at ? 'Cancelled' : row.checked_in_at ? 'Checked in' : 'Reserved'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {row.show_id && !row.cancelled_at ? (
                        <button
                          type="button"
                          onClick={() => checkIn.mutate({ id: row.id, inDoor: !row.checked_in_at })}
                          disabled={checkIn.isPending}
                          className="rounded-full px-4 py-1.5 text-sm font-bold"
                          style={
                            row.checked_in_at
                              ? { border: `2px solid ${v3colors.borderField}`, color: v3colors.muted }
                              : { background: v3colors.royal, color: v3colors.white }
                          }
                        >
                          {row.checked_in_at ? 'Undo' : 'Check in'}
                        </button>
                      ) : (
                        <span style={{ color: v3colors.muted }}>—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{row.instagram_handle ? `@${row.instagram_handle}` : '—'}</td>
                    <td className="px-4 py-3">{row.show_id ? row.party_size : '—'}</td>
                    <td className="px-4 py-3">
                      {row.source}
                      {row.promo_code && row.source === 'promo' ? (
                        <span className="block text-sm" style={{ color: v3colors.muted }}>
                          {row.promo_code}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {row.story_due_at ? (
                        <>
                          {formatStoryDue(row.story_due_at)}
                          <span className="block text-sm" style={{ color: v3colors.muted }}>
                            11:59pm ET
                          </span>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={row.story_posted}
                        disabled={togglePosted.isPending}
                        onChange={(event) => togglePosted.mutate({ id: row.id, posted: event.target.checked })}
                        aria-label={`Story posted by ${row.name ?? row.email}`}
                        className="h-5 w-5"
                        style={{ accentColor: v3colors.royal }}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
