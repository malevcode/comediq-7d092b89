/**
 * 1 minute spot sign-ups for a Malev & Friends night.
 *
 * Calls the join_malev_spot function (see
 * supabase/migrations/20261219200000_malev_spot_signups.sql). The table has no
 * browser policies, so this RPC is the only way in.
 */

import { supabase } from '@/integrations/supabase/client';

export interface MalevSpotInput {
  /** The show's date as YYYY-MM-DD. */
  showDate: string;
  name: string;
  instagram: string;
  email: string;
}

export async function joinMalevSpot(input: MalevSpotInput): Promise<{ id: string } | null> {
  const { data, error } = await (supabase as any).rpc('join_malev_spot', {
    p_show_date: input.showDate,
    p_name: input.name,
    p_instagram: input.instagram,
    p_email: input.email,
  });

  if (error) throw new Error(error.message || 'That did not save. Please try again.');
  const row = Array.isArray(data) ? data[0] : data;
  return row?.id ? { id: row.id as string } : null;
}
