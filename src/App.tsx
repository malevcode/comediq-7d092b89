import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { AnalyticsProvider } from "@/components/AnalyticsProvider";
import { HelmetProvider } from 'react-helmet-async';
import { ThemeProvider } from "next-themes";
import { usePointsSync } from '@/hooks/usePoints';
import { lazy, Suspense, useEffect } from "react";
const Index = lazy(() => import("./pages/Index"));
const OpenMics = lazy(() => import("./pages/OpenMics"));
const TrackSets = lazy(() => import("./pages/TrackSets"));
const Shows = lazy(() => import("./pages/Shows"));
const Perform = lazy(() => import("./pages/Perform"));
const Laugh = lazy(() => import("./pages/Laugh"));
import { LaughTabProvider } from "@/contexts/LaughTabContext";
const Auth = lazy(() => import("./pages/Auth"));
const Profile = lazy(() => import("./pages/Profile"));
const NotFound = lazy(() => import("./pages/NotFound"));
import { logVisitOncePerDay } from "@/utils/visitorLog";
import BottomNavigation from "./components/BottomNavigation";
import PageHeader from "./components/PageHeader";
import ScrollToTop from "./components/ScrollToTop";
const AddMic = lazy(() => import("./pages/AddMic"));
const ListingV2 = lazy(() => import("./pages/ListingV2"));
// v3 redesign (docs/design/storytime-redesign-v3). Lazy so the main bundle
// does not carry these screens for visitors who never open /v3.
// Malev & Friends reservations (2026-12-03) and the admin list behind them.
const MalevAndFriends = lazy(() => import("./pages/MalevAndFriends"));
const NYE = lazy(() => import("./pages/NYE"));
const Playbill = lazy(() => import("./pages/Playbill"));
const MyTicket = lazy(() => import("./pages/MyTicket"));
const ShowPage = lazy(() => import('./pages/ShowPage'));
const ShowTN = lazy(() => import("./pages/ShowTN"));
const MicRoutes = lazy(() => import("./pages/MicRoutes"));
const AdminReservations = lazy(() => import("./pages/AdminReservations"));
const TicketClaim = lazy(() => import("./pages/TicketClaim"));
const V3ManageShow = lazy(() => import("./pages/v3/manage/V3ManageShow"));
// The app's profile, ported. The old tabbed page stays at /classic/profile.
const V3ProfileNew = lazy(() => import("./pages/v3/V3ProfileNew"));
// Host onboarding and the growth screens (2026-12-09).
const HostStart = lazy(() => import("./pages/host/HostStart"));
const HostPoster = lazy(() => import("./pages/host/HostPoster"));
const AdminHosts = lazy(() => import("./pages/admin/AdminHosts"));
const AdminGrowth = lazy(() => import("./pages/admin/AdminGrowth"));
const AdminMapPlacements = lazy(() => import("./pages/admin/AdminMapPlacements"));
// The host contact directory, and the form a host fills in from a DM link.
const AdminHostData = lazy(() => import("./pages/admin/AdminHostData"));
const AdminTickets = lazy(() => import("./pages/admin/AdminTickets"));
const ConfirmHosts = lazy(() => import("./pages/confirm/ConfirmHosts"));
const HostAnswer = lazy(() => import("./pages/confirm/HostAnswer"));
const HostConfirmHome = lazy(() => import("./pages/confirm/HostConfirmHome"));
const HostConfirm = lazy(() => import("./pages/host/HostConfirm"));
const V3Layout = lazy(() => import("./pages/v3/V3Layout"));
const V3Home = lazy(() => import("./pages/v3/V3Home"));
const V3Map = lazy(() => import("./pages/v3/V3Map"));
const V3MicDetail = lazy(() => import("./pages/v3/V3MicDetail"));
const V3Sets = lazy(() => import("./pages/v3/V3Sets"));
const V3SetReview = lazy(() => import("./pages/v3/V3SetReview"));
const V3Profile = lazy(() => import("./pages/v3/V3Profile"));
const V3AddListing = lazy(() => import("./pages/v3/listing/V3AddListing"));
const ClaimMics = lazy(() => import("./pages/ClaimMics"));
// New site (2026-12-29), built on the Kringle template layout. Lives under
// /new so the live pages stay exactly as they are. See documentation.md.
const NewHome = lazy(() => import("./pages/new/NewHome"));
const NewWork = lazy(() => import("./pages/new/NewWork"));
const NewMic = lazy(() => import("./pages/new/NewMic"));
const NewServices = lazy(() => import("./pages/new/NewServices"));
const NewAbout = lazy(() => import("./pages/new/NewAbout"));
const NewContact = lazy(() => import("./pages/new/NewContact"));
const NewBeta = lazy(() => import("./pages/new/NewBeta"));
const NewNotFound = lazy(() => import("./pages/new/NewNotFound"));
const HistoricalMics = lazy(() => import("./pages/HistoricalMics"));
const MicChanges = lazy(() => import("./pages/MicChanges"));
const V3ManageHome = lazy(() => import("./pages/v3/manage/V3ManageHome"));
const V3ManageListing = lazy(() => import("./pages/v3/manage/V3ManageListing"));
const Listing = lazy(() => import("./pages/Listing"));
// Event-page style mic listing, preview only (2026-12-30).
const Fancy = lazy(() => import("./pages/Fancy"));
const Search = lazy(() => import("./pages/Search"));
import SiteFooter from "./components/SiteFooter";
import SubscriptionSuccessBanner from "./components/SubscriptionSuccessBanner";
import OfflineBanner from "./components/OfflineBanner";
const ProgressTrackerPage = lazy(() => import("./pages/ProgressTracker"));
import { TabProvider } from "@/contexts/TabContext";
const AdminInterface = lazy(() => import("./pages/AdminInterface"));
const Playlists = lazy(() => import("./pages/Playlists"));
const PlaylistDetail = lazy(() => import("./pages/PlaylistDetail"));
const MicDetailPage = lazy(() => import("./pages/MicDetailPage"));
const VenuePage = lazy(() => import("./pages/VenuePage"));
import { useParams } from "react-router-dom";

