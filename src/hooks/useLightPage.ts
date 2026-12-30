import { useEffect } from "react";

/**
 * The site runs in dark mode by default. Pages that use the light sky
 * backdrop (Track sets, LaughPass, NYE, Add a listing) switch it off while
 * they are open, so shared components draw their light versions, and put it
 * back when you leave.
 */
export function useLightPage() {
  useEffect(() => {
    const root = document.documentElement;
    const hadDark = root.classList.contains("dark");
    root.classList.remove("dark");
    root.style.colorScheme = "light";
    return () => {
      if (hadDark) root.classList.add("dark");
      root.style.colorScheme = "";
    };
  }, []);
}
