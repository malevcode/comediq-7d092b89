import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface ReportMessage {
  id: string; kind: "not_running" | "wrong_info" | "other"; message: string | null; at: string; by: string | null;
  name: string; venue: string | null; day: string | null; time: string | null; active: boolean;
}

const KIND = { not_running: "Not running", wrong_info: "Wrong info", other: "Something else" };

/** What people wrote when they tapped Report. Done takes one off this list and keeps it on file. */
export function AdminReportMessages() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["admin-mic-reports"],
    queryFn: async (): Promise<ReportMessage[]> => {
      const { data, error } = await (supabase as any).rpc("admin_mic_reports");
      if (error) throw error;
      return data ?? [];
    },
  });
  const done = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).rpc("admin_handle_mic_report", { p_id: id });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-mic-reports"] }),
    onError: () => toast({ title: "Error", description: "Could not mark this one done.", variant: "destructive" }),
  });

  return (
    <div className="mb-8">
      <h2 className="text-xl font-bold text-foreground">What people reported</h2>
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p>
        : error ? <p className="text-sm">Could not load the messages.</p>
        : data.length === 0 ? <p className="text-sm text-muted-foreground">Nothing waiting on you.</p> : (
          <ul className="m-0 divide-y p-0">
            {data.map((row) => (
              <li key={row.id} className="flex list-none items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">{KIND[row.kind]}: {row.name}</p>
                  {row.message && <p className="whitespace-pre-wrap break-words text-[15px]">{row.message}</p>}
                  <p className="text-sm text-muted-foreground">
                    {[row.venue, row.day, row.time].filter(Boolean).join(", ")}. {row.by ?? "A comic"}, {new Date(row.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.{row.active ? "" : " Already off the list."}
                  </p>
                </div>
                <Button size="sm" variant="outline" disabled={done.isPending} onClick={() => done.mutate(row.id)}>Done</Button>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
