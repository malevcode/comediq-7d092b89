import { supabase } from '@/integrations/supabase/client';
import type { CheckMic } from '@/utils/hostCheckMessages';

/** Data for /c/:code, where a host answers for their own mics. The code is the only key. */

export interface HostLink {
  ig: string | null;
  has_phone: boolean;
  has_email: boolean;
  mics: CheckMic[];
}

async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/** Null when the code is not real. */
export const loadHostLink = (code: string) => call<HostLink | null>('host_link_load', { p_code: code });
export const answerHostLink = (code: string, shown: number, off: Array<{ mic: string; date: string }>, over = false) =>
  call<{ reply: string; off: number }>('host_link_answer', { p_code: code, p_shown: shown, p_off: off, p_over: over });
export const addHostExtra = (code: string, phone: string, email: string, note: string) =>
  call<void>('host_link_extra', { p_code: code, p_phone: phone, p_email: email, p_note: note });
