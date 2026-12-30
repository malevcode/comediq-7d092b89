import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import SEO from "@/components/SEO";
import HistoricalVenueMap from "@/components/venue/HistoricalVenueMap";
import { fetchVenueHistory, venueHistoryQueryKey } from "@/api/venueHistory";
import { useAuth } from "@/contexts/AuthContext";
import { useSavedMics } from "@/hooks/useSavedMics";
import { fetchGraveyard, fetchOverReports, fetchStatusBoard, fetchTaggedUnconfirmed, type OverReport, type StatusBoard } from "@/api/micStatus";
import { CancelForm, DeadMic, placeLine } from "@/components/mic/DeadMic";
import { useNewSiteMics } from "@/components/new/micData";
import { parseInstagramHandle, instagramWebUrl } from "@/utils/instagramHandle";

/**
 * /cancelled, in the order a comic needs it: off this week, not confirmed,
 * ended by the host, cancelled, a map of where they were, then details that
 * changed. Ended is inactive_reason 'host_stopped', which is what the host's
 * "End this mic" button (host_end_mic_v1) writes. Loads with one read
 * (mic_status_board); the long list of older mics loads only when asked for.
 */

const FIELD_LABEL: Record<string, string> = {
  day: "Day",
  start_time: "Start time",
  venue_name: "Venue",
  location: "Address",
  cost: "Price",
};
const PAGE = 30;

const nyToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const shortDate = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T12:00:00Z`));
const daysSince = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 86400000);

function Section({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <section className="mb-12">
      <h2 className="border-b-2 border-[#1a5fb4] pb-1 text-2xl font-bold">{title}</h2>
      <p className="mb-2 mt-2 text-[15px] opacity-75">{intro}</p>
      {children}
    </section>
  );
}

function MicName({ name, slug, saved }: { name: string; slug?: string | null; saved: boolean }) {
  return (
    <p className="text-lg font-bold leading-snug">
      {slug ? <Link to={`/mic/${slug}`} className="underline decoration-[#1a5fb4] underline-offset-4">{name}</Link> : name}
      {saved && <span className="text-sm font-normal opacity-75"> (saved)</span>}
    </p>
  );
}

/** Admin only. Hosts who told somebody on /confirm that the mic is over. */
function OverReports() {
  const { data = [] } = useQuery({ queryKey: ["micStatus", "over"], queryFn: fetchOverReports });
  const [open, setOpen] = useState<string | null>(null);
  if (data.length === 0) return null;
  return (
    <Section title="Only you see this: hosts said it's over" intro="Cancel it to move it to the cancelled list. If a mic is still on, leave it.">
      <ul className="m-0 divide-y p-0">
        {data.map((mic: OverReport) => (
          <li key={mic.id} className="list-none py-3">
            <p className="text-lg font-bold">{mic.name}</p>
            <p className="text-sm opacity-75">{placeLine({ ...mic, city: "New York" })} · @{mic.ig}</p>
            {mic.note && <p className="text-[15px]">{mic.note}</p>}
            {open === mic.id
              ? <CancelForm mic={{ id: mic.id, reason: mic.reason ?? undefined, note: mic.note }} submitLabel="Cancel this mic" onDone={() => setOpen(null)} />
              : <button type="button" className="min-h-[44px] text-sm font-semibold underline" onClick={() => setOpen(mic.id)}>Make it official</button>}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Where the ended and cancelled mics were. A pin opens that venue on /historical-mics. */
function EndedMap({ slugs }: { slugs: Set<string> }) {
  const navigate = useNavigate();
  const { data: venues = [] } = useQuery({ queryKey: venueHistoryQueryKey, queryFn: fetchVenueHistory, staleTime: 5 * 60 * 1000 });
  const shown = useMemo(() => venues.filter((venue) => slugs.has(venue.slug)), [venues, slugs]);
  if (shown.length === 0) return null;
  return (
    <Section title="Where they were" intro="Every room on this page that lost a mic. Tap one to see its whole history.">
      <div className="overflow-hidden rounded-xl" style={{ height: 360 }}>
        <HistoricalVenueMap venues={shown} onSelect={(slug) => navigate(`/historical-mics?venue=${encodeURIComponent(slug)}`)} />
      </div>
    </Section>
  );
}

function OlderMics() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);
  const { data, isError } = useQuery({
    queryKey: ["micStatus", "graveyard", "older"],
    queryFn: () => fetchGraveyard(),
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });
  const rows = useMemo(() => {
    const words = search.trim().toLowerCase();
    return (data ?? []).filter((mic) => !words || [mic.name, mic.venue, mic.neighborhood, mic.day].join(" ").toLowerCase().includes(words));
  }, [data, search]);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-4 min-h-[48px] rounded-lg bg-[#1a5fb4] px-5 font-bold text-white">
        Show older mics
      </button>
    );
  }
  return (
    <div className="mt-8">
      <h3 className="text-xl font-bold">Older mics</h3>
      <p className="mb-3 mt-1 text-[15px] opacity-75">
        These stopped before we tracked end dates, or the host never answered us. If you know what happened to one, say so.
      </p>
      <input type="search" value={search} aria-label="Search older mics" placeholder="Search by mic, venue or neighborhood"
        onChange={(event) => { setSearch(event.target.value); setShown(PAGE); }}
        className="h-12 w-full rounded-lg border border-[#1a5fb4]/40 bg-white px-3 text-base text-[#08142B]" />
      {isError && <p className="mt-3">We could not load these. Refresh to try again.</p>}
      {!data && !isError && <p className="mt-3">Loading…</p>}
      {data && <p className="mt-3 text-sm opacity-75">{rows.length} {rows.length === 1 ? "mic" : "mics"}</p>}
      <ul className="m-0 divide-y p-0">{rows.slice(0, shown).map((mic) => <DeadMic key={mic.id} mic={mic} />)}</ul>
      {rows.length > shown && (
        <button type="button" onClick={() => setShown(shown + PAGE)} className="mt-3 min-h-[48px] rounded-lg border-2 border-[#1a5fb4] px-5 font-bold">Show more</button>
      )}
    </div>
  );
}

/**
 * Everything on /cancelled below the title: skipping this week, unconfirmed,
 * ended, cancelled (with when and why), where they were, and what changed.
 * Also shown on /historical-mics (Dec 30, 2026).
 */
type SkipMic = StatusBoard["skipping"][number];

/** One skipping mic on one line; "Details" opens the rest (Dec 30, 2026). */
function SkipRow({ mic, handle, saved, allOpen }: { mic: SkipMic; handle?: string; saved: boolean; allOpen: boolean }) {
  const [open, setOpen] = useState(allOpen);
  useEffect(() => setOpen(allOpen), [allOpen]);
  const id = `skip-${mic.id}`;
  return (
    <li className="cq-skip-row list-none">
      <div className="cq-skip-line">
        <span className="cq-skip-text">
          {mic.slug ? <Link to={`/mic/${mic.slug}`} className="cq-skip-name">{mic.name}</Link> : <span className="cq-skip-name">{mic.name}</span>}
          {mic.time && <span> · {mic.time}</span>}
          {mic.venue && <span> · {mic.venue}</span>}
          {handle && (
            <> · <a href={instagramWebUrl(handle)} target="_blank" rel="noopener noreferrer" className="cq-skip-ig">@{handle}</a></>
          )}
        </span>
        <button type="button" className="cq-skip-more" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
          {open ? "Hide" : "Details"}
        </button>
      </div>
      {open && (
        <div className="cq-skip-body" id={id}>
          <p className="text-sm opacity-75">{placeLine(mic)}</p>
          <p className="text-[15px]">{mic.by_host ? mic.reason : "A comic reported this one off. The host has not said."}</p>
          {saved && <p className="text-sm opacity-75">You saved this mic.</p>}
        </div>
      )}
    </li>
  );
}

export const MicStatusSections = () => {
  const { isAdmin } = useAuth();
  const { isMicSaved } = useSavedMics();
  const { data: board, isError } = useQuery({ queryKey: ["micStatus", "board"], queryFn: fetchStatusBoard });
  const { data: tagged = [] } = useQuery({ queryKey: ["micStatus", "tagged"], queryFn: fetchTaggedUnconfirmed });
  const today = nyToday();

  // Two ways in: nobody answered for two weeks, or an admin tagged it.
  const asked = board?.unconfirmed ?? [];
  const unconfirmed = [...asked, ...tagged.filter((mic) => !asked.some((row) => row.id === mic.id))];

  const savedFirst = <T,>(rows: T[], id: (row: T) => string) => [...rows].sort((a, b) => Number(isMicSaved(id(b))) - Number(isMicSaved(id(a))));
  const weekEnd = addDays(today, 6);
  const skipping = board?.skipping ?? [];
  const thisWeek = skipping.filter((mic) => mic.date <= weekEnd);
  const later = skipping.filter((mic) => mic.date > weekEnd);
  const cancelledAll = board?.cancelled ?? [];
  const ended = cancelledAll.filter((mic) => mic.reason === "host_stopped");
  const cancelled = cancelledAll.filter((mic) => mic.reason !== "host_stopped");
  const mapSlugs = useMemo(
    () => new Set(cancelledAll.map((mic) => mic.venue_slug).filter((slug): slug is string => Boolean(slug))),
    [cancelledAll],
  );

  // Dec 30, 2026: skipping rows are one line (name, time, venue, host's
  // Instagram) side by side; the rest opens from "Details". "Show all details"
  // opens every row at once. The host handle comes from the mic list file
  // (mics.json), matched by slug, so it costs no extra database read.
  const [allOpen, setAllOpen] = useState(false);
  const { mics } = useNewSiteMics();
  const handleBySlug = useMemo(() => {
    const map = new Map<string, string>();
    mics.forEach((m) => { const h = parseInstagramHandle(m.instagramHandle); if (m.slug && h) map.set(m.slug, h); });
    return map;
  }, [mics]);

  const byDate = (rows: typeof skipping) =>
    [...new Set(rows.map((mic) => mic.date))].map((date) => (
      <div key={date} className="mt-5">
        <h3 className="text-base font-bold">{date === today ? "Today" : date === addDays(today, 1) ? "Tomorrow" : shortDate(date)}</h3>
        <ul className="m-0 mt-2 grid gap-2 p-0 sm:grid-cols-2">
          {savedFirst(rows.filter((mic) => mic.date === date), (mic) => mic.id).map((mic) => {
            const handle = mic.slug ? handleBySlug.get(mic.slug) : undefined;
            return (
              <SkipRow
                key={mic.id}
                mic={mic}
                handle={handle}
                saved={isMicSaved(mic.id)}
                allOpen={allOpen}
              />
            );
          })}
        </ul>
      </div>
    ));

  return (
    <>
          {isError && <p>We could not load this. Refresh to try again.</p>}
          {!board && !isError && <p>Loading…</p>}

          {board && (
            <>
              {isAdmin && <OverReports />}

              <Section title="Skipping this week" intro="These mics are still going. They're just off on these nights.">
                <button type="button" className="cq-skip-all" onClick={() => setAllOpen((v) => !v)} aria-pressed={allOpen}>
                  {allOpen ? "Hide all details" : "Show all details"}
                </button>
                {thisWeek.length === 0 && <p>No skips in the next seven days.</p>}
                {byDate(thisWeek)}
                {later.length > 0 && (
                  <details className="mt-5" key={`later-${allOpen}`} open={allOpen || undefined}>
                    <summary className="min-h-[44px] cursor-pointer font-semibold">Already skipping next week ({later.length})</summary>
                    {byDate(later)}
                  </details>
                )}
              </Section>

              <Section title="Unconfirmed" intro="We could not confirm these, or the host has not answered us in two weeks. The mic might be on. Check the host's Instagram before you go.">
                {unconfirmed.length === 0 && <p>Nothing unconfirmed right now.</p>}
                {board.waiting > 0 && <p className="mt-1 text-[15px] opacity-75">Waiting to hear back about {board.waiting} more.</p>}
                <ul className="m-0 divide-y p-0">
                  {savedFirst(unconfirmed, (mic) => mic.id).map((mic) => (
                    <li key={mic.id} className="list-none py-3">
                      <MicName name={mic.name} slug={mic.slug} saved={isMicSaved(mic.id)} />
                      <p className="text-sm opacity-75">{placeLine(mic)}</p>
                      <p className="text-[15px]">
                        {mic.asked ? `Asked ${daysSince(mic.asked)} days ago.` : "Not sure this one is running."}{mic.last_confirmed ? ` Last confirmed ${shortDate(mic.last_confirmed)}.` : " Never confirmed."}
                      </p>
                    </li>
                  ))}
                </ul>
              </Section>

              <Section title="Ended" intro="The host closed these out. They're over, not skipping.">
                {ended.length === 0 && <p>No mics ended by their host yet.</p>}
                <ul className="m-0 divide-y p-0">{ended.map((mic) => <DeadMic key={mic.id} mic={mic} />)}</ul>
              </Section>

              <Section title="Cancelled" intro="Not running anymore, with what we know about why. We keep every mic on file, so any of these can come back.">
                {cancelled.length === 0 && <p>No cancellations on file yet.</p>}
                <ul className="m-0 divide-y p-0">{cancelled.map((mic) => <DeadMic key={mic.id} mic={mic} />)}</ul>
                <OlderMics />
                <p className="mt-5 text-[15px]">
                  Want a room for a new mic? <Link to="/historical-mics" className="font-semibold underline">See every venue that has run comedy</Link>.
                </p>
              </Section>

              <EndedMap slugs={mapSlugs} />

              {board.changed.length > 0 && (
                <Section title="Changed in the last 30 days" intro="Still on, with new details.">
                  <ul className="m-0 divide-y p-0">
                    {savedFirst(board.changed, (mic) => mic.mic_id).map((mic) => (
                      <li key={`${mic.mic_id}-${mic.field}`} className="list-none py-3">
                        <MicName name={mic.name} slug={mic.slug} saved={isMicSaved(mic.mic_id)} />
                        <p className="text-sm opacity-75">{placeLine({ ...mic, time: mic.start_time, city: "New York" })}</p>
                        <p className="text-[15px]">{FIELD_LABEL[mic.field] ?? mic.field} was {mic.old_value}, now {mic.new_value} ({shortDate(mic.on_date)})</p>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
            </>
          )}
    </>
  );
};

const MicChanges = () => {
  return (
    <>
      <SEO
        title="Cancelled and Skipping Open Mics in NYC | Comediq"
        description="Check which NYC comedy open mics are skipping this week, unconfirmed or cancelled before you head out."
        url="https://comediq.com/cancelled"
      />
      <div className="min-h-screen pb-24">
        <div className="container mx-auto max-w-2xl px-4 py-8">
          <h1 className="mb-2 text-3xl font-bold">Is that mic still on?</h1>
          <p className="mb-10 text-[17px] opacity-75">Check here before you head out.</p>
          <MicStatusSections />
        </div>
      </div>
    </>
  );
};

export default MicChanges;
