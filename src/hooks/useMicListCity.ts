import { useCallback, useEffect, useState } from "react";

/**
 * The city the mic list shows (2026-12-29: moved from the list's search row
 * into settings, next to Appearance).
 *
 * Saved on this device. Default is the last city picked, else New York.
 * Same live-update pattern as useMicListTheme: a window event for this tab,
 * the storage event for other tabs.
 */
export const MIC_LIST_CITIES: Array<{ value: string; label: string; short: string }> = [
  { value: "New York", label: "New York City", short: "NY" },
  { value: "Upstate NY", label: "Hudson Valley", short: "HV" },
  { value: "Los Angeles", label: "Los Angeles", short: "LA" },
  { value: "Austin", label: "Austin", short: "ATX" },
];

export const DEFAULT_MIC_LIST_CITY = "New York";
const STORAGE_KEY = "comediq-mic-list-city";
const EVENT_NAME = "comediq:mic-list-city";

export function readMicListCity(): string {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v && MIC_LIST_CITIES.some((c) => c.value === v) ? v : DEFAULT_MIC_LIST_CITY;
  } catch {
    return DEFAULT_MIC_LIST_CITY;
  }
}

export function useMicListCity() {
  const [city, setCityState] = useState<string>(() =>
    typeof window === "undefined" ? DEFAULT_MIC_LIST_CITY : readMicListCity(),
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => setCityState(readMicListCity());
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) sync();
    };
    window.addEventListener(EVENT_NAME, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT_NAME, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setCity = useCallback((next: string) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage off: the choice still holds for this visit.
    }
    setCityState(next);
    try {
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }));
    } catch {
      // Very old browsers: only this place changes.
    }
  }, []);

  return { city, setCity };
}
