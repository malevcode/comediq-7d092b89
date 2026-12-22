import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { fetchGraveyard } from "@/api/micStatus";
import { DeadMic } from "@/components/mic/DeadMic";

/** Every mic that used to run at one venue. Loaded only when opened, to save egress. */
export default function VenuePastMics({ venueSlug }: { venueSlug: string }) {
  const [open, setOpen] = useState(false);
  const { data, isError } = useQuery({
    queryKey: ["micStatus", "graveyard", venueSlug],
    queryFn: () => fetchGraveyard(venueSlug),
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });

  return (
    <div className="mt-3 text-[#08142B]">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-[44px] text-sm font-semibold text-[#1E4894] underline underline-offset-2">
        {open ? "Hide past mics" : "Past mics here"}
      </button>
      {open && isError && <p className="text-sm">We could not load these. Try again.</p>}
      {open && !data && !isError && <p className="text-sm">Loading…</p>}
      {open && data?.length === 0 && <p className="text-sm">No past mics on file for this venue.</p>}
      {open && !!data?.length && <ul className="m-0 divide-y p-0">{data.map((mic) => <DeadMic key={mic.id} mic={mic} />)}</ul>}
    </div>
  );
}
