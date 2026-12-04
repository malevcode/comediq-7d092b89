import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CalendarPlus, ChevronRight, MapPin, Navigation, Star } from "lucide-react";

import SEO from "@/components/SEO";
import ClaimThisMicLink from "@/components/host/ClaimThisMicLink";
import { MicMiniMap } from "@/components/map/MicMiniMap";
import { MicCheckInSteps } from "@/components/signup/MicCheckInSteps";
import {
  V3Card,
  V3Chip,
  VenueArtwork,
  VenueBubble,
  VenueName,
} from "@/components/v3/V3Primitives";
import { useIsDesktop } from "@/hooks/useIsDesktop";
import { useMicRegistration } from "@/hooks/useMicRegistration";
import { useMicSkips } from "@/hooks/useMicSkips";
import { useNow } from "@/hooks/useNow";
import { useOpenMics } from "@/hooks/useOpenMics";
import { v3colors, V3_DISPLAY_STYLE } from "@/theme/v3";
import {
  buildVenues,
  eventWhenLabel,
  formatMinutes,
  micIdOf,
  type Venue,
  type VenueEvent,
} from "@/utils/venues";

/**
 * Mic detail, from Main.dc.html's "MIC DETAIL" board, plus the three step
 * cards that run sign up -> check in -> set.
 *
 * Phone is one column. Desktop is two - photo / title / description / steps on
 * the left, the Open mic card sticky on the right with the mini map under it -
 * per the Mic detail row of WEB_AND_HOST_PLAN.md.
 *
 * The steps used to be two bottom sheets (Register, and a My mic tracker). They
 * are on the page itself now so a comic standing in the room can check in and
 * take their number without opening anything. The sheet version is in git
 * history; the step cards themselves live in
 * src/components/signup/MicCheckInSteps.tsx, shared with the phone app's copy.
 */

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[17px] font-semibold" style={{ color: v3colors.ink }}>
      {children}
    </span>
  );
}

function DetailRow({ term, value, last = false }: { term: string; value: string; last?: boolean }) {
  return (
    <div
      className="flex justify-between py-2.5"
      style={{ borderBottom: last ? "none" : `1px solid ${v3colors.borderSoft}` }}
    >
      <dt style={{ color: v3colors.muted }}>{term}</dt>
      <dd className="m-0 font-semibold">{value}</dd>
    </div>
  );
}

