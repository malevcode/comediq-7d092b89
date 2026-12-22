import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import SEO from "@/components/SEO";
import { supabase } from "@/integrations/supabase/client";
import { useSavedMics } from "@/hooks/useSavedMics";

/**
 * Cancelled, skipping and changed mics. One read: the mic_changes() function.
 * A signed-in comic sees their saved mics first.
 */

type Change = {
  kind: "skipped" | "cancelled" | "changed";
  mic_id: string;
  name: string;
  venue: string | null;
  neighborhood: string | null;
  slug: string | null;
  day: string | null;
  start_time: string | null;
  on_date: string;
  field: string | null;
  old_value: string | null;
  new_value: string | null;
  reason: string | null;
};

const FIELD_LABEL: Record<string, string> = {
  day: "Day",
  start_time: "Start time",
  venue_name: "Venue",
  location: "Address",
  cost: "Price",
};

const nyToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

const shortDate = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T12:00:00Z`),
  );

async function fetchMicChanges(): Promise<Change[]> {
  const { data, error } = await (supabase as any).rpc("mic_changes");
  if (error) throw error;
  return (data ?? []) as Change[];
}

/** Mics tagged "unconfirmed" in open_mics_historical.tags. Remove the tag to take one off. */
async function fetchUnconfirmed() {
  const { data, error } = await (supabase as any)
    .from("open_mics_historical")
    .select("unique_identifier, open_mic, day, start_time, venue_name, neighborhood, slug")
    .eq("active", true)
    .contains("tags", ["unconfirmed"]);
  if (error) throw error;
  return data ?? [];
}

const MicChanges = () => {
  const { data = [], isLoading, isError } = useQuery({ queryKey: ["mic-changes"], queryFn: fetchMicChanges });
  const { data: unconfirmed = [] } = useQuery({ queryKey: ["mics-unconfirmed"], queryFn: fetchUnconfirmed });
  const { isMicSaved } = useSavedMics();
  const today = nyToday();

  const mineFirst = (rows: Change[]) =>
    [...rows].sort((a, b) => Number(isMicSaved(b.mic_id)) - Number(isMicSaved(a.mic_id)));

  const skipped = data.filter((c) => c.kind === "skipped").sort((a, b) => a.on_date.localeCompare(b.on_date));
  const newestFirst = (kind: Change["kind"]) =>
    data.filter((c) => c.kind === kind).sort((a, b) => b.on_date.localeCompare(a.on_date));

  const sections = [
    { title: "Skipping today", empty: "No skips logged for today.", rows: skipped.filter((c) => c.on_date === today) },
    { title: "Coming up: skipped dates", empty: "Nothing logged for the next two weeks.", rows: skipped.filter((c) => c.on_date !== today) },
    { title: "Cancelled", empty: "No cancellations in the last 30 days.", rows: newestFirst("cancelled") },
    { title: "Changed", empty: "No changes in the last 30 days.", rows: newestFirst("changed") },
  ];

  return (
    <>
      <SEO
        title="Cancelled and Skipping Open Mics in NYC | Comediq"
        description="Check which NYC comedy open mics are skipping, cancelled or changed before you head out."
        url="https://comediq.com/cancelled"
      />
      <div className="min-h-screen pb-24">
        <div className="container mx-auto max-w-2xl px-4 py-8">
          <h1 className="mb-2 text-3xl font-bold text-[#1a5fb4]">Cancelled, skipping and changed</h1>
          <p className="mb-8 text-muted-foreground">Check here before you head out.</p>

          {isLoading && <p>Loading...</p>}
          {isError && <p>We could not load the changes. Refresh to try again.</p>}

          {!isLoading &&
            !isError &&
            sections.map((section) => (
              <section key={section.title} className="mb-8">
                <h2 className="mb-2 border-b-2 border-[#1a5fb4] pb-1 text-xl font-bold">{section.title}</h2>
                {section.rows.length === 0 && <p className="text-muted-foreground">{section.empty}</p>}
                <ul className="divide-y">
                  {mineFirst(section.rows).map((c) => (
                    <li key={`${c.kind}-${c.mic_id}-${c.field}-${c.on_date}`} className="py-3">
                      {/* A cancelled mic has no page to open. */}
                      {c.kind !== "cancelled" && c.slug ? (
                        <Link to={`/mic/${c.slug}`} className="font-bold text-[#1a5fb4] underline">
                          {c.name}
                        </Link>
                      ) : (
                        <span className="font-bold">{c.name}</span>
                      )}
                      {isMicSaved(c.mic_id) && <span className="text-sm text-[#1a5fb4]"> (saved)</span>}
                      <p className="text-sm text-muted-foreground">
                        {[c.day, c.start_time, c.venue, c.neighborhood].filter(Boolean).join(" · ")}
                      </p>
                      <p className="text-sm">
                        {c.kind === "skipped" && `Off ${shortDate(c.on_date)}${c.reason ? `: ${c.reason}` : ""}`}
                        {c.kind === "cancelled" && `Cancelled ${shortDate(c.on_date)}`}
                        {c.kind === "changed" &&
                          `${FIELD_LABEL[c.field ?? ""] ?? c.field}: ${c.old_value} → ${c.new_value} (${shortDate(c.on_date)})`}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ))}

          {unconfirmed.length > 0 && (
            <section className="mb-8">
              <h2 className="mb-2 border-b-2 border-[#1a5fb4] pb-1 text-xl font-bold">Unconfirmed</h2>
              <p className="text-sm text-muted-foreground">Check with the host before you go.</p>
              <ul className="divide-y">
                {unconfirmed.map((m: any) => (
                  <li key={m.unique_identifier} className="py-3">
                    {m.slug ? (
                      <Link to={`/mic/${m.slug}`} className="font-bold text-[#1a5fb4] underline">
                        {m.open_mic}
                      </Link>
                    ) : (
                      <span className="font-bold">{m.open_mic}</span>
                    )}
                    <p className="text-sm text-muted-foreground">
                      {[m.day, m.start_time, m.venue_name, m.neighborhood].filter(Boolean).join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
};

export default MicChanges;
