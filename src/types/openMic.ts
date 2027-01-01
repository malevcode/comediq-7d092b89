
export type MicStatus = 'trial' | 'verified' | 'pending';

// Variety (mixed) mics also take non-comedy acts. Stored in legacy_tag, the
// one tag column the export already carries.
export const VARIETY_TAG = 'Variety';
export type MicFrequency = 'weekly' | 'one_off' | 'bi_weekly' | '1st_of_month' | '2nd_of_month' | '3rd_of_month' | '4th_of_month' | 'last_of_month' | 'custom';
export type SignupMethod = 'in_person' | 'online' | 'comediq_slots' | 'other';

export const FREQUENCY_LABELS: Record<MicFrequency, string> = {
  weekly: 'Weekly',
  one_off: 'One-Off',
  bi_weekly: 'Bi-Weekly',
  '1st_of_month': '1st of Month',
  '2nd_of_month': '2nd of Month',
  '3rd_of_month': '3rd of Month',
  '4th_of_month': '4th of Month',
  last_of_month: 'Last of Month',
  custom: 'Custom',
};

export const SIGNUP_METHOD_LABELS: Record<SignupMethod, string> = {
  in_person: 'In-Person',
  online: 'Online',
  comediq_slots: 'Comediq Slots!',
  other: 'Other',
};

export interface OpenMic {
  id: string;
  openMic: string;
  day: string;
  startTime: string;
  latestEndTime: string;
  venueName: string;
  borough: string;
  neighborhood: string;
  location: string;
  venueType?: string;
  cost: string;
  stageTime: string;
  signUpInstructions: string;
  hosts: string;
  instagramHandle: string;
  lastVerified: string;
  lastConfirmedAt?: string | null;
  lastVerifiedAt?: string | null;
  slug?: string;
  venueSlug?: string;
  uniqueIdentifier: string;
  city: string;
  signupEnabled: boolean;
  /** Comediq runs this mic itself. Shows the "By Comediq" sticker. */
  isComediqRun?: boolean;
  /** Set on show mics: the show this mic follows. */
  showId?: string;
  otherRules: string;
  coverImageUrl?: string;
  /**
   * Circular image for this mic's bubble on the v3 map. Separate from
   * coverImageUrl, which is the square banner at the top of the listing —
   * hosts edit the two independently (SPEC.md, host Manage edit mode).
   */
  mapIconUrl?: string;
  /** Short host-written labels, e.g. ["Free with Comediq", "1 drink min"]. */
  tags?: string[];
  /** Host-written blurb. Distinct from otherRules, which is the house rules. */
  description?: string;
  status: MicStatus;
  frequency: MicFrequency;
  verificationCount?: number;
  submissionDate?: string;
  legacyTag?: string;
  creatorId?: string;
  signupMethod?: SignupMethod;
  signupUrl?: string;
  frequencyCustomText?: string;
  slotsEnabled: boolean;
  slotDurationMinutes: number;
  latitude?: number | null;
  longitude?: number | null;
  geocodedAt?: string | null;
  geocodingProvider?: string | null;
  geocodingScore?: number | null;
  geocodingMatchAddress?: string | null;
  /**
   * True for a row that is an `audience_shows` show rather than an open mic.
   * Shows are drawn as a rounded square on the map, not a circle.
   */
  isShow?: boolean;
  /** A show's one calendar date, "YYYY-MM-DD". Mics repeat and have none. */
  showDate?: string | null;
  /** The listing's own on switch, where the row carries one. */
  active?: boolean | null;
  /** A show's ticket link, carried through so the sheet can offer it. */
  ticketUrl?: string | null;
}
