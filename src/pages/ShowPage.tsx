import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';

import SEO from '@/components/SEO';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

/**
 * One link per show: /s/:slug
 * Signed out: a sign-in button. Signed in: the show and lineup.
 * Crew also see set times. Producers edit the lineup, see buyers, add crew and sponsors.
 */

// These tables are newer than the generated types.
const db = supabase as any;

// Apple web sign-in needs a secret added in Supabase first. Flip this once it is.
const APPLE_WEB_LOGIN = false;

type Slot = {
  id: string;
  show_id: string;
  position: number;
  name: string;
  instagram: string;
  set_minutes: number;
  light_minutes: number;
  start_time: string | null;
  removed: boolean;
};

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toTime = (m: number) => {
  const d = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;
};
const pretty = (m: number) => {
  const d = ((m % 1440) + 1440) % 1440;
  return `${Math.floor(d / 60) % 12 || 12}:${String(d % 60).padStart(2, '0')}`;
};

/** Each comic starts when the one before gets off, unless a start time is typed in. */
function timeline(slots: Slot[], showStart: string) {
  let clock = toMin(showStart);
  return slots.map((s) => {
    const on = s.start_time ? toMin(s.start_time) : clock;
    const off = on + s.set_minutes;
    clock = off;
    return { slot: s, on, off, light: off - s.light_minutes };
  });
}

const box = 'rounded-xl border border-slate-300 bg-white px-2 py-2 text-base text-slate-900';
const button = 'rounded-xl bg-[#1E4894] px-4 py-3 font-bold text-white disabled:opacity-50';

function Insta({ handle }: { handle: string }) {
  if (!handle) return null;
  return (
    <a className="text-sm font-semibold underline" href={`https://instagram.com/${handle}`} target="_blank" rel="noreferrer">
      @{handle}
    </a>
  );
}

export default function ShowPage() {
  const { slug = '' } = useParams();
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<'show' | 'lineup' | 'tickets' | 'crew'>('show');

  const { data: show, isLoading, error } = useQuery({
    queryKey: ['showPage', slug, user?.id],
    enabled: Boolean(user),
    refetchInterval: 15000,
    queryFn: async () => {
      const { data, error } = await db.rpc('get_show_page', { p_slug: slug });
      if (error) throw error;
      return data;
    },
  });

  const signIn = (provider: 'google' | 'apple') =>
    supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/sign-in?next=${encodeURIComponent(`/s/${slug}`)}` },
    });

  const shell = (children: React.ReactNode) => (
    <div className="mx-auto min-h-screen max-w-xl bg-white px-4 pb-32 pt-8 font-dmsans text-slate-900">
      <SEO title="Show lineup | Comediq" noindex />
      {children}
    </div>
  );

  if (loading || (user && isLoading)) return shell(<p>Loading…</p>);

  if (!user)
    return shell(
      <div className="space-y-3 pt-16 text-center">
        <h1 className="text-3xl font-bold">See tonight's lineup</h1>
        <button className={`${button} w-full`} onClick={() => signIn('google')}>
          Continue with Google
        </button>
        {APPLE_WEB_LOGIN && (
          <button className="w-full rounded-xl bg-black px-4 py-3 font-bold text-white" onClick={() => signIn('apple')}>
            Continue with Apple
          </button>
        )}
      </div>,
    );

  if (error || !show) return shell(<p>We could not load that show. Check the link and try again.</p>);

  const tabs =
    show.role === 'producer'
      ? (['show', 'lineup', 'tickets', 'crew'] as const)
      : show.role
        ? (['show', 'lineup'] as const)
        : [];

  return shell(
    <>
      <h1 className="text-2xl font-bold">{show.title}</h1>
      <p className="mt-1 text-slate-600">
        {show.venue}
        {show.address ? `, ${show.address}` : ''} · {pretty(toMin(show.start_time))} PM
      </p>

      {/* Dec 30, 2026: say plainly that the producer tools are private. Access
          is enforced in the database (show_role) and the show-orders function,
          not by this note. */}
      {show.role === 'producer' && (
        <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">
          Only you see Lineup editing, Tickets and Crew &amp; ads. Everyone else sees the Show tab: the show details and lineup names.
        </p>
      )}
      {tabs.length > 0 && (
        <div className="mt-4 flex gap-2">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-3 py-2 text-sm font-bold capitalize ${tab === t ? 'bg-[#1E4894] text-white' : 'bg-slate-100'}`}
            >
              {t === 'crew' ? 'Crew & ads' : t}
            </button>
          ))}
        </div>
      )}

      {tab === 'show' && <Playbill show={show} />}
      {tab === 'lineup' && <Lineup show={show} canEdit={show.role === 'producer'} />}
      {tab === 'tickets' && <Tickets showId={show.show_id} />}
      {tab === 'crew' && <CrewAndAds show={show} />}
    </>,
  );
}

