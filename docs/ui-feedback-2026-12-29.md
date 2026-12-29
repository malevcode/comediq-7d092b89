# UI feedback, 2026-12-29 (in-person review)

## Perform (mic list)
- The background is too dark and drowns small text like location. Go lighter.
- Centered layout feels odd. Left-align, like the rest of the site.
- Hierarchy: price bigger, Register bigger and on the side, likes and location icons grouped together on one side.
- Show key numbers first (time, price).
- Status: 3 options on the design canvas (Perform A, B, C), light and dark. Adam picked C ("Tight list"). Shipped 2026-12-29: `MicRowTight` on /perform and /open-mics, left-aligned, price and Register bigger, like/map/Instagram/calendar grouped. See documentation.md.

## Light and dark mode
- Add a light mode (likely the default) and a dark mode, switchable in the app, and following the phone's setting.
- Status: shipped for the mic list only (light default, Light / Dark switch beside the count line, follows the device, remembered in localStorage). The rest of the site is still forced dark.

## New site home (/new)
- Ask "What are you doing tonight?" with Perform or Laugh as the two choices.
- Status: shipped 2026-12-29 at the top of the /new hero (`TonightChooser`).

## Laugh (shows for audiences)
- Pricing psychology: bigger shows cost more; show discounts (original price crossed out, sale price beside it) to push purchase.
- Seat maps like Ticketmaster: render the room, let people pick seats, closer seats cost more. Useful as a pitch to venues too.
- Not started. Needs a data model for venues, seats and price tiers (add-only in Supabase).

## Mobile card pass (Adam's second review, 2026-12-29)
- Confirm / Report at the card's top corners as tiny words: shipped.
- Swipe right to confirm, left to report, with the normal dialog: shipped (touch only).
- Drop "Verified" and the full weekday from the card face; "TUE · 4:00 to 5:30 PM · 5 min sets" with price on the right: shipped.
- Location clickable (opens maps): shipped.
- Instagram @handle on the card, opens the app, copyable (Copy in details, press-and-hold on the face): shipped.
- No words under icons; one line of Like / Map / Instagram / Calendar / More + Register: shipped.
- At most 4 lines per card before opening; details dropdown back with the full info: shipped. 390 phone shows 4 cards instead of 2.
- Share (share sheet or copy link): shipped, in the details.
- Search row trimmed to search, Map, Filter; top area shorter: shipped. "Add mic" still in the menu.
- City and Light / Dark in settings (menu, desktop Settings, /profile): shipped.
- Mic of the Day "Submit your bid" on one line: shipped.
- Lighter, more see-through sky so cards read as separate glass: shipped.
- Bottom nav matches the app (white pill, royal active blob, avatar, round Search): shipped. Laugh kept in the pill.
- Laugh tab: put the /nye show first and Malev & Friends (Saturdays at the Mush Hut) second: not started in this pass.
