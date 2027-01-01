import { Calendar, Clock, UserRoundCheck, DollarSign, CircleUser, MapPin, ChevronDown, Navigation, ClipboardList } from "lucide-react";
import { isComediqSignupMic } from '@/utils/venues';
import { Button } from "@/components/ui/button";
import { OpenMic } from "@/types/openMic";
import { useState, useEffect, useRef, Suspense, lazy } from "react";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useUserLocation } from '@/hooks/useUserLocation';
import { DistanceService } from '@/services/distanceService';
import { makeLinksClickable } from '@/utils/makeLinksClickable';
import { formatTimeRange, formatStageTime, formatCost } from '@/utils/micFormat';
import { linkManager } from '@/utils/linkManager';
import { Link } from 'react-router-dom';
import { micPath, venuePath, formatVerified } from '@/lib/seoShared';
import MicActionBar from '@/components/mic/MicActionBar';
import { MicConfirmedBy } from '@/components/mic/MicConfirmedBy';
import { ConfirmWord, ReportWord } from '@/components/mic/ConfirmReportWords';
import { useSharedMicRatingData, type SharedMicRatingData } from '@/hooks/useMicRatings';
import EditMicButton from '@/components/mic/EditMicButton';
import MicCommentSection from '@/components/mic/MicCommentSection';
import { FREQUENCY_LABELS } from '@/types/openMic';
import { SponsorCard } from '@/components/SponsorCard';
// MicOfTheDayCard (the older fixed card) is no longer shown; MicOfTheDaySlot replaces it.
import { MicOfTheDaySlot } from '@/components/MicOfTheDaySlot';
import { ComediqSticker } from '@/components/ComediqSticker';
import { generateVenueSlug } from '@/utils/slugify';
import { isUnconfirmed } from '@/utils/micConfirmation';
import ClaimMicButton from '@/components/host/ClaimMicButton';
import { getBoroughOutline } from "@/utils/boroughColors";
import CalendarSheet from "@/components/mic/CalendarSheet"; // kept for reuse, popup retired here
import { getGoogleCalendarUrl, downloadMicIcs } from "@/utils/micCalendar";
// 2026-12-29: the list renders MicRowTight (Option C "Tight list") instead of
// OpenMicDetailedCard. The old card stays below, still used by OpenMicFullCard.
import MicRowTight from "@/components/MicRowTight";
import { useMicListTheme } from "@/hooks/useMicListTheme";
import "@/components/mic/micListTheme.css";

// Mapbox is a heavy dependency, load it only once someone actually opens the
// mini map on a row, not on every visit to the mic list.
const MicMiniMap = lazy(() =>
  import('@/components/map/MicMiniMap').then((m) => ({ default: m.MicMiniMap })),
);

// Helper function to get map URL based on device
function getMapUrl(location: string, venueName: string) {
  const searchQuery = encodeURIComponent(`${venueName}, ${location}`);
  
  // Detect if user is on iOS
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  
  if (isIOS) {
    // Use Apple Maps on iOS
    return `https://maps.apple.com/?q=${searchQuery}`;
  } else {
    // Use Google Maps on other devices
    return `https://www.google.com/maps/search/?api=1&query=${searchQuery}`;
  }
}

function parseMicStartMinutes(mic: OpenMic): number | null {
  if (!mic.startTime) return null;

  const match = mic.startTime.trim().toLowerCase().match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (!match) return null;

  const rawHour = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  const period = match[3];

  if (!Number.isFinite(rawHour) || !Number.isFinite(minutes)) return null;

  let hour = rawHour;
  if (period === 'pm' && hour < 12) {
    hour += 12;
  } else if (period === 'am' && hour === 12) {
    hour = 0;
  }

  return hour * 60 + minutes;
}

function hasMicAlreadyHappenedToday(mic: OpenMic, date = new Date()): boolean {
  const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  if (daysOfWeek[date.getDay()] !== mic.day) return false;

  const startMinutes = parseMicStartMinutes(mic);
  if (startMinutes === null) return false;

  return startMinutes < date.getHours() * 60 + date.getMinutes();
}

// Helper to truncate mic name to max 15 chars
function truncateMicName(name: string, maxLength: number = 15): string {
  if (!name) return '';
  return name.length > maxLength ? name.slice(0, maxLength) + '…' : name;
}

