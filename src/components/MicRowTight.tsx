import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ThumbsUp,
  ThumbsDown,
  MapPin,
  Instagram,
  CalendarPlus,
  CalendarX,
  ChevronDown,
  Send,
  ExternalLink,
  UserRoundCheck,
  ClipboardList,
} from "lucide-react";

import "@/components/mic/micListTheme.css";
import { OpenMic, FREQUENCY_LABELS } from "@/types/openMic";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useUserLocation } from "@/hooks/useUserLocation";
import { DistanceService } from "@/services/distanceService";
import { useMicRatings, type SharedMicRatingData } from "@/hooks/useMicRatings";
import { useMicSkipNight } from "@/hooks/useMicSkipNight";
import { makeLinksClickable } from "@/utils/makeLinksClickable";
import { formatTimeCompact, formatTimeRange, formatStageTime, formatCost } from "@/utils/micFormat";
import { parseMicPrice, formatSets, joinBits, getMicMapUrl } from "@/utils/micRowFormat";
import { linkManager } from "@/utils/linkManager";
import { micPath, venuePath, formatVerified, slugify } from "@/lib/seoShared";
import { isComediqSignupMic } from "@/utils/venues";
import { isUnconfirmed } from "@/utils/micConfirmation";
import { generateVenueSlug } from "@/utils/slugify";
import { getBoroughOutline, getBoroughOutlineOnDark } from "@/utils/boroughColors";
import { getGoogleCalendarUrl, downloadMicIcs } from "@/utils/micCalendar";
import { extractFirstUrl, getInstagramUrl } from "@/components/mic/MicActionBar";
import { MicConfirmedBy } from "@/components/mic/MicConfirmedBy";
import { ConfirmWord, ReportWord } from "@/components/mic/ConfirmReportWords";
import EditMicButton from "@/components/mic/EditMicButton";
import MicCommentSection from "@/components/mic/MicCommentSection";
import ClaimMicButton from "@/components/host/ClaimMicButton";
import { ComediqSticker } from "@/components/ComediqSticker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * One mic as a tight, left-aligned row (Option C "Tight list", chosen 2026-12-29).
 *
 * Desktop: time | name + "venue, neighborhood · N min sets" | price | icons | Register.
 * Phone: a card with time and price on top, name, venue, then icons and Register.
 *
 * Everything the old card did is still here. What does not fit on the row
 * (Confirm, Report, dislike, skip, share, sign-up instructions, host, address,
 * house rules, calendar links, edit, claim) lives in the details, which open
 * from the venue line, the same way the old time/cost line opened them.
 *
 * Replaces OpenMicDetailedCard in OpenMicsDetailedList. That card is kept and
 * still used for the full card on a mic's signup page (OpenMicFullCard).
 */

function parseStartMinutes(startTime?: string): number | null {
  if (!startTime) return null;
  const m = startTime.trim().toLowerCase().match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (!m) return null;
  let hour = Number(m[1]);
  const minutes = Number(m[2] ?? 0);
  if (m[3] === "pm" && hour < 12) hour += 12;
  else if (m[3] === "am" && hour === 12) hour = 0;
  return hour * 60 + minutes;
}

function finishedToday(mic: OpenMic, date = new Date()): boolean {
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  if (days[date.getDay()] !== mic.day) return false;
  const start = parseStartMinutes(mic.startTime);
  return start !== null && start < date.getHours() * 60 + date.getMinutes();
}

export interface MicRowTightProps {
  mic: OpenMic;
  onAddToCalendar: (mic: OpenMic) => void;
  onOpenMic?: (mic: OpenMic) => void;
  forceExpanded?: boolean;
  onRegisterRow?: (id: string, el: HTMLDivElement | null) => void;
  flash?: boolean;
  sharedRatings?: SharedMicRatingData;
  hideSpotsButton?: boolean;
}

