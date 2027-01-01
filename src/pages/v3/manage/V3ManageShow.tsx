import { useEffect, useMemo, useRef, useState } from 'react';
import { ShowMicButton } from '@/components/shows/ShowMicButton';
import { ShowGuestList } from '@/components/shows/ShowGuestList';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Pencil } from 'lucide-react';

import SEO from '@/components/SEO';
import { useAuth } from '@/contexts/AuthContext';
import { useVenueSearch } from '@/pages/v3/listing/useVenueSearch';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import { formatShowDate, formatShowTime } from '@/api/showReservations';
import {
  addPromoCode,
  fetchPromoCodes,
  fetchShowForEdit,
  setPromoCodeActive,
  updateOwnShow,
  type EditScope,
  type EditableShow,
  type ShowPatch,
} from '@/api/showEditing';

/**
 * Edit your own show the way Partiful does it: the real page, edited in place.
 *
 * This is the page a guest sees, with every piece tappable. There is no
 * separate form: tapping the title edits the title where it sits. A dashed sky
 * outline marks what can be tapped, and a pencil shows on touch screens where
 * there is no hover.
 *
 * Nothing saves until "Save changes". The bar at the bottom appears as soon as
 * anything differs, and carries the series toggle when the show has siblings.
 */

/** One editable piece of the page. */
function Editable({
  children,
  onActivate,
  label,
  block = false,
}: {
  children: React.ReactNode;
  onActivate: () => void;
  label: string;
  block?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onActivate}
      aria-label={`Edit ${label}`}
      className={`group relative rounded-xl text-left transition-colors ${block ? 'block w-full' : 'inline-block'}`}
      style={{ padding: '2px 6px', margin: '-2px -6px', border: '2px dashed transparent' }}
      onMouseEnter={(event) => {
        event.currentTarget.style.borderColor = v3colors.sky;
      }}
      onMouseLeave={(event) => {
        event.currentTarget.style.borderColor = 'transparent';
      }}
      onFocus={(event) => {
        event.currentTarget.style.borderColor = v3colors.sky;
      }}
      onBlur={(event) => {
        event.currentTarget.style.borderColor = 'transparent';
      }}
    >
      {children}
      {/* Touch screens have no hover, so the affordance has to be visible. */}
      <Pencil
        className="pointer-events-none absolute -right-1 -top-1 h-3.5 w-3.5 opacity-70 md:opacity-0 md:group-hover:opacity-70"
        style={{ color: v3colors.sky }}
        aria-hidden="true"
      />
    </button>
  );
}

const inputStyle: React.CSSProperties = {
  background: v3colors.white,
  border: `1px solid ${v3colors.borderField}`,
  color: v3colors.ink,
  borderRadius: 12,
  padding: '8px 12px',
  width: '100%',
};