// Helper to format time compactly (e.g., "5:00 PM" → "5 PM", "5:30 PM" → "5:30 PM")
function OpenMicDetailedCard({ mic, onAddToCalendar, onOpenMic, forceExpanded, onRegisterRow, flash, sharedRatings, hideSpotsButton }: { hideSpotsButton?: boolean; mic: OpenMic; onAddToCalendar: (mic: OpenMic) => void; onOpenMic?: (mic: OpenMic) => void; forceExpanded?: boolean; onRegisterRow?: (id: string, el: HTMLDivElement | null) => void; flash?: boolean; sharedRatings?: SharedMicRatingData }) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => { setExpanded(!!forceExpanded); }, [forceExpanded]);
  const [showComments, setShowComments] = useState(false);
  const { user } = useAuth();
  const { userLocation, locationLoading } = useUserLocation();
  const [distance, setDistance] = useState<string | null>(null);
  const [distanceLoading, setDistanceLoading] = useState(false);
  const isFinished = hasMicAlreadyHappenedToday(mic);
  const [showMiniMap, setShowMiniMap] = useState(false);
  const [calendarSheetOpen, setCalendarSheetOpen] = useState(false);

  // Calculate distance when user location changes
  useEffect(() => {
    const calculateDistance = async () => {
      if (!userLocation || mic.latitude == null || mic.longitude == null) {
        setDistance(null);
        return;
      }

      setDistanceLoading(true);
      try {
        const distanceResult = DistanceService.calculateDistanceFromCoordinates(userLocation, mic.latitude, mic.longitude);
        setDistance(distanceResult);
      } catch (error) {
        console.error('Error calculating distance:', error);
        setDistance(null);
      } finally {
        setDistanceLoading(false);
      }
    };

    calculateDistance();
  }, [userLocation, mic.location, mic.latitude, mic.longitude]);

  
  const isComediqPartner = mic.signupMethod === 'comediq_slots' || mic.slotsEnabled;
  const cardSurfaceClass = isComediqPartner
    ? "border-[#07111f]/10 border-l-4 bg-white/25 text-[#07111f] shadow-[0_30px_100px_rgba(4,20,55,0.18),0_10px_32px_rgba(4,20,55,0.10)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#102a53]/20 dark:text-white dark:shadow-[0_30px_100px_rgba(2,10,30,0.44),0_10px_32px_rgba(2,10,30,0.28)]"
    : "border-[#07111f]/10 border-l-4 bg-white/25 text-[#07111f] shadow-[0_30px_100px_rgba(4,20,55,0.18),0_10px_32px_rgba(4,20,55,0.10)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#102a53]/20 dark:text-white dark:shadow-[0_30px_100px_rgba(2,10,30,0.42),0_10px_32px_rgba(2,10,30,0.26)]";
  const cardStyle: React.CSSProperties = {
    borderLeftColor: isComediqPartner ? "#8ec5ff" : getBoroughOutline(mic.borough),
    ...(mic.coverImageUrl ? {
      backgroundImage: `linear-gradient(rgba(16,42,83,0.52), rgba(16,42,83,0.52)), url(${mic.coverImageUrl})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    } : {}),
  };

  return (
    <div
      ref={(el) => onRegisterRow?.(mic.uniqueIdentifier, el)}
      className={`relative flex pb-1 mb-0 flex-col md:flex-row w-full rounded-xl p-2.5 gap-0.5 md:gap-3 overflow-x-hidden transition-transform duration-300 hover:scale-[1.01] hover:bg-white/35 hover:shadow-[0_34px_110px_rgba(4,20,55,0.22),0_12px_36px_rgba(4,20,55,0.12)] dark:hover:bg-white/16 dark:hover:shadow-[0_34px_110px_rgba(2,10,30,0.5),0_12px_36px_rgba(2,10,30,0.3)] ${cardSurfaceClass} ${flash ? 'ring-2 ring-blue-400 ring-offset-2' : ''}`}
      id={mic.id}
      style={cardStyle}
    >
      {/* Left: Name, Location, Date */}
      <div className="flex-1 min-w-0 mr-1 text-center">
        {/* Report in the left corner, Confirm in the right, the name between them. */}
        <div className="flex items-start w-full gap-1.5">
          <div className="flex flex-1 justify-start">
            <ReportWord micUniqueIdentifier={mic.uniqueIdentifier} micName={mic.openMic} />
          </div>
          
          {/* Centered mic name with inline verified check */}
          <a
            href={micPath(mic)}
            onClick={(e) => {
              // Real link for crawlers and new-tab clicks; a plain click opens the quick-view.
              if (!onOpenMic || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              onOpenMic(mic);
            }}
            className="flex min-h-8 min-w-0 cursor-pointer items-center gap-1 px-0.5 text-base font-semibold text-[#07111f] transition-all duration-200 hover:rounded hover:bg-[#1a5fb4]/10 hover:text-[#1a5fb4] dark:text-white dark:hover:bg-white/10 dark:hover:text-[#8ec5ff]"
            title={mic.openMic}
          >
            {mic.openMic}
          </a>
          
          {/* How often it runs is on the day line below, so it is not repeated here. */}
          <div className="flex flex-1 justify-end">
            <ConfirmWord micUniqueIdentifier={mic.uniqueIdentifier} micName={mic.openMic} />
          </div>
        </div>
        {mic.isComediqRun && <ComediqSticker className="my-1" />}
        {mic.showId && (
          <span className="mb-1 block text-center text-[11px] font-semibold text-[#1E4894] dark:text-[#8FC2F5]">
            Show mic: a show, then this open mic
          </span>
        )}
        {/* Mics taking signups here are featured: the Q and one plain line,
            no badge shape. They also sort first within a start time. */}
        {isComediqSignupMic(mic) && (
          <span className="mb-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#8FC2F5]">
            <img src="/brand/comediq-q-logo.png" alt="" width={14} height={14} className="rounded-sm" />
            Sign up on Comediq
          </span>
        )}
        <div className="mb-0.5 text-xs text-[#07111f]/70 dark:text-white/70">
          {isUnconfirmed(mic) ? (
            <span
              className="mx-auto mb-0.5 block w-fit rounded-full bg-gray-500/20 px-2 py-0.5 text-[10px] font-semibold text-gray-300"
              title="Nobody has confirmed this mic in over 60 days. Hosts can confirm it from their dashboard."
            >
              Unconfirmed
            </span>
          ) : formatVerified(mic.lastVerifiedAt) && (
            <span className="block text-center text-[10px] text-[#07111f]/70 dark:text-white/70">
              Verified {formatVerified(mic.lastVerifiedAt)}
            </span>
          )}
          <span className="flex items-center gap-1 justify-center">
            <MapPin className="w-3 h-3 flex-shrink-0 text-gray-400 dark:text-white/50" />
            <a
              href={getMapUrl(mic.location, mic.venueName)}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline truncate py-1 text-gray-600 dark:text-white/70"
              title={`${mic.venueName}, ${mic.neighborhood}`}
            >
            {mic.venueName}, {mic.neighborhood}
            </a>
            <Link to={venuePath(mic)} className="ml-1 inline-flex min-h-6 min-w-6 shrink-0 items-center justify-center text-[10px] underline decoration-dotted text-gray-600 hover:text-[#1a5fb4] dark:text-white/70" aria-label={`All mics at ${mic.venueName}`}>venue</Link>
            {distance && (
              <span className="flex items-center gap-1 ml-1 text-[#8ec5ff]  font-medium">
                <Navigation className="w-3 h-3" />
                {distance}
              </span>
            )}
            {distanceLoading && (
              <span className="ml-1 flex items-center gap-1 text-[#07111f]/50 dark:text-white/50">
                <Navigation className="w-3 h-3 animate-pulse" />
              </span>
            )}
          </span>
          <span className="flex flex-row md:flex-col gap-1.5 md:gap-0 justify-center">
            <span className="flex items-center gap-1 justify-center text-gray-600 dark:text-white/70">
              <Calendar className="w-3 h-3 flex-shrink-0 text-gray-400 dark:text-white/50" />
              {mic.frequency === 'weekly' ? '' : `${FREQUENCY_LABELS[mic.frequency]} · `}{mic.day}
            </span>
            <span className="flex items-center gap-1 md:hidden justify-center">
              <CircleUser className="w-3 h-3 flex-shrink-0" />
              <span className="truncate text-xs text-gray-700 [&_a]:inline-block [&_a]:py-1 [&_a]:!text-gray-700 [&_a:hover]:!text-gray-950 dark:text-[#bde3ff] dark:[&_a]:!text-[#bde3ff] dark:[&_a:hover]:!text-white">
                {mic.instagramHandle && mic.instagramHandle.trim() ? makeLinksClickable(mic.instagramHandle) : "No host"}
              </span>
            </span>
          </span>
        </div>
      </div>
      {/* Mid: Time, Cost, Stage Time - Clickable to expand */}
      <div className={`flex-1 flex flex-col min-w-0 gap-x-3 text-xs text-gray-700 mb-0 mr-1 ${expanded ? 'justify-center md:justify-start md:pt-1' : 'justify-center'}`}>
        <div 
          className={`flex min-w-0 flex-row gap-x-3 sm:gap-2 items-center justify-center text-xs text-gray-700 cursor-pointer hover:bg-blue-50 rounded-md px-1 py-0.5 min-h-8 transition-colors dark:text-white/70 dark:hover:bg-white/10 ${expanded ? 'flex-wrap gap-y-1' : 'flex-nowrap'}`}
          onClick={() => setExpanded(e => !e)}
          role="button"
          tabIndex={0}
          aria-expanded={expanded}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setExpanded(x => !x); }}
        >
          {/* Time never shrinks and never truncates. It is the one thing on this
              row you cannot act on a mic without, and it was rendering as
              "7:30-..." because it had a min-width and truncate but no
              flex-shrink-0, so the row squeezed it before anything else. */}
          <span className="flex flex-shrink-0 items-center gap-1 whitespace-nowrap">
            <Clock className="w-3 h-3 text-gray-400 dark:text-white/50 flex-shrink-0" />
            {formatTimeRange(mic.startTime, mic.latestEndTime)}
          </span>
          {/* Stage time and cost are the ones that may be long prose
              ("purchase of drink or food"), so they give way instead, and show
              in full once the card is open. */}
          <span className={`flex items-center gap-1 ${expanded ? 'min-w-0' : 'min-w-[3rem] max-w-[45%]'}`} title={formatStageTime(mic.stageTime)}>
            <Clock className="w-3 h-3 text-gray-400 dark:text-white/50 flex-shrink-0" />
            <span className={expanded ? '' : 'truncate'}>{formatStageTime(mic.stageTime)}</span>
          </span>
          <span className={`flex items-center gap-1 ${expanded ? 'min-w-0' : 'min-w-[3rem] max-w-[45%]'}`} title={formatCost(mic.cost)}>
            <DollarSign className="w-3 h-3 text-gray-400 dark:text-white/50 flex-shrink-0" />
            <span className={expanded ? '' : 'truncate'}>{formatCost(mic.cost)}</span>
          </span>
          <ChevronDown
            className={`w-4 h-4 flex-shrink-0 text-[#8ec5ff] transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
          />
        </div>
        {/* Host info - only on desktop, stays outside clickable area */}
        <span className="hidden md:flex items-center gap-1 mt-0.5 justify-center">
          <CircleUser className="w-3 h-3 flex-shrink-0 text-gray-400 dark:text-white/50" />
          <span className="truncate text-xs text-gray-700 [&_a]:inline-block [&_a]:py-1 [&_a]:!text-blue-600 [&_a:hover]:!text-blue-900 dark:text-[#8ec5ff] dark:[&_a]:!text-[#8ec5ff] dark:[&_a:hover]:!text-blue-200">
            {mic.instagramHandle && mic.instagramHandle.trim() ? makeLinksClickable(mic.instagramHandle) : "No host"}
          </span>
        </span>
      </div>
      {/* Right: Expanded Details & Actions */}
      <div className="w-full md:flex-[1.2] flex flex-col justify-center gap-0">
        {expanded && (
          <div className="mb-2 flex flex-col gap-1.5 rounded-md bg-white/25 p-2 text-[#07111f]/70 shadow-[0_20px_70px_rgba(2,10,30,0.14),0_8px_24px_rgba(2,10,30,0.08)] backdrop-blur-2xl dark:bg-[#102a53]/20 dark:text-white/70 dark:shadow-[0_24px_80px_rgba(2,10,30,0.34),0_8px_28px_rgba(2,10,30,0.2)]">
            {/* Deactivated: nominations were switched off earlier and Mic of the Day is now
                a host draw, so this link went nowhere.
            <div onClick={(e) => e.stopPropagation()}>
              <NominateMotdButton
                micUniqueIdentifier={mic.uniqueIdentifier}
                micName={mic.openMic}
                variant="inline"
              />
            </div>
            */}

            {mic.legacyTag && (
              <div className="flex items-center gap-1 text-[10px]">
                  <span className="inline-flex items-center rounded-full border border-[#07111f]/10 bg-[#07111f]/10 px-1.5 py-0 font-medium text-[#07111f]/60 dark:border-white/10 dark:bg-[#102a53]/20 dark:text-white/60">
                  {mic.legacyTag}
                </span>
              </div>
            )}

            <MicConfirmedBy micId={mic.uniqueIdentifier} lastConfirmedAt={mic.lastConfirmedAt} lastVerifiedAt={mic.lastVerifiedAt} />
            {/* Label on its own line, text as a normal paragraph so spaces around links survive on mobile. */}
            <div
              className="font-normal select-text cursor-text text-xs"
              onClick={e => e.stopPropagation()}
            >
              <span className="flex items-center gap-2 font-medium text-[#07111f] dark:text-white"><UserRoundCheck className="w-3 h-3" />Sign-Up Instructions</span>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere] dark:[&_a]:!text-[#8ec5ff] dark:[&_a:hover]:!text-[#bde3ff]">
                {mic.signUpInstructions ? makeLinksClickable(mic.signUpInstructions) : 'N/A'}
              </p>
            </div>
            <div className="text-xs">
              <a href={getMapUrl(mic.location, mic.venueName)} target="_blank" rel="noopener noreferrer" className="flex flex-row gap-2 items-center hover:underline font-normal">
                <MapPin className="w-3 h-3" /> {mic.location}
              </a>
                      
              {/* Retired Nov 30 2026: "Show map" button. The pin icon in the action bar
                  and the address link above both open the map. */}
            </div>
            {mic.otherRules && (
              <div className="mt-2 border-t border-[#07111f]/10 pt-2 text-xs dark:border-white/10">
                <div className="flex items-start gap-2">
                  <ClipboardList className="w-3 h-3 mt-0.5 text-[#8ec5ff] flex-shrink-0" />
                  <div>
                    <span className="font-medium text-[#07111f] dark:text-white">House Rules:</span>
                    <p className="mt-1 whitespace-pre-wrap text-[#07111f]/60 dark:text-white/60">
                      {mic.otherRules}
                    </p>
                  </div>
                </div>
              </div>
            )}
            <div className="flex flex-col gap-2">
              {isComediqPartner && !hideSpotsButton && (
                <Button
                  size="sm"
                  variant="default"
                  className="flex items-center justify-center gap-2 bg-[#8ec5ff] text-[#07111f] hover:bg-[#6fb4f5]"
                  asChild
                >
                  <Link to={linkManager.micSignup(mic)}>
                    <UserRoundCheck className="w-4 h-4" />
                    Sign Up for Spots
                  </Link>
                </Button>
              )}
              {user && (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex items-center justify-center gap-2 text-gray-800 bg-white hover:bg-gray-200 border-gray-300"
                  onClick={() => onAddToCalendar(mic)}
                >
                  <UserRoundCheck className="w-4 h-4" />
                  Add to my schedule
                </Button>
              )}
              {/* Calendar export lives here (not the action bar): people export once they want the full details. */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs" onClick={e => e.stopPropagation()}>
                <a
                  href={getGoogleCalendarUrl(mic)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:underline"
                >
                  <Calendar className="w-3.5 h-3.5" />Add to Google Calendar
                </a>
                <button
                  type="button"
                  onClick={() => downloadMicIcs(mic)}
                  className="inline-flex items-center gap-1.5 hover:underline"
                >
                  <Calendar className="w-3.5 h-3.5" />Add to Apple Calendar (iCal)
                </button>
              </div>
            </div>
            {/* Edit (anyone) and host claim share one quiet text line. */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <EditMicButton
                micUniqueIdentifier={mic.uniqueIdentifier}
                micName={mic.openMic}
                variant="link"
              />
              <ClaimMicButton
                micUniqueIdentifier={mic.uniqueIdentifier}
                micName={mic.openMic}
                venueName={mic.venueName}
              />
            </div>
            {/* Mic of the Day claim (only renders for verified hosts) */}
            {/* Deactivated: Mic of the Day is now a draw, entered from the pinned spot at the
                top of the list (MicOfTheDaySlot).
            <ClaimMicOfDayButton
              micUniqueIdentifier={mic.uniqueIdentifier}
              micName={mic.openMic}
            />
            */}
            {/* Nominate button moved to top of expanded panel */}
            {/* Retired Nov 30 2026: CalendarSheet popup, replaced by the two links above. */}
          </div>
        )}
        {/* Social Action Bar - reduced top margin */}
        <MicActionBar
          micUniqueIdentifier={mic.uniqueIdentifier}
          micName={mic.openMic}
          lastConfirmedAt={mic.lastConfirmedAt}
          signUpInstructions={mic.signUpInstructions}
          venueAddress={mic.location || mic.venueName}
          hostInstagram={mic.instagramHandle}
          signupSheetPath={isComediqPartner ? `/mic/${generateVenueSlug(mic)}/signup` : undefined}
          sharedRatings={sharedRatings}
        />

        {/* Comments Section */}
        <MicCommentSection
          micUniqueIdentifier={mic.uniqueIdentifier}
          isExpanded={showComments}
          onClose={() => setShowComments(false)}
        />
        </div>
      </div>
  );
}

/**
 * The same full mic card the list shows (name, venue, day, time, set length, cost, host, sign-up
 * notes, rules, map, actions), already open. Used on a mic's signup page so it shows everything.
 */
export function OpenMicFullCard({ mic }: { mic: OpenMic }) {
  const sharedRatings = useSharedMicRatingData();
  const { user } = useAuth();
  const { toast } = useToast();

  const handleAddToCalendar = async (m: OpenMic) => {
    if (!user) return;
    const { error } = await supabase.from('profile_open_mics').insert([
      { profile_id: user.id, open_mic_id: m.uniqueIdentifier, schedule_type: 'upcoming' },
    ]);
    if (error) {
      toast({ title: 'Error', description: error.message || 'Failed to add to your schedule.', variant: 'destructive' });
    } else {
      toast({ title: 'Added to Schedule', description: 'This open mic has been added to your schedule.' });
    }
  };

  return (
    <OpenMicDetailedCard
      mic={mic}
      onAddToCalendar={handleAddToCalendar}
      forceExpanded
      sharedRatings={sharedRatings}
      hideSpotsButton
    />
  );
}

export default function OpenMicsDetailedList({
  mics,
  visibleCount,
  setVisibleCount,
  showSponsor = true,
  showMicOfDay = false,
  micOfDayTab = 'next',
  selectedMicId = null,
  onOpenMic,
  sinkFinishedToday = true,
  pageSize = 24,
  nextHref,
  onLoadMore,
}: {
  mics: OpenMic[];
  visibleCount: number;
  setVisibleCount: React.Dispatch<React.SetStateAction<number>>;
  showSponsor?: boolean;
  showMicOfDay?: boolean;
  /** Which day the Mic of the Day spot is for: "next" (today) or a weekday name. */
  micOfDayTab?: string;
  selectedMicId?: string | null;
  onOpenMic?: (mic: OpenMic) => void;
  /**
   * Push mics that already ran today to the bottom. Right for a list of what
   * is coming up. Wrong for a weekday tab, where someone asked for everything
   * that runs on that day and expects it in time order.
   */
  sinkFinishedToday?: boolean;
  pageSize?: number;
  /** Crawlable URL of the next page (e.g. ?page=2). */
  nextHref?: string;
  onLoadMore?: (newCount: number) => void;
}) {
  // Fetched once for the whole list and handed to every row, so a screen of
  // 100 cards costs two requests instead of one per card.
  const sharedRatings = useSharedMicRatingData();

  const validMics = sinkFinishedToday
    ? mics
        .filter(Boolean)
        .map((mic, index) => ({ mic, index, isFinished: hasMicAlreadyHappenedToday(mic) }))
        .sort((a, b) => {
          if (a.isFinished !== b.isFinished) return a.isFinished ? 1 : -1;
          return a.index - b.index;
        })
        .map(({ mic }) => mic)
    : mics.filter(Boolean);
  const [forceExpandedId, setForceExpandedId] = useState<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const { user } = useAuth();
  const { toast } = useToast();

  const registerRow = (id: string, el: HTMLDivElement | null) => {
    if (el) rowRefs.current.set(id, el);
    else rowRefs.current.delete(id);
  };

  const handleSelectMicOfDay = (id: string) => {
    setForceExpandedId(id);
    // ensure the mic is within visibleCount window
    const idx = validMics.findIndex((m) => m.uniqueIdentifier === id);
    if (idx >= visibleCount) {
      setVisibleCount(Math.max(visibleCount, idx + 10));
    }
    // give the DOM a tick to render expansion / new items
    setTimeout(() => {
      const el = rowRefs.current.get(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setFlashId(id);
        setTimeout(() => setFlashId((cur) => (cur === id ? null : cur)), 1500);
      }
    }, 80);
  };

  useEffect(() => {
    if (selectedMicId) handleSelectMicOfDay(selectedMicId);
  }, [selectedMicId]);

  const handleAddToCalendar = async (mic: OpenMic) => {
    if (!user) return;
    try {
      const { error } = await supabase.from('profile_open_mics').insert([
        {
          profile_id: user.id,
          open_mic_id: mic.uniqueIdentifier,
          schedule_type: 'upcoming',
        },
      ]);
      if (error) {
        toast({ title: 'Error', description: error.message || 'Failed to add to your schedule.', variant: 'destructive' });
      } else {
        toast({ title: 'Added to Schedule', description: 'This open mic has been added to your schedule.' });
      }
    } catch (e) {
      toast({ title: 'Error', description: 'An unexpected error occurred.', variant: 'destructive' });
    }
  };

  const { theme } = useMicListTheme();
  // Light theme: a dark sponsor card keeps its own white text readable on cream.
  const sponsorClass = theme === 'light'
    ? "border-white/15 bg-[#173A7A] text-white"
    : "border-white/10 bg-white/10 text-white shadow-[0_30px_100px_rgba(2,10,30,0.44),0_10px_32px_rgba(2,10,30,0.28)] backdrop-blur-2xl";

  return (
    <div className="mq mq-list" data-mq-theme={theme}>
      {/* Keep the list still while the featured mic or sponsor request resolves.
          Long content remains scrollable rather than expanding the reserved spot. */}
      {(showSponsor || showMicOfDay) && <div data-testid="featured-mic-slot" className="min-h-[90px] shrink-0">{(() => {
        const sponsor = showSponsor ? (
          <SponsorCard placement="mic_list" className={sponsorClass} />
        ) : null;
        // Mic of the Day takes the top spot. With nothing pinned or claimable, the sponsor
        // card shows instead (on the Next tab), like before.
        return showMicOfDay ? (
          <MicOfTheDaySlot
            tab={micOfDayTab}
            fallback={sponsor}
            onSelect={(m) => {
              if (validMics.some((v) => v.uniqueIdentifier === m.uniqueIdentifier)) handleSelectMicOfDay(m.uniqueIdentifier);
              else onOpenMic?.(m);
            }}
          />
        ) : sponsor;
      })()}</div>}
      {validMics.slice(0, visibleCount).map((mic) => (
        <MicRowTight
          key={mic.id}
          mic={mic}
          onAddToCalendar={handleAddToCalendar}
          onOpenMic={onOpenMic}
          forceExpanded={forceExpandedId === mic.uniqueIdentifier}
          onRegisterRow={registerRow}
          flash={flashId === mic.uniqueIdentifier}
          sharedRatings={sharedRatings}
        />
      ))}
      {visibleCount < validMics.length && (
        <div className="flex justify-center">
          <a
            href={nextHref || `?page=${Math.floor(visibleCount / pageSize) + 1}`}
            rel="next"
            className="mq-reg mt-4 w-auto"
            onClick={(e) => {
              e.preventDefault();
              const next = visibleCount + pageSize;
              setVisibleCount(next);
              onLoadMore?.(next);
            }}
          >
            Show More
          </a>
        </div>
      )}
    </div>
  );
}
