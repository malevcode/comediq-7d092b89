import { useState, type ReactNode } from "react";
import type { OpenMic } from "@/types/openMic";
import OpenMicsDetailedList from "@/components/OpenMicsDetailedList";
import SkyBackdrop from "@/components/mic/SkyBackdrop";
import { useMicListTheme } from "@/hooks/useMicListTheme";
import "@/components/mic/micListTheme.css";

/**
 * The one look for every page that lists mics (Perform, Free mics, Beginner
 * mics, neighborhood pages): the sky, the light/dark choice from settings and
 * the standard mic card with Register in the same spot.
 */
export function MicListPageShell({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { theme } = useMicListTheme();
  return (
    <div className={`mq mq-surface min-h-screen pb-20 ${className}`} data-mq-theme={theme}>
      <SkyBackdrop />
      <div className="relative">{children}</div>
    </div>
  );
}

/** The standard mic cards for any list of mics. */
export function StandardMicCards({ mics, pageSize = 24 }: { mics: OpenMic[]; pageSize?: number }) {
  const [visibleCount, setVisibleCount] = useState(pageSize);
  return (
    <OpenMicsDetailedList
      mics={mics}
      visibleCount={visibleCount}
      setVisibleCount={setVisibleCount}
      showSponsor={false}
      pageSize={pageSize}
    />
  );
}
