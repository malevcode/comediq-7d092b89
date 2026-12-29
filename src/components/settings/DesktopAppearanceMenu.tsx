import { Settings } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AppearanceSetting } from "@/components/settings/AppearanceSetting";
import { CitySetting } from "@/components/settings/CitySetting";

/**
 * Desktop nav entry for settings (City and Appearance; renamed from "Appearance" 2026-12-29). On phones the same setting sits in the
 * hamburger sheet; desktop has no menu for most people, so this small labelled
 * button opens it in a popover.
 */
export function DesktopAppearanceMenu() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-[15px] font-medium text-comediq-cream hover:text-comediq-accent focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-comediq-cream"
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
          Settings
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="z-[200] w-80 rounded-2xl border border-white/15 bg-comediq-blue p-4 text-comediq-cream shadow-[0_16px_40px_rgba(12,29,61,0.45)]"
      >
        <CitySetting idPrefix="nav-city" className="mb-4" />
        <AppearanceSetting idPrefix="nav-appearance" />
      </PopoverContent>
    </Popover>
  );
}

export default DesktopAppearanceMenu;