export default function V3MicDetail() {
  const { micId = "" } = useParams();
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const now = useNow();
  const { skips } = useMicSkips();
  const { data: mics = [], isLoading } = useOpenMics();

  const [rating, setRating] = useState(0);

  const found = useMemo((): { venue: Venue; event: VenueEvent } | null => {
    const venues = buildVenues(mics, now, skips);
    for (const venue of venues) {
      const event = venue.events.find((candidate) => micIdOf(candidate.mic) === micId);
      if (event) return { venue, event };
    }
    return null;
  }, [mics, now, skips, micId]);

  const mic = found?.event.mic ?? null;
  const registration = useMicRegistration(mic);

  if (isLoading && !found) {
    return (
      <div className="px-6 py-20 font-dmsans" style={{ color: v3colors.muted }}>
        Loading…
      </div>
    );
  }

  if (!found || !mic) {
    return (
      <div className="px-6 py-20 font-dmsans">
        <h1 className="text-2xl font-bold">We could not find that mic</h1>
        <p className="mt-2" style={{ color: v3colors.muted }}>
          It may have been delisted. The full list has everything we know about.
        </p>
        <Link
          to="/open-mics"
          className="mt-5 inline-flex h-12 items-center rounded-full px-6 font-bold text-white"
          style={{ background: v3colors.royal }}
        >
          See all mics
        </Link>
      </div>
    );
  }

  const { venue, event } = found;
  const registered = registration.state !== "idle";

  const ctaLabel = !registered
    ? "Register"
    : registration.state === "checkedIn"
      ? "Rate this mic"
      : "Check in";

  // Sign up, check in and your number are all on the page in the step cards
  // below, so the card's button walks you down to them rather than opening a
  // second copy of the same flow in a sheet.
  const onPrimaryAction = () => {
    document.getElementById("your-mic")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const steps = (
    <div id="your-mic" className="scroll-mt-24">
      <MicCheckInSteps
        mic={mic}
        venueName={venue.name}
        registration={registration}
        signInTo={`/v3/mic/${micId}`}
      />
    </div>
  );

  /* ------------------------------ pieces ------------------------------ */

  const artwork = (
    <div className="relative aspect-[342/290] w-full overflow-hidden rounded-[32px] shadow-[0_10px_28px_rgba(18,26,51,0.14)]">
      <VenueArtwork
        seed={venue.key}
        bannerUrl={venue.bannerUrl}
        alt={`${venue.name} stage`}
        className="h-full w-full"
      />
      <span className="absolute bottom-4 right-4">
        <VenueBubble
          seed={venue.key}
          initials={venue.initials}
          iconUrl={venue.iconUrl}
          isComediqRun={event.isComediqRun}
          size={76}
        />
      </span>
    </div>
  );

  const heading = (
    <>
      <h1 className="mb-3 mt-6" style={{ ...V3_DISPLAY_STYLE, fontSize: 34, color: v3colors.ink }}>
        {event.name}
      </h1>
      <div className="mb-3.5 flex flex-wrap gap-2">
        {mic.neighborhood && (
          <V3Chip>
            <MapPin className="h-3.5 w-3.5" style={{ color: v3colors.royal }} aria-hidden="true" />
            {mic.neighborhood}
          </V3Chip>
        )}
        <V3Chip>{eventWhenLabel(event)}</V3Chip>
        {event.isComediqRun && <V3Chip tone="blue">By Comediq</V3Chip>}
        {venue.tags.map((tag) => (
          <V3Chip key={tag} tone="blue">
            {tag}
          </V3Chip>
        ))}
      </div>
      {(mic.description || mic.otherRules) && (
        <p className="m-0 text-[15px] leading-relaxed" style={{ color: v3colors.bodyInk }}>
          {mic.description || mic.otherRules}
        </p>
      )}

      {/* Nobody hosts this one yet, so offer it. */}
      <ClaimThisMicLink
        mic={mic}
        className="mt-4 inline-block text-sm font-semibold underline underline-offset-2"
      />

      <Link
        to={mic.venueSlug ? `/venue/${mic.venueSlug}` : "/open-mics"}
        className="mt-5 flex min-h-16 w-full items-center gap-3.5"
      >
        <VenueBubble
          seed={venue.key}
          initials={venue.initials}
          iconUrl={venue.iconUrl}
          isComediqRun={event.isComediqRun}
          size={58}
          ring={false}
        />
        <span className="flex-1">
          <VenueName className="block text-[17px]" style={{ color: v3colors.ink }}>
            {venue.name}
          </VenueName>
          <span className="block text-[15px]" style={{ color: v3colors.muted }}>
            View venue
          </span>
        </span>
        <ChevronRight className="h-5 w-5" style={{ color: v3colors.mutedSoft }} aria-hidden="true" />
      </Link>
    </>
  );

  const openMicCard = (
    <V3Card className="!p-[22px]">
      <div
        className="flex items-center justify-between pb-4"
        style={{ borderBottom: `1px solid ${v3colors.border}` }}
      >
        <Label>Open mic</Label>
        {mic.borough && (
          <span
            className="flex items-center gap-1.5 text-[15px] font-semibold"
            style={{ color: v3colors.royal }}
          >
            <Navigation className="h-4 w-4" aria-hidden="true" />
            {mic.borough}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-4.5 pt-4">
        <div>
          <Label>Signup</Label>
          <div className="mt-1 text-[15px]">
            {mic.signUpInstructions || "Ask the host when you arrive"}
          </div>
        </div>
        <div>
          <Label>Details</Label>
          <dl className="m-0 mt-1 text-[15px]">
            {mic.cost && <DetailRow term="Cost" value={mic.cost} />}
            {event.startMinutes !== null && (
              <DetailRow term="Starts" value={formatMinutes(event.startMinutes)} />
            )}
            {event.endMinutes !== null && (
              <DetailRow term="Ends" value={formatMinutes(event.endMinutes)} />
            )}
            {mic.stageTime && <DetailRow term="Set length" value={`${mic.stageTime} min`} last />}
          </dl>
        </div>
      </div>

      <div className="mt-5 flex gap-2.5">
        <button
          type="button"
          onClick={onPrimaryAction}
          className="flex h-[54px] flex-1 items-center justify-center rounded-full text-[17px] font-bold"
          style={{ background: v3colors.royal, color: v3colors.cream }}
        >
          {ctaLabel}
        </button>
        {typeof mic.latitude === "number" && typeof mic.longitude === "number" && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${mic.latitude},${mic.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Directions"
            className="flex h-[54px] w-[54px] items-center justify-center rounded-full"
            style={{ background: v3colors.surfaceTinted, color: v3colors.royal }}
          >
            <Navigation className="h-5 w-5" aria-hidden="true" />
          </a>
        )}
        <Link
          to={`/mic/${mic.slug ?? mic.uniqueIdentifier}`}
          aria-label="Add to calendar"
          className="flex h-[54px] w-[54px] items-center justify-center rounded-full"
          style={{ background: v3colors.surfaceTinted, color: v3colors.royal }}
        >
          <CalendarPlus className="h-5 w-5" aria-hidden="true" />
        </Link>
      </div>

      {registration.state === "checkedIn" && (
        <div className="mt-4 pt-3.5" style={{ borderTop: `1px solid ${v3colors.borderSoft}` }}>
          <div className="text-[15px]" style={{ color: v3colors.muted }}>
            How was the room tonight?
          </div>
          <div className="mt-2 flex gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                aria-label={`${n} stars`}
                aria-pressed={rating === n}
                className="flex h-11 w-11 items-center justify-center"
                style={{ color: n <= rating ? v3colors.royal : v3colors.borderField }}
              >
                <Star className="h-7 w-7" fill="currentColor" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}

      {registration.error && (
        <p className="mt-3 text-sm" style={{ color: "#B3261E" }} role="alert">
          {registration.error}
        </p>
      )}
    </V3Card>
  );

  const houseRules = mic.otherRules ? (
    <V3Card className="!px-[22px] !pb-3 !pt-5">
      <h2 className="m-0">
        <Label>House rules</Label>
      </h2>
      <p className="mt-1.5 text-[15px] leading-relaxed" style={{ color: v3colors.bodyInk }}>
        {mic.otherRules}
      </p>
    </V3Card>
  ) : null;

  const miniMap =
    typeof mic.latitude === "number" && typeof mic.longitude === "number" ? (
      <div
        className="overflow-hidden rounded-[28px]"
        style={{ border: `1px solid ${v3colors.border}`, height: 220 }}
      >
        <MicMiniMap
          location={mic.location || venue.name}
          venueName={venue.name}
          latitude={mic.latitude}
          longitude={mic.longitude}
        />
      </div>
    ) : null;

  /* ------------------------------ layout ------------------------------ */

  return (
    <div className="min-h-screen font-dmsans" style={{ background: v3colors.cream }}>
      <SEO
        title={`${event.name} - ${venue.name} | Comediq`}
        description={`${event.name} at ${venue.name}. ${eventWhenLabel(event)}.`}
      />

      {isDesktop ? (
        <div className="mx-auto grid max-w-6xl grid-cols-[1fr_380px] gap-10 px-8 py-8">
          <div>
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Back"
              className="mb-4 flex h-[52px] w-[52px] items-center justify-center rounded-full bg-white shadow"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            {artwork}
            {heading}
            {houseRules && <div className="mt-6">{houseRules}</div>}
            <div className="mt-6">{steps}</div>
          </div>
          <aside className="flex flex-col gap-5 self-start lg:sticky lg:top-24">
            {openMicCard}
            {miniMap}
          </aside>
        </div>
      ) : (
        <div className="px-6 pb-40 pt-13">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-white shadow"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="mt-4">{artwork}</div>
          {heading}
          <div className="mt-6 flex flex-col gap-5">
            {openMicCard}
            {steps}
            {houseRules}
            {miniMap}
          </div>
        </div>
      )}

    </div>
  );
}
