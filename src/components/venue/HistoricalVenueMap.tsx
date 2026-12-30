import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

import { getMapboxToken } from "@/components/map/MapInitializer";
import { COMEDIQ_Q_INSET, COMEDIQ_Q_LOGO } from "@/lib/brand";
import { v3colors } from "@/theme/v3";
import type { VenueHistoryRow } from "@/api/venueHistory";
import { initialsOf } from "@/utils/venues";
import { ACTIVITY_STYLE, venueActivity } from "@/utils/venueHistory";

/**
 * The map behind Historical mics.
 *
 * Same marker style as /open-mics: a round bubble per venue with two-letter
 * initials, the real Q mark for Comediq-run rooms, built on the same
 * `.cq-bubble` CSS so the two maps cannot drift apart visually.
 *
 * The one difference this page needs: a venue with no mic running now is drawn
 * at half opacity, because most of this page is history.
 *
 * Venues with no coordinates are not plotted; the list is where they live. The
 * caller says how many that is.
 */

const NYC_CENTER: [number, number] = [-73.935242, 40.73061];
const BUBBLE_SIZE_RUNNING = 42;
const BUBBLE_SIZE_PAST = 34;

interface Props {
  venues: VenueHistoryRow[];
  onSelect: (slug: string) => void;
  /** The venue drawn as picked. Null means nothing is picked. */
  selectedSlug?: string | null;
  /** Called on every way out: empty map, the same marker again, Escape. */
  onDeselect?: () => void;
  /** Only /historical-mics asks for the arch. Every other map stays square. */
  shape?: "plain" | "tombstone";
}

