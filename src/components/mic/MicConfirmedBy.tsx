import { useQuery } from "@tanstack/react-query";
import { UserRoundCheck } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { formatVerified } from "@/lib/seoShared";
import { lastConfirmedTime } from "@/utils/micConfirmation";

type Said = { name: string | null; at: string };

/** In a card's details: when the mic was last confirmed and the stage name of whoever tapped Confirm. */
export function MicConfirmedBy({ micId, lastConfirmedAt, lastVerifiedAt }: {
  micId: string; lastConfirmedAt?: string | null; lastVerifiedAt?: string | null;
}) {
  const { data, isLoading } = useQuery({
    // Under "mic-confirmation" so pressing Confirm refreshes this line too.
    queryKey: ["mic-confirmation", micId, "by"],
    // Both reads are public already: the confirmation, and the stage name (never an email or phone).
    queryFn: async (): Promise<Said[]> => {
      const { data, error } = await (supabase as any).from("mic_confirmations")
        .select("user_id, created_at").eq("mic_unique_identifier", micId)
        .order("created_at", { ascending: false }).limit(1);
      if (error) throw error;
      const row = data?.[0];
      if (!row) return [];
      const { data: person } = await (supabase as any).from("profile_display")
        .select("stage_name").eq("user_id", row.user_id).limit(1);
      return [{ name: person?.[0]?.stage_name?.trim() || null, at: row.created_at }];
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
      {said.map((row) => <p key={row.at} className="mt-1">{formatVerified(row.at)} by {row.name ?? "a comic on Comediq"}</p>)}
      {!unnamed && !said.length && <p className="mt-1">Nobody yet. Know it's on? Tap Confirm.</p>}
    </div>
  );
}
