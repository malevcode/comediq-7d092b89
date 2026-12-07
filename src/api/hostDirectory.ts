import { supabase } from '@/integrations/supabase/client';

/**
 * The private host directory: who runs which mic, and how to reach them.
 *
 * `mic_host_people` and `mic_host_links` are admin-only at the row level, so
 * these two reads return nothing at all for anyone else. Nothing here is in
 * mics.json.
 *
 * Note the table is `mic_host_people`, not `mic_hosts`: `mic_hosts` is the mic
 * CLAIMS table. See the migration 20261212120000 for why.
 */

export interface HostPerson {
  id: string;
  name: string | null;
  instagram: string | null;
  phone: string | null;
  email: string | null;
  confirm_token: string;
  text_consent_at: string | null;
  phone_verified_at: string | null;
  opted_out_at: string | null;
  source: string | null;
}

export interface HostLink {
  mic_id: string;
  host_id: string;
  role: string;
}

export async function fetchHostPeople(): Promise<HostPerson[]> {
  const { data, error } = await (supabase as any)
    .from('mic_host_people')
    .select('id,name,instagram,phone,email,confirm_token,text_consent_at,phone_verified_at,opted_out_at,source');
  if (error) throw new Error(error.message);
  return (data ?? []) as HostPerson[];
}

export async function fetchHostLinks(): Promise<HostLink[]> {
  const { data, error } = await (supabase as any)
    .from('mic_host_links')
    .select('mic_id,host_id,role');
  if (error) throw new Error(error.message);
  return (data ?? []) as HostLink[];
}

/** Pick up hosts from any mics added since the last run. Insert only. */
export async function backfillHostPeople(): Promise<{ hosts_added: number; links_added: number }> {
  const { data, error } = await (supabase as any).rpc('backfill_mic_host_people');
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  return { hosts_added: row?.hosts_added ?? 0, links_added: row?.links_added ?? 0 };
}

/* -------------------------------------------------------------------------- */
/* The host's own form, by token. No sign-in, so these run as anon.           */
/* -------------------------------------------------------------------------- */

export interface HostConfirmMic {
  mic_id: string;
  name: string | null;
  venue: string | null;
  day: string | null;
  time: string | null;
}

export interface HostConfirmLoad {
  name: string | null;
  instagram: string | null;
  phone: string | null;
  email: string | null;
  texts_on: boolean;
  mics: HostConfirmMic[];
}

/** Null means the token is not one of ours. */
export async function loadHostConfirm(token: string): Promise<HostConfirmLoad | null> {
  const { data, error } = await (supabase as any).rpc('host_confirm_load', { p_token: token });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return { ...row, mics: (row.mics ?? []) as HostConfirmMic[] } as HostConfirmLoad;
}

export async function saveHostConfirm(input: {
  token: string;
  name: string;
  instagram: string;
  phone: string;
  email: string;
  consent: boolean;
  /** Mic ids the host answered "no" to. Logged for review; never switched off. */
  off: string[];
}): Promise<'saved' | 'unknown'> {
  const { data, error } = await (supabase as any).rpc('host_confirm_save', {
    p_token: input.token,
    p_name: input.name,
    p_instagram: input.instagram,
    p_phone: input.phone,
    p_email: input.email,
    p_consent: input.consent,
    p_off: input.off,
  });
  if (error) throw new Error(error.message);
  return (data as 'saved' | 'unknown') ?? 'unknown';
}