export default function V3ManageShow() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, loading: authLoading } = useAuth();

  const [draft, setDraft] = useState<ShowPatch>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [scope, setScope] = useState<EditScope>('this');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [venueQuery, setVenueQuery] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newKind, setNewKind] = useState<'promo' | 'storytime'>('promo');
  const [newMax, setNewMax] = useState('');
  const savedTimer = useRef<number | null>(null);

  const { data: show, isLoading } = useQuery({
    queryKey: ['editableShow', id],
    queryFn: () => fetchShowForEdit(id),
    enabled: Boolean(id),
  });

  const { data: codes = [] } = useQuery({
    queryKey: ['promoCodes', id],
    queryFn: () => fetchPromoCodes(show!),
    enabled: Boolean(show?.id),
  });

  const { results: venueResults } = useVenueSearch(venueQuery);

  // What the page shows is the saved row with the unsaved edits laid over it.
  const view = useMemo(
    () => ({ ...(show ?? ({} as EditableShow)), ...draft }) as EditableShow,
    [show, draft],
  );
  const dirty = Object.keys(draft).length > 0;

  useEffect(() => () => {
    if (savedTimer.current) window.clearTimeout(savedTimer.current);
  }, []);

  const save = useMutation({
    mutationFn: () => updateOwnShow(id, draft, scope),
    onSuccess: (row) => {
      queryClient.setQueryData(['editableShow', id], row);
      queryClient.invalidateQueries({ queryKey: ['audienceShows'] });
      queryClient.invalidateQueries({ queryKey: ['myShows'] });
      setDraft({});
      setEditing(null);
      setError(null);
      setSaved(true);
      savedTimer.current = window.setTimeout(() => setSaved(false), 2200);
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : 'Could not save that change.');
    },
  });

  const hide = useMutation({
    mutationFn: () => updateOwnShow(id, { is_active: false }, 'this'),
    onSuccess: (row) => {
      queryClient.setQueryData(['editableShow', id], row);
      queryClient.invalidateQueries({ queryKey: ['myShows'] });
    },
  });

  const addCode = useMutation({
    mutationFn: () =>
      addPromoCode({ show: show!, code: newCode, kind: newKind, maxUses: newMax || null }),
    onSuccess: () => {
      setNewCode('');
      setNewMax('');
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['promoCodes', id] });
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : 'Could not add that code.');
    },
  });

  const toggleCode = useMutation({
    mutationFn: ({ codeId, active }: { codeId: string; active: boolean }) =>
      setPromoCodeActive(codeId, active),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['promoCodes', id] }),
  });

  const set = (patch: ShowPatch) => setDraft((current) => ({ ...current, ...patch }));

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen px-6 py-20 font-dmsans" style={{ background: v3colors.cream }}>
        Loading…
      </div>
    );
  }

  if (!show) {
    return (
      <div className="min-h-screen px-6 py-20 font-dmsans" style={{ background: v3colors.cream }}>
        <h1 style={{ ...V3_DISPLAY_STYLE, fontSize: 30 }}>We could not find that show</h1>
        <Link to="/manage" className="mt-4 inline-block font-semibold underline">
          Back to Manage
        </Link>
      </div>
    );
  }

  // The database refuses an edit that is not yours; this is the polite version.
  const isOwner = Boolean(user && show.submitted_by === user.id);
  if (!isOwner) {
    return (
      <div className="min-h-screen px-6 py-20 font-dmsans" style={{ background: v3colors.cream }}>
        <h1 style={{ ...V3_DISPLAY_STYLE, fontSize: 30 }}>That show is not yours to edit</h1>
        <p className="mt-2" style={{ color: v3colors.muted }}>
          Only the person who listed a show can change it.
        </p>
        <Link to="/laugh" className="mt-4 inline-block font-semibold underline">
          See it on the Laugh tab
        </Link>
      </div>
    );
  }

  const inSeries = Boolean(show.parent_show_id);

  return (
    <div className="min-h-screen font-dmsans" style={{ background: v3colors.cream, color: v3colors.ink }}>
      <SEO title={`Edit ${show.title} | Comediq`} noindex />

      <div className="mx-auto max-w-2xl px-5 pb-40 pt-8">
        <Link to="/manage" className="text-sm font-semibold underline" style={{ color: v3colors.royal }}>
          Back to Manage
        </Link>

        <p className="mt-4 text-sm" style={{ color: v3colors.muted }}>
          This is the page guests see. Tap anything to change it.
        </p>

        {/* ------------------------------ flier ------------------------------ */}
        <div className="mt-4">
          {editing === 'image' ? (
            <div className="rounded-2xl p-3" style={{ background: v3colors.white }}>
              <input
                autoFocus
                style={inputStyle}
                placeholder="Paste an image link"
                defaultValue={view.image_url ?? ''}
                onBlur={(event) => {
                  set({ image_url: event.target.value.trim() || null });
                  setEditing(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
                }}
              />
            </div>
          ) : (
            <Editable label="the flier" block onActivate={() => setEditing('image')}>
              {view.image_url ? (
                <img
                  src={view.image_url}
                  alt=""
                  className="w-full rounded-2xl object-cover"
                  style={{ maxHeight: 320 }}
                />
              ) : (
                <div
                  className="flex h-40 w-full items-center justify-center rounded-2xl text-sm"
                  style={{ background: v3colors.surfaceBlue, color: v3colors.muted }}
                >
                  Add a flier
                </div>
              )}
            </Editable>
          )}
        </div>

        {/* ------------------------------ title ------------------------------ */}
        <div className="mt-5">
          {editing === 'title' ? (
            <input
              autoFocus
              style={{ ...inputStyle, ...V3_DISPLAY_STYLE, fontSize: 30 }}
              defaultValue={view.title}
              onBlur={(event) => {
                set({ title: event.target.value });
                setEditing(null);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
              }}
            />
          ) : (
            <Editable label="the title" onActivate={() => setEditing('title')}>
              <h1 className="m-0" style={{ ...V3_DISPLAY_STYLE, fontSize: 34 }}>
                {view.title}
              </h1>
            </Editable>
          )}
        </div>

        {/* -------------------------- date and time -------------------------- */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <div>
            <div className="text-xs font-semibold" style={{ color: v3colors.muted }}>
              Date
            </div>
            {editing === 'date' ? (
              <input
                autoFocus
                type="date"
                style={inputStyle}
                defaultValue={view.show_date?.slice(0, 10)}
                onBlur={(event) => {
                  if (event.target.value) set({ show_date: event.target.value });
                  setEditing(null);
                }}
              />
            ) : (
              <Editable label="the date" onActivate={() => setEditing('date')}>
                <span className="text-lg font-semibold">{formatShowDate(view.show_date)}</span>
              </Editable>
            )}
          </div>

          <div>
            <div className="text-xs font-semibold" style={{ color: v3colors.muted }}>
              Doors
            </div>
            {editing === 'doors' ? (
              <input
                autoFocus
                type="time"
                style={inputStyle}
                defaultValue={view.doors_time ?? ''}
                onBlur={(event) => {
                  set({ doors_time: event.target.value || null });
                  setEditing(null);
                }}
              />
            ) : (
              <Editable label="the doors time" onActivate={() => setEditing('doors')}>
                <span className="text-lg font-semibold">
                  {formatShowTime(view.doors_time) ?? 'Add'}
                </span>
              </Editable>
            )}
          </div>

          <div>
            <div className="text-xs font-semibold" style={{ color: v3colors.muted }}>
              Show
            </div>
            {editing === 'time' ? (
              <input
                autoFocus
                type="time"
                style={inputStyle}
                defaultValue={view.show_time ?? ''}
                onBlur={(event) => {
                  set({ show_time: event.target.value || null });
                  setEditing(null);
                }}
              />
            ) : (
              <Editable label="the show time" onActivate={() => setEditing('time')}>
                <span className="text-lg font-semibold">
                  {formatShowTime(view.show_time) ?? 'Add'}
                </span>
              </Editable>
            )}
          </div>
        </div>

        <div className="mt-5">
          <ShowMicButton showId={id} />
        </div>

        <div className="mt-5">
          <ShowGuestList showId={id} />
        </div>

        {/* ------------------------------ venue ------------------------------ */}
        <div className="mt-5">
          <div className="text-xs font-semibold" style={{ color: v3colors.muted }}>
            Venue
          </div>
          {editing === 'venue' ? (
            <div className="rounded-2xl p-3" style={{ background: v3colors.white }}>
              <input
                autoFocus
                style={inputStyle}
                placeholder="Search venues, or type a new one"
                defaultValue={view.venue_name}
                onChange={(event) => setVenueQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    set({ venue_name: (event.target as HTMLInputElement).value });
                    setEditing(null);
                  }
                }}
              />
              {venueResults.length > 0 && (
                <div className="mt-2 flex flex-col gap-1">
                  {venueResults.slice(0, 5).map((venue) => (
                    <button
                      key={`${venue.name}-${venue.address}`}
                      type="button"
                      className="rounded-lg px-3 py-2 text-left text-sm"
                      style={{ background: v3colors.surfaceBlue }}
                      onClick={() => {
                        set({ venue_name: venue.name, venue_address: venue.address || null });
                        setVenueQuery('');
                        setEditing(null);
                      }}
                    >
                      <span className="font-semibold">{venue.name}</span>
                      {venue.address ? (
                        <span className="block text-xs" style={{ color: v3colors.muted }}>
                          {venue.address}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <Editable label="the venue" block onActivate={() => setEditing('venue')}>
              <div className="text-lg font-semibold">{view.venue_name}</div>
              {view.venue_address ? (
                <div className="text-sm" style={{ color: v3colors.muted }}>
                  {view.venue_address}
                </div>
              ) : null}
            </Editable>
          )}
        </div>

        {/* --------------------------- description --------------------------- */}
        <div className="mt-5">
          <div className="text-xs font-semibold" style={{ color: v3colors.muted }}>
            Description
          </div>
          {editing === 'desc' ? (
            <textarea
              autoFocus
              rows={4}
              style={inputStyle}
              defaultValue={view.description ?? ''}
              onBlur={(event) => {
                set({ description: event.target.value.trim() || null });
                setEditing(null);
              }}
            />
          ) : (
            <Editable label="the description" block onActivate={() => setEditing('desc')}>
              <p className="m-0 text-[15px] leading-relaxed" style={{ color: v3colors.bodyInk }}>
                {view.description || 'Add a description'}
              </p>
            </Editable>
          )}
        </div>

        {/* ------------------------ ticket link and price ------------------------ */}
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold" style={{ color: v3colors.muted }}>
              Ticket link
            </div>
            {editing === 'ticket' ? (
              <input
                autoFocus
                type="url"
                style={inputStyle}
                placeholder="Partiful, Eventbrite, Posh, anything"
                defaultValue={view.ticket_url ?? ''}
                onBlur={(event) => {
                  set({ ticket_url: event.target.value.trim() || null });
                  setEditing(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
                }}
              />
            ) : (
              <Editable label="the ticket link" block onActivate={() => setEditing('ticket')}>
                <span className="block truncate text-[15px] font-semibold" style={{ color: v3colors.royal }}>
                  {view.ticket_url || 'Add a ticket link'}
                </span>
              </Editable>
            )}
          </div>

          <div>
            <div className="text-xs font-semibold" style={{ color: v3colors.muted }}>
              Price
            </div>
            {editing === 'price' ? (
              <input
                autoFocus
                style={inputStyle}
                placeholder="$10 or Free"
                defaultValue={view.ticket_price ?? ''}
                onBlur={(event) => {
                  set({ ticket_price: event.target.value.trim() || null });
                  setEditing(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
                }}
              />
            ) : (
              <Editable label="the price" onActivate={() => setEditing('price')}>
                <span className="text-lg font-semibold">{view.ticket_price || 'Free'}</span>
              </Editable>
            )}
          </div>
        </div>

        {/* --------------------------- promo codes --------------------------- */}
        <section className="mt-8">
          <h2 className="m-0 mb-1" style={{ ...V3_DISPLAY_STYLE, fontSize: 22 }}>
            Promo codes
          </h2>
          <p className="mb-3 text-sm" style={{ color: v3colors.muted }}>
            Codes work for every date in this series unless the show stands alone.
          </p>

          <div className="flex flex-col gap-2">
            {codes.map((code) => (
              <div
                key={code.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3"
                style={{ background: v3colors.white, border: `1px solid ${v3colors.border}` }}
              >
                <span className="text-lg" style={{ ...V3_DISPLAY_STYLE }}>
                  {code.code}
                </span>
                <span className="text-sm" style={{ color: v3colors.muted }}>
                  {code.kind === 'storytime' ? 'StoryTime post required' : 'Promo'}
                </span>
                <span className="text-sm" style={{ color: v3colors.muted }}>
                  {code.uses ?? 0} {code.uses === 1 ? 'use' : 'uses'}
                  {code.max_uses ? ` of ${code.max_uses}` : ''}
                </span>
                <label className="ml-auto flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={code.active}
                    disabled={toggleCode.isPending}
                    onChange={(event) =>
                      toggleCode.mutate({ codeId: code.id, active: event.target.checked })
                    }
                    style={{ width: 18, height: 18, accentColor: v3colors.royal }}
                  />
                  {code.active ? 'Active' : 'Off'}
                </label>
              </div>
            ))}

            <div
              className="flex flex-wrap items-center gap-2 rounded-2xl px-4 py-3"
              style={{ background: v3colors.surfaceBlue }}
            >
              <input
                value={newCode}
                onChange={(event) => setNewCode(event.target.value.toUpperCase())}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && newCode.trim()) addCode.mutate();
                }}
                placeholder="Add a code"
                aria-label="New promo code"
                style={{ ...inputStyle, width: 150 }}
              />
              <button
                type="button"
                onClick={() => setNewKind(newKind === 'promo' ? 'storytime' : 'promo')}
                className="rounded-full px-3 py-1.5 text-sm font-semibold"
                style={{ background: v3colors.white, color: v3colors.royal }}
              >
                {newKind === 'storytime' ? 'StoryTime post required' : 'Promo'}
              </button>
              <input
                value={newMax}
                onChange={(event) => setNewMax(event.target.value.replace(/\D/g, ''))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && newCode.trim()) addCode.mutate();
                }}
                placeholder="Max uses"
                aria-label="Max uses, optional"
                inputMode="numeric"
                style={{ ...inputStyle, width: 110 }}
              />
              <button
                type="button"
                disabled={!newCode.trim() || addCode.isPending}
                onClick={() => addCode.mutate()}
                className="rounded-full px-4 py-2 text-sm font-bold"
                style={{ background: v3colors.royal, color: v3colors.white, opacity: newCode.trim() ? 1 : 0.5 }}
              >
                Add
              </button>
            </div>
          </div>
        </section>

        {/* ------------------------------ hide ------------------------------ */}
        <div className="mt-10">
          {view.is_active === false ? (
            <p className="text-sm" style={{ color: v3colors.muted }}>
              This show is hidden. It is still on record, just not on the Laugh tab.
            </p>
          ) : (
            <button
              type="button"
              className="text-sm font-semibold underline"
              style={{ color: v3colors.muted }}
              onClick={() => {
                if (window.confirm('Hide this show? It comes off the Laugh tab. Nothing is deleted.')) {
                  hide.mutate();
                }
              }}
            >
              Hide this show
            </button>
          )}
        </div>

        {error ? (
          <p className="mt-4 text-sm" style={{ color: '#B3261E' }} role="alert">
            {error}
          </p>
        ) : null}
      </div>

      {/* --------------------------- the save bar --------------------------- */}
      {(dirty || saved) && (
        <div
          className="fixed inset-x-0 bottom-0 z-50 px-4 py-3"
          style={{ background: v3colors.white, borderTop: `1px solid ${v3colors.border}` }}
        >
          <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-3">
            {saved ? (
              <div className="flex items-center gap-2 font-semibold" style={{ color: v3colors.royal }}>
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full"
                  style={{ background: v3colors.sky, animation: 'malev-pop 220ms ease-out' }}
                >
                  <Check className="h-4 w-4" strokeWidth={3} style={{ color: v3colors.ink }} />
                </span>
                Saved. It's live.
              </div>
            ) : (
              <>
                {inSeries && (
                  <div
                    className="flex overflow-hidden rounded-full text-sm font-semibold"
                    style={{ border: `1px solid ${v3colors.borderField}` }}
                  >
                    {(['this', 'upcoming'] as EditScope[]).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setScope(option)}
                        className="px-3 py-1.5"
                        style={{
                          background: scope === option ? v3colors.royal : v3colors.white,
                          color: scope === option ? v3colors.white : v3colors.ink,
                        }}
                      >
                        {option === 'this' ? 'This date' : 'All upcoming dates'}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  className="ml-auto rounded-full px-5 py-2.5 text-base font-bold"
                  style={{ color: v3colors.muted }}
                  onClick={() => {
                    setDraft({});
                    setEditing(null);
                  }}
                >
                  Discard
                </button>
                <button
                  type="button"
                  disabled={save.isPending}
                  onClick={() => save.mutate()}
                  className="rounded-full px-6 py-2.5 text-base font-bold"
                  style={{ background: save.isPending ? v3colors.busy : v3colors.royal, color: v3colors.white }}
                >
                  {save.isPending ? 'Saving…' : 'Save changes'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <style>{`@keyframes malev-pop { from { transform: scale(0.6); opacity: 0 } to { transform: scale(1); opacity: 1 } }`}</style>
    </div>
  );
}
