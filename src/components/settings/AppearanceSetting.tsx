import { MIC_LIST_THEME_OPTIONS, useMicListTheme } from "@/hooks/useMicListTheme";

/**
 * "Appearance (mic lists): Light / Dark / Match my device".
 *
 * Moved out of the mic list header into settings (2026-12-29). Used in the
 * site menu (phone sheet and the desktop Appearance button) and on /profile.
 * All of them share one stored value through useMicListTheme, so changing it
 * in one place updates the others, and any open list, right away.
 *
 * Built for the blue site chrome: cream text, a sky fill on the picked option.
 */
export function AppearanceSetting({
  idPrefix = "appearance",
  showHeading = true,
  className = "",
}: {
  idPrefix?: string;
  showHeading?: boolean;
  className?: string;
}) {
  const { setting, setSetting } = useMicListTheme();
  const headingId = `${idPrefix}-heading`;

  return (
    <div className={className}>
      {showHeading && (
        <div id={headingId} className="mb-2 text-[15px] font-semibold text-comediq-cream">
          Appearance <span className="font-normal text-[#D2DCF0]">(mic lists)</span>
        </div>
      )}
      <div
        className="grid grid-cols-3 gap-2"
        role="group"
        aria-labelledby={showHeading ? headingId : undefined}
        aria-label={showHeading ? undefined : "Appearance for mic lists"}
      >
        {MIC_LIST_THEME_OPTIONS.map(({ value, label }) => {
          const on = setting === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={on}
              onClick={() => setSetting(value)}
              className={`min-h-11 rounded-xl border px-2 text-sm font-bold leading-tight transition-[background-color,scale] duration-150 ease-out focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-comediq-cream active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                on
                  ? "border-[#8FC2F5] bg-[#8FC2F5] text-[#0C1D3D]"
                  : "border-white/30 bg-white/10 text-comediq-cream hover:bg-white/20"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default AppearanceSetting;
