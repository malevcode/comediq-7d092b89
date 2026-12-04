import { ComediqSticker } from "@/components/ComediqSticker";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  Heart,
  Info,
  Instagram,
  ListChecks,
  MapPin,
  Navigation,
  Share2,
  Ticket,
  Users,
  Wallet,
  X,
} from "lucide-react";

import { MicStatusBadge } from "@/components/mic/MicStatusBadge";
import { WentUpToggle } from "@/components/mic/WentUpToggle";
import { useAccountType } from "@/hooks/useAccountType";
import { useAuth } from "@/contexts/AuthContext";
import { useMicRatings } from "@/hooks/useMicRatings";
import { useOpenMics } from "@/hooks/useOpenMics";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { FREQUENCY_LABELS, OpenMic } from "@/types/openMic";
import { getBoroughOutline } from "@/utils/boroughColors";
import { generateVenueSlug } from "@/utils/slugify";
import { linkManager } from "@/utils/linkManager";
import { makeLinksClickable } from "@/utils/makeLinksClickable";
import { parseStartTimeToMinutes } from "@/utils/micCheckin";
import {
  formatOccurrence,
  formatOccurrenceShort,
  getUpcomingOccurrences,
  parseBiweeklyAnchor,
  parseDateList,
  stripScheduleTags,
} from "@/utils/micOccurrences";

type ScheduleMicData = {
  title: string;
  venue: string;
  location: string;
  date: Date;
  time: string;
  status: "upcoming";
  notes: string;
};

interface MicDetailModalProps {
  mic: OpenMic;
  onClose: () => void;
  onAddToSchedule?: (micData: ScheduleMicData) => void;
}

type ViewMode = "audience" | "performer";

const isFree = (cost?: string) => /free|no cover|\$0\b/i.test(cost ?? "");

/** The cost line under "Free to play" is worth showing only when it adds something. */
const costDetail = (cost?: string) => {
  const raw = (cost ?? "").trim();
  return !raw || /^free$/i.test(raw) ? undefined : raw;
};

/** "5" reads as nothing on its own. "5 min sets" reads as a set length. */
const formatStageTime = (stageTime?: string) => {
  const raw = (stageTime ?? "").trim();
  if (!raw) return "Set length not listed";
  if (/^\d+$/.test(raw)) return `${raw} min sets`;
  if (/^\d+\s*(min|minute|mins|minutes)\.?$/i.test(raw)) return `${raw} sets`;
  return raw;
};

/** A section: small grey capitals, then rows. No box, just a rule above it. */
const Section = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <div className="border-t border-[#07111f]/10 px-4 py-3.5 dark:border-white/10">
    <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#07111f]/45 dark:text-white/45">
      {title}
    </h3>
    {children}
  </div>
);

/** Icon, a bold line, and a quieter line under it. */
const Fact = ({
  icon: Icon,
  label,
  sub,
}: {
  icon: typeof Clock;
  label: React.ReactNode;
  sub?: React.ReactNode;
}) => (
  <div className="flex gap-2.5">
    <Icon className="mt-[3px] h-4 w-4 shrink-0 text-[#07111f]/35 dark:text-white/40" />
    <div className="min-w-0 flex-1">
      <div className="text-[15px] font-semibold leading-snug">{label}</div>
      {sub ? (
        <div className="mt-0.5 text-sm leading-snug text-[#07111f]/55 dark:text-white/55">
          {sub}
        </div>
      ) : null}
    </div>
  </div>
);

