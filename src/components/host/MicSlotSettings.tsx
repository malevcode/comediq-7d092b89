import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Minus, Plus } from 'lucide-react';

import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { v3colors } from '@/theme/v3';

/**
 * How many spots the list has, and how long each set is.
 *
 * Both live on the mic (open_mics_historical.default_total_spots and
 * slot_duration_minutes) and are written by host_set_mic_slots, which also
 * brings this week's sheet in line. The database decides who may do it, so
 * hiding the panel is a courtesy rather than the protection.
 */

const QUICK_MINUTES = [3, 4, 5, 7, 10];

/** Is the signed-in person this mic's host? One answer, from the database. */
export function useIsMicAdmin(micId?: string | null) {
  const { user } = useAuth();

  const { data = false } = useQuery({
    queryKey: ['isMicAdmin', micId, user?.id],
    queryFn: async () => {
      const { data: isAdmin, error } = await (supabase as any).rpc('is_mic_admin', {
        p_mic_id: micId,
      });
      if (error) return false;
      return Boolean(isAdmin);
    },
    enabled: Boolean(micId && user?.id),
    staleTime: 5 * 60 * 1000,
  });

  return data;
}

export async function setMicSlots(micId: string, totalSpots: number, slotMinutes: number) {
  const { data, error } = await (supabase as any).rpc('host_set_mic_slots', {
    p_mic_id: micId,
    p_total_spots: totalSpots,
    p_slot_minutes: slotMinutes,
  });
  if (error) throw new Error(error.message || 'Could not save that.');
  return Number(data ?? 0);
}

export function MicSlotSettings({
  micId,
  totalSpots,
  slotMinutes,
  onSaved,
}: {
  micId: string;
  totalSpots: number;
  slotMinutes: number;
  /** Called after a save so the caller can refresh the list and the grid. */
  onSaved?: () => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [spots, setSpots] = useState(totalSpots);
  const [minutes, setMinutes] = useState(slotMinutes);
  const [customMinutes, setCustomMinutes] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () => setMicSlots(micId, spots, minutes),
    onSuccess: (cleared) => {
      setError(null);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
      queryClient.invalidateQueries({ queryKey: ['signupEvents', micId] });
      queryClient.invalidateQueries({ queryKey: ['eventSignups'] });
      queryClient.invalidateQueries({ queryKey: ['eventLineup'] });
      queryClient.invalidateQueries({ queryKey: ['openMics'] });
      queryClient.invalidateQueries({ queryKey: ['micSignupSettings', micId] });
      if (cleared > 0) {
        setError(
          `${cleared} ${cleared === 1 ? 'comic' : 'comics'} had picked a number above ${spots}. They keep their place by check-in.`,
        );
      }
      onSaved?.();
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : 'Could not save that.');
    },
  });

  const isCustom = !QUICK_MINUTES.includes(minutes);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm font-semibold underline underline-offset-2"
        style={{ color: v3colors.royal }}
      >
        Edit
      </button>
    );
  }

  return (
    <div
      className="mt-3 w-full rounded-2xl p-4"
      style={{ background: v3colors.white, border: `1px solid ${v3colors.border}` }}
    >
      {/* Biggest first: how many spots there are. */}
      <div>
        <label className="mb-1.5 block text-base font-semibold" style={{ color: v3colors.ink }}>
          Spots on the list
        </label>
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="One fewer spot"
            onClick={() => setSpots((n) => Math.max(1, n - 1))}
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ border: `2px solid ${v3colors.royal}`, color: v3colors.royal }}
          >
            <Minus className="h-5 w-5" aria-hidden="true" />
          </button>
          <input
            aria-label="Spots on the list"
            inputMode="numeric"
            value={spots}
            onChange={(event) => {
              const next = Number(event.target.value.replace(/\D/g, ''));
              setSpots(Number.isFinite(next) ? Math.min(60, Math.max(1, next || 1)) : 1);
            }}
            className="w-20 rounded-xl text-center text-3xl font-bold"
            style={{ border: `1px solid ${v3colors.borderField}`, color: v3colors.ink, height: 56 }}
          />
          <button
            type="button"
            aria-label="One more spot"
            onClick={() => setSpots((n) => Math.min(60, n + 1))}
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ border: `2px solid ${v3colors.royal}`, color: v3colors.royal }}
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Smaller: how long each set is. */}
      <div className="mt-4">
        <label className="mb-1.5 block text-sm font-semibold" style={{ color: v3colors.ink }}>
          Minutes per set
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {QUICK_MINUTES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setMinutes(value)}
              className="rounded-xl px-4 py-2 text-sm font-semibold"
              style={{
                background: minutes === value ? v3colors.royal : v3colors.white,
                color: minutes === value ? v3colors.white : v3colors.ink,
                border: `1px solid ${minutes === value ? v3colors.royal : v3colors.borderField}`,
              }}
            >
              {value}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCustomMinutes(String(minutes))}
            className="rounded-xl px-4 py-2 text-sm font-semibold"
            style={{
              background: isCustom ? v3colors.royal : v3colors.white,
              color: isCustom ? v3colors.white : v3colors.ink,
              border: `1px solid ${isCustom ? v3colors.royal : v3colors.borderField}`,
            }}
          >
            Other
          </button>
          {customMinutes !== '' && (
            <input
              autoFocus
              aria-label="Minutes per set"
              inputMode="numeric"
              value={customMinutes}
              onChange={(event) => {
                const raw = event.target.value.replace(/\D/g, '');
                setCustomMinutes(raw);
                const next = Number(raw);
                if (next >= 1 && next <= 30) setMinutes(next);
              }}
              className="w-20 rounded-xl px-3 text-sm"
              style={{ border: `1px solid ${v3colors.borderField}`, color: v3colors.ink, height: 38 }}
            />
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          disabled={save.isPending}
          onClick={() => save.mutate()}
          className="rounded-full px-6 py-2.5 text-base font-bold"
          style={{ background: save.isPending ? v3colors.busy : v3colors.royal, color: v3colors.white }}
        >
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
        {saved && (
          <span className="flex items-center gap-1.5 text-sm font-semibold" style={{ color: v3colors.royal }}>
            <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
            Saved
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="ml-auto text-sm font-semibold"
          style={{ color: v3colors.muted }}
        >
          Close
        </button>
      </div>

      <p className="mt-3 text-sm" style={{ color: v3colors.muted }}>
        Changes this week's list and every list after it.
      </p>

      {error && (
        <p className="mt-2 text-sm" style={{ color: '#B3261E' }} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
