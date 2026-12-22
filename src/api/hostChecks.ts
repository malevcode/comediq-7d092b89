import { supabase } from '@/integrations/supabase/client';
import type { CheckHost } from '@/utils/hostCheckMessages';

/** Data for /confirm. Every write goes through a host_check_* function. */

export type CheckReply = 'on' | 'some' | 'skip' | 'over' | 'stop';

export interface BoardHost extends CheckHost {
  /** Someone else is on it, or it was asked in the last three weeks. */
  taken: boolean;
  backup: boolean;
}

export interface MyCheck {
  id: string;
  host_id: string;
  sent_at: string;
  reply: CheckReply | null;
  note: string | null;
  followup_at: string | null;
}

export interface Board {
  hosts: BoardHost[];
  mine: MyCheck[];
  sent: number;
  answered: number;
  helpers: number;
}

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const fetchBoard = () => call<Board>('host_check_board');
export const claimHost = (hostId: string) => call<boolean>('host_check_claim', { p_host: hostId });

export const saveCheck = (input: {
  hostId: string;
  action: 'sent' | 'gone' | 'release' | 'reply' | 'note' | 'followup';
  reply?: CheckReply;
  note?: string;
  off?: Array<{ mic: string; date: string }>;
}) =>
  call<{ status: string; nights_hidden?: number }>('host_check_save', {
    p_host: input.hostId,
    p_action: input.action,
    p_reply: input.reply ?? null,
    p_note: input.note ?? null,
    p_off: input.off ?? [],
  });
