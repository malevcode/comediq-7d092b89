import { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

import { getMapboxToken } from '@/components/map';
import { v3colors } from '@/theme/v3';

/**
 * A phone-shaped frame with a map of the venues Audience Premium members can
 * pick shows at. Coordinates come from Comediq's own open_mics_historical rows
 * (looked up 2026-12-24). Shown only after an NYE ticket is bought.
 */

export const PREMIUM_VENUES = [
  { name: 'St. Marks Comedy Club', lat: 40.729, lng: -73.98931 },
  { name: 'Brooklyn Art Haus', lat: 40.71347, lng: -73.955 },
  { name: 'Greenwich Village Comedy Club', lat: 40.72963, lng: -74.00105 },
  { name: 'Fear City Comedy Club', lat: 40.71526, lng: -73.99015 },
  { name: 'Broadway Comedy Club', lat: 40.76446, lng: -73.98567 },
  { name: 'The Grisly Pear', lat: 40.7645, lng: -73.9833 },
  { name: "Rodney's", lat: 40.76102, lng: -73.96058 },
  { name: 'Comic Strip Live', lat: 40.77483, lng: -73.95362 },
  { name: 'West Side Comedy Club', lat: 40.78078, lng: -73.98047 },
  { name: 'The Stand', lat: 40.73534, lng: -73.98847 },
];

export default function NyeVenueMap() {
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let map: mapboxgl.Map | null = null;
    let cancelled = false;
    getMapboxToken().then((token) => {
      if (cancelled || !token || !box.current) return;
      mapboxgl.accessToken = token;
      map = new mapboxgl.Map({
        container: box.current,
        style: 'mapbox://styles/mapbox/dark-v11',
        bounds: [
          [-74.012, 40.708],
          [-73.948, 40.785],
        ],
        fitBoundsOptions: { padding: 24 },
        interactive: false,
        attributionControl: false,
      });
      for (const v of PREMIUM_VENUES) {
        const el = document.createElement('div');
        el.textContent = v.name;
        el.style.cssText = `background:${v3colors.sky};color:#0B1730;font:700 10px/1.1 system-ui,sans-serif;padding:4px 7px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.5)`;
        new mapboxgl.Marker({ element: el }).setLngLat([v.lng, v.lat]).addTo(map);
      }
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, []);

  return (
    <div
      className="relative mx-auto mt-4 overflow-hidden"
      style={{
        width: 260,
        height: 520,
        borderRadius: 44,
        border: '10px solid #111',
        boxShadow: '0 0 0 2px #333, 0 18px 40px rgba(0,0,0,.6)',
        background: '#0B1730',
      }}
      aria-label="Map of Comediq Audience Premium venues in NYC"
      role="img"
    >
      <div ref={box} className="absolute inset-0" />
      <div
        className="absolute left-1/2 top-2 z-10 -translate-x-1/2 rounded-full"
        style={{ width: 90, height: 24, background: '#111' }}
      />
    </div>
  );
}
