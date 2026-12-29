import { useState, useMemo, useEffect, useRef } from "react";
import SkyBackdrop from "@/components/mic/SkyBackdrop";
import { comediqSignupFirst } from "@/utils/venues";
import { confirmedFirst } from "@/utils/micConfirmation";
import { Search, HelpCircle, LogIn, Plus, Map, List, ChevronDown } from "lucide-react";
import SEO from "@/components/SEO";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OpenMic, MicFrequency, FREQUENCY_LABELS, VARIETY_TAG } from "@/types/openMic";
import { parseStartTimeToMinutes } from '@/utils/micCheckin';
import { useOpenMics } from "@/hooks/useOpenMics";
import { useAddMic } from "@/hooks/useAddMic";
import { isListedDate, parseBiweeklyAnchor, parseDateList, runsOnBiweeklyDate } from "@/utils/micOccurrences";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { useUserLikedMics } from "@/hooks/useMicRatings";
import { useNavigate, useSearchParams, Link, useParams, Navigate, useLocation } from "react-router-dom";
import { PAGE_SIZE, resolveFilter, listingMeta, filterMics, summaryText, itemListSchema, breadcrumbSchema as seoBreadcrumb, graph, slugify as seoSlugify, ORIGIN } from "@/lib/seoShared";
import NotFound from "./NotFound";
import OpenMicsDetailedList from "@/components/OpenMicsDetailedList";
import { useMicListTheme } from "@/hooks/useMicListTheme";
import { useMicListCity, readMicListCity } from "@/hooks/useMicListCity";
import "@/components/mic/micListTheme.css";
import { canonicalNeighborhood } from "@/utils/micFormat";
import { MicRequestFormData } from "@/components/host/AddMicRequestForm";
import { EditableMicCard } from "@/components/EditableMicCard";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import MicFilters, { MicFilters as MicFiltersType } from "@/components/MicFilters";
import PageHeader from "@/components/PageHeader";
import HamburgerMenu from "@/components/HamburgerMenu";
import OpenMicsLoadingScreen from "@/components/OpenMicsLoadingScreen";
import { OpenMicsMapRefactored } from "@/components/map";
import MapSplitView from "@/components/map/MapSplitView";
import { useIsDesktop } from "@/hooks/useIsDesktop";
import MicDetailModal from "@/components/MicDetailModal";
import { DiscoverySheet } from "@/components/discovery/DiscoverySheet";
import { DiscoveryFeed } from "@/components/discovery/DiscoveryFeed";




interface OpenMicsProps {
  embedded?: boolean;
}

/** Where the list/map choice is remembered. */
const VIEW_MODE_KEY = "comediq.openMics.viewMode";

type ViewMode = "list" | "map";

/**
 * The visitor's last list/map choice, defaulting to the list.
 *
 * Anything unexpected in storage means list: a first visit, a cleared
 * browser, or private mode where reading localStorage throws outright.
 */
function readSavedViewMode(): ViewMode {
  try {
    return localStorage.getItem(VIEW_MODE_KEY) === "map" ? "map" : "list";
  } catch {
    return "list";
  }
}

function saveViewMode(mode: ViewMode) {
  try {
    localStorage.setItem(VIEW_MODE_KEY, mode);
  } catch {
    // Private mode and full storage both throw. Remembering the choice is a
    // convenience, so losing it must never break the page.
  }
}

