import { supabase } from '@/integrations/supabase/client';

/**
 * Editing a show you listed, and the codes you hand out for it.
 *
 * Everything here goes through functions added on 2026-12-06 beside the
 * originals: update_own_show, reserve_show_ticket_v2 and the show_promo_codes
 * table. Nothing replaces reserve_show_ticket or publish_show.
 */

const db = supabase as any;

/** The fields update_own_show will take. Anything else is ignored by it. */
export interface ShowPatch {
  title?: string;
  venue_name?: string;
  venue_address?: string | null;
  show_date?: string;
  show_time?: string | null;
  doors_time?: string | null;
  ticket_url?: string | null;
  ticket_price?: string | null;
  description?: string | null;
  image_url?: string | null;
  instagram_handle?: string | null;
  laughpass_free_ticket?: boolean;
  laughpass_ticket_limit?: string | number | null;
  is_active?: boolean;
}

export type EditScope = 'this' | 'upcoming';

export interface EditableShow {
  id: string;
  title: string;
  venue_name: string;
  venue_address: string | null;
  show_date: string;
  show_time: string | null;
  doors_time: string | null;
  ticket_url: string | null;
  ticket_price: string | null;
  description: string | null;
  image_url: string | null;
  instagram_handle: string | null;
  laughpass_free_ticket: boolean | null;
  laughpass_ticket_limit: number | null;
  is_active: boolean | null;
  parent_show_id: string | null;
  submitted_by: string | null;
}

const SHOW_COLUMNS =
  'id, title, venue_name, venue_address, show_date, show_time, doors_time, ticket_url, ticket_price, description, image_url, instagram_handle, laughpass_free_ticket, laughpass_ticket_limit, is_active, parent_show_id, submitted_by';

/** One show, including a hidden one, which the owner still needs to see. */
export async function fetchShowForEdit(showId: string): Promise<EditableShow | null> {
  const { data, error } = await db
    .from('audience_shows')
    .select(SHOW_COLUMNS)
    .eq('id', showId)
    .maybeSingle();

  if (error) throw error;
  return (data as EditableShow | null) ?? null;
}

/** Saves an edit. 'upcoming' carries every field except the date across the series. */
export async function updateOwnShow(
  showId: string,
  patch: ShowPatch,
  scope: EditScope = 'this',
): Promise<EditableShow> {
  const { data, error } = await db.rpc('update_own_show', {
    p_show_id: showId,
    p: patch,
    p_scope: scope,
  });

  if (error) throw new Error(error.message || 'Could not save that change.');
  return (Array.isArray(data) ? data[0] : data) as EditableShow;
}

/* ----------------------------- promo codes ----------------------------- */

export interface PromoCode {
  id: string;
  series_id: string | null;
  show_id: string | null;
  code: string;
  kind: 'promo' | 'storytime';
  active: boolean;
  max_uses: number | null;
  expires_at: string | null;
  note: string | null;
  /** Filled in by fetchPromoCodes; not a column. */
  uses?: number;
}

/**
 * The codes for a show: the ones set on this date and the ones on its series.
 *
 * RLS means only the owner (or an admin) gets rows back at all.
 */
export async function fetchPromoCodes(show: Pick<EditableShow, 'id' | 'parent_show_id'>): Promise<PromoCode[]> {
  const seriesId = show.parent_show_id ?? show.id;

  const { data, error } = await db
    .from('show_promo_codes')
    .select('*')
    .or(`show_id.eq.${show.id},series_id.eq.${seriesId}`)
    .order('created_at', { ascending: true });

  if (error) throw error;
  const codes = (data ?? []) as PromoCode[];

  // The count lives in a function so it stays one definition. One call per
  // code is fine: a show has a handful of codes, not hundreds.
  const counted = await Promise.all(
    codes.map(async (code) => {
      const { data: uses } = await db.rpc('promo_code_uses', { p_code_id: code.id });
      return { ...code, uses: typeof uses === 'number' ? uses : 0 };
    }),
  );
  return counted;
}

/**
 * Adds a code. Series-wide when the show belongs to one, otherwise this date.
 *
 * Also what the publish flow calls once a new show is live, so a code typed on
 * the add form becomes a real row.
 */
export async function addPromoCode(params: {
  show: Pick<EditableShow, 'id' | 'parent_show_id'>;
  code: string;
  kind?: 'promo' | 'storytime';
  maxUses?: string | number | null;
  note?: string | null;
}): Promise<PromoCode> {
  const seriesId = params.show.parent_show_id ?? null;
  const trimmed = params.code.trim().toUpperCase();
  if (!trimmed) throw new Error('Type the code first.');

  const { data, error } = await db
    .from('show_promo_codes')
    .insert({
      series_id: seriesId,
      show_id: seriesId ? null : params.show.id,
      code: trimmed,
      kind: params.kind ?? 'promo',
      max_uses:
        params.maxUses === '' || params.maxUses === null || params.maxUses === undefined
          ? null
          : Number(params.maxUses),
      note: params.note ?? null,
    })
    .select('*')
    .single();

  if (error) {
    if ((error as { code?: string }).code === '23505') {
      throw new Error('That code already exists for this show.');
    }
    throw new Error(error.message || 'Could not add that code.');
  }
  return data as PromoCode;
}

/** Turning a code off. Codes are never deleted. */
export async function setPromoCodeActive(codeId: string, active: boolean): Promise<void> {
  const { error } = await db.from('show_promo_codes').update({ active }).eq('id', codeId);
  if (error) throw new Error(error.message || 'Could not change that code.');
}