const MicDetailModal = ({ mic, onClose, onAddToSchedule }: MicDetailModalProps) => {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { userRating, ratingCounts, rateMic, removeRating, isRating } =
    useMicRatings(mic.uniqueIdentifier);
  const { data: allMics } = useOpenMics();
  const { isAudience } = useAccountType();

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const occurrences = useMemo(
    () =>
      getUpcomingOccurrences(
        mic.day,
        mic.frequency,
        5,
        new Date(),
        parseBiweeklyAnchor(mic.frequencyCustomText),
        parseDateList(mic.frequencyCustomText),
      ),
    [mic.day, mic.frequency, mic.frequencyCustomText],
  );
  const nextDate = occurrences[0];

  const alsoAtVenue = useMemo(() => {
    if (!allMics || !mic.venueName) return [];
    const venue = mic.venueName.trim().toLowerCase();
    return allMics
      .filter(
        (other) =>
          // useOpenMics only ever returns active rows (it filters on
          // active = true, and mics.json is exported the same way), so this
          // list is active-only without a second test here.
          other.uniqueIdentifier !== mic.uniqueIdentifier &&
          other.venueName?.trim().toLowerCase() === venue,
      )
      .slice(0, 6);
  }, [allMics, mic.uniqueIdentifier, mic.venueName]);

  // MicMap runs one colour through the whole sheet. Comediq's is blue. The borough
  // shade is a label, not a theme, so it stays on the top stripe and its own pill.
  const boroughColor = getBoroughOutline(mic.borough);
  const BLUE = "#1a5fb4";
  const link = "text-[#1a5fb4] dark:text-[#8ec5ff]";
  // The sheet no longer asks which you are: the account says so, and a
  // signed-out visitor gets the performer view, which is the busier one.
  const isPerformer = !isAudience;
  const timeRange = mic.latestEndTime
    ? `${mic.startTime} - ${mic.latestEndTime}`
    : mic.startTime;
  const scheduleNote = stripScheduleTags(mic.frequencyCustomText);
  const isListed = mic.frequency === "one_off" || mic.frequency === "custom";
  const cadence =
    mic.frequency === "custom" && scheduleNote
      ? scheduleNote
      : mic.frequency === "weekly"
        ? `Every ${mic.day}`
        : isListed && occurrences.length > 0
          ? `${FREQUENCY_LABELS[mic.frequency]} · ${occurrences
              .slice(0, 3)
              .map((date) => formatOccurrence(date))
              .join(", ")}`
          : `${FREQUENCY_LABELS[mic.frequency]} · ${mic.day}`;

  /** "Thu · 6:30-8 PM · St. Mark's Church · East Village", one line. */
  const metaLine = [
    mic.day?.slice(0, 3),
    timeRange,
    mic.venueName,
    mic.neighborhood,
  ]
    .filter(Boolean)
    .join(" · ");

  // Most rows already read "5-7 min"; a few hold just a number. Only add the
  // unit when it is missing, so the sheet never says "5-7 min min".
  const stageTimeShort = (() => {
    const raw = (mic.stageTime ?? "").trim();
    if (!raw) return "";
    return /\bmins?\b/i.test(raw) ? raw : `${raw} min`;
  })();
  const costShort = isFree(mic.cost) ? "Free" : (mic.cost ?? "").trim();
  const takesSignupsHere = Boolean(mic.slotsEnabled) || mic.signupMethod === "comediq_slots";
  const signupShort = takesSignupsHere ? "Sign up on Comediq" : "Sign up in person";

  const igHandle = (mic.instagramHandle ?? "").match(/@?([A-Za-z0-9._]{2,30})/)?.[1] ?? null;

  const isToday = (date: Date) => {
    const now = new Date();
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    );
  };

  // One button. "Sign up" only when this mic actually takes signups here, so
  // the sheet never offers a spot the room does not hand out.
  const primaryLabel = isPerformer && takesSignupsHere ? "Sign up" : "I'm going";
  const primaryAction = () => {
    if (isPerformer && takesSignupsHere) {
      // The signup sheet lives at /mic/:venueSlug/signup, built the same way
      // MicSignup.tsx resolves it.
      navigate(`/mic/${generateVenueSlug(mic)}/signup`);
      return;
    }
    void handleImGoing();
  };

  const mapUrl = (() => {
    const q = encodeURIComponent(`${mic.venueName}, ${mic.location}`);
    return /iPad|iPhone|iPod/.test(navigator.userAgent)
      ? `https://maps.apple.com/?q=${q}`
      : `https://www.google.com/maps/search/?api=1&query=${q}`;
  })();

  const calendarEvent = () => {
    const start = new Date(nextDate ?? new Date());
    const startMin = parseStartTimeToMinutes(mic.startTime);
    start.setHours(Math.floor((startMin ?? 1140) / 60), (startMin ?? 0) % 60, 0, 0);

    const endMin = parseStartTimeToMinutes(mic.latestEndTime);
    const end = new Date(start);
    if (endMin !== null && startMin !== null && endMin > startMin) {
      end.setHours(Math.floor(endMin / 60), endMin % 60, 0, 0);
    } else {
      end.setHours(start.getHours() + 2);
    }

    const stamp = (d: Date) =>
      `${d.toISOString().replace(/[-:]/g, "").split(".")[0]}Z`;

    return {
      date: start,
      start: stamp(start),
      end: stamp(end),
      title: mic.openMic,
      location: `${mic.venueName}, ${mic.location}`,
      description: `Open mic at ${mic.venueName}\nCost: ${mic.cost}\nStage time: ${mic.stageTime}\n\nSign-up: ${mic.signUpInstructions}`,
    };
  };

  const openGoogleCalendar = () => {
    const e = calendarEvent();
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: e.title,
      dates: `${e.start}/${e.end}`,
      details: e.description,
      location: e.location,
    });
    window.open(
      `https://calendar.google.com/calendar/render?${params}`,
      "_blank",
    );
  };

  const shareMic = async () => {
    const url = `${window.location.origin}${linkManager.micDetail(mic)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: mic.openMic, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast({ title: "Link copied" });
    } catch {
      /* the share sheet was dismissed, which is not an error */
    }
  };

  const handleImGoing = async () => {
    if (!user) {
      navigate("/auth");
      return;
    }
    const { error } = await supabase.from("profile_open_mics").insert([
      {
        profile_id: user.id,
        open_mic_id: mic.uniqueIdentifier,
        schedule_type: "upcoming",
      },
    ]);
    if (error) {
      toast({
        title: "Error",
        description: "Failed to add to your schedule.",
        variant: "destructive",
      });
      return;
    }
    toast({ title: "You're going", description: `${mic.openMic} is on your schedule.` });

    if (onAddToSchedule) {
      const e = calendarEvent();
      onAddToSchedule({
        title: mic.openMic,
        venue: mic.venueName,
        location: mic.location,
        date: e.date,
        time: mic.startTime,
        status: "upcoming",
        notes: `Open mic - ${mic.cost} - ${mic.stageTime} stage time`,
      });
    }
  };

  const toggleLike = () => {
    if (!user) {
      navigate("/auth");
      return;
    }
    if (userRating === "like") removeRating(mic.uniqueIdentifier);
    else rateMic({ micUniqueIdentifier: mic.uniqueIdentifier, rating: "like" });
  };

  const iconBtn =
    "flex h-8 w-8 items-center justify-center rounded-full bg-[#07111f]/[0.06] text-[#07111f]/70 transition hover:bg-[#07111f]/10 dark:bg-white/10 dark:text-white/70 dark:hover:bg-white/20";
  const pill =
    "inline-flex items-center gap-1.5 rounded-full border border-[#07111f]/15 px-3 py-1.5 text-[13px] font-semibold transition hover:bg-[#07111f]/[0.06] dark:border-white/20 dark:hover:bg-white/10";
  const tripleBtn =
    "flex flex-col items-center gap-1 rounded-xl border border-[#07111f]/15 px-1 py-2.5 text-[13px] font-semibold leading-tight transition hover:bg-[#07111f]/[0.06] dark:border-white/15 dark:hover:bg-white/10";

  const facts = [
    { icon: <Clock className="h-3.5 w-3.5" aria-hidden="true" />, text: stageTimeShort },
    { icon: <Wallet className="h-3.5 w-3.5" aria-hidden="true" />, text: costShort },
    { icon: <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />, text: signupShort },
  ].filter((fact) => Boolean(fact.text));

  return createPortal(
    <div
      className="fixed inset-0 z-[1200] flex flex-col bg-black/70 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={mic.openMic}
        data-testid="mic-sheet"
        className="mx-auto mt-auto flex w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-[#f5f2eb] pb-5 text-[#07111f] shadow-[0_-8px_60px_rgba(2,10,30,0.4)] sm:my-auto sm:rounded-3xl dark:bg-[#0d2244] dark:text-white"
      >
        {/* 1 and 2. The flier sits behind the title area only, dimmed, so the
            words on top of it stay readable. */}
        <div className="relative">
          {mic.coverImageUrl && (
            <>
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-cover bg-center"
                style={{ backgroundImage: `url(${mic.coverImageUrl})` }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{ background: "linear-gradient(180deg, rgba(8,20,43,0.62) 0%, rgba(8,20,43,0.88) 100%)" }}
              />
            </>
          )}

          <div className={`relative px-4 pb-3 pt-3 ${mic.coverImageUrl ? "text-white" : ""}`}>
            <div className="flex items-center gap-3">
              <button onClick={onClose} aria-label="Close" className={iconBtn}>
                <X className="h-4 w-4" />
              </button>
              <div className="mx-auto h-1 w-9 rounded-full bg-current opacity-20" />
              <button onClick={shareMic} aria-label="Share" className={iconBtn}>
                <Share2 className="h-4 w-4" />
              </button>
              <button
                onClick={toggleLike}
                disabled={isRating}
                aria-label="Save this mic"
                className={iconBtn}
                style={userRating === "like" ? { color: BLUE } : undefined}
              >
                <Heart className={`h-4 w-4 ${userRating === "like" ? "fill-current" : ""}`} />
              </button>
            </div>

            <h2
              className="mt-2.5 text-[26px] leading-[1.05]"
              style={{
                fontFamily: "Archivo, 'DM Sans', system-ui, sans-serif",
                fontStretch: "112%",
                fontWeight: 800,
                letterSpacing: "-0.03em",
              }}
            >
              {mic.openMic}
            </h2>

            {/* 3. One meta line, tappable for directions. Two lines at most. */}
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 block text-[13px] leading-snug opacity-80 hover:underline"
              style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
            >
              {metaLine}
            </a>

            {/* Admins still see the status; the public never does. */}
            {isAdmin && mic.status && mic.status !== "verified" && (
              <span className="mt-1 block text-[11px] opacity-60">{mic.status}</span>
            )}
          </div>
        </div>

        <div className="px-4">
          {/* 4. Facts, once each, no labels. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-[13px] font-semibold">
            {facts.map((fact, index) => (
              <span key={fact.text} className="flex items-center gap-1.5">
                {index > 0 && <span className="opacity-30">·</span>}
                {fact.icon}
                {fact.text}
              </span>
            ))}
          </div>

          {/* 5. The next three dates, as squares. */}
          {occurrences.length > 0 && (
            <div className="flex gap-2 pb-3">
              {occurrences.slice(0, 3).map((date, index) => {
                const today = index === 0 && isToday(date);
                return (
                  <div
                    key={date.toISOString()}
                    className="flex min-w-[64px] flex-col items-center rounded-xl px-2 py-1.5 text-[12px] leading-tight"
                    style={
                      today
                        ? { background: BLUE, color: "#ffffff" }
                        : { border: "1px solid rgba(127,141,176,0.35)" }
                    }
                  >
                    <span className="font-semibold">
                      {today ? "Today" : formatOccurrenceShort(date)}
                    </span>
                    <span className="opacity-70">{mic.startTime}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* 6. One primary action, then three small ones. */}
          <button
            type="button"
            onClick={primaryAction}
            className="w-full rounded-full py-3 text-[15px] font-bold text-white"
            style={{ background: BLUE }}
          >
            {primaryLabel}
          </button>

          <div className="mt-2 grid grid-cols-3 gap-2">
            {user ? (
              // Signed in: the real check-in, which knows the window and the
              // distance rules. It brings its own button.
              <div className="flex items-center justify-center">
                <WentUpToggle mic={mic} />
              </div>
            ) : (
              <button type="button" onClick={() => navigate("/auth")} className={tripleBtn}>
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Went up
              </button>
            )}
            <button type="button" onClick={openGoogleCalendar} className={tripleBtn}>
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              Calendar
            </button>
            <a href={mapUrl} target="_blank" rel="noopener noreferrer" className={tripleBtn}>
              <Navigation className="h-4 w-4" aria-hidden="true" />
              Directions
            </a>
          </div>

          {/* 7. Host. */}
          {(mic.hosts || mic.instagramHandle) && (
            <p className="mt-3 text-[13px] opacity-75">
              {mic.hosts ? `Hosted by ${mic.hosts}` : "Hosted on Comediq"}
              {igHandle && (
                <>
                  {" · "}
                  <a
                    href={`https://instagram.com/${igHandle}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`font-semibold ${link}`}
                  >
                    @{igHandle}
                  </a>
                </>
              )}
            </p>
          )}

          {/* 8. Everything else, folded away. */}
          <details className="mt-3">
            <summary className="cursor-pointer list-none text-[13px] font-semibold" style={{ color: BLUE }}>
              More
            </summary>
            <div className="mt-2.5 flex flex-col gap-2.5 text-[13px] leading-relaxed opacity-85">
              {mic.signUpInstructions && (
                <p className="m-0">{makeLinksClickable(mic.signUpInstructions)}</p>
              )}
              {mic.otherRules && <p className="m-0">{makeLinksClickable(mic.otherRules)}</p>}
              {mic.description && <p className="m-0">{makeLinksClickable(mic.description)}</p>}
              <p className="m-0">
                {[mic.venueName, mic.location, mic.borough].filter(Boolean).join(", ")}
              </p>
              {alsoAtVenue.length > 0 && (
                <p className="m-0">
                  Also at this venue:{" "}
                  {alsoAtVenue.map((other, index) => (
                    <span key={other.uniqueIdentifier}>
                      {index > 0 && ", "}
                      <Link to={linkManager.micDetail(other)} className={link} onClick={onClose}>
                        {other.openMic}
                      </Link>
                    </span>
                  ))}
                </p>
              )}
            </div>
          </details>

          {/* 9. One small footer link. */}
          <div className="mt-3 border-t border-current/10 pt-2.5">
            <Link
              to={`/host-dashboard?claim=${mic.uniqueIdentifier}`}
              className={`text-[13px] font-medium hover:underline ${link}`}
            >
              Host this mic?
            </Link>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default MicDetailModal;
