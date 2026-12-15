-- Rename Comic Strip Live's Friday 6:00 PM mic from "Not Booked Mic" to "Golden Pen Mic".
--
-- One row, matched by unique_identifier. Idempotent: it only writes when something differs,
-- so running it twice changes nothing the second time.
--
-- What changes
--   open_mic          Not Booked Mic  ->  Golden Pen Mic
--   changes_updates   @vinnie_pedi    ->  @golden_pen_mic   (the mic's own account, shown on the card)
--   hosts_organizers  @vinnie_pedi    ->  @vinnie_pedi      (the person running it; set again so both are explicit)
--   sign_up_instructions  "...posted every Thursday by @wedidnotgetbookedmic"  ->  "...by @golden_pen_mic"
--                         (Adam confirmed sign-ups move to the new account; wording otherwise the same)
--
-- What does NOT change
--   slug (stays not-booked-mic, so /mic/not-booked-mic keeps working; open_mics_seo_fields only
--   fills slug when it is empty), day, start/end time, cost, stage_time.

update public.open_mics_historical
set open_mic         = 'Golden Pen Mic',
    hosts_organizers = '@vinnie_pedi',
    changes_updates  = '@golden_pen_mic',
    sign_up_instructions = 'Sign up is on a slotted posted every Thursday by @golden_pen_mic'
where unique_identifier = '3cbcd790-258f-4a30-bc05-c932a0520d3f'
  and (open_mic, hosts_organizers, changes_updates, sign_up_instructions)
      is distinct from ('Golden Pen Mic', '@vinnie_pedi', '@golden_pen_mic',
                        'Sign up is on a slotted posted every Thursday by @golden_pen_mic');
