import { ChevronDown } from "lucide-react";
import { MIC_LIST_CITIES, useMicListCity } from "@/hooks/useMicListCity";

/**
 * "City" for the mic list, in settings beside Appearance (2026-12-29).
 * Used in the phone menu, the desktop Settings popover and /profile.
 * Built for the blue site chrome, like AppearanceSetting.
 */
export function CitySetting({ idPrefix = "city", className = "" }: { idPrefix?: string; className?: string }) {
  const { city, setCity } = useMicListCity();
  const id = `${idPrefix}-select`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-[15px] font-semibold text-comediq-cream">
        City <span className="font-normal text-[#D2DCF0]">(mic lists)</span>
      </label>
      <div className="relative">
        <select
          id={id}
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="min-h-11 w-full appearance-none rounded-xl border border-white/30 bg-white/10 pl-3 pr-10 text-[15px] font-bold text-comediq-cream focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-comediq-cream"
        >
          {MIC_LIST_CITIES.map((c) => (
            <option key={c.value} value={c.value} className="bg-white text-[#0C1D3D]">
              {c.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-comediq-cream" aria-hidden="true" />
      </div>
    </div>
  );
}

export default CitySetting;
