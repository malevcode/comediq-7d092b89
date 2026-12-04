import { useMemo } from "react";
import { useNavigate } from "react-router-dom";

import SEO from "@/components/SEO";
import MapSplitView from "@/components/map/MapSplitView";
import { MapScopeToggle } from "@/components/map/MapScopeToggle";
import OpenMicsMapRefactored from "@/components/map/OpenMicsMapRefactored";
import { useAccountType } from "@/hooks/useAccountType";
import { useAuth } from "@/contexts/AuthContext";
import { useFeaturedMicIds } from "@/hooks/useFeaturedMicIds";
import { useIsDesktop } from "@/hooks/useIsDesktop";
import { useMapScope } from "@/hooks/useMapScope";
import { useMicSkips } from "@/hooks/useMicSkips";
import { useMyMicIds } from "@/hooks/useMyMicIds";
import { useNow } from "@/hooks/useNow";
import { useOpenMics } from "@/hooks/useOpenMics";
import { useShowMapMics } from "@/hooks/useShowMapMics";
import { mapRoleFor, visibleMapMics, type MapRole } from "@/utils/mapAudience";
import { micIdOf } from "@/utils/venues";

/**
 * The Map tab inside the v3 shell.
 *
 * Two layouts: `MapSplitView` is the desktop split from WebMap.dc.html,
 * `OpenMicsMapRefactored` on its own is the phone full-bleed map from
 * MapBubbles.dc.html.
 *
 * What goes ON the map is not the same for everyone, and that rule lives in
 * `src/utils/mapAudience.ts` next to the mobile app's copy of it rather than in
 * this file:
 *
 *   audience, and anyone not signed in   this week's shows, plus the mic of
 *                                        the day and any paid placement
 *   comedian                             mics for the chosen slice of the week,
 *                                        Tonight by default
 *   producer                             the audience map, plus their own rooms
 *
 * The toggle only exists for comedians, because it only changes a comedian's
 * map: nobody else's view is built out of weekdays.
 */
export default function V3Map() {
  const isDesktop = useIsDesktop();
  const navigate = useNavigate();
  const now = useNow();

  const { user } = useAuth();
  const { accountType } = useAccountType();
  const role = devRoleOverride() ?? mapRoleFor(Boolean(user), accountType);
  const [scope, setScope] = useMapScope();
  const { data: mics = [] } = useOpenMics();
  const { skips } = useMicSkips();
  const liveFeaturedMicIds = useFeaturedMicIds();
  const featuredMicIds = useDevFeatured(liveFeaturedMicIds);

  // A comedian's map is mics only, so neither of these is fetched for one.
  const { shows } = useShowMapMics(role !== "comedian");
  const ownMicIds = useMyMicIds(role === "producer");

  const visible = useMemo(
    () =>
      visibleMapMics({
        role,
        scope,
        mics,
        shows,
        featuredMicIds,
        ownMicIds,
        skips,
        now,
      }),
    [role, scope, mics, shows, featuredMicIds, ownMicIds, skips, now],
  );

  const openMic = (mic: Parameters<typeof micIdOf>[0]) => {
    const id = micIdOf(mic);
    if (id) navigate(`/v3/mic/${encodeURIComponent(id)}`);
  };

  const toggle = visible.showScopeToggle ? (
    <MapScopeToggle value={scope} onChange={setScope} floating={!isDesktop} />
  ) : null;

  return (
    <div className="absolute inset-0" style={{ top: isDesktop ? 68 : 0 }}>
      <SEO
        title="Map of NYC open mics | Comediq"
        description="Every open mic in New York on one map. What is happening now, and what is on next."
      />
      {isDesktop ? (
        <MapSplitView
          mics={visible.mics}
          onMicSelect={openMic}
          featuredMicIds={visible.featuredMicIds}
          listHeader={toggle}
          title={scopeTitle(scope, visible.showScopeToggle)}
        />
      ) : (
        <>
          <OpenMicsMapRefactored
            variant="full"
            mics={visible.mics}
            onMicSelect={openMic}
            featuredMicIds={visible.featuredMicIds}
          />
          {/* The phone map is full bleed, so the toggle floats over it: on the
              left, clear of the zoom controls on the right, and one row down so
              it does not sit on top of the map's own "Legend" link. */}
          {toggle && (
            <div className="pointer-events-none absolute left-2 top-9 z-20">{toggle}</div>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Dev only: `?mapRole=comedian` draws someone else's map without signing in as
 * them, which is how the screenshots in docs/design/map-bubbles-v2/ were taken.
 * Compiled out of the production bundle, same as the `__cqMap` handle the map
 * exposes for the zoom checks.
 */
function devRoleOverride(): MapRole | null {
  if (!import.meta.env?.DEV || typeof window === "undefined") return null;
  const asked = new URLSearchParams(window.location.search).get("mapRole");
  return asked === "audience" || asked === "comedian" || asked === "producer" ? asked : null;
}

/**
 * Dev only: `?featuredMic=<mic id>` adds one id to the featured set, so the
 * 56px bubble and its sky ring can be photographed on a day when nothing is
 * actually promoted. There is usually no live placement, and writing a real
 * `mic_map_promotions` row to take a screenshot would show a paid spot to the
 * public for free.
 */
function useDevFeatured(live: ReadonlySet<string>): ReadonlySet<string> {
  return useMemo(() => {
    if (!import.meta.env?.DEV || typeof window === "undefined") return live;
    const asked = new URLSearchParams(window.location.search).get("featuredMic");
    return asked ? new Set([...live, asked]) : live;
  }, [live]);
}

/** The desktop list's heading follows the toggle. */
function scopeTitle(scope: string, isComedian: boolean): string {
  if (!isComedian) return "Shows this week";
  if (scope === "all") return "Every mic on the map";
  if (scope === "week") return "Mics this week";
  return "Mics tonight near you";
}
