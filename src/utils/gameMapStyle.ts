// The two game-style map looks, Game Day and Game Night, and who gets which.
//
// Designed in docs/design/map-styles/comediq-game-{day,night}.json against the
// OpenMapTiles schema. Ported here to the Mapbox Streets v8 tiles we already
// load, so this is a style built in code over the same tiles: no Mapbox Studio
// style, no new subscription, no extra API calls. Only the layers below are
// drawn: no POI icons, no street names, nothing but neighborhood labels.
//
// Pure on purpose: no React, no Mapbox import. This file is kept identical to
// the app's `src/utils/gameMapStyle.ts` (comediq-app).

/** What the person picked in Profile. Stored as profiles.map_theme. */
export type MapThemeSetting = 'auto' | 'day' | 'night';
/** The look actually drawn. */
export type MapTheme = 'day' | 'night';

export const MAP_THEME_SETTINGS: ReadonlyArray<{ value: MapThemeSetting; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'day', label: 'Day' },
  { value: 'night', label: 'Night' },
];

export function isMapThemeSetting(value: unknown): value is MapThemeSetting {
  return value === 'auto' || value === 'day' || value === 'night';
}

/**
 * Which look to draw.
 *
 * A picked Day or Night always wins. On Auto, comedians get Game Night and
 * everyone else (audience, producers, signed out) gets Game Day. `mapRole` is
 * the output of `mapRoleFor` in mapAudience.ts, so the look follows the same
 * rule as what the map shows: the mic map is night, the show map is day.
 */
export function resolveMapTheme(
  setting: string | null | undefined,
  mapRole: 'audience' | 'comedian' | 'producer'
): MapTheme {
  if (setting === 'day' || setting === 'night') return setting;
  return mapRole === 'comedian' ? 'night' : 'day';
}

export interface GameMapColors {
  land: string;
  water: string;
  park: string;
  building: string;
  buildingOpacity: number;
  minorRoad: string;
  majorRoad: string;
  label: string;
  labelHalo: string;
}

export const GAME_MAP_COLORS: Record<MapTheme, GameMapColors> = {
  day: {
    land: '#93A1D9',
    water: '#7CC2F0',
    park: '#86B78F',
    building: '#A7B2E3',
    buildingOpacity: 0.55,
    minorRoad: '#F4F5FB',
    majorRoad: '#F1E7CF',
    label: '#1E4894',
    labelHalo: '#F4F5FB',
  },
  night: {
    land: '#26319E',
    water: '#100C45',
    park: '#2F6FC9',
    building: '#2E3BB3',
    buildingOpacity: 0.55,
    minorRoad: '#3F52C8',
    majorRoad: '#8FC2F5',
    label: '#DCEBFF',
    labelHalo: '#100C45',
  },
};

const MINOR_ROADS = ['street', 'street_limited', 'service', 'tertiary', 'tertiary_link'];
const MAJOR_ROADS = [
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'trunk',
  'trunk_link',
  'motorway',
  'motorway_link',
];

/** Widths from the design, by zoom. */
const MINOR_WIDTH = ['interpolate', ['exponential', 1.6], ['zoom'], 12, 1, 15, 5, 17, 14];
const MAJOR_WIDTH = ['interpolate', ['exponential', 1.6], ['zoom'], 12, 2, 15, 9, 17, 24];

const lineRoads = (classes: string[]) => [
  'all',
  ['==', ['geometry-type'], 'LineString'],
  ['match', ['get', 'class'], classes, true, false],
];

/** A complete Mapbox style (spec v8) for one look. */
export function gameMapStyle(theme: MapTheme): Record<string, unknown> {
  const c = GAME_MAP_COLORS[theme];
  return {
    version: 8,
    name: theme === 'night' ? 'Comediq Game Night' : 'Comediq Game Day',
    glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
    sources: {
      streets: { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' },
    },
    layers: [
      { id: 'game-land', type: 'background', paint: { 'background-color': c.land } },
      {
        id: 'game-park',
        type: 'fill',
        source: 'streets',
        'source-layer': 'landuse',
        filter: ['==', ['get', 'class'], 'park'],
        paint: { 'fill-color': c.park },
      },
      {
        id: 'game-water',
        type: 'fill',
        source: 'streets',
        'source-layer': 'water',
        paint: { 'fill-color': c.water },
      },
      {
        id: 'game-building',
        type: 'fill',
        source: 'streets',
        'source-layer': 'building',
        minzoom: 13,
        paint: { 'fill-color': c.building, 'fill-opacity': c.buildingOpacity },
      },
      {
        id: 'game-road-minor',
        type: 'line',
        source: 'streets',
        'source-layer': 'road',
        filter: lineRoads(MINOR_ROADS),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': c.minorRoad, 'line-width': MINOR_WIDTH },
      },
      {
        id: 'game-road-major',
        type: 'line',
        source: 'streets',
        'source-layer': 'road',
        filter: lineRoads(MAJOR_ROADS),
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': c.majorRoad, 'line-width': MAJOR_WIDTH },
      },
      {
        id: 'game-neighborhood',
        type: 'symbol',
        source: 'streets',
        'source-layer': 'place_label',
        filter: ['==', ['get', 'class'], 'settlement_subdivision'],
        layout: {
          'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name']],
          'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'],
          'text-size': 13,
          'text-letter-spacing': 0.02,
        },
        paint: {
          'text-color': c.label,
          'text-halo-color': c.labelHalo,
          'text-halo-width': 1.5,
        },
      },
    ],
  };
}