function Playbill({ show }: { show: any }) {
  return (
    <>
      {show.image && <img src={show.image} alt="" className="mt-4 w-full rounded-2xl" />}
      <h2 className="mt-6 text-xl font-bold">Lineup</h2>
      <ul className="mt-2 divide-y divide-slate-200">
        {show.lineup.map((c: any) => (
          <li key={c.id} className="flex items-center justify-between py-3">
            <span className="font-semibold">{c.name}</span>
            <Insta handle={c.instagram} />
          </li>
        ))}
      </ul>
      {show.sponsors.length > 0 && (
        <>
          <h2 className="mt-6 text-xl font-bold">Tonight's sponsors</h2>
          {show.sponsors.map((s: any, i: number) => (
            <a
              key={i}
              href={/^https?:\/\//i.test(s.link) ? s.link : undefined}
              target="_blank"
              rel="noreferrer"
              className="mt-3 block rounded-2xl border border-slate-200 p-4"
            >
              {s.image && <img src={s.image} alt="" className="mb-2 w-full rounded-xl" />}
              <span className="font-bold">{s.name}</span>
              {s.line && <span className="block text-sm text-slate-600">{s.line}</span>}
            </a>
          ))}
        </>
      )}
    </>
  );
}

function Lineup({ show, canEdit }: { show: any; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const key = ['showLineup', show.show_id];
  const [message, setMessage] = useState('');
  const [start, setStart] = useState<string>(show.start_time.slice(0, 5));
  const sensors = useSensors(useSensor(PointerSensor));

  const { data: slots = [] } = useQuery<Slot[]>({
    queryKey: key,
    refetchInterval: 15000,
    queryFn: async () => {
      const { data, error } = await db
        .from('show_bts_lineup')
        .select('*')
        .eq('show_id', show.show_id)
        .eq('removed', false)
        .order('position');
      if (error) throw error;
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async (rows: Partial<Slot>[]) => {
      const { error } = await db.from('show_bts_lineup').upsert(rows);
      if (error) throw error;
    },
    onSuccess: () => setMessage(''),
    onError: () => setMessage('That change did not save. Try again.'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: key });
      queryClient.invalidateQueries({ queryKey: ['showPage'] });
    },
  });

  const change = (slot: Slot, patch: Partial<Slot>) => {
    queryClient.setQueryData<Slot[]>(key, (old = []) => old.map((s) => (s.id === slot.id ? { ...s, ...patch } : s)));
    save.mutate([{ ...slot, ...patch }]);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = slots.findIndex((s) => s.id === active.id);
    const to = slots.findIndex((s) => s.id === over.id);
    const next = arrayMove(slots, from, to).map((s, i) => ({ ...s, position: i + 1 }));
    queryClient.setQueryData(key, next);
    save.mutate(next);
  };

  const rows = timeline(slots, start);

  return (
    <div className="mt-4">
      {canEdit && (
        <label className="flex items-center gap-2 text-sm font-semibold">
          Show starts
          <input
            type="time"
            className={box}
            value={start}
            onChange={(e) => e.target.value && setStart(e.target.value)}
            onBlur={async () => {
              const { error } = await db.from('show_bts').update({ start_time: start }).eq('show_id', show.show_id);
              setMessage(error ? 'That change did not save. Try again.' : '');
            }}
          />
        </label>
      )}
      {message && <p className="mt-2 font-semibold text-red-700">{message}</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={slots.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          {rows.map((row) => (
            <Row key={row.slot.id} {...row} canEdit={canEdit} change={change} />
          ))}
        </SortableContext>
      </DndContext>
      {canEdit && (
        <button
          className={`${button} mt-4 w-full`}
          onClick={() =>
            save.mutate([{ show_id: show.show_id, position: Math.max(0, ...slots.map((s) => s.position)) + 1 }])
          }
        >
          Add comedian
        </button>
      )}
    </div>
  );
}

function Row({
  slot,
  on,
  off,
  light,
  canEdit,
  change,
}: ReturnType<typeof timeline>[number] & { canEdit: boolean; change: (s: Slot, p: Partial<Slot>) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: slot.id, disabled: !canEdit });
  const [custom, setCustom] = useState(![1, 2, 5].includes(slot.light_minutes));

  // Saves when you leave the box, so typing does not fire a save per letter.
  const text = (field: 'name' | 'instagram', placeholder: string) => (
    <input
      key={slot[field]}
      className={`${box} min-w-0 flex-1`}
      placeholder={placeholder}
      defaultValue={slot[field]}
      onBlur={(e) => {
        const value = field === 'instagram' ? e.target.value.trim().replace(/^@/, '') : e.target.value.trim();
        if (value !== slot[field]) change(slot, { [field]: value });
      }}
    />
  );

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3"
    >
      <p className="text-lg font-bold tabular-nums">
        {pretty(on)} on · <span className="text-red-700">{pretty(light)} light</span> · {pretty(off)} off
      </p>
      {!canEdit ? (
        <p className="mt-1">
          {slot.name} <Insta handle={slot.instagram} />
        </p>
      ) : (
        <>
          <div className="mt-2 flex items-center gap-2">
            <button {...attributes} {...listeners} aria-label="Drag to reorder" className="touch-none p-2">
              <GripVertical className="h-5 w-5" />
            </button>
            {text('name', 'Name')}
            {text('instagram', 'Instagram')}
          </div>
          <div className="mt-2 flex flex-wrap items-end gap-2 text-xs font-semibold">
            <label>
              On stage
              <input
                type="time"
                className={`${box} block`}
                value={toTime(on)}
                onChange={(e) => change(slot, { start_time: e.target.value || null })}
              />
            </label>
            <label>
              Off stage
              <input
                key={off}
                type="time"
                className={`${box} block`}
                defaultValue={toTime(off)}
                onBlur={(e) => {
                  if (!e.target.value) return;
                  const minutes = (toMin(e.target.value) - on + 1440) % 1440;
                  if (minutes >= 1 && minutes <= 180 && minutes !== slot.set_minutes) change(slot, { set_minutes: minutes });
                }}
              />
            </label>
            <label>
              Light before end
              <select
                className={`${box} block`}
                value={custom ? 'custom' : slot.light_minutes}
                onChange={(e) => {
                  setCustom(e.target.value === 'custom');
                  if (e.target.value !== 'custom') change(slot, { light_minutes: Number(e.target.value) });
                }}
              >
                <option value={1}>1 min</option>
                <option value={2}>2 min</option>
                <option value={5}>5 min</option>
                <option value="custom">Custom</option>
              </select>
            </label>
            {custom && (
              <label>
                Minutes
                <input
                  type="number"
                  min={0}
                  max={180}
                  className={`${box} block w-20`}
                  defaultValue={slot.light_minutes}
                  onBlur={(e) => change(slot, { light_minutes: Math.min(180, Math.max(0, Number(e.target.value))) })}
                />
              </label>
            )}
          </div>
          <div className="mt-2 flex justify-between text-sm">
            <span>{slot.set_minutes} min set</span>
            <span className="flex gap-4">
              {slot.start_time && (
                <button className="underline" onClick={() => change(slot, { start_time: null })}>
                  Auto start time
                </button>
              )}
              <button className="underline" onClick={() => change(slot, { removed: true })}>
                Take off lineup
              </button>
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function Tickets({ showId }: { showId: string }) {
  const [search, setSearch] = useState('');
  const { data, isLoading, error } = useQuery({
    queryKey: ['showOrders', showId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('show-orders', { body: { show_id: showId } });
      if (error) throw error;
      return data as { connected: boolean; orders: any[] };
    },
  });

  if (isLoading) return <p className="mt-4">Loading ticket sales…</p>;
  if (error || !data) return <p className="mt-4">Could not load ticket sales. Try again in a minute.</p>;
  if (!data.connected) return <p className="mt-4">This show has no Stripe tickets connected yet.</p>;

  const live = data.orders.filter((o) => !o.refunded);
  const q = search.trim().toLowerCase();
  const shown = data.orders
    .filter((o) => `${o.name} ${o.card_name} ${o.email}`.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="mt-4">
      <p className="text-xl font-bold">
        {live.reduce((n, o) => n + o.tickets, 0)} people · {live.length} orders · $
        {live.reduce((n, o) => n + o.paid, 0).toFixed(2)}
      </p>
      <input className={`${box} mt-3 w-full`} placeholder="Search names" value={search} onChange={(e) => setSearch(e.target.value)} />
      <ul className="divide-y divide-slate-200">
        {shown.map((o) => (
          <li key={o.id} className="flex justify-between gap-3 py-3">
            <span className="min-w-0">
              <span className="block font-bold">{o.name}</span>
              <span className="block break-all text-sm text-slate-600">
                {o.card_name && o.card_name !== o.name ? `Card: ${o.card_name} · ` : ''}
                {o.email}
              </span>
              <span className="block text-sm text-slate-600">
                {o.tier} · ${o.paid.toFixed(2)}
                {o.refunded ? ' · Refunded' : ''}
              </span>
            </span>
            <span className="text-2xl font-bold">×{o.tickets}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CrewAndAds({ show }: { show: any }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('comic');
  const [sponsors, setSponsors] = useState<any[]>(show.sponsors);
  const [message, setMessage] = useState('');

  useEffect(() => setMessage(''), [email]);

  const { data: crew = [] } = useQuery<any[]>({
    queryKey: ['showCrew', show.show_id],
    queryFn: async () => {
      const { data, error } = await db.from('show_crew').select('*').eq('show_id', show.show_id).eq('active', true);
      if (error) throw error;
      return data;
    },
  });

  const setMember = async (row: { email: string; role: string; active: boolean }) => {
    const { error } = await db.from('show_crew').upsert({ show_id: show.show_id, ...row });
    if (error) return setMessage('That did not save. Check the email.');
    setEmail('');
    queryClient.invalidateQueries({ queryKey: ['showCrew', show.show_id] });
  };

  const saveSponsors = async () => {
    const { error } = await db.from('show_bts').update({ sponsors }).eq('show_id', show.show_id);
    setMessage(error ? 'Sponsors did not save.' : 'Sponsors saved.');
    queryClient.invalidateQueries({ queryKey: ['showPage'] });
  };

  return (
    <div className="mt-4">
      <h2 className="text-xl font-bold">Crew</h2>
      <p className="text-sm text-slate-600">
        Add the email they sign in with. Comics see the lineup and times. Producers can also edit and see ticket buyers.
      </p>
      <div className="mt-2 flex gap-2">
        <input className={`${box} min-w-0 flex-1`} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <select className={box} value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="comic">Comic</option>
          <option value="producer">Producer</option>
        </select>
        <button className={button} disabled={!email.includes('@')} onClick={() => setMember({ email: email.trim().toLowerCase(), role, active: true })}>
          Add
        </button>
      </div>
      {crew.map((m) => (
        <p key={m.email} className="mt-2 flex justify-between gap-2 text-sm">
          <span className="break-all">
            {m.email} · {m.role}
          </span>
          <button className="underline" onClick={() => setMember({ email: m.email, role: m.role, active: false })}>
            Remove
          </button>
        </p>
      ))}

      <h2 className="mt-6 text-xl font-bold">Sponsors</h2>
      {sponsors.map((s, i) => (
        <div key={i} className="mt-3 space-y-2 rounded-2xl border border-slate-200 p-3">
          {(['name', 'line', 'link', 'image'] as const).map((f) => (
            <input
              key={f}
              className={`${box} w-full`}
              placeholder={{ name: 'Business name', line: 'One line about them', link: 'Website (https://…)', image: 'Logo image link' }[f]}
              value={s[f] ?? ''}
              onChange={(e) => setSponsors(sponsors.map((x, j) => (j === i ? { ...x, [f]: e.target.value } : x)))}
            />
          ))}
          <button className="text-sm underline" onClick={() => setSponsors(sponsors.filter((_, j) => j !== i))}>
            Take off playbill
          </button>
        </div>
      ))}
      <div className="mt-3 flex gap-2">
        <button className="rounded-xl bg-slate-100 px-4 py-3 font-bold" onClick={() => setSponsors([...sponsors, {}])}>
          Add sponsor
        </button>
        <button className={button} onClick={saveSponsors}>
          Save sponsors
        </button>
      </div>
      {message && <p className="mt-2 font-semibold">{message}</p>}
    </div>
  );
}
