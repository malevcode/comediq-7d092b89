import { useCallback, useEffect, useState } from "react";

/**
 * Light or dark for the mic list only (2026-12-29 feedback: the list was too
 * dark to read small text like the location).
 *
 * The rest of the site stays forced dark by ThemeProvider in App.tsx. This is
 * a separate, scoped switch: it starts from the phone or computer's own
 * setting and remembers a choice once someone taps the toggle. Every list on
 * the page shares it, through a window event.
 */
export type MicListTheme = "light" | "dark";

const STORAGE_KEY = "comediq-mic-list-theme";
const EVENT_NAME = "comediq:mic-list-theme";

function readStored(): MicListTheme | null {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
}

function readSystem(): MicListTheme {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

function initialTheme(): MicListTheme {
  if (typeof window === "undefined") return "light";
  return readStored() ?? readSystem();
}

export function useMicListTheme() {
  const [theme, setThemeState] = useState<MicListTheme>(initialTheme);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPick = (e: Event) => {
      const next = (e as CustomEvent<MicListTheme>).detail;
      if (next === "light" || next === "dark") setThemeState(next);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setThemeState(readStored() ?? readSystem());
    };
    // Follow the device setting live, until someone picks one themselves.
    let mq: MediaQueryList | null = null;
    const onSystem = () => {
      if (!readStored()) setThemeState(readSystem());
    };
    try {
      mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener?.("change", onSystem);
    } catch {
      mq = null;
    }
    window.addEventListener(EVENT_NAME, onPick);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT_NAME, onPick);
      window.removeEventListener("storage", onStorage);
      mq?.removeEventListener?.("change", onSystem);
    };
  }, []);

  const setTheme = useCallback((next: MicListTheme) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private mode or storage off: the choice still holds for this visit.
    }
    setThemeState(next);
    try {
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }));
    } catch {
      // Very old browsers without CustomEvent: only this list changes.
    }
  }, []);

  return { theme, setTheme };
}
