import { useParams, Navigate, Link, useNavigate } from 'react-router-dom';
import { useOpenMics } from '@/hooks/useOpenMics';
import { useCurrentUserHostForMic, useEventLineup, useEventSignups, useMicSignupSettings, useSignupEvents } from '@/hooks/useSignupEvents';
import { ArrivalCheckIn } from '@/components/signup/ArrivalCheckIn';
import type { OpenMic } from '@/types/openMic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { format } from 'date-fns';
import SEO from '@/components/SEO';
import { ArrowLeft, Loader2, UserPlus } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  cancelSignup,
  claimLineupPosition,
  getOrCreateNextEvent,
  hostSetLineupPosition,
  isPositionTaken,
  signUpForEvent,
} from '@/api/signups';
import { PreferredNumberGrid } from '@/components/signup/PreferredNumberGrid';
import { MicSlotSettings, useIsMicAdmin } from '@/components/host/MicSlotSettings';
import { useEffect, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { generateVenueSlug } from '@/utils/slugify';
import { OpenMicFullCard } from '@/components/OpenMicsDetailedList';

/** Today in New York as YYYY-MM-DD. Last week's sheet must never show as the live list. */
const todayNY = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const isLiveSheet = (e: { is_active?: boolean; event_date?: unknown }) =>
  !!e.is_active && String(e.event_date).slice(0, 10) >= todayNY();

const glassCardClass = "border-0 bg-white/40 text-[#07111f] shadow-[0_18px_60px_rgba(4,20,55,0.18)] backdrop-blur-xl transition-all duration-300 dark:bg-[#07111f]/60 dark:text-white dark:shadow-[0_18px_60px_rgba(4,20,55,0.34)]";
const glassPanelClass = "rounded-lg border-0 bg-white/30 p-4 text-[#07111f] shadow-[0_10px_30px_rgba(2,10,30,0.12)] backdrop-blur-xl dark:bg-[#07111f]/50 dark:text-white dark:shadow-[0_10px_30px_rgba(2,10,30,0.22)]";

/** "Friday, January 1 at 12:00 PM", always New York time. */
const formatOpensAt = (opensAt: Date) => {
  const part = (options: Intl.DateTimeFormatOptions) =>
    opensAt.toLocaleString('en-US', { timeZone: 'America/New_York', ...options });
  return `${part({ weekday: 'long', month: 'long', day: 'numeric' })} at ${part({ hour: 'numeric', minute: '2-digit' })}`;
};

interface SignupSheetProps {
  event: any;
  micId: string;
  mic: OpenMic;
  isHost: boolean;
}

function SignupSheet({ event, micId, mic, isHost }: SignupSheetProps) {
  const { data: signups, isLoading } = useEventSignups(event.id);
  // Some mics run the lineup by arrival: the order is who checks in at the venue first.
  const lineupByCheckin = !!event.lineup_by_checkin;
  // Numbers are on every sheet now, not only the mics flagged as pick-your-slot,
  // so the lineup is read for all of them.
  const { data: lineup } = useEventLineup(event.id);
  // The host's switch, read live rather than off the mic list, which is served
  // from mics.json and would lag behind the toggle.
  const { data: micSettings } = useMicSignupSettings(micId);
  const allowNumberPicks = micSettings?.allow_number_picks ?? true;
  const isMicAdmin = useIsMicAdmin(micId);
  // The mic's own set length. 5 is what the sheet has always assumed.
  const slotMinutes = mic.slotDurationMinutes ?? 5;
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  const confirmedSignups = signups?.filter((signup: any) => signup.status === 'confirmed') || [];
  const spotsRemaining = Math.max(event.total_spots - confirmedSignups.length, 0);
  const isFull = spotsRemaining === 0;
  const currentUserSignup = user
    ? confirmedSignups.find((signup: any) => signup.user_id === user.id)
    : null;
  // Some mics open signup at a set time. The database refuses anyone early
  // except the mic's admins, so the form says when instead of failing.
  const opensAt = event.signup_opens_at ? new Date(event.signup_opens_at) : null;
  const [now, setNow] = useState(() => Date.now());
  const isBeforeOpen = !!opensAt && opensAt.getTime() > now;
  const notOpenYet = isBeforeOpen && !isMicAdmin;
  useEffect(() => {
    // Unlocks the form by itself for people waiting on the page.
    if (!isBeforeOpen) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isBeforeOpen]);
  const formDisabled = isFull || notOpenYet || !!currentUserSignup;
  const refreshSignupData = () => {
    queryClient.invalidateQueries({ queryKey: ['eventSignups', event.id] });
    queryClient.invalidateQueries({ queryKey: ['eventLineup', event.id] });
    queryClient.invalidateQueries({ queryKey: ['eventSlots', event.id] });
    queryClient.invalidateQueries({ queryKey: ['signupEvents', micId] });
    queryClient.invalidateQueries({ queryKey: ['allSignupEvents'] });
    queryClient.invalidateQueries({ queryKey: ['userSignups'] });
  };

  const signupMutation = useMutation({
    mutationFn: () => signUpForEvent(event.id, {
      name,
      phone,
    }),
    onSuccess: () => {
      toast({ title: 'Signed up!', description: "You're on the list." });
      refreshSignupData();
      setName('');
      setPhone('');
    },
    onError: (error: any) => {
      const description = error?.code === '23505'
        ? 'You are already on this signup sheet.'
        : error?.message || 'Please try again.';

      toast({
        title: 'Signup failed',
        description,
        variant: 'destructive',
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (signupId: string) => cancelSignup(signupId),
    onSuccess: () => {
      toast({ title: 'Signup cancelled' });
      refreshSignupData();
    },
    onError: (error: any) => {
      toast({
        title: 'Could not cancel signup',
        description: error?.message || 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  const myLineupRow = user ? lineup?.find((row) => row.user_id === user.id) ?? null : null;

  const claimMutation = useMutation({
    mutationFn: (position: number) => claimLineupPosition(currentUserSignup!.id, position),
    onSuccess: (position) => {
      toast({ title: `You're #${position}` });
      refreshSignupData();
    },
    onError: (error: any, position) => {
      // Refresh either way: if it went while they were deciding, the grid they
      // are looking at is already out of date.
      refreshSignupData();
      toast({
        title: isPositionTaken(error) ? `Someone just took #${position}. Pick another.` : 'Could not take that number',
        description: isPositionTaken(error) ? undefined : error?.message || 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  const hostAssignMutation = useMutation({
    mutationFn: ({ signupId, position }: { signupId: string; position: number | null }) =>
      hostSetLineupPosition(signupId, position),
    onSuccess: () => {
      toast({ title: 'Lineup updated' });
      refreshSignupData();
    },
    onError: (error: any) => {
      refreshSignupData();
      toast({
        title: 'Could not set the lineup',
        description: error?.message || 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  const handleSignUp = () => {
    if (!name.trim() || !phone.trim()) {
      toast({
        title: 'Missing information',
        description: 'Name and phone number are required.',
        variant: 'destructive',
      });
      return;
    }

    signupMutation.mutate();
  };

  return (
    <Card className={`${glassCardClass} mx-auto w-full max-w-4xl`}>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-xl text-[#07111f] dark:text-white">Signup sheet</CardTitle>
            <CardDescription className="text-[#07111f]/60 dark:text-white/60">
              {format(new Date(`${event.event_date}T00:00:00`), 'EEEE, MMMM d, yyyy')}
              {event.event_time ? ` at ${event.event_time}` : ''}
            </CardDescription>
          </div>
          {/* The "N of M spots taken" line below says this already. */}
        </div>
        {event.notes && (
          <CardDescription className="pt-2 text-[#07111f]/60 dark:text-white/60">
            {event.notes}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
        {/* Phone: the list first, then the form. Desktop: the form on the left, the list on the right. */}
        <div className="lg:order-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
            <p className="flex items-center gap-2.5 font-semibold text-[#07111f] dark:text-white">
              Who has signed up
              {isMicAdmin && (
                <MicSlotSettings
                  micId={micId}
                  totalSpots={event.total_spots}
                  slotMinutes={slotMinutes}
                  onSaved={refreshSignupData}
                />
              )}
            </p>
            <span className="font-semibold text-[#07111f] dark:text-white">
              {confirmedSignups.length} of {event.total_spots} spots taken
              <span className="font-normal text-[#07111f]/60 dark:text-white/60">
                {' '}· {spotsRemaining} left · {slotMinutes} min sets
              </span>
            </span>
          </div>
          {isLoading ? (
            <p className="text-sm text-[#07111f]/60 dark:text-white/60">Loading signups...</p>
          ) : confirmedSignups.length === 0 ? (
            <div className={`${glassPanelClass} border border-dashed border-[#07111f]/10 text-sm dark:border-white/10`}>
              {notOpenYet ? 'No signups yet.' : 'No signups yet. Be the first on the list.'}
            </div>
          ) : lineupByCheckin && lineup ? (
            <div className="space-y-2">
              <p className="text-xs text-[#07111f]/60 dark:text-white/60">
                The lineup is set by when you check in at the mic, not when you sign up.
              </p>
              {lineup.map((row) => {
                const here = !!row.checked_in_at;
                return (
                  <div
                    key={row.signup_id}
                    className={`flex items-center gap-3 rounded-lg border-0 px-3 py-2 text-sm text-[#07111f] shadow-[0_8px_24px_rgba(2,10,30,0.10)] backdrop-blur-xl dark:text-white ${here ? 'bg-white/30 dark:bg-[#07111f]/40' : 'bg-white/10 opacity-70 dark:bg-[#07111f]/20'}`}
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${here ? 'bg-[#1a5fb4] text-white' : 'bg-[#07111f]/10 text-[#07111f]/60 dark:bg-white/10 dark:text-white/60'}`}>
                      {here ? row.lineup_position : '-'}
                    </span>
                    <span className="font-medium">{row.display_name}</span>
                    <span className="text-xs text-[#07111f]/60 dark:text-white/60">
                      {here
                        ? `arrived ${new Date(row.checked_in_at as string).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })}`
                        : 'not here yet'}
                    </span>
                    {(row.user_id === user?.id || isHost) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="ml-auto h-7 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                        disabled={cancelMutation.isPending}
                        onClick={() => cancelMutation.mutate(row.signup_id)}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {confirmedSignups.map((signup: any, index: number) => (
                <div
                  key={signup.id}
                  className="flex items-center gap-3 rounded-lg border-0 bg-white/30 px-3 py-2 text-sm text-[#07111f] shadow-[0_8px_24px_rgba(2,10,30,0.10)] backdrop-blur-xl dark:bg-[#07111f]/40 dark:text-white"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1a5fb4] text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <span className="font-medium text-[#07111f] dark:text-white">
                    {signup.profiles?.username || signup.guest_name || 'Comedian'}
                  </span>
                  {(signup.user_id === user?.id || isHost) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="ml-auto h-7 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                      disabled={cancelMutation.isPending}
                      onClick={() => cancelMutation.mutate(signup.id)}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          {lineup && lineup.length > 0 && !isHost && !allowNumberPicks && (
            <p className="mt-4 text-sm text-[#07111f]/60 dark:text-white/60">
              This host runs the list in check-in order.
            </p>
          )}

          {lineup && lineup.length > 0 && (isHost || allowNumberPicks) && (
            <div className="mt-4">
              <p className="mb-2 text-sm font-semibold text-[#07111f] dark:text-white">
                {isHost
                  ? allowNumberPicks
                    ? 'The numbers. Tap a square to put someone on it.'
                    : 'The numbers. Comics cannot pick, but you can still put someone on one.'
                  : 'Pick your preferred number'}
              </p>
              <PreferredNumberGrid
                totalSpots={event.total_spots ?? lineup.length}
                lineup={lineup}
                mySignupId={currentUserSignup?.id ?? null}
                canPick={Boolean(allowNumberPicks && currentUserSignup && myLineupRow?.checked_in_at)}
                busy={claimMutation.isPending || hostAssignMutation.isPending}
                onPick={(position) => claimMutation.mutate(position)}
                isHost={isHost}
                onHostAssign={(signupId, position) => hostAssignMutation.mutate({ signupId, position })}
              />
            </div>
          )}
        </div>

        <div id="join" className={`${glassPanelClass} lg:order-1 scroll-mt-24`}>
          <div className="mb-4 flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#1a5fb4]" />
            <h3 className="font-semibold text-[#07111f] dark:text-white">Join the signup sheet</h3>
          </div>
          {notOpenYet && !currentUserSignup && (
            <p className="mb-4 rounded-lg border border-[#1a5fb4]/30 bg-[#1a5fb4]/10 px-3 py-2 text-sm font-medium text-[#07111f] dark:text-white">
              Signup opens {formatOpensAt(opensAt!)} New York time.
            </p>
          )}
          {!user ? (
            <div className="space-y-3">
              <p className="text-sm text-[#07111f]/60 dark:text-white/60">
                Sign in to add yourself to this mic signup sheet.
              </p>
              <Button
                type="button"
                className="w-full bg-[#1a5fb4] hover:bg-[#1550a0]"
                onClick={() => navigate(`/auth?next=${encodeURIComponent(window.location.pathname)}`)}
              >
                Sign In to Sign Up
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <Label htmlFor={`signup-name-${event.id}`} className="text-xs">Name</Label>
                <Input
                  id={`signup-name-${event.id}`}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="your name"
                  autoComplete="name"
                  disabled={formDisabled || signupMutation.isPending}
                />
              </div>
              <div>
                <Label htmlFor={`signup-phone-${event.id}`} className="text-xs">Phone number</Label>
                <Input
                  id={`signup-phone-${event.id}`}
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="your phone number"
                  autoComplete="tel"
                  disabled={formDisabled || signupMutation.isPending}
                />
              </div>
              <Button
                type="button"
                className="w-full bg-[#1a5fb4] hover:bg-[#1550a0]"
                disabled={formDisabled || signupMutation.isPending}
                onClick={handleSignUp}
              >
                {isFull
                  ? 'Signup Full'
                  : currentUserSignup
                    ? 'You are signed up'
                    : notOpenYet
                      ? 'Not open yet'
                      : signupMutation.isPending
                        ? 'Signing up...'
                        : 'Sign Up'}
              </Button>
              {currentUserSignup && (
                <ArrivalCheckIn mic={mic} pickSlots myRow={myLineupRow} />
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function MicSignup() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data: mics, isPending, isPlaceholderData } = useOpenMics();
  const { user } = useAuth();
  const { toast } = useToast();
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const [attemptedEventCreationFor, setAttemptedEventCreationFor] = useState<string | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const mic = mics?.find(m => generateVenueSlug(m) === slug);
  // Only give up on finding the mic once the fresh list is in. Before that there is
  // either no list yet or a saved copy that may predate this mic.
  const micsLoading = isPending || (!mic && isPlaceholderData);

  const { data: events, isLoading: eventsLoading, refetch: refetchEvents } = useSignupEvents(mic?.uniqueIdentifier || '');
  const { data: currentUserHost } = useCurrentUserHostForMic(mic?.uniqueIdentifier || '', !!user);
  const isHost = !!currentUserHost?.is_verified;

  useEffect(() => {
    const createComediqSlotEventIfNeeded = async () => {
      if (!mic || !user || isCreatingEvent) return;
      if (mic.signupMethod !== 'comediq_slots' && !mic.slotsEnabled) return;
      if (attemptedEventCreationFor === mic.uniqueIdentifier) return;

      const activeEvents = events?.filter(isLiveSheet) || [];
      if (activeEvents.length > 0 || eventsLoading) return;

      setAttemptedEventCreationFor(mic.uniqueIdentifier);
      setSheetError(null);
      setIsCreatingEvent(true);
      try {
        await getOrCreateNextEvent(mic.uniqueIdentifier, mic.day, mic.startTime);
        await refetchEvents();
      } catch (error: any) {
        console.error('Failed to open Comediq signup event:', error);
        setSheetError(error?.message || 'Please try again later.');
        toast({
          title: "Couldn't load signup sheet",
          description: error.message || "Please try again later.",
          variant: "destructive",
        });
      } finally {
        setIsCreatingEvent(false);
      }
    };

    createComediqSlotEventIfNeeded();
  }, [mic, user, events, eventsLoading, isCreatingEvent, attemptedEventCreationFor, refetchEvents, toast]);

  if (micsLoading || eventsLoading) {
    return (
      <div className="container mx-auto p-8 flex items-center justify-center min-h-[50vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!mic) {
    return <Navigate to="/open-mics" />;
  }

  const activeEvents = events?.filter(isLiveSheet) || [];

  return (
    <>
      <SEO 
        title={`Sign Up - ${mic.openMic} at ${mic.venueName}`}
        description={`Sign up for spots at ${mic.openMic}`}
      />
      <div className="container mx-auto px-4 sm:px-8 pt-4 space-y-4 pb-12 font-dmsans [&_h2]:font-dmsans [&_h2]:[font-stretch:100%] [&_h2]:font-bold [&_h2]:tracking-tight [&_h2]:leading-tight">
        <h1 className="sr-only">{`Sign up for ${mic.openMic} at ${mic.venueName}`}</h1>
        <Button
          type="button"
          variant="ghost"
          className="gap-2 pl-0 text-[#1a5fb4] hover:bg-transparent hover:text-[#1550a0] dark:text-[#8ec5ff] dark:hover:text-white"
          onClick={() => {
            // History can hold this same page again (a redirect, a repeated tab). If going back
            // does not move us off it, go to the open mics page so Back never does nothing.
            const before = window.location.href;
            if (window.history.length > 1) navigate(-1);
            window.setTimeout(() => {
              if (window.location.href === before) navigate('/open-mics');
            }, 300);
          }}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>

        {/* The signup sheet comes first: this page is for grabbing a spot. */}
        {isCreatingEvent ? (
          <Card className={glassCardClass}>
            <CardHeader>
              <div className="flex items-center gap-3">
                <Loader2 className="h-5 w-5 animate-spin" />
                <CardTitle className="text-[#07111f] dark:text-white">Loading signup sheet...</CardTitle>
              </div>
              <CardDescription className="text-[#07111f]/60 dark:text-white/60">
                Preparing the active signup list for this mic.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : activeEvents.length === 0 ? (
          <Card id="join" className={`${glassCardClass} scroll-mt-24`}>
            <CardHeader>
              <CardTitle className="text-[#07111f] dark:text-white">
                {!user ? `Grab a spot at ${mic.openMic}` : 'No Active Signups'}
              </CardTitle>
              <CardDescription className="text-[#07111f]/60 dark:text-white/60">
                {!user
                  ? "Sign in to see the list and add your name. You'll come right back here."
                  : sheetError
                    ? `We could not open the signup sheet (${sheetError}).`
                    : "Check back later for signup availability."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!user ? (
                <Button asChild className="bg-[#1a5fb4] text-white hover:bg-[#1550a0]">
                  <Link to={`/auth?next=${encodeURIComponent(window.location.pathname)}`}>Sign in to sign up</Link>
                </Button>
              ) : sheetError ? (
                <Button type="button" variant="outline" onClick={() => setAttemptedEventCreationFor(null)}>
                  Try Again
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {activeEvents.map(event => {
              return (
                <SignupSheet key={event.id} event={event} micId={mic.uniqueIdentifier} mic={mic} isHost={isHost} />
              );
            })}
          </div>
        )}

        {/* The full mic card, so this page shows everything the list does. */}
        <OpenMicFullCard mic={mic} />

      </div>
    </>
  );
}
