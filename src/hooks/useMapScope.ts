import { useCallback, useState } from 'react';

import { DEFAULT_MAP_SCOPE, isMapScope, type MapScope } from '@/utils/mapAudience';

const STORAGE_KEY = 'comediq.map.scope';

/**
 * The comedian map's Tonight / This week / All mics choice, remembered.
 *
 * Every read and write is wrapped: `localStorage` throws outright in Safari's
 * private mode and when a browser is set to block site data, and a map that
 * will not render because it could not remember a toggle is a worse map than
 * one that forgets.
 */
function readStoredScope(): MapScope {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isMapScope(stored) ? stored : DEFAULT_MAP_SCOPE;
  } catch {
    return DEFAULT_MAP_SCOPE;
  }
}

export function useMapScope(): [MapScope, (next: MapScope) => void] {
  const [scope, setScope] = useState<MapScope>(readStoredScope);

  const choose = useCallback((next: MapScope) => {
    setScope(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Forgetting the choice is the whole cost of this failing.
    }
  }, []);

  return [scope, choose];
}