export default function MicRowTight({
  mic,
  onAddToCalendar,
  onOpenMic,
  forceExpanded,
  onRegisterRow,
  flash,
  sharedRatings,
  hideSpotsButton,
}: MicRowTightProps) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => { setExpanded(!!forceExpanded); }, [forceExpanded]);
  const [showComments, setShowComments] = useState(false);
  const [skipDialogOpen, setSkipDialogOpen] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { userLocation } = useUserLocation();
  const [distance, setDistance] = useState<string | null>(null);

  useEffect(() => {
    if (!userLocation || mic.latitude == null || mic.longitude == null) {
      setDistance(null);
      return;
    }
    try {
      setDistance(DistanceService.calculateDistanceFromCoordinates(userLocation, mic.latitude, mic.longitude));
    } catch {
      setDistance(null);
    }
  }, [userLocation, mic.latitude, mic.longitude]);

  const { userRating, ratingCounts, rateMic, removeRating, isRating } = useMicRatings(mic.uniqueIdentifier, sharedRatings);
  const { skippedThisWeek, skipNight, isSkipping } = useMicSkipNight(mic.uniqueIdentifier);

  const isComediqPartner = mic.signupMethod === "comediq_slots" || mic.slotsEnabled;
  const signupSheetPath = isComediqPartner ? `/mic/${generateVenueSlug(mic)}/signup` : undefined;
  const signUpUrl = extractFirstUrl(mic.signUpInstructions);
  const instagramUrl = getInstagramUrl(mic.instagramHandle);
  const mapUrl = getMicMapUrl(mic.location, mic.venueName);
  const price = parseMicPrice(mic.cost);
  const sets = formatSets(mic.stageTime);
  const place = [mic.venueName, mic.neighborhood].map((s) => (s || "").trim()).filter(Boolean).join(", ");
  const venueLine = joinBits(place, sets, distance) || "Details";
  const venueCut = venueLine.lastIndexOf(" ");
  const venueHead = venueCut > 0 ? venueLine.slice(0, venueCut + 1) : "";
  const venueTail = venueCut > 0 ? venueLine.slice(venueCut + 1) : venueLine;
  const dayLine = `${mic.frequency && mic.frequency !== "weekly" && FREQUENCY_LABELS[mic.frequency] ? `${FREQUENCY_LABELS[mic.frequency]} · ` : ""}${(mic.day || "").slice(0, 3)}`;
  const verified = formatVerified(mic.lastVerifiedAt);
  const unconfirmed = isUnconfirmed(mic);
  const detailsId = `mic-details-${mic.id}`;

  const requireAuth = (action: string): boolean => {
    if (user) return true;
    toast({ title: "Sign in required", description: `Please sign in to ${action}` });
    navigate(`/auth?next=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
    return false;
  };

  const handleVote = (vote: "like" | "dislike") => {
    if (!requireAuth("vote")) return;
    if (userRating === vote) removeRating(mic.uniqueIdentifier);
    else rateMic({ micUniqueIdentifier: mic.uniqueIdentifier, rating: vote });
  };

  const handleRegister = () => {
    if (signupSheetPath) {
      const form = window.location.pathname === signupSheetPath ? document.getElementById("join") : null;
      if (form) {
        form.scrollIntoView({ behavior: "smooth", block: "center" });
        form.querySelector<HTMLElement>("input, a, button")?.focus({ preventScroll: true });
        return;
      }
      navigate(signupSheetPath);
      return;
    }
    if (signUpUrl) window.open(signUpUrl, "_blank", "noopener,noreferrer");
  };

  const handleShare = async () => {
    const url = `https://comediq.com/mic/${slugify(mic.openMic)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: mic.openMic, text: `Check out ${mic.openMic} on Comediq!`, url });
        return;
      } catch {
        // fall through to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`Check out ${mic.openMic} on Comediq! ${url}`);
      toast({ title: "Link copied!", description: "Share link copied to clipboard" });
    } catch {
      toast({ title: "Error", description: "Failed to copy link", variant: "destructive" });
    }
  };

  const openSkipDialog = () => {
    if (!requireAuth("skip a mic")) return;
    if (skippedThisWeek) return;
    setSkipDialogOpen(true);
  };

  const handleSkipMic = async () => {
    try {
      await skipNight();
      toast({ title: "Marked as skipping", description: `Thanks. ${mic.openMic} shows as skipping this week until someone confirms it is on.` });
      setSkipDialogOpen(false);
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: error instanceof Error && error.message ? error.message : "Could not mark this mic as skipping.",
        variant: "destructive",
      });
    }
  };

  const isLiked = userRating === "like";
  const isDisliked = userRating === "dislike";
  const hasRegister = Boolean(signupSheetPath || signUpUrl);

  return (
    <div
      ref={(el) => onRegisterRow?.(mic.uniqueIdentifier, el)}
      id={mic.id}
      className="mq-row"
      data-testid="mic-row-tight"
      data-flash={flash ? "true" : undefined}
      data-finished={finishedToday(mic) ? "true" : undefined}
      style={{
        ["--mq-strip" as string]: isComediqPartner ? "#8FC2F5" : getBoroughOutline(mic.borough),
        ["--mq-strip-dark" as string]: isComediqPartner ? "#8FC2F5" : getBoroughOutlineOnDark(mic.borough),
      } as React.CSSProperties}
    >
      <div className="mq-main">
        <div className="mq-time-cell">
          <span className="mq-time">{formatTimeCompact(mic.startTime) || "Time TBA"}</span>
          {dayLine && <span className="mq-day">{dayLine}</span>}
        </div>

        <div className="mq-info">
          <a
            href={micPath(mic)}
            className="mq-name"
            title={mic.openMic}
            onClick={(e) => {
              // Real link for crawlers and new tabs; a plain click opens the quick view.
              if (!onOpenMic || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              onOpenMic(mic);
            }}
          >
            {mic.openMic}
          </a>
          <button
            type="button"
            className="mq-venue"
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => setExpanded((x) => !x)}
          >
            <span>
              {venueHead}
              {/* Last word and the chevron never split across lines. */}
              <span style={{ whiteSpace: "nowrap" }}>
                {venueTail}
                <ChevronDown aria-hidden="true" />
              </span>
              <span className="sr-only">{expanded ? ", hide details" : ", show details"}</span>
            </span>
          </button>
          {(mic.isComediqRun || isComediqSignupMic(mic) || unconfirmed || skippedThisWeek) && (
            <div className="mq-flags">
              {mic.isComediqRun && <ComediqSticker />}
              {isComediqSignupMic(mic) && (
                <span className="mq-comediq">
                  <img src="/brand/comediq-q-logo.png" alt="" width={16} height={16} className="rounded-sm" />
                  Sign up on Comediq
                </span>
              )}
              {skippedThisWeek && <span className="mq-skip">Skipping this week</span>}
              {unconfirmed && (
                <span title="Nobody has confirmed this mic in over 60 days. Hosts can confirm it from their dashboard.">
                  Unconfirmed
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mq-price" data-fallback={price.fallback ? "true" : undefined} title={formatCost(mic.cost)}>
          {price.big && <span className="mq-price-big">{price.big}</span>}
          {price.note && <span className="mq-price-note">{price.note}</span>}
        </div>

        <div className="mq-acts">
          {/* Every action has words, not just an icon (2026-12-29). Phones that are
              too narrow put the word under the icon instead of dropping it. */}
          <div className="mq-icons">
            <button
              type="button"
              className="mq-btn mq-act mq-act-like"
              onClick={() => handleVote("like")}
              disabled={isRating}
              aria-pressed={isLiked}
              // Starts with the visible words ("Like 2") so voice control matches what people see.
              aria-label={ratingCounts.likes ? `Like ${ratingCounts.likes}, ${ratingCounts.likes} ${ratingCounts.likes === 1 ? "like" : "likes"} so far` : "Like"}
            >
              <ThumbsUp className={isLiked ? "fill-current" : undefined} aria-hidden="true" />
              <span className="mq-act-label" aria-hidden="true">
                Like{ratingCounts.likes > 0 && <span className="mq-act-count"> {ratingCounts.likes}</span>}
              </span>
            </button>
            <a
              className="mq-btn mq-act mq-act-map"
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Map to ${mic.venueName || "the venue"}`}
            >
              <MapPin aria-hidden="true" />
              <span className="mq-act-label" aria-hidden="true">Map</span>
            </a>
            {instagramUrl ? (
              <a className="mq-btn mq-act mq-act-ig" href={instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Host Instagram (IG)">
                <Instagram aria-hidden="true" />
                <span className="mq-act-label" aria-hidden="true">
                  <span className="mq-lbl-long">Instagram</span>
                  <span className="mq-lbl-short">IG</span>
                </span>
              </a>
            ) : (
              <span className="mq-act mq-act-ig mq-act-blank" aria-hidden="true" />
            )}
            <Popover>
              <PopoverTrigger asChild>
                <button type="button" className="mq-btn mq-act mq-act-cal" aria-label="Add to calendar">
                  <CalendarPlus aria-hidden="true" />
                  <span className="mq-act-label" aria-hidden="true">Calendar</span>
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-60 border-[#E3DCCD] bg-white p-2 text-[#0C1D3D]">
                <a
                  href={getGoogleCalendarUrl(mic)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-[#0C1D3D] hover:bg-[#EEF3FB]"
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />Google Calendar
                </a>
                <button
                  type="button"
                  onClick={() => downloadMicIcs(mic)}
                  className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-semibold text-[#0C1D3D] hover:bg-[#EEF3FB]"
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />Apple Calendar (iCal)
                </button>
              </PopoverContent>
            </Popover>
          </div>
          <div className="mq-reg-cell">
            {hasRegister ? (
              <button type="button" className="mq-btn-primary mq-reg" onClick={handleRegister} aria-label={`Register for ${mic.openMic}`}>
                Register
                {!signupSheetPath && <ExternalLink aria-hidden="true" style={{ width: 16, height: 16 }} />}
              </button>
            ) : (
              <button
                type="button"
                className="mq-btn mq-reg-quiet"
                onClick={() => setExpanded((x) => !x)}
                aria-expanded={expanded}
                aria-controls={detailsId}
              >
                How to sign up
              </button>
            )}
          </div>
        </div>
      </div>

      {expanded && (
        <div className="mq-expand" id={detailsId}>
          <div className="mq-span mq-row-wrap" style={{ justifyContent: "space-between" }}>
            <div className="mq-row-wrap">
              <ConfirmWord micUniqueIdentifier={mic.uniqueIdentifier} micName={mic.openMic} />
              <ReportWord micUniqueIdentifier={mic.uniqueIdentifier} micName={mic.openMic} />
            </div>
            <span className="mq-muted" style={{ fontSize: 13 }}>
              {unconfirmed
                ? "Unconfirmed: nobody has confirmed this mic in over 60 days."
                : verified
                  ? `Verified ${verified}`
                  : null}
            </span>
          </div>

          <div>
            <h4>When</h4>
            <p>
              {joinBits(
                formatTimeRange(mic.startTime, mic.latestEndTime),
                `${mic.frequency && mic.frequency !== "weekly" && FREQUENCY_LABELS[mic.frequency] ? `${FREQUENCY_LABELS[mic.frequency]}, ` : ""}${mic.day || ""}`,
              )}
            </p>
            <h4 style={{ marginTop: 10 }}>Cost</h4>
            <p>{formatCost(mic.cost)}</p>
            <h4 style={{ marginTop: 10 }}>Stage time</h4>
            <p>{formatStageTime(mic.stageTime)}</p>
            <h4 style={{ marginTop: 10 }}>Host</h4>
            <p className="mq-handle" style={{ overflowWrap: "anywhere" }}>
              {mic.instagramHandle && mic.instagramHandle.trim() ? makeLinksClickable(mic.instagramHandle) : "No host listed"}
            </p>
            {mic.legacyTag && <p className="mq-muted" style={{ marginTop: 10, fontSize: 13 }}>{mic.legacyTag}</p>}
          </div>

          <div>
            <h4 style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <UserRoundCheck style={{ width: 14, height: 14 }} aria-hidden="true" />Sign-up instructions
            </h4>
            <p className="select-text" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {mic.signUpInstructions ? makeLinksClickable(mic.signUpInstructions) : "N/A"}
            </p>
            <h4 style={{ marginTop: 10 }}>Where</h4>
            <p>
              <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                {mic.location || place || "Open in maps"}
              </a>
            </p>
            <p style={{ marginTop: 4 }}>
              <Link to={venuePath(mic)}>All mics at {mic.venueName || "this venue"}</Link>
            </p>
          </div>

          {mic.otherRules && (
            <div className="mq-span">
              <h4 style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <ClipboardList style={{ width: 14, height: 14 }} aria-hidden="true" />House rules
              </h4>
              <p className="mq-muted" style={{ whiteSpace: "pre-wrap" }}>{mic.otherRules}</p>
            </div>
          )}

          <div className="mq-span">
            <MicConfirmedBy micId={mic.uniqueIdentifier} lastConfirmedAt={mic.lastConfirmedAt} lastVerifiedAt={mic.lastVerifiedAt} />
          </div>

          <div className="mq-span mq-row-wrap">
            {isComediqPartner && !hideSpotsButton && (
              <Link to={linkManager.micSignup(mic)} className="mq-linkbtn">
                <UserRoundCheck aria-hidden="true" />Sign up for spots
              </Link>
            )}
            {user && (
              <button type="button" className="mq-linkbtn" onClick={() => onAddToCalendar(mic)}>
                <UserRoundCheck aria-hidden="true" />Add to my schedule
              </button>
            )}
            <a href={getGoogleCalendarUrl(mic)} target="_blank" rel="noopener noreferrer" className="mq-linkbtn">
              <CalendarPlus aria-hidden="true" />Google Calendar
            </a>
            <button type="button" onClick={() => downloadMicIcs(mic)} className="mq-linkbtn">
              <CalendarPlus aria-hidden="true" />Apple Calendar (iCal)
            </button>
          </div>

          <div className="mq-span mq-row-wrap">
            <button
              type="button"
              className="mq-linkbtn"
              onClick={() => handleVote("dislike")}
              disabled={isRating}
              aria-pressed={isDisliked}
              aria-label={ratingCounts.dislikes ? `Dislike, ${ratingCounts.dislikes}` : "Dislike"}
            >
              <ThumbsDown className={isDisliked ? "fill-current" : undefined} aria-hidden="true" />
              Dislike{ratingCounts.dislikes > 0 ? ` (${ratingCounts.dislikes})` : ""}
            </button>
            <button
              type="button"
              className="mq-linkbtn"
              onClick={openSkipDialog}
              disabled={skippedThisWeek || isSkipping}
              data-on={skippedThisWeek ? "true" : undefined}
            >
              <CalendarX aria-hidden="true" />
              {skippedThisWeek ? "Skipping this week" : "Skipping this week?"}
            </button>
            <button type="button" className="mq-linkbtn" onClick={handleShare}>
              <Send aria-hidden="true" />Share
            </button>
          </div>

          <div className="mq-span mq-row-wrap">
            <EditMicButton micUniqueIdentifier={mic.uniqueIdentifier} micName={mic.openMic} variant="link" />
            <ClaimMicButton micUniqueIdentifier={mic.uniqueIdentifier} micName={mic.openMic} venueName={mic.venueName} />
          </div>
        </div>
      )}

      <MicCommentSection micUniqueIdentifier={mic.uniqueIdentifier} isExpanded={showComments} onClose={() => setShowComments(false)} />

      <Dialog open={skipDialogOpen} onOpenChange={setSkipDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Skipping this week?</DialogTitle>
            <DialogDescription>
              Tell everyone {mic.openMic} is not running its next night. It turns red for everyone until the week
              ends or someone taps Confirm to say it is on.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSkipDialogOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleSkipMic} disabled={isSkipping}>Yes, it is skipping</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
