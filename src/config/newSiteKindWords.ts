/**
 * Real quotes for the "kind words" card deck on the new site (/new).
 *
 * Only paste words a real person actually said or wrote about Comediq, with
 * their permission, and their name as they want it shown. Never make one up.
 * While this list is empty, the deck shows only the Mic of the Month cards.
 *
 * Example shape (not a real quote):
 *   { quote: "...", name: "First Last", role: "Host, Some Mic" }
 */
export type KindWord = {
  quote: string;
  name: string;
  /** Optional, e.g. "Host, Tuesday mic at Some Bar". */
  role?: string;
};

export const NEW_SITE_KIND_WORDS: KindWord[] = [];
