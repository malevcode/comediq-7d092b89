import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ThumbsUp,
  ThumbsDown,
  MapPin,
  CalendarPlus,
  CalendarX,
  ChevronDown,
  Send,
  ExternalLink,
  UserRoundCheck,
  ClipboardList,
  Share,
  Check,
  Flag,
  Instagram,
  MoreHorizontal,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useSwipeToAct } from "@/hooks/useSwipeToAct";
import { InstagramHandleLink } from "@/components/mic/InstagramHandleLink";
import { parseInstagramHandle, instagramWebUrl, openInstagram } from "@/utils/instagramHandle";

import "@/components/mic/micListTheme.css";
import { OpenMic, FREQUENCY_LABELS } from "@/types/openMic";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useUserLocation } from "@/hooks/useUserLocation";
import { DistanceService } from "@/services/distanceService";
import { useMicRatings, type SharedMicRatingData } from "@/hooks/useMicRatings";
import { useMicSkipNight } from "@/hooks/useMicSkipNight";
import { makeLinksClickable } from "@/utils/makeLinksClickable";
import { formatTimeRange, formatStageTime, formatCost } from "@/utils/micFormat";
import { parseMicPrice, formatStage, joinBits, getMicMapUrl, formatDayShort, formatTimeSpan } from "@/utils/micRowFormat";
import { linkManager } from "@/utils/linkManager";
import { micPath, venuePath, formatVerified } from "@/lib/seoShared";
import { isComediqSignupMic } from "@/utils/venues";
import { isUnconfirmed } from "@/utils/micConfirmation";
import { generateVenueSlug } from "@/utils/slugify";
import { getBoroughOutline, getBoroughOutlineOnDark } from "@/utils/boroughColors";
import { getGoogleCalendarUrl, downloadMicIcs } from "@/utils/micCalendar";
import { extractFirstUrl } from "@/components/mic/MicActionBar";
import { MicConfirmedBy } from "@/components/mic/MicConfirmedBy";
import { ConfirmWord, ReportWord } from "@/components/mic/ConfirmReportWords";
import EditMicButton from "@/components/mic/EditMicButton";
import MicCommentSection from "@/components/mic/MicCommentSection";
import ClaimMicButton from "@/components/host/ClaimMicButton";
import { ComediqSticker } from "@/components/ComediqSticker";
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
 * Card anatomy (mobile card pass, 2026-12-29):
 *   top line: Confirm (left) and Report (right), small glass buttons; swipe the
 *             card right / left on touch for the same dialogs.
 *   info:     "TUE · 4:00 to 5:30 PM · 5 min sets", the mic name in bold, the
 *             "venue, neighborhood" line that opens the map (pin icon), a small
 *             Details button, and the host's "@handle" with Copy.
 *   price:    big on the right ($5.00).
 *   actions:  Like and Share on the left, Register on the right.
 * Desktop keeps one row: info | price | Like, Share | Register.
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
  const mapUrl = getMicMapUrl(mic.location, mic.venueName);
  const price = parseMicPrice(mic.cost);
  // Stage time sits under the price now (Dec 30, 2026), as "5 min".
  const stage = formatStage(mic.stageTime);
  const place = [mic.venueName, mic.neighborhood].map((s) => (s || "").trim()).filter(Boolean).join(", ");
  const verified = formatVerified(mic.lastVerifiedAt);
  const unconfirmed = isUnconfirmed(mic);
  const detailsId = `mic-details-${mic.id}`;
  const igHandle = parseInstagramHandle(mic.instagramHandle);
  // The small cost note rides on line 1 only when it is short; the full text is in details.
  const showNote = Boolean(price.note) && (price.fallback ? price.note.length <= 16 : price.note.length <= 12);
  const flagText = skippedThisWeek ? "Skipping this week" : unconfirmed ? "Unconfirmed" : "";
  const freq = mic.frequency && mic.frequency !== "weekly" && FREQUENCY_LABELS[mic.frequency] ? FREQUENCY_LABELS[mic.frequency] : "";
  const whenLine = joinBits(freq, formatDayShort(mic.day), mic.startTime ? formatTimeSpan(mic.startTime, mic.latestEndTime) : "Time TBA");

  // Swipe: right opens Confirm, left opens Report (same dialogs as the buttons).
  const cardRef = useRef<HTMLDivElement>(null);
  const swipeLeftRef = useRef<HTMLDivElement>(null);
  const swipeRightRef = useRef<HTMLDivElement>(null);
  const [confirmRequest, setConfirmRequest] = useState(0);
  const [reportRequest, setReportRequest] = useState(0);
  useSwipeToAct(
    { card: cardRef, left: swipeLeftRef, right: swipeRightRef },
    { onSwipeRight: () => setConfirmRequest((n) => n + 1), onSwipeLeft: () => setReportRequest((n) => n + 1) },
  );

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
    const url = `${window.location.origin}${micPath(mic)}`;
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
    <div className="mq-swipe" data-testid="mic-swipe">
      {/* Revealed behind the card while swiping (touch only). Decoration: the real
          controls are the Confirm and Report buttons on the card's top line. */}
      <div ref={swipeLeftRef} className="mq-swipe-act mq-swipe-confirm" aria-hidden="true">
        <span><Check aria-hidden="true" />Confirm</span>
      </div>
      <div ref={swipeRightRef} className="mq-swipe-act mq-swipe-report" aria-hidden="true">
        <span>Report<Flag aria-hidden="true" /></span>
      </div>
    <div
      ref={(el) => {
        (cardRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
        onRegisterRow?.(mic.uniqueIdentifier, el);
      }}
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
      {/* Confirm and Report: tiny words in the top corners, no line of their own.
          Same dialogs as before; swiping the card right / left opens them too. */}
      <ConfirmWord micUniqueIdentifier={mic.uniqueIdentifier} micName={mic.openMic} variant="tiny" openRequest={confirmRequest} />
      <ReportWord micUniqueIdentifier={mic.uniqueIdentifier} micName={mic.openMic} variant="tiny" openRequest={reportRequest} />

      {/* At most 4 lines before anything is opened (2026-12-29):
          1 when · price   2 name   3 where · @handle   4 icons + Register */}
      <div className="mq-l1">
        <p className="mq-when">{whenLine}</p>
        <p className="mq-price" data-fallback={price.fallback ? "true" : undefined} title={formatCost(mic.cost)}>
          {price.big && <span className="mq-price-big">{price.big}</span>}
          {showNote && <span className="mq-price-note">{price.note}</span>}
          {!price.big && !showNote && <span className="mq-price-note">{price.fallback ? "Cost in details" : ""}</span>}
          {stage && <span className="mq-price-stage">{stage}</span>}
        </p>
      </div>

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

      <div className="mq-l3">
        <a
          className="mq-where"
          href={mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={`${place || "Venue"}: open in maps`}
          aria-label={`${place || "Venue"}${distance ? `, ${distance}` : ""}, open in maps`}
        >
          <MapPin aria-hidden="true" />
          <span>{joinBits(place || "Open in maps", distance)}</span>
        </a>
        {igHandle && (
          <>
            <span className="mq-sep" aria-hidden="true">·</span>
            <a
              className="mq-handle-link"
              href={instagramWebUrl(igHandle)}
              target="_blank"
              rel="noopener noreferrer"
              title={`@${igHandle} on Instagram (press and hold to copy)`}
              aria-label={`@${igHandle} on Instagram`}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                openInstagram(igHandle);
              }}
            >
              @{igHandle}
            </a>
          </>
        )}
        {flagText && <span className="mq-flagword" data-kind={skippedThisWeek ? "skip" : undefined}>{flagText}</span>}
      </div>

      <div className="mq-acts">
        {/* One line of icon buttons, Register at the end. Icons only; every one has
            an aria-label and a tooltip. Like shows its count. */}
        <div className="mq-icons">
          <button
            type="button"
            className="mq-btn mq-ic2"
            onClick={() => handleVote("like")}
            disabled={isRating}
            aria-pressed={isLiked}
            title="Like"
            aria-label={ratingCounts.likes ? `Like, ${ratingCounts.likes} ${ratingCounts.likes === 1 ? "like" : "likes"} so far` : "Like"}
          >
            <ThumbsUp className={isLiked ? "fill-current" : undefined} aria-hidden="true" />
            {ratingCounts.likes > 0 && <span className="mq-ic2-count" aria-hidden="true">{ratingCounts.likes}</span>}
          </button>
          <a className="mq-btn mq-ic2" href={mapUrl} target="_blank" rel="noopener noreferrer" title="Map" aria-label={`Map to ${mic.venueName || "the venue"}`}>
            <MapPin aria-hidden="true" />
          </a>
          {igHandle ? (
            <a
              className="mq-btn mq-ic2"
              href={instagramWebUrl(igHandle)}
              target="_blank"
              rel="noopener noreferrer"
              title="Instagram"
              aria-label={`Host Instagram, @${igHandle}`}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                openInstagram(igHandle);
              }}
            >
              <Instagram aria-hidden="true" />
            </a>
          ) : (
            <span className="mq-ic2 mq-ic2-blank" aria-hidden="true" />
          )}
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" className="mq-btn mq-ic2" title="Calendar" aria-label="Add to calendar">
                <CalendarPlus aria-hidden="true" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="center" className="w-60 border-[#E3DCCD] bg-white p-2 text-[#0C1D3D]">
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
          <button
            type="button"
            className="mq-btn mq-ic2 mq-more"
            title={expanded ? "Less" : "More"}
            aria-label={expanded ? "Hide details" : "More details"}
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => setExpanded((x) => !x)}
          >
            <MoreHorizontal aria-hidden="true" />
          </button>
        </div>
        <div className="mq-reg-cell">
          {hasRegister ? (
            <button type="button" className="mq-btn-primary mq-reg" onClick={handleRegister} aria-label={`Register for ${mic.openMic}`}>
              Register
            </button>
          ) : (
            <button
              type="button"
              className="mq-btn mq-reg-quiet"
              onClick={() => setExpanded((x) => !x)}
              aria-expanded={expanded}
              aria-controls={detailsId}
            >
              Register
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mq-expand" id={detailsId}>
          {(mic.isComediqRun || isComediqSignupMic(mic)) && (
            <div className="mq-span mq-flags">
              {mic.isComediqRun && <ComediqSticker />}
              {isComediqSignupMic(mic) && (
                <span className="mq-comediq">
                  <img src="/brand/comediq-q-logo.png" alt="" width={16} height={16} className="rounded-sm" />
                  Sign up on Comediq
                </span>
              )}
            </div>
          )}
          <p className="mq-span mq-muted" style={{ fontSize: 13 }}>
            {unconfirmed
              ? "Unconfirmed: nobody has confirmed this mic in over 60 days."
              : verified
                ? `Verified ${verified}`
                : "Swipe right to confirm, left to report. Or use the buttons up top."}
          </p>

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
              {igHandle
                ? <InstagramHandleLink raw={mic.instagramHandle} />
                : mic.instagramHandle && mic.instagramHandle.trim() ? makeLinksClickable(mic.instagramHandle) : "No host listed"}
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
    </div>
  );
}