const ToOpenMicsFilter = ({ param }: { param: string }) => {
  const params = useParams();
  return <Navigate to={`/open-mics/${(params[param] || "").toLowerCase()}`} replace />;
};
const MicsByNeighborhood = lazy(() => import("./pages/MicsByNeighborhood"));
const FreeMics = lazy(() => import("./pages/FreeMics"));
const BeginnerMics = lazy(() => import("./pages/BeginnerMics"));
const HostDashboard = lazy(() => import("./pages/HostDashboard"));
const MicSignup = lazy(() => import("./pages/MicSignup"));
const MicSlotSignup = lazy(() => import("./pages/MicSlotSignup"));
const GrowthOpportunities = lazy(() => import("./pages/GrowthOpportunities"));
import { Navigate } from "react-router-dom";
const AdvertiseWithUs = lazy(() => import("./pages/AdvertiseWithUs"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const Support = lazy(() => import("./pages/Support"));
const Terms = lazy(() => import("./pages/Terms"));
const AddShow = lazy(() => import("./pages/AddShow"));
const ListYourShow = lazy(() => import("./pages/ListYourShow"));
const SavedMics = lazy(() => import("./pages/SavedMics"));
const DevView = lazy(() => import("./pages/DevView"));
const LikedMics = lazy(() => import("./pages/LikedMics"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const Slots = lazy(() => import("./pages/Slots"));
const ShowsMap = lazy(() => import("./pages/ShowsMap"));
import ComedianOnboardingDialog from "@/components/ComedianOnboardingDialog";
const Strip = lazy(() => import("./pages/Strip"));
import CanonicalTag from "@/components/CanonicalTag";
const SetBuildPrivacy = lazy(() => import("./pages/SetBuildPrivacy"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const Media = lazy(() => import("./pages/Media"));


const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes - data is fresh for 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes - keep unused data in cache for 10 minutes
      refetchOnWindowFocus: false, // Don't refetch when window regains focus
      refetchOnReconnect: true, // Only refetch when reconnecting to network
      retry: 1,
      retryDelay: 1000,
    },
  },
});

function PointsSyncWrapper({ children }: { children: React.ReactNode }) {
  usePointsSync();
  return <>{children}</>;
}

function isMicSignupPath(pathname: string) {
  return (
    pathname === '/mic-signup' ||
    /^\/mic\/[^/]+\/signup\/?$/.test(pathname) ||
    /^\/mic-slots\/[^/]+\/?$/.test(pathname)
  );
}

// Unlinked utility pages that must read as plain text with no site chrome.
const HIDDEN_PLAIN_PAGES = ["/setbuild-privacy"];

/**
 * Every pre-v3 page, mounted under /classic/... so nothing became
 * unreachable when v3 took over the site's own addresses.
 *
 * /classic            the old home
 * /classic/perform    the old Perform tab
 * /classic/open-mics  the old list-and-map screen
 * /classic/profile    the old profile
 * ...and so on, one entry per page.
 *
 * These are deliberately the same elements the top-level routes use, not
 * copies, so a page cannot behave differently depending on which address it
 * was reached through. Paths are relative, so the parent <Route path="/classic">
 * supplies the prefix; "" is the index.
 */
const CLASSIC_ROUTES: Array<{ path: string; element: JSX.Element }> = [
  { path: "", element: <Index /> },
  { path: "perform", element: <TabProvider><Perform /></TabProvider> },
  { path: "laugh", element: <LaughTabProvider><Laugh /></LaughTabProvider> },
  { path: "open-mics", element: <OpenMics /> },
  { path: "open-mics/:filter", element: <OpenMics /> },
  { path: "track-sets", element: <ProgressTrackerPage /> },
  { path: "shows", element: <TabProvider><Shows /></TabProvider> },
  { path: "shows/map", element: <ShowsMap /> },
  { path: "auth", element: <Auth /> },
  { path: "auth/sign-in", element: <Auth /> },
  { path: "auth/create", element: <Auth /> },
  { path: "profile", element: <Profile /> },
  { path: "admintest", element: <AdminInterface /> },
  { path: "playlists", element: <Playlists /> },
  { path: "playlists/:playlistId", element: <PlaylistDetail /> },
  { path: "mics/:venueSlug", element: <MicDetailPage /> },
  { path: "mic/:slug", element: <MicDetailPage /> },
  { path: "mic/:slug/signup", element: <MicSignup /> },
  { path: "mic-slots/:hostSlug", element: <MicSlotSignup /> },
  { path: "venue/:slug", element: <VenuePage /> },
  { path: "boroughs/:borough", element: <ToOpenMicsFilter param="borough" /> },
  { path: "neighborhoods/:neighborhood", element: <MicsByNeighborhood /> },
  { path: "days/:day", element: <ToOpenMicsFilter param="day" /> },
  { path: "free-mics", element: <FreeMics /> },
  { path: "beginner-friendly", element: <BeginnerMics /> },
  { path: "host-dashboard", element: <HostDashboard /> },
  { path: "growth", element: <GrowthOpportunities /> },
  { path: "advertise", element: <AdvertiseWithUs /> },
  { path: "privacy", element: <PrivacyPolicy /> },
  { path: "blog", element: <Blog /> },
  { path: "blog/:slug", element: <BlogPost /> },
  { path: "support", element: <Support /> },
  { path: "terms", element: <Terms /> },
  { path: "setbuild-privacy", element: <SetBuildPrivacy /> },
  // The three pages v3 replaced. Reachable here in full, unredirected.
  { path: "add-mic", element: <AddMic /> },
  { path: "add-show", element: <AddShow /> },
  { path: "listing", element: <Listing /> },
  { path: "listing-v2", element: <ListingV2 /> },
  { path: "list-your-show", element: <ListYourShow /> },
  { path: "search", element: <Search /> },
  { path: "saved", element: <SavedMics /> },
  { path: "liked", element: <LikedMics /> },
  { path: "leaderboard", element: <Leaderboard /> },
  { path: "top-mics", element: <Leaderboard /> },
  { path: "dev-view", element: <TabProvider><DevView /></TabProvider> },
  { path: "slots", element: <Slots /> },
  { path: "strip", element: <Strip /> },
];

/**
 * Addresses the v3 screens serve, now that v3 is the default site.
 *
 * v3 brings its own navigation (V3TabBar) and no footer, so the site's pill
 * nav and SiteFooter are hidden on these and shown everywhere else - which
 * includes the whole of /classic, where the old chrome still belongs.
 *
 * Kept as one list so the routes and the chrome cannot drift apart.
 */
const V3_EXACT_PATHS = new Set([
  '/manage',
  '/sets',
]);

function isV3Path(pathname: string) {
  const path = pathname !== '/' && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (V3_EXACT_PATHS.has(path)) return true;
  // The /v3/... aliases, plus the two v3 sections with their own sub-pages.
  return (
    path === '/v3' ||
    path.startsWith('/v3/') ||
    path.startsWith('/manage/') ||
    path.startsWith('/sets/')
  );
}

/** The new site under /new brings its own nav and curtain footer. */
const isNewSitePath = (pathname: string) =>
  pathname === "/" || pathname === "/beta" || pathname === "/new" || pathname.startsWith("/new/");

/**
 * Pages that never had a top bar get the glass bar here (Dec 30, 2026), plus
 * a spacer so their content starts below it. Pages that render <PageHeader />
 * themselves are not listed, so nothing shows twice.
 */
const BARE_PAGE_PREFIXES = ["/profile", "/free-mics", "/beginner-friendly", "/neighborhoods/", "/historical-mics", "/cancelled", "/showtn", "/nye", "/playbill", "/myticket"];
function GlassHeaderForBarePages() {
  const { pathname } = useLocation();
  const path = pathname.toLowerCase();
  if (!BARE_PAGE_PREFIXES.some((p) => path === p || (p.endsWith("/") ? path.startsWith(p) : path.startsWith(p + "/") || path === p))) return null;
  return (
    <>
      <PageHeader />
      <div aria-hidden="true" style={{ height: "var(--nav-height, 76px)" }} />
    </>
  );
}

/** /fancy and /myticket are full-screen pages with no site chrome. */
const isFancyPath = (pathname: string) => /^\/(fancy|myticket)(\/|$)/i.test(pathname);

function BottomNavigationWrapper() {
  const location = useLocation();
  if (isFancyPath(location.pathname)) return null;
  if (isV3Path(location.pathname)) return null;
  // The glassy pages keep the app-style bottom bar on phones only; the glass top bar covers computers.
  if (isNewSitePath(location.pathname)) return <div className="cq-nav-phone-only"><BottomNavigation /></div>;
  // Open mics on a computer has the top bar, so the phone menu would only cover it.
  if (location.pathname.startsWith("/open-mics")) return <div className="cq-nav-phone-only"><BottomNavigation /></div>;
  return <BottomNavigation />;
}

function SiteFooterWrapper() {
  const location = useLocation();

  if (isV3Path(location.pathname)) return null;
  if (isNewSitePath(location.pathname)) return null; // the new site has its own nav and footer
  if (isFancyPath(location.pathname)) return null;
  if (isMicSignupPath(location.pathname)) return null;
  if (HIDDEN_PLAIN_PAGES.includes(location.pathname)) return null;
  // The NYE ticket page is a single-purpose landing page: no footer links.
  if (/^\/(nye|showtn)\/?$/i.test(location.pathname)) return null;
  // A host's confirm link fits one phone screen, so nothing sits under it.
  if (location.pathname.startsWith("/confirm/")) return null;

  return (
    <div className="relative z-[1]">
      <SiteFooter />
    </div>
  );
}


/** Counts this browser once a day. See src/utils/visitorLog.ts. */
function VisitorCounter() {
  useEffect(() => {
    void logVisitOncePerDay();
  }, []);
  return null;
}

function KeyboardViewportOffset() {
  useEffect(() => {
    const root = document.documentElement;
    const keyboardTargetSelector = 'input, textarea, select, [contenteditable="true"]';

    const updateKeyboardState = () => {
      const activeElement = document.activeElement;
      const isEditing =
        activeElement instanceof HTMLElement &&
        activeElement.matches(keyboardTargetSelector);
      const isMobileLike =
        window.matchMedia('(max-width: 768px)').matches ||
        window.matchMedia('(pointer: coarse)').matches;

      root.classList.toggle('keyboard-open', isEditing && isMobileLike);
    };

    const handleFocusOut = () => window.setTimeout(updateKeyboardState, 120);

    updateKeyboardState();
    window.visualViewport?.addEventListener('resize', updateKeyboardState);
    window.visualViewport?.addEventListener('scroll', updateKeyboardState);
    window.addEventListener('focusin', updateKeyboardState);
    window.addEventListener('focusout', handleFocusOut);

    return () => {
      window.visualViewport?.removeEventListener('resize', updateKeyboardState);
      window.visualViewport?.removeEventListener('scroll', updateKeyboardState);
      window.removeEventListener('focusin', updateKeyboardState);
      window.removeEventListener('focusout', handleFocusOut);
      root.classList.remove('keyboard-open');
    };
  }, []);

  return null;
}

function AppShell() {
  const { subscriptionPlan } = useAuth();
  const isSubscriber = subscriptionPlan !== 'free';

  return (
    <BrowserRouter>
      <AnalyticsProvider>
        <KeyboardViewportOffset />
        <VisitorCounter />
        <div className="pointer-events-none fixed inset-0 z-0 bg-[#f5f2eb] transition-colors duration-500 dark:bg-[#07111f]" />
        <div className="pointer-events-none fixed inset-0 z-0 bg-white/5 dark:bg-black/40" />
        <ScrollToTop />
        <OfflineBanner />
        <SubscriptionSuccessBanner />
        <ComedianOnboardingDialog />
        <div className={isSubscriber ? "subscriber-layout relative z-10 pb-0" : "non-subscriber-layout relative z-10 pb-0"}>
          <CanonicalTag />
          <GlassHeaderForBarePages />
          <Suspense fallback={null}>
          <Routes>
            {/* ----------------------------------------------------------------
                v3 is the default site (2026-11-23).
 
                The v3 screens are rendered AT the site's own addresses rather
                than redirecting to /v3/..., so / and /open-mics keep the URLs
                they are indexed under - /open-mics is the single most visited
                page on the site. The /v3/... paths below stay as working
                aliases so links already shared keep resolving.
 
                /add-mic, /add-show and /listing do redirect, because those are
                action pages rather than content, and because the ask named
                /v3/listing as the destination.
 
                Every pre-v3 page is still reachable under /classic/... See
                CLASSIC_ROUTES. Nothing was deleted.
               ---------------------------------------------------------------- */}
            {/* 2026-11-24: /, /perform and /profile are back on the classic
                pages so the website looks the way regulars know it. Perform
                opens on the list; its Map toggle shows the new map. The v3
                versions stay at /v3, /v3/map and /v3/profile. */}
            {/* Dec 30, 2026: the glassy home is the front page; the old one is kept at /home-classic. */}
            <Route path="/" element={<NewHome />} />
            <Route path="/home-classic" element={<Index />} />
            <Route path="/new" element={<NewHome />} />
            <Route path="/fancy" element={<Fancy />} />
            <Route path="/fancy/:slug" element={<Fancy />} />
            <Route path="/new/work" element={<NewWork />} />
            <Route path="/new/work/:slug" element={<NewMic />} />
            <Route path="/new/services" element={<NewServices />} />
            <Route path="/new/about" element={<NewAbout />} />
            <Route path="/new/contact" element={<NewContact />} />
            <Route path="/new/beta" element={<NewBeta />} />
            <Route path="/beta" element={<NewBeta />} />
            <Route path="/new/*" element={<NewNotFound />} />
            <Route path="/perform" element={<TabProvider><Perform /></TabProvider>} />
            <Route path="/profile" element={<V3ProfileNew />} />
            <Route element={<V3Layout />}>
              <Route path="/manage" element={<V3ManageHome />} />
              {/* More specific than /manage/:listingId, which React Router
                  ranks ahead of it regardless of order. */}
              <Route path="/manage/show/:id" element={<V3ManageShow />} />
              <Route path="/manage/:listingId" element={<V3ManageListing />} />
              <Route path="/sets" element={<V3Sets />} />
              <Route path="/sets/:setId" element={<V3SetReview />} />
            </Route>

            {/* The /v3/... aliases. */}
            <Route path="/v3" element={<V3Layout />}>
              <Route index element={<V3Home />} />
              <Route path="map" element={<V3Map />} />
              <Route path="mic/:micId" element={<V3MicDetail />} />
              <Route path="sets" element={<V3Sets />} />
              <Route path="sets/:setId" element={<V3SetReview />} />
              <Route path="profile" element={<V3ProfileNew />} />
              <Route path="listing" element={<V3AddListing />} />
              <Route path="manage" element={<V3ManageHome />} />
              <Route path="manage/:listingId" element={<V3ManageListing />} />
            </Route>

            {/* The three action pages that redirect. /add-show carries
                ?kind=show so it opens the show form rather than the chooser. */}
            <Route path="/add-mic" element={<Navigate to="/v3/listing" replace />} />
            <Route path="/add-show" element={<Navigate to="/v3/listing?kind=show" replace />} />
            <Route path="/listing" element={<Navigate to="/v3/listing" replace />} />
            <Route path="/listing-v2" element={<Navigate to="/v3/listing" replace />} />

            {/* ----------------------------------------------------------------
                Everything v3 did not take over, at its original address.
               ---------------------------------------------------------------- */}
            {/* /open-mics is the list screen again (2026-11-24): it owns the
                list/map toggle, and the list is what someone looking for a
                room tonight wants first. The v3 map is one tap away through
                that toggle, and also at /perform.
 
                The 13 filtered lists under /open-mics/... are indexed SEO
                pages (Brooklyn, Thursday, and so on), and have always been on
                this screen. */}
            <Route path="/open-mics" element={<OpenMics />} />
            <Route path="/open-mics/:filter" element={<OpenMics />} />
            <Route path="/laugh" element={<LaughTabProvider><Laugh /></LaughTabProvider>} />
            <Route path="/track-sets" element={<ProgressTrackerPage />} />
            <Route path="/shows" element={<TabProvider><Shows /></TabProvider>} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/auth/sign-in" element={<Auth />} />
            <Route path="/auth/create" element={<Auth />} />
            <Route path="/admintest" element={<AdminInterface />} />
            {/* Reserve a free spot at Malev & Friends. React Router matches a
                path without case sensitivity, so /malevandfriends and any other
                casing land on this same route; the page then redirects to the
                one spelling. */}
            <Route path="/MalevAndFriends" element={<MalevAndFriends />} />
            <Route path="/storytime" element={<MalevAndFriends />} />
            {/* New Year's Eve show. The flyer points at Comediq.com/NYE. */}
            <Route path="/NYE" element={<NYE />} />
            <Route path="/playbill" element={<Playbill />} />
            <Route path="/myticket" element={<MyTicket />} />
            <Route path="/s/:slug" element={<ShowPage />} />
            {/* ShowTN / LaughPass: a copy of showtn.com on comediq.com. */}
            <Route path="/showtn" element={<ShowTN />} />
            <Route path="/routes" element={<MicRoutes />} />
            <Route path="/admin/reservations" element={<AdminReservations />} />
            {/* What the QR on a ticket opens. */}
            <Route path="/t/:code" element={<TicketClaim />} />
            <Route path="/host/start" element={<HostStart />} />
            <Route path="/host/poster/:micSlug" element={<HostPoster />} />
            <Route path="/admin/hosts" element={<AdminHosts />} />
            <Route path="/admin/growth" element={<AdminGrowth />} />
            <Route path="/admin/map-placements" element={<AdminMapPlacements />} />
            <Route path="/admin/host-data" element={<AdminHostData />} />
            <Route path="/admin/tickets" element={<AdminTickets />} />
            <Route path="/admin/tickets/money" element={<Navigate to="/admin/tickets" replace />} />
            {/* Anyone signed in can message a host and log the answer. */}
            <Route path="/adminconfirm" element={<ConfirmHosts />} />
            {/* The link in a host's DM. No sign-in: the code is the key. */}
            <Route path="/confirm/:code" element={<HostAnswer />} />
            {/* The same page without a code: a host looks up their mic. */}
            <Route path="/confirm" element={<HostConfirmHome />} />
            {/* No sign-in: the token is the key. */}
            <Route path="/host/confirm/:token" element={<HostConfirm />} />
            <Route path="/playlists" element={<Playlists />} />
            <Route path="/playlists/:playlistId" element={<PlaylistDetail />} />
            <Route path="/home" element={<Navigate to="/" replace />} />
            {/* Existing mic and venue links, untouched. */}
            <Route path="/mics/:venueSlug" element={<MicDetailPage />} />
            <Route path="/mic/:slug" element={<MicDetailPage />} />
            <Route path="/venue/:slug" element={<VenuePage />} />
            <Route path="/boroughs/:borough" element={<ToOpenMicsFilter param="borough" />} />
            <Route path="/neighborhoods/:neighborhood" element={<MicsByNeighborhood />} />
            <Route path="/days/:day" element={<ToOpenMicsFilter param="day" />} />
            <Route path="/free-mics" element={<FreeMics />} />
            <Route path="/beginner-friendly" element={<BeginnerMics />} />
            <Route path="/host-dashboard" element={<HostDashboard />} />
            {/* Claim mics you host. Reachable from a mic page, a map venue
                card, and the Claim your mics button on Manage. */}
            <Route path="/claim-mics" element={<ClaimMics />} />
            {/* Every venue Comediq has ever tracked. */}
            <Route path="/historical-mics" element={<HistoricalMics />} />
            <Route path="/cancelled" element={<MicChanges />} />
            <Route path="/mic/:slug/signup" element={<MicSignup />} />
            <Route path="/mic-slots/:hostSlug" element={<MicSlotSignup />} />
            <Route path="/growth" element={<GrowthOpportunities />} />
            <Route path="/job-board" element={<Navigate to="/growth" replace />} />
            <Route path="/job-board/create" element={<Navigate to="/growth" replace />} />
            <Route path="/advertise" element={<AdvertiseWithUs />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            <Route path="/support" element={<Support />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/setbuild-privacy" element={<SetBuildPrivacy />} />
            <Route path="/list-your-show" element={<ListYourShow />} />
            <Route path="/search" element={<Search />} />
            <Route path="/shows/map" element={<ShowsMap />} />
            <Route path="/saved" element={<SavedMics />} />
            <Route path="/liked" element={<LikedMics />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/top-mics" element={<Leaderboard />} />
            <Route path="/dev-view" element={<TabProvider><DevView /></TabProvider>} />
            <Route path="/slots" element={<Slots />} />
            <Route path="/strip" element={<Strip />} />

            {/* ----------------------------------------------------------------
                Every pre-v3 page, kept reachable under /classic/...
                e.g. /classic/perform, /classic/open-mics, /classic/profile.
               ---------------------------------------------------------------- */}
            <Route path="/classic">
              {CLASSIC_ROUTES.map(({ path, element }) =>
                path === "" ? (
                  <Route key="index" index element={element} />
                ) : (
                  <Route key={path} path={path} element={element} />
                ),
              )}
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </div>
        <SiteFooterWrapper />
        <BottomNavigationWrapper />
      </AnalyticsProvider>
    </BrowserRouter>
  );
}

// /media skips the whole app shell so no banner, popup or nav covers the
// embedded Comediq Media page. Link to it with a plain <a href>, not <Link>.
const isMediaPage = () => window.location.pathname.replace(/\/+$/, "") === "/media";

const App = () => isMediaPage() ? <Media /> : (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <PointsSyncWrapper>
        <HelmetProvider>
          <TooltipProvider>
            <ThemeProvider attribute="class" defaultTheme="dark" forcedTheme="dark" enableSystem={false}>
              <Toaster />
              <Sonner />
              <AppShell />
            </ThemeProvider>
          </TooltipProvider>
        </HelmetProvider>
      </PointsSyncWrapper>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