const OpenMics = ({ embedded = false }: OpenMicsProps) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMic, setSelectedMic] = useState<OpenMic | null>(null);
  const location = useLocation();
  // The Create a listing page sends people here with the NEW tab open.
  const [activeTab, setActiveTab] = useState<string>(() => (location.state as { tab?: string } | null)?.tab ?? "next");
  const [showKey, setShowKey] = useState(false);
  const { filter: filterParam } = useParams<{ filter?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const pageParam = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const [visibleCount, setVisibleCount] = useState(pageParam * PAGE_SIZE);
  const [showInlineCard, setShowInlineCard] = useState(false);
  // The toggle swaps the whole page over to the map-first view rather than
  // expanding a panel inside the list.
  // The list is the default view, and the last choice is remembered so a
  // visitor who prefers the map is not sent back to the list every time.
  // First visit, or unreadable storage, means list.
  const [viewMode, setViewMode] = useState<'list' | 'map'>(() => readSavedViewMode());
  const [mapOpened, setMapOpened] = useState(viewMode === 'map');
  useEffect(() => {
    if (viewMode === 'map') setMapOpened(true);
  }, [viewMode]);
  // Desktop (>= 1024px) gets the split view; phone and tablet keep the
  // full-bleed map. See docs/design/storytime-redesign/WEB_AND_HOST_PLAN.md.
  const isDesktop = useIsDesktop();
  const [selectedMicId, setSelectedMicId] = useState<string | null>(null);
  const [sheetExpanded, setSheetExpanded] = useState(false);

  const { data: openMics = [], isPending: isLoading, error } = useOpenMics();
  const queryClient = useQueryClient();
  const { user, signOut } = useAuth();
  const { data: likedMics = [] } = useUserLikedMics();
  const navigate = useNavigate();
  const hasScrolled = useRef(false);

  // The bottom nav's Map tab links ?view=map, its Search button ?view=list&search=<time>
  // (2026-12-29, nav matches the app). Apply them, remember the view, then tidy the URL.
  const searchInputRef = useRef<HTMLInputElement>(null);
  const viewParamNow = searchParams.get('view');
  const searchParamNow = searchParams.get('search');
  useEffect(() => {
    if (viewParamNow === 'map' || viewParamNow === 'list') {
      setViewMode(viewParamNow);
      saveViewMode(viewParamNow);
    }
    if (searchParamNow) {
      window.setTimeout(() => {
        const el = searchInputRef.current;
        if (!el) return;
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        el.focus({ preventScroll: true });
      }, 60);
      const next = new URLSearchParams(searchParams);
      next.delete('search');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewParamNow, searchParamNow]);

  // Auto-open inline add card when ?addMic=true is in URL (from marquee banner link)
  useEffect(() => {
    if (searchParams.get('addMic') === 'true') {
      setShowInlineCard(true);
      setActiveTab('next');
      searchParams.delete('addMic');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Expand the bottom sheet whenever the inline add-mic form opens so it's visible
  useEffect(() => {
    if (showInlineCard) setSheetExpanded(true);
  }, [showInlineCard]);

  const boroughs = ["All", "Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island", "Inland Empire"];
  const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const cities: { label: string; value: string }[] = [
    { label: "NY", value: "New York" },
    { label: "HV", value: "Upstate NY" },
    { label: "LA", value: "Los Angeles" },
    { label: "ATX", value: "Austin" },
  ];

  // Calculate max cost from all open mics for filter slider
  const maxCost = useMemo(() => {
    const costs = openMics
      .map((mic) => {
        const cost = mic.cost.toLowerCase();
        if (cost.includes("free")) return 0;
        if (cost.includes("drink")) {
          const drinkMatch = cost.match(/(\d+)\s*drink/);
          if (drinkMatch) return 10 + parseInt(drinkMatch[1]) * 5; // Map drinks to cost range
        }
        const match = cost.match(/\$?(\d+)/);
        return match ? parseInt(match[1]) : 0;
      })
      .filter((c) => !isNaN(c));
    return Math.max(...costs, 20); // Default max of 20 if no costs found
  }, [openMics]);

  // Filter state
  const [filters, setFilters] = useState<MicFiltersType>({
    costRange: [0, maxCost],
    timeOfDay: [],
    borough: "All",
    neighborhood: "All",
    // The city comes from settings (menu, /profile), saved on this device.
    city: typeof window === "undefined" ? "New York" : readMicListCity(),
    frequency: 'all',
    micStatus: 'all',
  });

  // City lives in settings now (2026-12-29). When it changes there, the list follows live.
  const { city: settingsCity, setCity: setSettingsCity } = useMicListCity();
  useEffect(() => {
    setFilters((prev) => (prev.city === settingsCity ? prev : { ...prev, city: settingsCity, borough: "All", neighborhood: "All" }));
  }, [settingsCity]);

  // Neighbourhood options come from the mics on screen, narrowed by the city
  // and borough already chosen, so the list never offers something that
  // returns nothing. Names are canonicalised first because the data spells
  // several places two ways.
  const neighborhoods = useMemo(() => {
    const inScope = (openMics ?? []).filter(
      (m) =>
        m.city === filters.city &&
        (filters.borough === "All" || m.borough === filters.borough),
    );
    const names = new Set<string>();
    for (const m of inScope) {
      const n = canonicalNeighborhood(m.neighborhood);
      if (n) names.add(n);
    }
    return ["All", ...Array.from(names).sort((a, b) => a.localeCompare(b))];
  }, [openMics, filters.city, filters.borough]);

  // Update cost range when maxCost changes
  useMemo(() => {
    setFilters((prev) => ({
      ...prev,
      costRange: [0, maxCost],
    }));
  }, [maxCost]);

  // /open-mics/:filter is a day (monday) or a borough (brooklyn).
  const pathFilter = useMemo(
    () => (filterParam ? resolveFilter(filterParam, openMics) : null),
    [filterParam, openMics]
  );

  useEffect(() => {
    if (!pathFilter) return;
    if (pathFilter.kind === "day") setActiveTab(pathFilter.value);
    else {
      const city = openMics.find(m => (m.borough || "").trim() === pathFilter.value)?.city;
      setFilters(prev => ({ ...prev, borough: pathFilter.value, city: city || prev.city }));
    }
  }, [pathFilter]);

  useEffect(() => {
    if (!filterParam) {
      setActiveTab(prev => (daysOfWeek.includes(prev) ? "next" : prev));
    }
    setVisibleCount(pageParam * PAGE_SIZE);
  }, [filterParam]);

  const legacyDay = searchParams.get('day');
  const legacyBorough = searchParams.get('borough');

  const goToFilter = (slug: string | null) => {
    navigate(slug ? `/open-mics/${slug}` : "/open-mics");
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (daysOfWeek.includes(tab)) goToFilter(seoSlugify(tab));
    else if (pathFilter?.kind === "day") goToFilter(null);
  };

  const handleFiltersChange = (next: MicFiltersType) => {
    const boroughChanged = next.borough !== filters.borough;
    // A neighbourhood only exists inside one borough and one city, so moving
    // either leaves a combination that matches nothing. Drop it rather than
    // show an empty list.
    const scopeChanged = boroughChanged || next.city !== filters.city;
    const resolved =
      scopeChanged && next.neighborhood === filters.neighborhood
        ? { ...next, neighborhood: "All" }
        : next;
    setFilters(resolved);
    if (next.city !== filters.city) setSettingsCity(next.city);
    if (!boroughChanged) return;
    if (next.borough && next.borough !== "All") goToFilter(seoSlugify(next.borough));
    else if (pathFilter?.kind === "borough") goToFilter(null);
  };

  useEffect(() => {
    if (hasScrolled.current) return; 
    const hash = window.location.hash;
    if (!hash) return;

    let retries = 0;
    const scrollToHash = () => {
      const el = document.getElementById(hash.slice(1));
    if (el) {
      const rect = el.getBoundingClientRect();
      const scrollTop = window.scrollY + rect.top - 80;
      window.scrollTo({ top: scrollTop, behavior: "smooth" });
      hasScrolled.current = true;
    } else if (retries < 10) {
      retries++;
      setTimeout(scrollToHash, 150);
    }  else {
      retries = 0;
      setVisibleCount(visibleCount + 100)
    }
    };

    
    setTimeout(scrollToHash, 50);
  }, [visibleCount]);

  // Helper: 12h time string -> minutes. Unparseable reads as null.
  const timeToMinutes = (timeStr: string) => parseStartTimeToMinutes(timeStr);

  // Current time & day
  const now = new Date();
  const currentDay = now.toLocaleDateString("en-US", { weekday: "long" });
  const currentTimeMinutes = now.getHours() * 60 + now.getMinutes();

  // Time until mic (minutes) - limited to next 48 hours
  const calculateTimeUntilMic = (mic: OpenMic) => {
    const dow = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const micDayIndex = dow.indexOf(mic.day);
    const currentDayIndex = dow.indexOf(currentDay);
    if (micDayIndex === -1) return Infinity;

    const micStartMinutes = timeToMinutes(mic.startTime);
    if (micStartMinutes === null) return Infinity;
    const maxTimeWindow = 168 * 60; // seven days
    
    if (micDayIndex === currentDayIndex) {
      // Same day - check if mic hasn't started yet
      if (micStartMinutes > currentTimeMinutes) {
        return micStartMinutes - currentTimeMinutes;
      }
      // Already ran today, so its next occurrence is this weekday next week.
      // Returning Infinity here is what made "Next" cover six days and the
      // rest of today rather than a full seven.
      return 7 * 24 * 60 + micStartMinutes - currentTimeMinutes;
    } else {
      // Different day - calculate days until mic
      let daysUntil = micDayIndex - currentDayIndex;
      if (daysUntil <= 0) daysUntil += 7;
      
      // Only show mics within next 48 hours (2 days)
      // if (daysUntil > 2) return Infinity;
      
      const timeUntil = daysUntil * 24 * 60 + micStartMinutes - currentTimeMinutes;
      return timeUntil <= maxTimeWindow ? timeUntil : Infinity;
    }
  };


  const getCostValue = (costStr: string) => {
    const cost = costStr.toLowerCase();
    if (cost.includes("free")) return 0;
    if (cost.includes("drink")) {
      const drinkMatch = cost.match(/(\d+)\s*drink/);
      if (drinkMatch) return 10 + parseInt(drinkMatch[1]) * 5;
    }
    const match = cost.match(/\$?(\d+)/);
    return match ? parseInt(match[1]) : 0;
  };

  const matchesTimeOfDay = (mic: OpenMic, timeSlots: string[]) => {
    if (timeSlots.length === 0) return true;
    const startHour = (timeToMinutes(mic.startTime) ?? 0) / 60;
    return timeSlots.some((slot) => {
      switch (slot) {
        case "daytime":
          return startHour < 17; // Before 5pm
        case "evening":
          return startHour >= 17 && startHour < 21; // 5-9pm
        case "late":
          return startHour >= 21; // 9pm+
        default:
          return false;
      }
    });
  };

  // Calendar-aware: check if a mic's frequency matches a specific date
  const micMatchesDate = (mic: OpenMic, date: Date): boolean => {
    const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    if (daysOfWeek[date.getDay()] !== mic.day) return false;
    
    const freq = mic.frequency || 'weekly';
    if (freq === 'weekly') return true;
    // Pop-ups and custom mics can list the exact dates they run. With a list,
    // show the mic only on those days. Without one, keep the old behavior.
    if (freq === 'one_off' || freq === 'custom') {
      const listed = parseDateList(mic.frequencyCustomText);
      return listed.length > 0 ? isListedDate(listed, date) : true;
    } // one-offs show always on their day (admin manages active flag)
    
    if (freq === 'bi_weekly') {
      // Without an anchor date we cannot tell which week it runs, so show it.
      const anchor = parseBiweeklyAnchor(mic.frequencyCustomText);
      return anchor ? runsOnBiweeklyDate(anchor, date) : true;
    }
    
    // Monthly frequencies: check week-of-month
    const dayOfMonth = date.getDate();
    const weekOfMonth = Math.ceil(dayOfMonth / 7);
    
    // Last occurrence check
    const lastDayOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    const isLastOccurrence = (dayOfMonth + 7) > lastDayOfMonth;
    
    switch (freq) {
      case '1st_of_month': return weekOfMonth === 1;
      case '2nd_of_month': return weekOfMonth === 2;
      case '3rd_of_month': return weekOfMonth === 3;
      case '4th_of_month': return weekOfMonth === 4;
      case 'last_of_month': return isLastOccurrence;
      default: return true;
    }
  };

  // Helper function to get next occurrence (moved from OpenMicsDetailedList)
  const getNextOccurrence = (mic: OpenMic) => {
    const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const today = new Date();
    const currentDay = today.getDay();
    const targetDay = daysOfWeek.indexOf(mic.day);
    let daysUntil = targetDay - currentDay;
    if (daysUntil < 0) {
      daysUntil += 7;
    }
    const nextDate = new Date(today);
    nextDate.setDate(today.getDate() + daysUntil);
    
    const timeMatch = mic.startTime.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (timeMatch) {
      let hours = parseInt(timeMatch[1]);
      const minutes = parseInt(timeMatch[2]);
      const period = timeMatch[3].toUpperCase();
      if (period === 'PM' && hours !== 12) hours += 12;
      if (period === 'AM' && hours === 12) hours = 0;
      nextDate.setHours(hours, minutes, 0, 0);
    }
    
    return nextDate;
  };

  const getFilteredMics = (tabType: string, dayFilter?: string) => {
    let filtered = openMics;

    if (tabType === "next") {
      // Calendar-aware: only show mics whose frequency matches upcoming dates
      filtered = openMics
        .filter((mic) => {
          const timeUntil = calculateTimeUntilMic(mic);
          if (timeUntil <= 0 || timeUntil >= Infinity) return false;
          const nextOcc = getNextOccurrence(mic);
          return micMatchesDate(mic, nextOcc);
        });
    } else if (tabType === "liked") {
      filtered = openMics.filter((mic) => likedMics.includes(mic.uniqueIdentifier));
    } else if (dayFilter) {
      // Day tabs list everything that runs on that weekday. No frequency or
      // week-of-month narrowing here: a monthly mic belongs on its day tab
      // every week, and the card shows its frequency label. The "Next" tab
      // above is the one that filters down to genuinely upcoming occurrences.
      // The exception is a bi-weekly mic with an anchor, or a pop-up or custom
      // mic with listed dates: hide it in a week it is not happening.
      const today = new Date();
      const tabDate = new Date(today);
      tabDate.setDate(today.getDate() + ((daysOfWeek.indexOf(dayFilter) - today.getDay() + 7) % 7));
      filtered = openMics.filter(
        (mic) =>
          mic.day === dayFilter &&
          (!['bi_weekly', 'one_off', 'custom'].includes(mic.frequency) || micMatchesDate(mic, tabDate)),
      );
    }

    // Apply search, borough, cost, and time filters
    filtered = filtered.filter((mic) => {
      const matchesSearch =
        mic.openMic.toLowerCase().includes(searchTerm.toLowerCase()) ||
        mic.venueName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        mic.neighborhood.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesBorough = filters.borough === "All" || mic.borough === filters.borough;
      const matchesNeighborhood =
        filters.neighborhood === "All" ||
        canonicalNeighborhood(mic.neighborhood) === filters.neighborhood;

      const micCost = getCostValue(mic.cost);
      const matchesCost = micCost >= filters.costRange[0] && micCost <= filters.costRange[1];

      const matchesTime = matchesTimeOfDay(mic, filters.timeOfDay);

      const matchesCity = mic.city === filters.city;

      // New: Frequency filter
      const matchesFrequency = !filters.frequency || filters.frequency === 'all' || mic.frequency === filters.frequency;

      // New: Status filter
      const matchesMicStatus = !filters.micStatus || filters.micStatus === 'all' || mic.status === filters.micStatus;

      // Variety (mixed) mics only
      const matchesVariety = !filters.variety || mic.legacyTag === VARIETY_TAG;

      return matchesSearch && matchesBorough && matchesNeighborhood && matchesCost && matchesTime && matchesCity && matchesFrequency && matchesMicStatus && matchesVariety;
    });

    if (dayFilter) {
      // A weekday tab is a timetable for that day, so order it by clock time.
      // Sorting by next occurrence would put whatever already ran today a week
      // out and bury it at the far end of the list.
      filtered.sort((a, b) => {
        const byTime =
          (timeToMinutes(a.startTime) ?? Number.MAX_SAFE_INTEGER) -
          (timeToMinutes(b.startTime) ?? Number.MAX_SAFE_INTEGER);
        // Same start time: the mics taking signups here go first.
        return byTime !== 0 ? byTime : comediqSignupFirst(a, b);
      });
    } else {
      filtered.sort((a, b) => {
        const byNext = getNextOccurrence(a).getTime() - getNextOccurrence(b).getTime();
        return byNext !== 0 ? byNext : comediqSignupFirst(a, b);
      });
      // Mics nobody has confirmed in 60+ days are listed after the confirmed ones, not hidden.
      if (tabType === "next") filtered = confirmedFirst(filtered);
    }

    
    return filtered;
  };

  const getNewMics = () => {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return openMics
      .filter((mic) => {
        if (!mic.submissionDate) return false;
        if (new Date(mic.submissionDate) <= thirtyDaysAgo) return false;
        const matchesSearch =
          mic.openMic.toLowerCase().includes(searchTerm.toLowerCase()) ||
          mic.venueName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          mic.neighborhood.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesBorough = filters.borough === "All" || mic.borough === filters.borough;
        const matchesNeighborhood =
          filters.neighborhood === "All" ||
          canonicalNeighborhood(mic.neighborhood) === filters.neighborhood;
        const matchesCity = mic.city === filters.city;
        return matchesSearch && matchesBorough && matchesNeighborhood && matchesCity;
      })
      .sort((a, b) => new Date(b.submissionDate!).getTime() - new Date(a.submissionDate!).getTime());
  };

  const getActiveTabMics = () => {
    if (activeTab === "new") return getNewMics();
    if (activeTab === "liked") return getFilteredMics("liked");
    if (daysOfWeek.includes(activeTab)) return getFilteredMics("day", activeTab);
    return getFilteredMics("next");
  };

  const renderMicContent = (filteredMics: OpenMic[], tabName: string) => {
    if (isLoading) {
      return <OpenMicsLoadingScreen showFeatured={tabName === 'next' || daysOfWeek.includes(tabName)} />;
    }
    const micsToShow = filteredMics;

    return (
      <>
        {/* Count line. The Light / Dark choice moved to settings (site menu and
            /profile) on 2026-12-29; MicListThemeToggle is kept but not shown here. */}
        <div className="mq-panel mb-4 flex items-center justify-between gap-3 rounded-xl px-3 py-2">
          <p className="mq-muted text-sm">
            Showing {Math.min(visibleCount, micsToShow.length)} of {micsToShow.length}
            {tabName === "next" ? " upcoming" : tabName === "liked" ? " liked" : tabName === "new" ? " new" : ""} open mic
            {micsToShow.length !== 1 ? "s" : ""}
            {tabName !== "next" && tabName !== "liked" && tabName !== "new" ? ` on ${tabName}` : ""}
            {tabName === "new" ? " added in the last 30 days" : ""}
          </p>
        </div>

        <OpenMicsDetailedList
          mics={micsToShow}
          visibleCount={visibleCount}
          setVisibleCount={setVisibleCount}
          nextHref={`${filterParam ? `/open-mics/${filterParam}` : "/open-mics"}?page=${Math.floor(visibleCount / PAGE_SIZE) + 1}`}
          onLoadMore={(n) => setSearchParams(p => { const q = new URLSearchParams(p); q.set("page", String(Math.ceil(n / PAGE_SIZE))); return q; }, { replace: true, preventScrollReset: true })}
          showSponsor={activeTab === "next"}
          showMicOfDay={activeTab === "next" || daysOfWeek.includes(activeTab)}
          micOfDayTab={activeTab}
          sinkFinishedToday={!daysOfWeek.includes(tabName)}
          onOpenMic={setSelectedMic}
        />

        {micsToShow.length === 0 && (
          <div className="mq-panel rounded-xl px-4 py-12 text-center">
            <div className="text-4xl mb-3">🎤</div>
            <p className="font-medium">
              {tabName === "liked"
                ? "No liked open mics yet"
                : tabName === "new"
                  ? "No new mics added in the last 30 days"
                  : filters.frequency && filters.frequency !== 'all'
                    ? `No ${FREQUENCY_LABELS[filters.frequency as MicFrequency] || ''} mics scheduled right now`
                    : `No ${tabName === "next" ? "upcoming " : ""}open mics found${
                        tabName !== "next" && tabName !== "liked" ? ` for ${tabName}` : ""
                      }`}
            </p>
            <p className="mq-muted text-sm mt-1">
              {tabName === "liked"
                ? "Start liking mics to see them here!"
                : tabName === "new"
                  ? "New mics appear here for 30 days after being added."
                  : filters.frequency && filters.frequency !== 'all'
                    ? "Try checking the Weekly list or clearing your filters."
                    : "Try adjusting your filters."}
            </p>
            {tabName !== "liked" && (
              <Button
                onClick={() => {
                  setSearchTerm("");
                  setFilters({ costRange: [0, maxCost], timeOfDay: [], borough: "All", neighborhood: "All", city: filters.city, frequency: 'all', micStatus: 'all' });
                }}
                variant="outline"
                className="mt-4 text-sm"
              >
                Clear All Filters
              </Button>
            )}
          </div>
        )}
      </>
    );
  };


  // Map-first home screen: same filtered lists as renderMicContent, segmented
  // into dayparts via DiscoveryFeed instead of a flat list.
  const renderDiscoveryContent = (filteredMics: OpenMic[], tabName: string) => {
    const micsToShow = filteredMics;

    return (
      <>
        <div className="mb-3">
          <p className="text-xs text-gray-500">
            Showing {Math.min(visibleCount, micsToShow.length)} of {micsToShow.length}
            {tabName === "next" ? " upcoming" : tabName === "liked" ? " liked" : tabName === "new" ? " new" : ""} open mic
            {micsToShow.length !== 1 ? "s" : ""}
            {tabName !== "next" && tabName !== "liked" && tabName !== "new" ? ` on ${tabName}` : ""}
            {tabName === "new" ? " added in the last 30 days" : ""}
          </p>
        </div>

        <DiscoveryFeed
          mics={micsToShow}
          visibleCount={visibleCount}
          setVisibleCount={setVisibleCount}
          selectedMicId={selectedMicId}
        />

        {micsToShow.length === 0 && (
          <div className="text-center py-12">
            <div className="text-4xl mb-3">🎤</div>
            <p className="text-muted-foreground font-medium">
              {tabName === "liked"
                ? "No liked open mics yet"
                : tabName === "new"
                  ? "No new mics added in the last 30 days"
                  : filters.frequency && filters.frequency !== 'all'
                    ? `No ${FREQUENCY_LABELS[filters.frequency as MicFrequency] || ''} mics scheduled right now`
                    : `No ${tabName === "next" ? "upcoming " : ""}open mics found${
                        tabName !== "next" && tabName !== "liked" ? ` for ${tabName}` : ""
                      }`}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              {tabName === "liked"
                ? "Start liking mics to see them here!"
                : tabName === "new"
                  ? "New mics appear here for 30 days after being added."
                  : filters.frequency && filters.frequency !== 'all'
                    ? "Try checking the Weekly list or clearing your filters."
                    : "Try adjusting your filters."}
            </p>
            {tabName !== "liked" && (
              <Button
                onClick={() => {
                  setSearchTerm("");
                  setFilters({ costRange: [0, maxCost], timeOfDay: [], borough: "All", neighborhood: "All", city: filters.city, frequency: 'all', micStatus: 'all' });
                }}
                variant="outline"
                className="mt-4 text-sm"
              >
                Clear All Filters
              </Button>
            )}
          </div>
        )}
      </>
    );
  };

  const { addMic, isSubmitting: isSubmittingMic } = useAddMic();

  const handleRequestMic = async (formData: MicRequestFormData) => {
    const addedMic = await addMic(formData);
    if (!addedMic) return;
    if (addedMic.city && addedMic.city !== filters.city) {
      setFilters((f) => ({ ...f, city: addedMic.city }));
    }
    setActiveTab('new');
    setShowInlineCard(false);
  };

  if (error && openMics.length === 0) {
    return (
      <div className="min-h-screen bg-transparent flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="text-4xl mb-3">🎤</div>
          <p className="text-foreground font-semibold mb-1">Live mic data is temporarily unavailable</p>
          <p className="text-sm text-muted-foreground mb-4">
            Our backend is reconnecting. Please try again in a moment.
          </p>
          <Button onClick={() => window.location.reload()} className="bg-orange-500 hover:bg-orange-600">
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  const handleAddToSchedule = (_showData: unknown) => {};

  const listingPath = pathFilter ? `/open-mics/${pathFilter.slug}` : "/open-mics";
  const scopedMics = filterMics(pathFilter, openMics);
  const meta = listingMeta(pathFilter, openMics, pageParam);
  const seoTitle = meta.title;
  const seoDescription = meta.description;
  const listingSummary = summaryText(scopedMics, pathFilter ? meta.scope : "listed on Comediq");
  const pageStart = (pageParam - 1) * PAGE_SIZE;
  const breadcrumbSchema = graph(
    seoBreadcrumb([
      { name: 'Home', path: '/' },
      { name: 'Open Mics', path: '/open-mics' },
      ...(pathFilter ? [{ name: pathFilter.value, path: listingPath }] : []),
    ]),
    itemListSchema(scopedMics.slice(pageStart, pageStart + PAGE_SIZE), pageStart),
  );
  const listingH1 = pathFilter
    ? `${pathFilter.value} comedy open mics`
    : "Comedy open mics in NYC, the Hudson Valley, LA and Austin";
  const tabListLayoutClass = user
    ? "grid grid-cols-10"
    : "grid grid-cols-9";
  const loggedOutMobileTabClass = "";

  const { theme: listTheme } = useMicListTheme();

  const tabTriggerClass = `text-xs py-1 px-1 data-[state=active]:bg-white/80 data-[state=active]:text-[#1a5fb4] data-[state=active]:shadow-none dark:data-[state=active]:bg-white/10 dark:data-[state=active]:text-white ${loggedOutMobileTabClass}`;

  // Defined once and rendered in both the list filter bar and the map's
  // floating bar, so the two cannot drift apart.
  const viewToggleButton = (
    <Button
      onClick={() => {
        const next = viewMode === 'list' ? 'map' : 'list';
        saveViewMode(next);
        setViewMode(next);
        const params = new URLSearchParams(searchParams);
        params.set('view', next);
        setSearchParams(params, { replace: true });
      }}
      variant="outline"
      size="sm"
      aria-pressed={viewMode === 'map'}
      aria-label={viewMode === 'list' ? 'Switch to map view' : 'Switch to list view'}
      className="flex items-center justify-center gap-1 px-2 py-1 h-7 bg-blue-50 border-blue-300 text-blue-700 hover:bg-blue-100"
    >
      {viewMode === 'list' ? <Map className="h-4 w-4" /> : <List className="h-4 w-4" />}
      {/* Label hides on narrow screens so the search field keeps its width;
          the icon plus aria-label still carry the meaning. */}
      <span className="hidden sm:inline text-[11px] font-bold">{viewMode === 'list' ? 'Map' : 'List'}</span>
    </Button>
  );

  // Old ?day= / ?borough= links move to the real filter paths.
  if (!embedded && !filterParam && (legacyDay || legacyBorough)) {
    return <Navigate to={`/open-mics/${seoSlugify(legacyDay || legacyBorough || "")}`} replace />;
  }
  if (!embedded && filterParam && openMics.length > 0 && !pathFilter) {
    return <NotFound />;
  }

  return (
    <>
      {!embedded && (
        <SEO
          title={seoTitle}
          description={seoDescription}
          url={`${ORIGIN}${listingPath}`}
          structuredData={breadcrumbSchema}
        />
      )}
      <div className="min-h-screen bg-transparent pb-8">
        {!embedded && <PageHeader title="Open Mics" subtitle="Discover comedy open mics across NYC" />}
        {!embedded && <h1 className="sr-only">{listingH1}</h1>}

        {viewMode === 'list' ? (
          <>
      {/* Cream (or deep blue) from right under the header, so no dark strip shows above the list. */}
      <div className={`mq mq-surface max-w-none ${embedded ? 'pt-0' : 'page-content-offset'} pb-0`} data-mq-theme={listTheme}>
        <SkyBackdrop />
      <div className="max-w-7xl mx-auto px-4">
        {/* Key/Legend */}
        {showKey && (
            <div className="block mb-3">
              <div className="rounded-xl bg-white/10 p-3 text-white shadow-[0_24px_80px_rgba(2,10,30,0.34),0_8px_28px_rgba(2,10,30,0.2)] backdrop-blur-2xl">
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
                  {/* Example Tile */}
                  <div>
                    <p className="text-xs text-white/70 mb-2 font-medium">Example:</p>
                    <Card className="border-l-4 border-l-cyan-500 bg-blue-100 w-24 h-24">
                      <CardContent className="p-2 h-full flex flex-col justify-between">
                        <div className="flex flex-col h-full justify-between">
                          <h3 className="font-bold text-sm text-gray-900 line-clamp-2 leading-tight">
                            Comedy Mic Name
                          </h3>
                          <div className="text-sm text-gray-800 font-semibold">8:00 PM M</div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-green-700 font-bold">Free</span>
                            <span className="text-orange-700 font-bold">5</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Borough Legend */}
                  <div>
                    <p className="text-xs text-white/70 mb-2 font-medium">Left border = Borough:</p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-3 rounded-sm flex-shrink-0" style={{ background: "#1E4894" }}></div>
                        <span>Manhattan (M)</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-3 rounded-sm flex-shrink-0" style={{ background: "#0C1D3D" }}></div>
                        <span>Brooklyn (B)</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-3 rounded-sm flex-shrink-0" style={{ background: "#5B8BD0" }}></div>
                        <span>Queens (Q)</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-3 rounded-sm flex-shrink-0" style={{ background: "#173A7A" }}></div>
                        <span>Bronx (X)</span>
                      </div>
                      <div className="flex items-center gap-1 col-span-2">
                        <div className="w-2 h-3 rounded-sm flex-shrink-0" style={{ background: "#8A97B1" }}></div>
                        <span>Staten Island (S)</span>
                      </div>
                    </div>
                    
                    <div className="mt-3">
                      <p className="text-xs text-white/70 mb-1 font-medium">Format:</p>
                      <p className="text-xs">Name → Time Borough → <span className="text-green-700 font-bold">Cost</span> | <span className="text-orange-700 font-bold">Mins</span></p>
                    </div>
                  </div>

                  {/* Time Categories Legend */}
                  <div>
                    <p className="text-xs text-white/70 mb-2 font-medium">Time Categories:</p>
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-3 bg-blue-50 rounded-sm border"></div>
                        <span>Daytime (6:00 AM - 4:59 PM)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-3 bg-orange-50 rounded-sm border"></div>
                        <span>After Work (5:00 PM - 8:59 PM)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-3 bg-purple-50 rounded-sm border"></div>
                        <span>Late Night (9:00 PM - 5:59 AM)</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
        )}
      </div>
      </div>

      {/* The list area has its own Light / Dark theme (default light, follows the
          device, remembered). Scoped here: the header and the rest of the site
          stay as they are. See src/components/mic/micListTheme.css. */}
      <div className="mq mq-surface mq-list-surface pt-3 pb-8" data-mq-theme={listTheme}>
        <SkyBackdrop />
      <div className="max-w-7xl mx-auto px-4 py-0">
        {/* Search and Filters */}
        <div className="mq-panel mq-searchbar relative z-[90] rounded-2xl p-2 mb-3 block">
          {/* One row on every width (2026-12-29): the search grows, Map and Filter stay compact. */}
          <div className="flex flex-nowrap gap-2 items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="mq-muted pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2" aria-hidden="true" />
              <Input
                placeholder="Search venues..."
                aria-label="Search venues"
                ref={searchInputRef}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="mq-search pl-9 text-base sm:text-sm"
              />
            </div>

            <div className="mq-hdr-btns flex flex-none flex-nowrap gap-2">
              <button
                type="button"
                onClick={() => {
                  saveViewMode('map');
                  setViewMode('map');
                  const next = new URLSearchParams(searchParams);
                  next.set('view', 'map');
                  setSearchParams(next, { replace: true });
                }}
                aria-label="Map, switch to map view"
                className="mq-btn"
              >
                <Map aria-hidden="true" />
                <span>Map</span>
              </button>
              {/* City moved to settings and "Add mic" left this row (2026-12-29). Adding a mic is
                  still reachable: the menu's "Create a listing" and /open-mics?addMic=true. */}
              <MicFilters filters={filters} onFiltersChange={handleFiltersChange} maxCost={maxCost} boroughs={boroughs} neighborhoods={neighborhoods} cities={cities.map(c => c.value)} triggerClassName="mq-btn" />
            </div>
          </div>
        </div>

        {/* Day Tabs */}
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
          <TabsList className={`mq-panel mq-tabs mb-6 h-auto w-full gap-1 border-0 bg-white/25 p-2 text-gray-500 shadow-[0_30px_100px_rgba(4,20,55,0.18),0_10px_32px_rgba(4,20,55,0.10)] backdrop-blur-2xl dark:bg-[#102a53]/20 dark:text-comediq-accent dark:shadow-[0_30px_100px_rgba(2,10,30,0.44),0_10px_32px_rgba(2,10,30,0.28)] ${tabListLayoutClass}`}>
            <TabsTrigger value="next" className={tabTriggerClass}>
              Next
            </TabsTrigger>
            <TabsTrigger value="new" className={tabTriggerClass}>
              New
            </TabsTrigger>
            {user && (
              <TabsTrigger value="liked" className={tabTriggerClass}>
                ❤️
              </TabsTrigger>
            )}
            {daysOfWeek.map((day) => {
              const today = new Date();
              const daysUntil = (daysOfWeek.indexOf(day) - today.getDay() + 7) % 7;
              const tabDate = new Date(today);
              tabDate.setDate(today.getDate() + daysUntil);
              return (
                <TabsTrigger key={day} value={day} className={`flex flex-col gap-0 ${tabTriggerClass}`}>
                  <span>{day.slice(0, 3)}</span>
                  <span className="font-display text-sm leading-none">{tabDate.getDate()}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
          {showInlineCard && (
            <div className="mb-4">
              <EditableMicCard
                onSave={async (data) => { await handleRequestMic(data); setShowInlineCard(false); }}
                onCancel={() => setShowInlineCard(false)}
                isSubmitting={isSubmittingMic}
              />
            </div>
          )}

          <TabsContent value="next" className="mt-2">
            {renderMicContent(getFilteredMics("next"), "next")}
          </TabsContent>

          <TabsContent value="new" className="mt-2">
            {renderMicContent(getNewMics(), "new")}
          </TabsContent>

          {user && (
            <TabsContent value="liked" className="mt-2">
              {renderMicContent(getFilteredMics("liked"), "liked")}
            </TabsContent>
          )}

          {daysOfWeek.map((day) => (
            <TabsContent key={day} value={day} className="mt-2">
              {renderMicContent(getFilteredMics("day", day), day)}
            </TabsContent>
          ))}
        </Tabs>

        {/* Below the list, not above it. Someone opening this tab is looking
            for a room tonight; the counts are context they want after they
            have found one, not a paragraph standing between them and the
            first mic. */}
        {!embedded && openMics.length > 0 && (
          <>
            <p className="mq-muted mt-6 text-sm">{listingSummary}</p>
            <p className="mt-2 text-sm">
              <Link to="/historical-mics" className="font-semibold underline underline-offset-2" style={{ color: 'inherit' }}>
                See every venue we've ever tracked
              </Link>
            </p>
          </>
        )}
      </div>
      </div>
          </>
        ) : null}
        {/* Mapbox bills per map load, so the map is created the first time the
            Map view opens and then kept alive, hidden while the list shows. */}
        {mapOpened && (
          <div style={{ display: viewMode === 'map' ? undefined : 'none' }}>
            {/* Desktop map: list on the left, map on the right, per
                docs/design/storytime-redesign-v3/WebMap.dc.html. The phone
                keeps the full-bleed map with the bottom sheet below. */}
            {isDesktop ? (
              <div className="fixed inset-x-0 z-0" style={{ top: 'var(--page-top-offset)', bottom: 0 }}>
                <MapSplitView
                  mics={getActiveTabMics()}
                  onMicSelect={(mic) => {
                    setSelectedMicId(mic.uniqueIdentifier);
                    setSheetExpanded(true);
                  }}
                  listHeader={
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search venues..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-8"
                      />
                    </div>
                  }
                />
                <div className="absolute right-4 top-4 z-40">{viewToggleButton}</div>
              </div>
            ) : (
            <div className="fixed inset-x-0 z-0" style={{ top: 'var(--page-top-offset)', bottom: 0 }}>
              <OpenMicsMapRefactored
                variant="full"
                mics={getActiveTabMics()}
                onMicSelect={(mic) => {
                  setSelectedMicId(mic.uniqueIdentifier);
                  setSheetExpanded(true);
                }}
              />

              {/* Floating search/filter bar over the map */}
              <div className="absolute top-3 inset-x-3 z-10">
                <div className="bg-white/90 text-gray-700 backdrop-blur rounded-xl shadow-lg p-2.5 dark:bg-[#102a53]/90 dark:text-white">
                  <div className="flex flex-row gap-3 items-center">
                    <div className="flex-1 relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400 dark:text-white/40" />
                      <Input
                        placeholder="Search venues..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-8 py-2 text-sm bg-white text-gray-900 placeholder:text-gray-400 dark:bg-[#102a53]/20 dark:text-white dark:placeholder:text-white/50"
                      />
                    </div>

                    <div className="flex gap-1.5">
                      {viewToggleButton}
                      <div className="relative">
                        <select
                          value={filters.city}
                          onChange={(e) => { setFilters({ ...filters, city: e.target.value }); setSettingsCity(e.target.value); }}
                          className="appearance-none pl-1.5 pr-4 py-1 h-7 w-14 text-[11px] font-bold rounded-md bg-blue-600 text-white border border-blue-700 shadow-sm hover:bg-blue-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-400 transition-colors"
                          aria-label="Select city"
                        >
                          {cities.map((city) => (
                            <option key={city.value} value={city.value} className="bg-white text-gray-900">{city.label}</option>
                          ))}
                        </select>
                        <svg className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 h-3 w-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                      <Button
                        onClick={() => { setShowInlineCard(true); setActiveTab('next'); setSheetExpanded(true); }}
                        variant="outline"
                        size="sm"
                        aria-label="Add new open mic"
                        className="flex items-center justify-center px-0 py-1 h-7 w-8 bg-comediq-accent border-transparent text-[#0A1128] hover:bg-comediq-accent/80 hover:text-[#0A1128]"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                      <MicFilters filters={filters} onFiltersChange={handleFiltersChange} maxCost={maxCost} boroughs={boroughs} neighborhoods={neighborhoods} cities={cities.map(c => c.value)}/>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            )}

            <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
              <DiscoverySheet
                expanded={sheetExpanded}
                onToggleExpanded={() => setSheetExpanded((e) => !e)}
                header={
                  <TabsList className={`grid w-full ${user ? "grid-cols-10" : "grid-cols-9"} h-9 gap-1`}>
                    <TabsTrigger value="next" className="text-xs py-1 px-1">
                      Next
                    </TabsTrigger>
                    <TabsTrigger value="new" className="text-xs py-1 px-0.5">
                      New
                    </TabsTrigger>
                    {user && (
                      <TabsTrigger value="liked" className="text-xs py-1 px-1">
                        ❤️
                      </TabsTrigger>
                    )}
                    {daysOfWeek.map((day) => (
                      <TabsTrigger key={day} value={day} className="text-xs py-1 px-1">
                        {day.slice(0, 3)}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                }
              >
                <TabsContent value="next" className="mt-2">
                  {showInlineCard && (
                    <EditableMicCard
                      onSave={async (data) => { await handleRequestMic(data); setShowInlineCard(false); }}
                      onCancel={() => setShowInlineCard(false)}
                      isSubmitting={isSubmittingMic}
                    />
                  )}
                  {renderDiscoveryContent(getFilteredMics("next"), "next")}
                </TabsContent>

                <TabsContent value="new" className="mt-2">
                  {renderDiscoveryContent(getNewMics(), "new")}
                </TabsContent>

                {user && (
                  <TabsContent value="liked" className="mt-2">
                    {renderDiscoveryContent(getFilteredMics("liked"), "liked")}
                  </TabsContent>
                )}

                {daysOfWeek.map((day) => (
                  <TabsContent key={day} value={day} className="mt-2">
                    {renderDiscoveryContent(getFilteredMics("day", day), day)}
                  </TabsContent>
                ))}
              </DiscoverySheet>
            </Tabs>
          </div>
        )}
      </div>
      {selectedMic && (
        <MicDetailModal
          mic={selectedMic}
          onClose={() => setSelectedMic(null)}
          onAddToSchedule={handleAddToSchedule}
        />
      )}
    </>
  );
};

export default OpenMics;
