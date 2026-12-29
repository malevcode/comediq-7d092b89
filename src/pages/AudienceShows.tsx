import { useState, useMemo, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { useAudienceShows } from "@/hooks/useAudienceShows";
import { AudienceShowCard } from "@/components/shows/AudienceShowCard";
import { FeaturedShowHero } from "@/components/shows/FeaturedShowHero";
import { PinnedShowCard } from "@/components/shows/PinnedShowCard";
import { activePinnedShows, isPinnedDuplicate } from "@/config/pinnedShows";
import { AudienceShowDetailModal } from "@/components/shows/AudienceShowDetailModal";
import AudienceShowsMap from "@/components/map/AudienceShowsMap";
import { AudienceShow } from "@/api/audienceShows";
import { isMalevShow } from "@/api/showReservations";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Ticket, Calendar } from "lucide-react";

/**
 * Groups every show after the featured one by month, in the order they
 * already arrive (soonest first), matching LaughMobile.dc.html's "October"
 * / "November" headers.
 */
function groupByMonth(shows: AudienceShow[]): Array<{ label: string; shows: AudienceShow[] }> {
  const groups: Array<{ label: string; shows: AudienceShow[] }> = [];
  for (const show of shows) {
    const label = format(parseISO(show.show_date), "MMMM");
    const lastGroup = groups[groups.length - 1];
    if (lastGroup && lastGroup.label === label) {
      lastGroup.shows.push(show);
    } else {
      groups.push({ label, shows: [show] });
    }
  }
  return groups;
}

interface AudienceShowsProps {
  searchTerm: string;
  borough: string;
  showType: string;
  viewMode: "list" | "map";
}

export default function AudienceShows({ searchTerm, borough, showType, viewMode }: AudienceShowsProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [selectedShow, setSelectedShow] = useState<AudienceShow | null>(null);

  const filters = useMemo(() => ({
    borough: borough !== 'all' ? borough : undefined,
    showType: showType !== 'all' ? showType : undefined,
    search: searchTerm || undefined,
  }), [borough, showType, searchTerm]);

  const { data: shows, isLoading, error } = useAudienceShows(filters);

  // Pinned shows (src/config/pinnedShows.ts) sit above the database list, but
  // only on the plain list: a search or filter shows just what matches it.
  const filtering = Boolean(searchTerm) || borough !== 'all' || showType !== 'all';
  const pinned = useMemo(() => (filtering ? [] : activePinnedShows()), [filtering]);
  // A database row for the same event as a pinned show is not listed twice.
  const listShows = useMemo(
    () => (shows ?? []).filter((show) => !isPinnedDuplicate(show, pinned)),
    [shows, pinned],
  );

  // Sync URL param with selected show
  const showIdFromUrl = searchParams.get('show');
  
  useEffect(() => {
    if (showIdFromUrl && shows && shows.length > 0 && !selectedShow) {
      const showFromUrl = shows.find(s => s.id === showIdFromUrl);
      if (showFromUrl && isMalevShow(showFromUrl.title)) {
        navigate(`/MalevAndFriends?show=${showFromUrl.id}`, { replace: true });
      } else if (showFromUrl) {
        setSelectedShow(showFromUrl);
      }
    }
  }, [showIdFromUrl, shows, selectedShow, navigate]);

  const handleShowSelect = (show: AudienceShow) => {
    // Malev & Friends sells its own tickets on /MalevAndFriends, so a tap goes
    // there instead of opening the detail modal. Every other show is unchanged.
    if (isMalevShow(show.title)) {
      navigate(`/MalevAndFriends?show=${show.id}`);
      return;
    }
    setSelectedShow(show);
    setSearchParams({ show: show.id });
  };

  const handleModalClose = () => {
    setSelectedShow(null);
    searchParams.delete('show');
    setSearchParams(searchParams);
  };

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-destructive">Error loading shows. Please try again.</p>
      </div>
    );
  }

  // Map view is an inline toggle rather than its own route, mirroring the
  // Perform tab. AudienceShowsMap brings its own pin drawer.
  if (viewMode === 'map') {
    return (
      <div className="space-y-4">
        <div
          className="relative overflow-hidden rounded-xl"
          style={{ height: 'calc(100dvh - var(--nav-height, 7.5rem) - 8.5rem)', minHeight: '20rem' }}
        >
          {isLoading ? (
            <Skeleton className="h-full w-full rounded-xl" />
          ) : (
            <>
              <AudienceShowsMap shows={shows ?? []} />
              {(!shows || shows.length === 0) && (
                <div className="absolute inset-x-4 top-4 z-10 flex justify-center pointer-events-none">
                  <div className="flex items-center gap-2 rounded-lg border border-border bg-background/90 px-3 py-2 text-sm text-muted-foreground shadow-sm">
                    <Ticket className="w-4 h-4 opacity-50" />
                    <span>No shows match these filters.</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <AudienceShowDetailModal
          show={selectedShow}
          isOpen={!!selectedShow}
          onClose={handleModalClose}
        />

      </div>
    );
  }

  return (
    <div className="space-y-4">
      {pinned.length > 0 && (
        <section aria-label="Pinned shows" className="space-y-3">
          {pinned.map((show, i) => (
            <PinnedShowCard key={show.id} show={show} hero={i === 0} />
          ))}
        </section>
      )}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-lg" />
          ))}
        </div>
      ) : listShows.length > 0 ? (
        <div className="space-y-4">
          {/* With pinned shows up top, the first pinned show is the big card,
              so every database show goes in the month list. */}
          {pinned.length === 0 && (
            <FeaturedShowHero show={listShows[0]} onClick={() => handleShowSelect(listShows[0])} />
          )}
          {groupByMonth(pinned.length === 0 ? listShows.slice(1) : listShows).map((group) => (
            <div key={group.label}>
              <h2 className="font-display mb-2 text-xl uppercase tracking-wide text-comediq-cream">
                {group.label}
              </h2>
              <div className="space-y-3">
                {group.shows.map((show) => (
                  <AudienceShowCard
                    key={show.id}
                    show={show}
                    onClick={() => handleShowSelect(show)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : pinned.length > 0 ? null : (
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <Ticket className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg text-white font-medium text-foreground mb-2">No Shows Found</h3>
          <p className="text-white/60 mb-4">
            {searchTerm || borough !== 'all' || showType !== 'all'
              ? "Try adjusting your filters to find more shows."
              : "Check back soon for upcoming comedy shows!"}
          </p>
          <div className="flex items-center justify-center gap-2 text-sm text-white/60">
            <Calendar className="w-4 h-4" />
            <span>New shows are added regularly</span>
          </div>
        </div>
      )}

      <AudienceShowDetailModal
        show={selectedShow}
        isOpen={!!selectedShow}
        onClose={handleModalClose}
      />

    </div>
  );
}
