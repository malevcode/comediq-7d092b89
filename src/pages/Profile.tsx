import { useAuth } from '@/contexts/AuthContext';
import { useUserLikedMics } from '@/hooks/useMicRatings';
import { useOpenMics } from '@/hooks/useOpenMics';
import { useNavigate, useSearchParams } from 'react-router-dom';
import SEO from '@/components/SEO';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { User, Heart, MapPin, Clock, LogIn, Edit, Briefcase, Sparkles, Calendar, X, Upload, ListMusic, Bookmark, NotebookPen, Ticket } from 'lucide-react';
import { ShowHistoryList } from '@/components/tickets/ShowHistoryList';
import { PerformanceHeatmap } from '@/components/profile/PerformanceHeatmap';
import { useEffect, useState } from 'react';
import MicDetailModal from '@/components/MicDetailModal';
import { OpenMic } from '@/types/openMic';
import PageHeader from '@/components/PageHeader';
import ProfileEditForm from '@/components/profile/ProfileEditForm';
import SocialLinksManager from '@/components/profile/SocialLinksManager';
import ComedianCard from '@/components/profile/ComedianCard';
import WorkHistorySection from '@/components/profile/WorkHistorySection';
import PointsDisplay from '@/components/profile/PointsDisplay';
import { CreditBalance } from '@/components/CreditBalance';
import ProfileCompleteness from '@/components/profile/ProfileCompleteness';
import { useUserSignups } from '@/hooks/useUserSignups';
import { cancelSignup } from '@/api/signups';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import BulkImportModal from '@/components/shows/BulkImportModal';
import { useMicPlaylists } from '@/hooks/useMicPlaylists';
import { PlaylistsTab } from '@/components/playlists';
import { useSavedMics } from '@/hooks/useSavedMics';
import OpenMicsDetailedList from '@/components/OpenMicsDetailedList';
import type { UserProfile } from '@/api/profiles';
import { 
  useComedianProfile, 
  useUpdateProfile, 
  useUploadHeadshot,
  useAddSocialLink,
  useRemoveSocialLink 
} from '@/hooks/useComedianProfile';

const PROFILE_TABS = ['profile', 'work', 'liked', 'saved', 'playlists', 'signups'];
const profileSurfaceClass = "border-0 bg-[#07111f]/10 text-white shadow-[0_18px_60px_rgba(4,20,55,0.18)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.03] hover:bg-[#07111f]/10";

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
  const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  if (daysOfWeek[date.getDay()] !== mic.day) return false;

  const startMinutes = parseMicStartMinutes(mic);
  if (startMinutes === null) return false;

  return startMinutes < date.getHours() * 60 + date.getMinutes();
}

