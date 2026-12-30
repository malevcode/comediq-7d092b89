import { ChevronDown } from "lucide-react";
import { MIC_LIST_CITIES, useMicListCity } from "@/hooks/useMicListCity";
import { MIC_LIST_THEME_OPTIONS, useMicListTheme } from "@/hooks/useMicListTheme";

/**
 * City and Appearance as two small dropdowns on one line, for the phone menu
 * (Adam, 2026-12-30: the full-size buttons took up half the menu). Same stored
 * values as CitySetting and AppearanceSetting, which /profile and the desktop
 * Settings popover still use.
 */
export function MenuSettingsRow() {
  const { city, setCity } = useMicListCity();
  const { setting, setSetting } = useMicListTheme();
  const selectClass =
    "h-9 w-full appearance-none rounded-lg border border-white/30 bg-white/10 pl-2.5 pr-7 text-[13px] font-semibold text-comediq-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comediq-cream";
  const chevron = (
    <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-comediq-cream" aria-hidden="true" />
  );
  return (
    <div className="flex items-center gap-2">
      <div className="relative min-w-0 flex-1">
        <select aria-label="City for mic lists" value={city} onChange={(e) => setCity(e.target.value)} className={selectClass}>
          {MIC_LIST_CITIES.map((c) => (
            <option key={c.value} value={c.value} className="bg-white text-[#0C1D3D]">
              {c.label}
            </option>
          ))}
        </select>
        {chevron}
      </div>
      <div className="relative min-w-0 flex-1">
        <select
          aria-label="Appearance for mic lists"
          value={setting}
          onChange={(e) => setSetting(e.target.value as typeof setting)}
          className={selectClass}
        >
          {MIC_LIST_THEME_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value} className="bg-white text-[#0C1D3D]">
              {label}
            </option>
          ))}
        </select>
        {chevron}
      </div>
    </div>
  );
}

export default MenuSettingsRow;