export default function HistoricalVenueMap({
  venues,
  onSelect,
  selectedSlug = null,
  onDeselect,
  shape = "plain",
}: Props) {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const onSelectRef = useRef(onSelect);
  const onDeselectRef = useRef(onDeselect);
  const selectedRef = useRef(selectedSlug);
  /** The arch radius in px, which is half the container width. */
  const [archRadius, setArchRadius] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onSelectRef.current = onSelect;
    onDeselectRef.current = onDeselect;
    selectedRef.current = selectedSlug;
  }, [onSelect, onDeselect, selectedSlug]);

  const plottable = useMemo(
    () =>
      venues.filter(
        (venue) => typeof venue.latitude === "number" && typeof venue.longitude === "number",
      ),
    [venues],
  );

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      const token = await getMapboxToken();
      if (cancelled) return;
      if (!token) {
        setError("A Mapbox token is needed to show the map. The list has every venue.");
        return;
      }
      if (!containerRef.current || mapRef.current) return;

      mapboxgl.accessToken = token;
      const map = new mapboxgl.Map({
        container: containerRef.current,
        style: "mapbox://styles/mapbox/streets-v12",
        center: NYC_CENTER,
        zoom: 11,
        minZoom: 8,
        maxZoom: 18,
      });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-right");
      map.on("load", () => !cancelled && setReady(true));
      mapRef.current = map;
    };

    void init();
    return () => {
      cancelled = true;
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  /**
   * Put every venue in the current filter on screen.
   *
   * This is what deselecting does, rather than restoring wherever the camera
   * used to be: after letting go of one room you want to see the whole set
   * again. Padding leaves space for the arch at the top, which overlaps the
   * map, and for the zoom buttons at the bottom right.
   */
  const fitAll = useCallback(
    (animate = true) => {
      const map = mapRef.current;
      if (!map || plottable.length === 0) return;

      // The tombstone opens on the New York scene (Dec 30, 2026): fit to the
      // NYC rooms when there are any; rooms elsewhere are still on the map.
      const inNyc = (v: (typeof plottable)[number]) =>
        (v.latitude as number) > 40.45 && (v.latitude as number) < 41.0 && (v.longitude as number) > -74.3 && (v.longitude as number) < -73.65;
      const nyc = shape === "tombstone" ? plottable.filter(inNyc) : [];
      const focus = nyc.length > 0 ? nyc : plottable;
      const bounds = new mapboxgl.LngLatBounds();
      for (const venue of focus) {
        bounds.extend([venue.longitude as number, venue.latitude as number]);
      }
      map.fitBounds(bounds, {
        padding: { top: shape === "tombstone" ? 110 : 48, bottom: 64, left: 48, right: 64 },
        maxZoom: 14,
        duration: animate ? 600 : 0,
      });
    },
    [plottable, shape],
  );

  // Clicking the map itself, meaning not a marker, lets go of the selection.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const handle = () => {
      if (selectedRef.current) onDeselectRef.current?.();
    };
    map.on("click", handle);
    return () => {
      map.off("click", handle);
    };
  }, [ready]);

  // Escape does the same.
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape" && selectedRef.current) onDeselectRef.current?.();
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);

  /**
   * Nothing picked: show everything. This covers the filters too, because a
   * filter change replaces `plottable` and the page clears the selection.
   */
  useEffect(() => {
    if (!ready || selectedSlug) return;
    fitAll();
  }, [ready, selectedSlug, fitAll]);

  /** Picked: go to it. */
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !selectedSlug) return;
    const venue = plottable.find((row) => row.slug === selectedSlug);
    if (!venue) return;
    map.flyTo({
      center: [venue.longitude as number, venue.latitude as number],
      zoom: Math.max(map.getZoom(), 15),
      duration: 600,
    });
  }, [ready, selectedSlug, plottable]);

  /**
   * The tombstone arch is a half circle, so its radius has to be half the
   * container's width in pixels; a percentage would give an ellipse. Measured
   * rather than assumed, and the map is told to resize in the same pass so the
   * tiles fill the new shape instead of leaving a blank wedge.
   */
  useEffect(() => {
    if (shape !== "tombstone") return;
    const shell = shellRef.current;
    if (!shell) return;

    const measure = () => {
      // offsetWidth, not clientWidth: border-radius is drawn on the OUTER edge,
      // and clientWidth leaves out the 9px white border, which would make the
      // arch 9px shy of a true half circle.
      setArchRadius(shell.offsetWidth / 2);
      mapRef.current?.resize();
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(shell);
    return () => observer.disconnect();
  }, [shape, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;

    markersRef.current.forEach((marker) => marker.remove());

    // Past rooms first, so a room running now is painted on top of them.
    const ordered = [...plottable].sort(
      (a, b) => Number(a.currently_running) - Number(b.currently_running),
    );

    markersRef.current = ordered.map((venue) => {
      const size = venue.currently_running ? BUBBLE_SIZE_RUNNING : BUBBLE_SIZE_PAST;
      const wrap = document.createElement("div");

      const button = document.createElement("button");
      button.type = "button";
      button.className = "cq-bubble-btn";
      button.style.width = `${size}px`;
      button.style.height = `${size}px`;
      button.setAttribute(
        "aria-label",
        `${venue.name}, ${venue.total_open_mics} ${
          venue.total_open_mics === 1 ? "mic" : "mics"
        }, ${ACTIVITY_STYLE[venueActivity(venue)].label}`,
      );

      const activity = venueActivity(venue);
      const style = ACTIVITY_STYLE[activity];

      const bubble = document.createElement("span");
      bubble.className = "cq-bubble";
      bubble.style.width = `${size}px`;
      bubble.style.height = `${size}px`;
      bubble.style.left = "0px";
      // Colour carries the status now, so nothing is faded. A white bubble at
      // half opacity would simply disappear against the map.
      bubble.style.opacity = "1";

      if (venue.has_comediq_run) {
        // A room Comediq runs itself keeps the Q mark, on the white disc the
        // logo is drawn for, with its status as a ring around the outside.
        bubble.style.backgroundColor = v3colors.white;
        bubble.style.backgroundImage = `url(${COMEDIQ_Q_LOGO})`;
        bubble.style.backgroundSize = COMEDIQ_Q_INSET;
        bubble.style.backgroundRepeat = "no-repeat";
        bubble.style.backgroundPosition = "center";
        bubble.style.boxShadow = `0 0 0 3px ${style.bg}, 0 4px 12px rgba(8,20,43,.28)`;
      } else {
        bubble.style.background = style.bg;
        bubble.style.color = style.fg;
        bubble.style.fontSize = `${Math.round(size * 0.34)}px`;
        bubble.textContent = initialsOf(venue.name);
        // A white bubble needs its own edge or it vanishes on pale map tiles.
        if (activity === "inactive") {
          bubble.style.border = `2px solid ${v3colors.border}`;
          bubble.style.boxShadow = "0 2px 8px rgba(8,20,43,.22)";
        }
      }

      button.appendChild(bubble);
      if (venue.slug === selectedSlug) {
        bubble.style.boxShadow = `0 0 0 4px ${v3colors.royal}, 0 6px 16px rgba(8,20,43,.35)`;
      }

      button.addEventListener("click", (event) => {
        event.stopPropagation();
        // The same marker again lets go, which is one of the ways out.
        if (selectedRef.current === venue.slug) onDeselectRef.current?.();
        else onSelectRef.current(venue.slug);
      });
      wrap.appendChild(button);

      return new mapboxgl.Marker({ element: wrap, anchor: "center" })
        .setLngLat([venue.longitude as number, venue.latitude as number])
        .addTo(map);
    });
  }, [ready, plottable, selectedSlug]);

  const tombstone = shape === "tombstone";

  return (
    <div
      ref={shellRef}
      data-testid="venue-map-shell"
      className="relative h-full w-full overflow-hidden"
      style={
        tombstone
          ? {
              // Flat bottom, straight sides, a full half circle on top.
              borderRadius: `${archRadius}px ${archRadius}px 0 0`,
              border: `9px solid ${v3colors.white}`,
              boxShadow: "0 10px 30px rgba(8,20,43,.18)",
              boxSizing: "border-box",
            }
          : undefined
      }
    >
      <div ref={containerRef} className="h-full w-full" />
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/85 px-6 text-center text-sm">
          {error}
        </div>
      )}
      {/* The same bubble CSS the /open-mics map uses. */}
      <style>{`
        .cq-bubble-btn{position:relative;display:block;background:none;border:0;padding:0;cursor:pointer}
        .cq-bubble{position:absolute;top:0;border-radius:9999px;border:2.5px solid #fff;box-shadow:0 4px 12px rgba(8,20,43,.28);background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center;font-weight:800;letter-spacing:-.02em;overflow:hidden;box-sizing:border-box}
        .cq-bubble-btn:focus-visible{outline:3px solid #8FC2F5;outline-offset:3px;border-radius:9999px}
      `}</style>
    </div>
  );
}