const Profile = () => {
  const { user, signOut, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: likedMicIds = [] } = useUserLikedMics();
  const { data: openMics = [], isLoading: openMicsLoading } = useOpenMics();
  const [selectedMic, setSelectedMic] = useState<OpenMic | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [savedVisibleCount, setSavedVisibleCount] = useState(20);

  const { data: profile, isLoading: profileLoading } = useComedianProfile(user?.id);
  const { playlists } = useMicPlaylists();
  const { data: profileSignups = [] } = useUserSignups(user?.id);
  const { savedMics, isLoading: savedMicsLoading } = useSavedMics();
  const updateProfile = useUpdateProfile();
  const uploadHeadshot = useUploadHeadshot();
  const addSocialLink = useAddSocialLink();
  const removeSocialLink = useRemoveSocialLink();
  const requestedTab = searchParams.get('tab') || 'profile';
  const activeTab = PROFILE_TABS.includes(requestedTab) ? requestedTab : 'profile';

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  if (!user) {
    return null;
  }

  if (profileLoading || !profile) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center text-muted">
        <p>Loading profile...</p>
      </div>
    );
  }

  const likedMics = openMics.filter(mic => 
    likedMicIds.includes(mic.uniqueIdentifier)
  );
  const savedMicIds = savedMics.map(savedMic => savedMic.mic_unique_identifier);
  const savedOpenMics = openMics.filter(mic =>
    savedMicIds.includes(mic.uniqueIdentifier)
  );

  const handleTabChange = (value: string) => {
    if (value === 'profile') {
      setSearchParams({});
      return;
    }

    setSearchParams({ tab: value });
  };

  const handleSaveProfile = (data: Partial<UserProfile>) => {
    updateProfile.mutate(
      { userId: user.id, updates: data },
      { onSuccess: () => setIsEditing(false) }
    );
  };

  const handleUploadHeadshot = (file: File) => {
    uploadHeadshot.mutate({ userId: user.id, file });
  };

  const handleAddSocialLink = (platform: string, handle: string, url: string) => {
    addSocialLink.mutate({ userId: user.id, platform, handle, url });
  };

  const handleRemoveSocialLink = (platform: string) => {
    removeSocialLink.mutate({ userId: user.id, platform });
  };

  return (
    <>
      <SEO
        title="Your Comedian Profile & Stats | Comediq"
        description="Your Comediq comedian profile: sets logged, mics visited, credits, and the links other NYC comedians and bookers see."
        url="https://comediq.com/profile"
        noindex={true}
      />
      <div className="bg-transparent">
        <PageHeader title="Profile" subtitle="Your comedy profile and stats" />
        
        <div className="max-w-7xl mx-auto px-4 page-content-offset pb-6">
          <h1 className="sr-only">Your Comediq comedian profile</h1>
          <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
            <BulkImportModal
              open={showBulkImport} 
              onOpenChange={setShowBulkImport}
            />

            <TabsList className="grid w-full grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 border-0 backdrop-blur-xl bg-white/60 dark:bg-[#102a53]/70 shadow-[0_12px_38px_rgba(2,10,30,0.24)] p-2">
              <TabsTrigger value="profile" className="text-gray-600 data-[state=active]:bg-white/80 data-[state=active]:text-[#1a5fb4] data-[state=active]:shadow-none dark:text-blue-600 dark:data-[state=active]:bg-white/10 dark:data-[state=active]:text-white data-[state=active]:shadow-none">
                <User className="h-3.5 w-3.5 mr-1" />
                My Profile
              </TabsTrigger>
              <TabsTrigger value="work" className="text-gray-600 data-[state=active]:bg-white/80 data-[state=active]:text-[#1a5fb4] data-[state=active]:shadow-none dark:text-blue-600 dark:data-[state=active]:bg-white/10 dark:data-[state=active]:text-white data-[state=active]:shadow-none">
                <Briefcase className="h-3.5 w-3.5 mr-1" />
                Gigs
              </TabsTrigger>
              <TabsTrigger value="liked" className="text-gray-600 data-[state=active]:bg-white/80 data-[state=active]:text-[#1a5fb4] data-[state=active]:shadow-none dark:text-blue-600 dark:data-[state=active]:bg-white/10 dark:data-[state=active]:text-white data-[state=active]:shadow-none">
                <Heart className="h-3.5 w-3.5 mr-1" />
                Liked Mics
              </TabsTrigger>
              <TabsTrigger value="saved" className="text-gray-600 data-[state=active]:bg-white/80 data-[state=active]:text-[#1a5fb4] data-[state=active]:shadow-none dark:text-blue-600 dark:data-[state=active]:bg-white/10 dark:data-[state=active]:text-white data-[state=active]:shadow-none">
                <Bookmark className="h-3.5 w-3.5 mr-1" />
                Saved Mics
              </TabsTrigger>
              <TabsTrigger value="playlists" className="text-gray-600 data-[state=active]:bg-white/80 data-[state=active]:text-[#1a5fb4] data-[state=active]:shadow-none dark:text-blue-600 dark:data-[state=active]:bg-white/10 dark:data-[state=active]:text-white data-[state=active]:shadow-none">
                <ListMusic className="h-3.5 w-3.5 mr-1" />
                Playlists{playlists.length > 0 && ` (${playlists.length})`}
              </TabsTrigger>
              <TabsTrigger value="signups" className="text-gray-600 data-[state=active]:bg-white/80 data-[state=active]:text-[#1a5fb4] data-[state=active]:shadow-none dark:text-blue-600 dark:data-[state=active]:bg-white/10 dark:data-[state=active]:text-white data-[state=active]:shadow-none">
                <NotebookPen className="h-3.5 w-3.5 mr-1" />
                Signups{profileSignups.length > 0 && ` (${profileSignups.length})`}
              </TabsTrigger>
              <TabsTrigger value="shows" className="text-gray-600 data-[state=active]:bg-white/80 data-[state=active]:text-[#1a5fb4] data-[state=active]:shadow-none dark:text-blue-600 dark:data-[state=active]:bg-white/10 dark:data-[state=active]:text-white data-[state=active]:shadow-none">
                <Ticket className="h-3.5 w-3.5 mr-1" />
                Shows
              </TabsTrigger>
            </TabsList>

            {/* My Profile Tab */}
            <TabsContent value="profile" className="space-y-6">
              <PerformanceHeatmap />
              {!isEditing ? (
                <>
                  <ProfileCompleteness 
                    profile={profile} 
                    onEditClick={() => setIsEditing(true)} 
                  />
                  
                  <div className="flex justify-end">
                    <Button className="border-0 rounded-lg text-white text-sm font-medium bg-[#1a5fb4] hover:bg-[#1550a0] transition-colors hover:text-white" onClick={() => setIsEditing(true)} variant="outline">
                      <Edit className="h-4 w-4 mr-2" />
                      Edit Profile
                    </Button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <ComedianCard comedian={profile} />
                    
                    <div className="space-y-6">
                      <CreditBalance />
                      <PointsDisplay />
                      <Card className={profileSurfaceClass}>
                        <CardContent className="p-6">
                          <h3 className="font-semibold mb-4">Profile Stats</h3>
                          <div className="grid grid-cols-3 gap-4">
                            <div className="text-center">
                              <Heart className="h-6 w-6 text-red-500 mx-auto mb-1" />
                              <p className="text-2xl font-bold">{likedMics.length}</p>
                              <p className="text-xs text-white/60">Liked Mics</p>
                            </div>
                            <div className="text-center">
                              <MapPin className="h-6 w-6 text-blue-500 mx-auto mb-1" />
                              <p className="text-2xl font-bold">
                                {new Set(likedMics.map(mic => mic.borough)).size}
                              </p>
                              <p className="text-xs text-white/60">Boroughs</p>
                            </div>
                            <div className="text-center">
                              <Clock className="h-6 w-6 text-green-500 mx-auto mb-1" />
                              <p className="text-2xl font-bold">
                                {new Set(likedMics.map(mic => mic.day)).size}
                              </p>
                              <p className="text-xs text-white/60">Days Active</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      <SocialLinksManager
                        socialLinks={profile.social_links || []}
                        onAdd={handleAddSocialLink}
                        onRemove={handleRemoveSocialLink}
                        isLoading={addSocialLink.isPending || removeSocialLink.isPending}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-end">
                    <Button className="rounded-lg text-white text-sm font-medium bg-[#1a5fb4] hover:bg-[#1550a0] transition-colors hover:text-white" onClick={() => setIsEditing(false)} variant="ghost">
                      Cancel
                    </Button>
                  </div>
                  
                  <ProfileEditForm
                    profile={profile}
                    onSave={handleSaveProfile}
                    onUploadHeadshot={handleUploadHeadshot}
                    isSaving={updateProfile.isPending}
                    isUploading={uploadHeadshot.isPending}
                  />
                </>
              )}
            </TabsContent>

            {/* Work History Tab */}
            <TabsContent value="work" className="space-y-6">
              <h2 className="text-xl font-bold text-white">Your Gigs</h2>
              <WorkHistorySection userId={user.id} />
            </TabsContent>

            {/* Liked Mics Tab */}
            <TabsContent value="liked" className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-white">Your Liked Open Mics</h2>
                <p className="text-sm text-white/60">
                  {likedMics.length} liked mic{likedMics.length !== 1 ? 's' : ''}
                </p>
              </div>
              
              {likedMics.length === 0 ? (
                <Card className={profileSurfaceClass}>
                  <CardContent className="p-8 text-center">
                    <Heart className="h-12 w-12 text-white/40 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-white mb-2">No liked mics yet</h3>
                    <p className="text-white/60 mb-4">Start exploring and like your favorite open mics!</p>
                    <Button onClick={() => navigate('/open-mics')} className="bg-orange-500 hover:bg-orange-600">
                      Browse Open Mics
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {likedMics.map((mic, index) => {
                    const isFinished = hasMicAlreadyHappenedToday(mic);

                    return (
                      <Card
                        key={index}
                        className={`cursor-pointer ${profileSurfaceClass} ${
                          isFinished ? 'opacity-60 grayscale' : ''
                        }`}
                        onClick={() => setSelectedMic(mic)}
                      >
                        <CardContent className="p-4">
                          <h3 className="font-bold text-lg text-white mb-2 line-clamp-2">
                            {mic.openMic}
                          </h3>
                          <div className="space-y-2 text-sm text-white/70">
                            <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4" />
                              <span>{mic.day} at {mic.startTime}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <MapPin className="h-4 w-4" />
                              <span>{mic.venueName}, {mic.neighborhood}</span>
                            </div>
                            <div className="flex justify-between items-center pt-2">
                              <span className="text-green-600 font-medium">{mic.cost}</span>
                              <span className="text-orange-600 font-medium">
                                {mic.stageTime.replace(/\s*(minutes?|mins?)\s*/gi, '').trim()}
                              </span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* Saved Mics Tab */}
            <TabsContent value="saved" className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-white">Your Saved Open Mics</h2>
                <p className="text-sm text-white/60">
                  {savedOpenMics.length} saved mic{savedOpenMics.length !== 1 ? 's' : ''}
                </p>
              </div>

              {savedMicsLoading || openMicsLoading ? (
                <Card className={profileSurfaceClass}>
                  <CardContent className="flex items-center justify-center p-8">
                    <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-orange-500" />
                  </CardContent>
                </Card>
              ) : savedOpenMics.length === 0 ? (
                <Card className={profileSurfaceClass}>
                  <CardContent className="p-8 text-center">
                    <Bookmark className="h-12 w-12 text-white/40 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-white mb-2">No saved mics yet</h3>
                    <p className="text-white/60 mb-4">Bookmark mics from the Open Mics page to see them here.</p>
                    <Button onClick={() => navigate('/open-mics')} className="bg-orange-500 hover:bg-orange-600">
                      Browse Open Mics
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div>
                  <OpenMicsDetailedList
                    mics={savedOpenMics}
                    visibleCount={savedVisibleCount}
                    setVisibleCount={setSavedVisibleCount}
                    showSponsor={false}
                  />
                </div>
              )}
            </TabsContent>

            {/* Playlists Tab */}
            <TabsContent value="playlists" className="mt-4">
              <PlaylistsTab />
            </TabsContent>

            {/* My Signups Tab */}
            <TabsContent value="signups">
              <h2 className="text-xl font-bold text-white">Your Signups</h2>
              <SignupsTabContent userId={user.id} />
            </TabsContent>

            {/* Tickets you hold, from /MalevAndFriends. */}
            <TabsContent value="shows">
              <h2 className="text-xl font-bold text-white">My tickets</h2>
              <ShowHistoryList />
            </TabsContent>
          </Tabs>
        </div>

        {selectedMic && (
          <MicDetailModal
            mic={selectedMic}
            onClose={() => setSelectedMic(null)}
          />
        )}
      </div>
    </>
  );
};

function SignupsTabContent({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: signups, isLoading } = useUserSignups(userId);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const handleCancelSignup = async (signupId: string) => {
    setCancellingId(signupId);
    try {
      await cancelSignup(signupId);
      toast({ title: 'Signup cancelled' });
      queryClient.invalidateQueries({ queryKey: ['userSignups'] });
    } catch (error: unknown) {
      const description = error instanceof Error ? error.message : 'Unable to cancel signup.';
      toast({ title: 'Error', description, variant: 'destructive' });
    } finally {
      setCancellingId(null);
    }
  };

  if (isLoading) {
    return (
      <Card className={profileSurfaceClass}>
        <CardContent className="p-8 text-center">
          <p className="text-white/70">Loading signups...</p>
        </CardContent>
      </Card>
    );
  }

  const upcomingSignups = signups?.filter(s => s.event && new Date(s.event.event_date) >= new Date()) || [];
  const pastSignups = signups?.filter(s => s.event && new Date(s.event.event_date) < new Date()) || [];

  if (!signups || signups.length === 0) {
    return (
      <Card className={profileSurfaceClass}>
        <CardContent className="p-8 text-center">
          <Calendar className="h-12 w-12 text-white/40 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-white mb-2">No signups yet</h3>
          <p className="text-white/60 mb-4">Sign up for open mics to see them here</p>
          <Button onClick={() => navigate('/mic-signup')} className="bg-orange-500 hover:bg-orange-600">
            Browse Signup Events
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Signed Up Mics</p>
              <p className="text-2xl font-bold text-gray-900">{signups.length}</p>
            </div>
            <Badge variant="secondary">{upcomingSignups.length} upcoming</Badge>
            <Badge variant="outline">{pastSignups.length} past</Badge>
          </div>
        </CardContent>
      </Card>

      {upcomingSignups.length > 0 && (
        <div>
          <h2 className="text-xl font-bold text-white mb-4">Upcoming Signups</h2>
          <div className="space-y-3">
            {upcomingSignups.map(signup => (
              <Card key={signup.id} className={profileSurfaceClass}>
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="font-semibold">{signup.event?.mic?.open_mic || 'Unknown Mic'}</h3>
                    <p className="text-sm text-white/60">
                      {signup.event?.mic?.venue_name} • {signup.event?.mic?.borough}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <Calendar className="h-4 w-4 text-white/60" />
                      <span className="text-sm">
                        {signup.event?.event_date ? new Date(signup.event.event_date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) : 'Unknown date'}
                      </span>
                      {signup.event?.event_time && (
                        <span className="text-sm text-white/60">at {signup.event.event_time}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={signup.status === 'confirmed' ? 'default' : 'secondary'}>
                      {signup.status === 'confirmed' ? 'Confirmed' : signup.status}
                    </Badge>
                    {signup.signup_order && (
                      <span className="text-sm font-medium">#{signup.signup_order}</span>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCancelSignup(signup.id)}
                      disabled={cancellingId === signup.id}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {pastSignups.length > 0 && (
        <div>
          <h2 className="text-xl font-bold text-white mb-4">Past Signups</h2>
          <div className="space-y-3">
            {pastSignups.slice(0, 10).map(signup => (
              <Card key={signup.id} className={`${profileSurfaceClass} opacity-70`}>
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">{signup.event?.mic?.open_mic || 'Unknown Mic'}</h3>
                    <p className="text-sm text-white/60">
                      {signup.event?.mic?.venue_name} • {signup.event?.event_date ? new Date(signup.event.event_date).toLocaleDateString() : 'Unknown date'}
                    </p>
                  </div>
                  <Badge variant="outline">{signup.status}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default Profile;
