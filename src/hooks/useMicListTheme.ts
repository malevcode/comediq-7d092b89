import { useCallback, useEffect, useState } from "react";

/**
 * Light or dark for the mic list only (2026-12-29 feedback: the list was too
 * dark to read small text like the location).
 *
 * The rest of the site stays forced dark by ThemeProvider in App.tsx. This is
 * a separate, scoped switch.
 *
 * Two values:
 *   setting: what the person picked, "light", "dark" or "system"
 *            ("Match my device", the default).
 *   theme:   what the list actually shows, always "light" or "dark".
 *
 * The picker lives in settings (the site menu and /profile), not in the list.
 * Every place shares one stored value and updates live: a window event for
 * this tab, the storage event for other tabs, and the device setting when
 * "Match my device" is on.
 */
export type MicListTheme = "light" | "dark";
export type MicListThemeSetting = MicListTheme | "system";

export const MIC_LIST_THEME_OPTIONS: Array<{ value: MicListThemeSetting; label: string }> = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Match my device" },
];

const STORAGE_KEY = "comediq-mic-list-theme";
const EVENT_NAME = "comediq:mic-list-theme";

function readSetting(): MicListThemeSetting {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v === "light" || v === "dark" || v === "system" ? v : "system";
  } catch {
    return "system";
  }
}

function readSystem(): MicListTheme {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

function resolve(setting: MicListThemeSetting): MicListTheme {
  return setting === "system" ? readSystem() : setting;
}

export function useMicListTheme() {
  const [setting, setSettingState] = useState<MicListThemeSetting>(() =>
    typeof window === "undefined" ? "system" : readSetting(),
  );
  const [theme, setThemeState] = useState<MicListTheme>(() =>
    typeof window === "undefined" ? "light" : resolve(readSetting()),
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => {
      const s = readSetting();
      setSettingState(s);
      setThemeState(resolve(s));
    };
    const onPick = () => sync();
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) sync();
    };
    let mq: MediaQueryList | null = null;
    try {
      mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener?.("change", sync);
    } catch {
      mq = null;
    }
    window.addEventListener(EVENT_NAME, onPick);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT_NAME, onPick);
      window.removeEventListener("storage", onStorage);
      mq?.removeEventListener?.("change", sync);
    };
  }, []);

  const setSetting = useCallback((next: MicListThemeSetting) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private mode or storage off: the choice still holds for this visit.
    }
    setSettingState(next);
    setThemeState(resolve(next));
    try {
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }));
    } catch {
      // Very old browsers without CustomEvent: only this place changes.
    }
  }, []);

  /** Kept for older callers (MicListThemeToggle): picks light or dark directly. */
  const setTheme = useCallback((next: MicListTheme) => setSetting(next), [setSetting]);

  return { theme, setting, setSetting, setTheme };
}
