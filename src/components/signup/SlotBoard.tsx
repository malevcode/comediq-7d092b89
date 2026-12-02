/* ============================================================================
   SUPERSEDED (2026-12-02). Kept, not deleted, so the first version of
   pick-your-slot stays readable.

   This board was the first take: it kept the chosen number in
   mic_signups.signup_order and only appeared on mics whose signup_method is
   'comediq_slots'. Numbers now live in mic_signups.preferred_position, with a
   unique index per sheet, a host override, and one grid drawn the same way on
   the website and in the phone app:

     src/components/signup/PreferredNumberGrid.tsx   (web, used by the mic page
                                                      and the signup sheet)
     src/components/mic/PreferredNumberGrid.tsx      (comediq-app)

   Nothing renders this file any more. See the 2026-12-02 entry in
   documentation.md.
   ============================================================================ */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { pickLineupSlot, type LineupRow, type SlotRow } from '@/api/signups';

const REASONS: Record<string, string> = {
  taken: 'Someone just took that slot. Pick another one.',
  not_checked_in: 'Check in at the venue first, then you can pick a slot.',
  not_signed_up: 'Sign up first, then you can pick a slot.',
  bad_slot: 'That slot does not exist.',
  no_event: 'This sheet is closed.',
};

/**
 * The numbered slots for a pick-your-slot mic. Sign up ahead of time, check in at the venue, then
 * tap an open slot. Anyone can look; only people signed up and checked in can pick (the database
 * enforces that, this just greys the buttons out).
 */
export function SlotBoard({
  eventId,
  totalSpots,
  slots,
  lineup,
  userId,
  isHost,
  canPick,
  onCancel,
  cancelPending,
}: {
  eventId: string;
  totalSpots: number;
  slots: SlotRow[];
  lineup: LineupRow[];
  userId: string | undefined;
  isHost: boolean;
  canPick: boolean;
  onCancel: (signupId: string) => void;
  cancelPending: boolean;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const bySlot = new Map(slots.map((row) => [row.slot_number, row]));
  const mine = slots.find((row) => row.user_id === userId);
  const noSlotYet = lineup.filter((row) => !slots.some((slot) => slot.signup_id === row.signup_id));

  const pick = useMutation({
    mutationFn: (slot: number) => pickLineupSlot(eventId, slot),
    onSuccess: (status, slot) => {
      if (status === 'ok') {
        toast({ title: `You have slot ${slot}` });
      } else {
        toast({ title: 'Could not take that slot', description: REASONS[status] ?? 'Try again.', variant: 'destructive' });
      }
      queryClient.invalidateQueries({ queryKey: ['eventSlots', eventId] });
      queryClient.invalidateQueries({ queryKey: ['eventLineup', eventId] });
    },
    onError: (error: any) =>
      toast({ title: 'Could not take that slot', description: error?.message ?? 'Try again.', variant: 'destructive' }),
  });

  return (
    <div className="space-y-3">
      <p className="text-xs text-[#07111f]/60 dark:text-white/60">
        Sign up ahead of time. When you get to the venue, check in and pick your slot.
        {mine ? ` You are in slot ${mine.slot_number}. Tap another open slot to move.` : ''}
      </p>
      <div className="space-y-2">
        {Array.from({ length: totalSpots }, (_, i) => i + 1).map((n) => {
          const row = bySlot.get(n);
          const isMine = !!row && row.user_id === userId;
          return (
            <div
              key={n}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-[#07111f] shadow-[0_8px_24px_rgba(2,10,30,0.10)] backdrop-blur-xl dark:text-white ${
                row ? (isMine ? 'bg-[#8ec5ff]/50' : 'bg-white/30 dark:bg-[#07111f]/40') : 'bg-white/10 dark:bg-[#07111f]/20'
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1a5fb4] text-xs font-bold text-white">
                {n}
              </span>
              {row ? (
                <>
                  <span className="font-medium">{row.display_name}</span>
                  {(isMine || isHost) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="ml-auto h-7 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                      disabled={cancelPending}
                      onClick={() => onCancel(row.signup_id)}
                    >
                      Cancel
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <span className="text-[#07111f]/50 dark:text-white/50">Open</span>
                  <Button
                    type="button"
                    size="sm"
                    className="ml-auto h-7 bg-[#8ec5ff] px-3 text-xs text-[#07111f] hover:bg-[#6fb4f5]"
                    disabled={!canPick || pick.isPending}
                    onClick={() => pick.mutate(n)}
                  >
                    {mine ? 'Move here' : 'Take slot'}
                  </Button>
                </>
              )}
            </div>
          );
        })}
      </div>
      {noSlotYet.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#07111f]/70 dark:text-white/70">Signed up, no slot yet</p>
          {noSlotYet.map((row) => (
            <div
              key={row.signup_id}
              className="flex items-center gap-3 rounded-lg bg-white/10 px-3 py-2 text-sm text-[#07111f] dark:bg-[#07111f]/20 dark:text-white"
            >
              <span className="font-medium">{row.display_name}</span>
              <span className="text-xs text-[#07111f]/60 dark:text-white/60">
                {row.checked_in_at ? 'here, picking' : 'not here yet'}
              </span>
              {(row.user_id === userId || isHost) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ml-auto h-7 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                  disabled={cancelPending}
                  onClick={() => onCancel(row.signup_id)}
                >
                  Cancel
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
