import { supabase } from '@/integrations/supabase/client';
import type { CheckHost } from '@/utils/hostCheckMessages';
import type { HostState } from '@/utils/hostStanding';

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
  /** They opened their link, and they answered on it. */
  opened_at?: string | null;
  link_at?: string | null;
}

export interface Board {
  hosts: BoardHost[];
  mine: MyCheck[];
  sent: number;
  answered: number;
  helpers: number;
  sent_today: number;
}

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const fetchBoard = () => call<Board>('host_check_board_v2');
/** The host's own link code. Null if it cannot be had, so the DM falls back to asking for a reply. */
export const fetchLinkCode = (hostId: string) => call<string>('host_check_link', { p_host: hostId }).catch(() => null);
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

export const undoSent = (hostId: string) => call<boolean>('host_check_undo', { p_host: hostId });
export const saveContact = (hostId: string, phone: string, email: string) =>
  call<{ phone: boolean; email: boolean }>('host_check_contact', { p_host: hostId, p_phone: phone, p_email: email });

interface NamedRow { name: string; venue: string | null; day?: string | null; note?: string | null; slug?: string | null }

/** One month in numbers. Lists are lists so the page can say which, not only how many. */
export interface MonthStats {
  hosts_total: number; mics_total: number;
  hosts_messaged: number; hosts_answered: number; mics_messaged: number; mics_answered: number;
  replies: Partial<Record<CheckReply, number>>;
  mics_confirmed: number; phones: number; emails: number; nights_off: number;
  new_mics: NamedRow[]; cancelled: NamedRow[]; mics_changed: number;
  new_shows_ours: NamedRow[]; new_shows_clubs: number;
  signups: number; signup_mics: number; checkins: number; mics_claimed: number;
  helpers: Array<{ name: string; me: boolean; sent: number; answered: number }>;
  /** Admins only. */
  new_accounts: number | null;
}
export const fetchMonth = (month: string) => call<MonthStats>('host_check_month', { p_month: month });

export interface HostStates {
  hosts: Record<string, HostState>;
  no_instagram: Array<{ id: string; name: string; venue: string | null }>;
}
export const fetchStates = () => call<HostStates>('host_check_states');
/** Open: they asked for a change. Closed: it is on the listing now. */
export const setChangeOpen = (hostId: string, open: boolean) => call<boolean>('host_check_change', { p_host: hostId, p_open: open });
