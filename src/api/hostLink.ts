import { supabase } from '@/integrations/supabase/client';
import type { CheckMic } from '@/utils/hostCheckMessages';

/** Data for /confirm/:code, where a host answers for their own mics. The code is the only key. */

export interface LinkMic extends CheckMic {
  /** Already answered since our last DM. */
  done?: boolean;
}

export interface HostLink {
  ig: string | null;
  has_name: boolean;
  has_phone: boolean;
  has_email: boolean;
  mics: LinkMic[];
}

export interface MicAnswer {
  mic: string;
  /** Nights to turn off, "YYYY-MM-DD". */
  off?: string[];
  /** How many nights the host was asked about. */
  shown?: number;
  why?: string;
  over?: boolean;
  reason?: string;
}

async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/** Null when the code is not real. */
export const loadHostLink = (code: string) => call<HostLink | null>('host_link_load', { p_code: code });
export const saveMicAnswers = (code: string, answers: MicAnswer[]) =>
  call<{ saved: number; left: number }>('host_link_answer', { p_code: code, p_answers: answers });
export const addHostExtra = (code: string, extra: { name?: string; phone?: string; email?: string; note?: string }) =>
  call<void>('host_link_extra', { p_code: code, p_name: extra.name ?? '', p_phone: extra.phone ?? '', p_email: extra.email ?? '', p_note: extra.note ?? '' });
