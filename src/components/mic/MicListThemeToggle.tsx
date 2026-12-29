import type { MicListTheme } from "@/hooks/useMicListTheme";
import "@/components/mic/micListTheme.css";

/** Small Light / Dark switch for the mic list header. Must sit inside a .mq wrapper. */
export function MicListThemeToggle({
  theme,
  onChange,
  className = "",
}: {
  theme: MicListTheme;
  onChange: (t: MicListTheme) => void;
  className?: string;
}) {
  return (
    <div className={`mq-toggle ${className}`} role="group" aria-label="Mic list colours">
      <button type="button" aria-pressed={theme === "light"} onClick={() => onChange("light")}>
        Light
      </button>
      <button type="button" aria-pressed={theme === "dark"} onClick={() => onChange("dark")}>
        Dark
      </button>
    </div>
  );
}

export default MicListThemeToggle;
