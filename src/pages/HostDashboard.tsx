import { useAuth } from '@/contexts/AuthContext';
import { ConfirmStillRunning } from '@/components/host/ConfirmStillRunning';
import { HostBulkEdit } from '@/components/host/HostBulkEdit';
import { useHostStatus } from '@/hooks/useHostStatus';
import { Navigate } from 'react-router-dom';
import { ClaimMicForm } from '@/components/host/ClaimMicForm';
import { CreateEventForm } from '@/components/host/CreateEventForm';
import { RunOfShow } from '@/components/host/RunOfShow';
import { MicCoverUpload } from '@/components/host/MicCoverUpload';
import { HostConfirmationTexts } from '@/components/host/HostConfirmationTexts';
import { SignupSheetToggle } from '@/components/host/SignupSheetToggle';
import { MicSlotSettings, useIsMicAdmin } from '@/components/host/MicSlotSettings';
import { useOpenMics } from '@/hooks/useOpenMics';
import { generateVenueSlug } from '@/utils/slugify';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useSignupEvents } from '@/hooks/useSignupEvents';
import SEO from '@/components/SEO';
import PageHeader from '@/components/PageHeader';

const glassCardClass = "border border-[#07111f]/10 bg-white/30 text-[#07111f] shadow-[0_18px_60px_rgba(4,20,55,0.12)] backdrop-blur-xl dark:border-white/10 dark:bg-[#07111f]/30 dark:text-white dark:shadow-[0_18px_60px_rgba(4,20,55,0.18)]";
const glassHeaderClass = "border-b border-[#07111f]/10 bg-white/20 dark:border-white/10 dark:bg-[#102a53]/10";
const mutedTextClass = "text-[#07111f]/70 dark:text-white/70";

export default function HostDashboard() {
  const { user, loading } = useAuth();
  const { data: hostData, isLoading: hostLoading } = useHostStatus();

  if (loading || hostLoading) {
    return <div className="container mx-auto p-8">Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/auth" />;
  }

  const verifiedHosts = hostData?.filter(h => h.is_verified) || [];
  const pendingHosts = hostData?.filter(h => !h.is_verified) || [];

  return (
    <>
      <SEO 
        title="Host Dashboard"
        description="Manage your open mic signup events"
      />
      <PageHeader title="Host Dashboard" subtitle="Manage your open mic signup events" />
      <div className="container mx-auto space-y-8 px-4 pb-8 page-content-offset sm:px-8">
        <h1 className="sr-only">Open mic host dashboard</h1>

        {pendingHosts.length > 0 && (
          <Card className={glassCardClass}>
            <CardHeader className={glassHeaderClass}>
              <CardTitle>Pending Verification</CardTitle>
              <CardDescription className={mutedTextClass}>
                Your host claims are pending admin approval
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {pendingHosts.map(host => (
                  <div key={host.id} className="flex items-center justify-between rounded border border-[#07111f]/10 bg-white/30 p-3 dark:border-white/10 dark:bg-white/10">
                    <span className="text-[#07111f] dark:text-white">
                      {(host as any).open_mics_historical?.open_mic} at {(host as any).open_mics_historical?.venue_name}
                    </span>
                    <Badge variant="secondary">Pending</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {verifiedHosts.length === 0 ? (
          <div className="space-y-4">
            <Card className={glassCardClass}>
              <CardHeader className={glassHeaderClass}>
                <CardTitle>Welcome to Host Dashboard</CardTitle>
                <CardDescription className={mutedTextClass}>
                  You're not verified as a host yet. Claim a mic to get started!
                </CardDescription>
              </CardHeader>
            </Card>
            <ClaimMicForm />
          </div>
        ) : (
          <>
          <HostBulkEdit micIds={verifiedHosts.map((h) => h.mic_id)} />
          <Tabs defaultValue={verifiedHosts[0].id} className="space-y-4">
            <TabsList className="border border-[#07111f]/10 bg-white/30 shadow-[0_10px_30px_rgba(2,10,30,0.08)] backdrop-blur-xl dark:border-white/10 dark:bg-white/10">
              {verifiedHosts.map(host => (
                <TabsTrigger key={host.id} value={host.id}>
                  {(host as any).open_mics_historical?.open_mic || (host as any).open_mics_historical?.venue_name}
                </TabsTrigger>
              ))}
              <TabsTrigger value="claim">+ Claim Another</TabsTrigger>
            </TabsList>

            {verifiedHosts.map(host => (
              <TabsContent key={host.id} value={host.id} className="space-y-6">
                <HostMicPanel 
                  hostId={host.id} 
                  micId={host.mic_id}
                  micName={(host as any).open_mics_historical?.open_mic || ''}
                />
              </TabsContent>
            ))}

            <TabsContent value="claim">
              <ClaimMicForm />
            </TabsContent>
          </Tabs>
          </>
        )}
      </div>
    </>
  );
}

function HostMicPanel({ hostId, micId, micName }: { hostId: string; micId: string; micName: string }) {
  const { data: events } = useSignupEvents(micId);
  // The signup page lives at /mic/:slug/signup and resolves its slug with
  // generateVenueSlug, so build the link the same way rather than a second
  // slug rule that can drift from it.
  const { data: mics } = useOpenMics();
  const mic = mics?.find((m) => m.uniqueIdentifier === micId);
  const micSlug = mic ? generateVenueSlug(mic) : undefined;
  const isMicAdmin = useIsMicAdmin(micId);

  return (
    <div className="space-y-6">
      <Card className={glassCardClass}>
        <CardHeader className={glassHeaderClass}>
          <CardTitle>{micName}</CardTitle>
          <CardDescription className={mutedTextClass}>Create and manage signup events</CardDescription>
        </CardHeader>
      </Card>

      {/* First, because an event created while signups are off is a real event
          with no way for anyone to reach it. */}
      <ConfirmStillRunning micId={micId} micName={micName} mic={mic} />

      <SignupSheetToggle micId={micId} micSlug={micSlug} />

      {/* The same two controls as the mic page, same function behind them. */}
      {isMicAdmin && (
        <Card className={glassCardClass}>
          <CardHeader className={glassHeaderClass}>
            <CardTitle>Spots and set length</CardTitle>
            <CardDescription className={mutedTextClass}>
              How many spots tonight's list has, and how long each comic gets.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MicSlotSettings
              micId={micId}
              totalSpots={events?.[0]?.total_spots ?? 15}
              slotMinutes={mic?.slotDurationMinutes ?? 5}
            />
          </CardContent>
        </Card>
      )}

      <HostConfirmationTexts micId={micId} micName={micName} />

      <MicCoverUpload micId={micId} />
      <CreateEventForm hostId={hostId} micId={micId} />

      {events && events.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-bold text-[#07111f] dark:text-white">Run of Show</h2>
          {events.map(event => (
            <RunOfShow 
              key={event.id}
              eventId={event.id}
              eventDate={event.event_date}
              totalSpots={event.total_spots}
            />
          ))}
        </div>
      )}
    </div>
  );
}
