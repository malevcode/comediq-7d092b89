import { useQuery } from "@tanstack/react-query";
import { UserRoundCheck } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { formatVerified } from "@/lib/seoShared";
import { lastConfirmedTime } from "@/utils/micConfirmation";

type Said = { who: "host" | "comic" | "admin" | "checkins" | "guest"; name: string | null; at: string };

const byline = ({ who, name }: Said) =>
  who === "host" ? (name ? `${name}, the host` : "the host")
  : who === "admin" ? "the Comediq team"
  : who === "checkins" ? "comics who checked in there"
  : who === "guest" ? "a visitor"
  : name ?? "a comic on Comediq";

/** In a card's details: when the mic was last confirmed and who said so. Host and comic each get a line. */
export function MicConfirmedBy({ micId, lastConfirmedAt, lastVerifiedAt }: {
  micId: string; lastConfirmedAt?: string | null; lastVerifiedAt?: string | null;
}) {
  const { data, isLoading } = useQuery({
    // Under "mic-confirmation" so pressing Confirm refreshes this line too.
    queryKey: ["mic-confirmation", micId, "by"],
    queryFn: async (): Promise<Said[]> => {
      const { data, error } = await (supabase as any).rpc("mic_confirmed_by_v2", { p_mic: micId });
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    },
    staleTime: 60 * 1000,
    retry: false,
  });
  if (isLoading) return null;

  const said = data ?? [];
  const last = formatVerified(lastConfirmedTime({ lastConfirmedAt, lastVerifiedAt })?.toISOString());
  // Older checks saved a date and no name. Show that date when it is newer than any name we have.
  const newest = said.length ? formatVerified(said[0].at) : null;
  const unnamed = last && last !== newest
    && (!said.length || lastConfirmedTime({ lastConfirmedAt, lastVerifiedAt })!.getTime() > new Date(said[0].at).getTime());

  return (
    <div className="text-xs">
      <span className="flex items-center gap-2 font-medium text-[#07111f] dark:text-white">
        <UserRoundCheck className="h-3 w-3" />Last confirmed
      </span>
      {unnamed && <p className="mt-1">{last}</p>}
      {said.map((row) => <p key={row.who} className="mt-1">{formatVerified(row.at)} by {byline(row)}</p>)}
      {!unnamed && !said.length && <p className="mt-1">Nobody yet. Know it's on? Tap Confirm.</p>}
    </div>
  );
}
