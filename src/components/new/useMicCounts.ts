import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface MicCounts {
  active_mics: number;
  active_rooms: number;
  inactive_mics: number;
  all_rooms: number;
}

/** Live counts from public.mic_list_counts() (open_mics_historical). Counts only, no rows. */
export function useMicCounts() {
  return useQuery({
    queryKey: ["mic_list_counts"],
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<MicCounts | null> => {
      const { data, error } = await supabase.rpc("mic_list_counts" as never);
      if (error) return null;
      const rows = data as unknown;
      const row = Array.isArray(rows) ? rows[0] : rows;
      return (row as MicCounts) ?? null;
    },
  });
}

export interface MicCountsV2 extends MicCounts {
  active_cities: number;
  city_names: string[] | null;
}

/** v2 adds the real number of cities with active mics and their names (mic_list_counts_v2). */
export function useMicCountsV2() {
  return useQuery({
    queryKey: ["mic_list_counts_v2"],
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<MicCountsV2 | null> => {
      const { data, error } = await supabase.rpc("mic_list_counts_v2" as never);
      if (error) return null;
      const rows = data as unknown;
      const row = Array.isArray(rows) ? rows[0] : rows;
      return (row as MicCountsV2) ?? null;
    },
  });
}
