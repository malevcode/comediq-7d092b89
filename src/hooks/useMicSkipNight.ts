import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchUpcomingMicSkips, type MicSkip } from "@/hooks/useMicSkips";
import { isoDateOf } from "@/utils/venues";

/**
 * The Skip button on a mic card.
 *
 * Anyone signed in can tap it. It writes a skip for the mic's next night
 * (`skip_mic_night`), and the card turns light red. It ends one of two ways:
 * the week passes (skips are dated, so a past one is simply ignored), or someone
 * hits the check to say the mic is on (`reconfirm_mic_night`).
 */

/** A skip counts as "this week" when it falls in the next 7 days. */
function isThisWeek(skipDate: string): boolean {
  const today = new Date();
  const end = new Date(today);
  end.setDate(end.getDate() + 6);
  return skipDate >= isoDateOf(today) && skipDate <= isoDateOf(end);
}

export function useMicSkipNight(micUniqueIdentifier?: string) {
  const queryClient = useQueryClient();

  // Same query (and cache) the map already uses for skipped nights.
  const { data } = useQuery({
    queryKey: ["mic-skips", "upcoming"],
    queryFn: fetchUpcomingMicSkips,
    staleTime: 1000 * 60 * 5,
    enabled: !!micUniqueIdentifier,
  });

  const thisWeek = (data ?? []).filter(
    (skip: MicSkip) => skip.mic_id === micUniqueIdentifier && isThisWeek(skip.skip_date),
  );

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["mic-skips"] });
    queryClient.invalidateQueries({ queryKey: ["mic-changes"] });
    queryClient.invalidateQueries({ queryKey: ["micStatus"] });
  };

  const skipMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await (supabase as any).rpc("skip_mic_night", {
        p_mic_id: micUniqueIdentifier,
      });
      if (error) throw error;
      return data as { status: "skipped" | "already_skipped"; skip_date: string };
    },
    onSuccess: refresh,
  });

  const reconfirmMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await (supabase as any).rpc("reconfirm_mic_night", {
        p_mic_id: micUniqueIdentifier,
      });
      if (error) throw error;
      return data as { status: "reconfirmed"; cleared: number };
    },
    onSuccess: refresh,
  });

  return {
    /** Any skip this week turns the button red, whoever set it. */
    skippedThisWeek: thisWeek.length > 0,
    /** Only a skip a comic tapped can be cleared by the check button. */
    userSkippedThisWeek: thisWeek.some((skip) => skip.source === "user_report"),
    skipNight: skipMutation.mutateAsync,
    reconfirmNight: reconfirmMutation.mutateAsync,
    isSkipping: skipMutation.isPending,
    isReconfirming: reconfirmMutation.isPending,
  };
}
