import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLaughTabContext } from "@/contexts/LaughTabContext";
import PageHeader from "@/components/PageHeader";
import SEO from "@/components/SEO";
import { AudienceShowFilters } from "@/components/shows/AudienceShowFilters";
import AudienceShows from "./AudienceShows";
import MyReviews from "./MyReviews";
import { Search } from "lucide-react";
import SkyBackdrop from "@/components/mic/SkyBackdrop";
import { useMicListTheme } from "@/hooks/useMicListTheme";
import "@/components/mic/micListTheme.css";

export default function Laugh() {
  const { activeTab, setActiveTab } = useLaughTabContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Show controls live here, not in AudienceShows, so the tabs and the
  // search/map/filter controls can share one row.
  const [searchTerm, setSearchTerm] = useState("");
  const [borough, setBorough] = useState("all");
  const [showType, setShowType] = useState("all");
  const [viewMode, setViewMode] = useState<"list" | "map">("list");

  // Refs to store scroll positions for each tab
  const scrollPositions = useRef<{ [key: string]: number }>({
    'find-shows': 0,
    'my-reviews': 0,
  });

  // Keep the active tab in sync with URL changes from the menu or direct links.
  useEffect(() => {
    const tabFromUrl = searchParams.get('tab');
    
    if (tabFromUrl && (tabFromUrl === 'find-shows' || tabFromUrl === 'my-reviews')) {
      setActiveTab(tabFromUrl);
    }
  }, [searchParams, setActiveTab]);

  // Initialize from localStorage only when the URL does not explicitly choose a tab.
  useEffect(() => {
    const tabFromUrl = searchParams.get('tab');
    if (tabFromUrl) return;

    const savedTab = localStorage.getItem('laughActiveTab');
    if (savedTab && (savedTab === 'find-shows' || savedTab === 'my-reviews')) {
      setActiveTab(savedTab);
    }
  }, []);

  // Handle tab change
  const handleTabChange = (value: string) => {
    // Save current scroll position before switching
    scrollPositions.current[activeTab] = window.scrollY;
    
    setActiveTab(value);
    setSearchParams({ tab: value });
    localStorage.setItem('laughActiveTab', value);
    
    // Restore scroll position for the new tab
    setTimeout(() => {
      window.scrollTo(0, scrollPositions.current[value] || 0);
    }, 0);
  };

  const tabTriggerClass =
    "h-9 whitespace-nowrap rounded-lg px-2.5 text-[13px] font-semibold text-[color:var(--mq-muted)] data-[state=active]:bg-[color:var(--mq-chip-on)] data-[state=active]:text-[color:var(--mq-chip-on-ink)] data-[state=active]:shadow-none";

  // Same light/dark choice and sky as the Perform tab, so shows match mics.
  const { theme: listTheme } = useMicListTheme();

  return (
    <div className="mq mq-surface max-w-none pb-0" data-mq-theme={listTheme}>
      <SkyBackdrop />
      <SEO
        title="Comedy Shows Near You: Tickets & Reviews | Comediq"
        description="Find stand-up comedy shows to watch tonight in NYC, the Hudson Valley, Los Angeles and Austin. Browse line-ups, grab tickets, and read comedian reviews."
      />
      <PageHeader title="Shows" />
      <h1 className="sr-only">Comedy shows to watch near you</h1>

      <div className="max-w-4xl mx-auto px-4 page-content-offset-flush pb-6">
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
          {/* Same layout as Perform: search, Map and Filter on one line, tabs under it. */}
          {activeTab === 'find-shows' && (
          <div className="mq-panel mb-2 flex items-center gap-2 rounded-2xl p-2">
              <>
                <div className="relative min-w-0 flex-1">
                  <Search className="mq-muted pointer-events-none absolute left-2.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2" />
                  <Input
                    placeholder="Search shows..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="mq-search h-11 pl-8 text-base sm:text-sm"
                  />
                </div>

                <div className="mq-hdr-btns flex flex-none flex-nowrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setViewMode((mode) => (mode === 'list' ? 'map' : 'list'))}
                  aria-pressed={viewMode === 'map'}
                  aria-label={viewMode === 'list' ? 'Switch to map view' : 'Switch to list view'}
                  className="mq-btn h-11 flex-none px-3"
                >
                  {viewMode === 'list' ? 'Map' : 'List'}
                </Button>

                {/* No + here, same as Perform: adding a show lives in the menu ("Create a listing"). */}

                <AudienceShowFilters
                  borough={borough}
                  onBoroughChange={setBorough}
                  showType={showType}
                  onShowTypeChange={setShowType}
                />
                </div>
              </>
          </div>
          )}
          <div className="mq-panel mb-3 flex rounded-2xl p-1.5">
            <TabsList className="h-9 w-full shrink-0 justify-start gap-1 bg-transparent p-0 shadow-none">
              <TabsTrigger value="find-shows" className={tabTriggerClass}>
                Find Shows
              </TabsTrigger>
              <TabsTrigger value="my-reviews" className={tabTriggerClass}>
                My Reviews
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="find-shows" className="mt-0">
            <AudienceShows
              searchTerm={searchTerm}
              borough={borough}
              showType={showType}
              viewMode={viewMode}
            />
          </TabsContent>
          
          <TabsContent value="my-reviews" className="mt-0">
            <MyReviews />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
