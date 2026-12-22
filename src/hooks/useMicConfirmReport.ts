import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type ReportKind = "not_running" | "wrong_info" | "other";

/** points: 1 when this tap earned one. Once per mic per month, and never without an account. */
type ConfirmMicResult = { status: "confirmed" | "already_confirmed" | "host_said_over"; points: number };
type ReportMicResult = { status: "sent" | "deactivated"; points: number };

const currentMonth = () => new Date().toISOString().slice(0, 7);

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/**
 * Confirming is open to anybody. Reporting needs an account. `confirmedByMe` is
 * about this person only, so everyone can confirm the same mic and earn a point.
 */
export function useMicConfirmReport(micUniqueIdentifier: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const month = currentMonth();

  const mine = useQuery({
    queryKey: ["mic-confirmation", micUniqueIdentifier, "mine", user?.id, month],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("mic_confirm_taps")
        .select("id")
        .eq("mic_id", micUniqueIdentifier)
        .eq("user_id", user!.id)
        .eq("month", month)
        .limit(1);
      if (error) throw error;
      return (data?.length ?? 0) > 0;
    },
    enabled: !!user,
    staleTime: 60 * 1000,
  });

  const confirm = useMutation({
    mutationFn: () => rpc<ConfirmMicResult>("confirm_mic_anyone", { p_mic: micUniqueIdentifier }),
    onSuccess: () => {
      // Covers my own confirm and the "Last confirmed by" line in the details.
      queryClient.invalidateQueries({ queryKey: ["mic-confirmation", micUniqueIdentifier] });
      queryClient.invalidateQueries({ queryKey: ["openMics"] });
    },
  });

  const report = useMutation({
    mutationFn: ({ kind, message }: { kind: ReportKind; message: string }) =>
      rpc<ReportMicResult>("report_mic_with_message", { p_mic: micUniqueIdentifier, p_kind: kind, p_message: message }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["openMics"] }),
  });

  return {
    confirmedByMe: confirm.isSuccess || !!mine.data,
    confirmMic: confirm.mutateAsync,
    reportMic: report.mutateAsync,
    isConfirming: confirm.isPending,
    isReporting: report.isPending,
  };
}
