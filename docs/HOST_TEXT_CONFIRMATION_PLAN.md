# Host text confirmation: design

Goal: once a week, text every mic host the list of mics we think they are
running, and let them tell us what is off. A reply of YES keeps the "Verified"
date fresh; anything else is a flag for Adam.

Status: the host directory, the admin report, the host's own form and the
weekly job (dry run) are built. **No text has ever been sent.** Sending needs a
texting account and sender registration, which is a person's job, not code's.
See "Go live" at the bottom.

**Weekly, per host.** This replaced a daily, per-mic design (see "Why this
changed" below). One host with eleven mics gets one text on Sunday, not eleven
texts spread over the week.

## The tables

Three tables, all admin-only at the row level, none of them in `mics.json`.
Created by `supabase/migrations/20261212120000_host_directory_and_weekly_texts.sql`.

| Table | What it is |
| --- | --- |
| `mic_host_people` | One row per host we can contact: name, instagram, phone, email, `confirm_token`, consent and opt-out times |
| `mic_host_links` | Which mics each host runs. `(mic_id, host_id)`, so a mic can have co-hosts and a host can have 35 mics |
| `mic_confirmation_texts` | Every text sent, every reply, and every "no" a host ticks on the form |

### The table is not called `mic_hosts`

`mic_hosts` already exists and is the mic **claims** table (`mic_id`, `user_id`,
`is_verified`), one row per claim, used by the claim flow and by
`lock_claimed_mics`. It cannot hold one phone number per host, and renaming it
is not allowed — the project is add-only. So the directory is
**`mic_host_people`**, and `mic_host_people.user_id` is the join back to a
Comediq account when a host also has one.

### Why `mic_host_contacts` does not exist

The earlier migration `20261021130000_host_confirmation_texts.sql` has never
been applied and cannot be: it declares
`mic_id uuid references open_mics_historical(unique_identifier)`, and that
column is **text**. That is why neither table it describes was ever created,
and why the first version of this plan described machinery that was not there.
The file is left alone, because migrations here are add-only. Mic ids are
`text` everywhere in the new work.

## Where the hosts came from

Nobody typed this directory in. It was read out of the free text already in
`open_mics_historical`, by the view `mic_host_parse_v1`:

- **Emails are blanked out before handles are hunted**, so `comedymics@gmail.com`
  does not become the handle `gmail.com`.
- **Handles are read as `@name` and as `instagram.com/name`.** One live row
  (Comedia Times Square) stores only the URL and an `@` search misses it.
- **Every handle in `hosts_organizers` is a host**, so "@fallonboles and
  @vassileiakazee" gives two. That column is the person.
- **`changes_updates` is used only when `hosts_organizers` has no handle**, and
  the link is marked `role='contact'`, because that column usually holds the
  room's account rather than the host's.
- **The name is whatever is left** of `hosts_organizers` once handles and URLs
  are stripped. A stranded "and" or "&" is not a name.

`backfill_mic_host_people()` is insert-only and safe to run again — it never
updates a row, so a name Adam or a host has corrected by hand is never
overwritten by the free text it came from. The "Pick up new mics" button on
/admin/host-data calls it.

### A handle is not always a person

Grouping by Instagram handle is right for outreach — the handle is the thing we
can DM — but it merges people. `@westsidecomedyclub` has **eight different host
names** typed against its ten mics; `@rodneysopenmics` has three mics run by
three different people. The admin report prints every name variant next to the
host and labels it "likely a room account", so nobody opens a DM with "Hey
Rory" to a club's front desk.

## The flow

1. **Adam DMs the host** from /admin/host-data. "Copy DM" writes the message
   with that host's own mic names and their own link:
   `comediq.com/host/confirm/<confirm_token>`.
2. **The host fills in the form.** No sign-in: the token is the key. Name,
   Instagram, phone, email, and a tick for "Text me once a week to confirm my
   mics are on. Reply STOP anytime." They can also answer yes/no per mic.
   - Saving goes through `host_confirm_save`, which is security definer and
     whose every write is `where confirm_token = p_token`. No caller can reach
     another host's row, and the page never learns the row id.
   - **A "no" is logged and nothing else.** It writes a `host_said_no` row and
     never touches `open_mics_historical`. A host tapping the wrong row must not
     empty the listing.
3. **Sunday, noon New York.** `scripts/send-host-confirmation-texts.ts` finds
   every host with a phone, a ticked box and no opt-out, works out which of
   their mics run in the coming Sunday-to-Saturday week, and sends one text:
   > Comediq: your mics this week: 7 Grisly Pear Mic (Mon), 6:30 Buddha Room (Thu). Reply YES if all on, or tell us what's off. Reply STOP to stop.
   It logs a `weekly` row with `week_of` set to that Sunday. A unique index on
   `(host_id, week_of)` means a host can never be texted twice for one week.
4. **Reply webhook** — NOT BUILT. See "Not built yet".
5. **No reply.** Nothing changes. The mic keeps showing its last confirmed date,
   so an old date warns people on its own.

### Which mics go in the list

`micKnownToRunOn` from `src/utils/micOccurrences.ts` — the **strict** predicate.
A bi-weekly mic with no anchor date, or a pop-up with no listed dates, is left
out of the list rather than claimed. Better a short list than a wrong one. (Its
lenient twin `micRunsOnDate` is for the map, where hiding a mic is the worse
mistake. Texting is the other way round.)

### The 35-mic problem

`@laughingbuddhacomedy` runs 35 mics. Listed in full that is a nine-segment
text that costs nine times as much and reads like a wall. The body is capped at
about two segments (300 characters) and the rest becomes "+12 more". Cost and
readability both come from the same cap.

### "Reply STOP to stop." was added to the copy

The agreed wording did not include it. It is appended anyway, as a named
constant in the script: a recurring automated text needs a visible way out, and
that is in "Rules we must follow" below rather than a nicety. One sentence, easy
to remove if the registered campaign covers it another way.

## Rules we must follow

- Automated texts need clear consent from the person, a way to stop (STOP), and
  a message that says who it is from. The consent tick plus the STOP line plus
  "Comediq:" covers all three.
- US carriers require business texting senders to be registered (10DLC for a
  normal number, or toll-free verification). Registration takes days to weeks,
  so start it first.
- `phone_verified_at` exists on `mic_host_people` and is **not yet used by the
  job**. The host typed the number into our own form behind a secret link, which
  is decent proof; the first YES reply is what should set this column once the
  webhook exists.

## What the weekly texts will cost

At **140 hosts**, which is roughly the whole directory (146 today).

The segment count is **measured, not guessed**. The fixed part of the message is
95 characters, which leaves 65 for the mic list inside a single 160-character
segment. Running every host's real mic list through that: **128 of the 146 fit
in one segment and 18 need two** — 1.12 segments on average, 164 segments a week
for the whole directory.

```
texts/month   = 140 hosts × 52 weeks ÷ 12 = 607
segments      = 157/week × 52 ÷ 12        ≈ 680
replies/month = 607 × 60%                 ≈ 364
```

| Line | Working | Monthly |
| --- | --- | --- |
| Outbound SMS | 680 × $0.0083 | $5.64 |
| Carrier fees (A2P 10DLC) | 680 × $0.003 | $2.04 |
| Inbound replies | 364 × $0.0075 | $2.73 |
| Phone number | local 10DLC | $1.15 |
| Campaign fee | low-volume | ~$2.00 |
| **Total** | | **~$13.60/month** |

One-time: 10DLC brand registration ~$4, campaign vetting ~$15.

**Verify the two rates marked above on Twilio's own pricing page before
committing** — per-message prices and carrier fees change, and the numbers here
are an estimate, not a quote. The shape of the answer is the useful part: at
this volume the messages cost less than a cup of coffee and the **fixed** fees
dominate. Doubling the host count barely moves the total.

A **toll-free** number is worth pricing against the 10DLC route: the number
costs more (~$2.15/month) but verification is free and there is no campaign fee,
which at 680 segments a month may well come out cheaper and is less paperwork.

## What is built

- `supabase/migrations/20261212120000_host_directory_and_weekly_texts.sql`: the
  three tables, `mic_host_parse_v1`, `backfill_mic_host_people()`,
  `host_phone_e164()`, `host_confirm_load()` and `host_confirm_save()`.
  Tested on the live engine in a transaction that rolled back: 10 checks over
  the token scoping, phone normalisation, consent, handle collisions, and that a
  "no" logs a row without touching the mic.
- `supabase/migrations/20261212130000_host_parse_view_admins_only.sql`: revokes
  the parse view from `anon` and `authenticated`. It was readable with the
  publishable key — everything in it is already public in `mics.json`, but a
  clean `email` column is worth harvesting and there is no reason to offer one.
- `src/pages/admin/AdminHostData.tsx` at **/admin/host-data**: the gap report,
  the host table with "Copy DM", the mics-with-no-host table, CSV export.
- `src/pages/host/HostConfirm.tsx` at **/host/confirm/:token**: the host's form.
- `scripts/send-host-confirmation-texts.ts`: the weekly job, dry run by default.
- `scripts/test-host-weekly-texts.ts`: 21 checks against a fake database —
  the week window, the skips, the 35-mic truncation, that a dry run never
  writes and never reaches Twilio. `npx tsx scripts/test-host-weekly-texts.ts`.
## One change still to make by hand

`.github/workflows/host_confirmation_texts.yaml` **still says daily** and needs
a two-line edit. It could not be included: GitHub refuses a push that touches
`.github/workflows/` from an OAuth app without the `workflow` scope, which this
one does not have. Nothing else was affected — the schedule is the only part of
the job that lives in the workflow file.

```diff
 on:
   schedule:
-    # 16:00 UTC is noon in New York during daylight time (11am in winter).
-    - cron: "0 16 * * *"
+    # Sundays. 17:00 UTC is noon in New York in winter (1pm during daylight
+    # time), which is the side to err on: a host is likelier to be awake at
+    # 1pm than at 11am on a Sunday.
+    - cron: "0 17 * * 0"
```

Until that is changed the job runs **every day** instead of on Sundays. It is
harmless — the scheduled run is a dry run unless `HOST_TEXTS_LIVE` is `true`,
and even live it would find nothing to send while no host has a phone number —
but it must be fixed before going live, or hosts get a text a day.

## Not built yet

- **The reply webhook.** The provider needs a public address to send replies to.
  It should check the provider's signature, then apply the reply with the
  service key: YES sets `last_confirmed_at` on that host's mics, STOP sets
  `opted_out_at`, anything else is logged for Adam. Until it exists, YES replies
  go nowhere. `apply_host_reply` in the never-applied 20261021130000 migration is
  the wrong shape for the weekly, per-host design and should not be resurrected
  as-is.
- **Showing a "no".** A `host_said_no` row is recorded but nothing on the site
  reflects it yet, by design: Adam reviews them.
- **Phone verification.** See "Rules we must follow".

## Why this changed from daily, per mic

The original design texted the host of each mic the day before it ran, and
tracked phone numbers per mic in `mic_host_contacts`. It was replaced because:

- **It never ran.** Its migration could not be applied (uuid vs text), so the
  tables it needed did not exist.
- **Per mic is the wrong unit.** Phone numbers belong to people. A host with 35
  mics would have had 35 contact rows with the same number in each, and could
  have been texted most days of the week.
- **Weekly is one decision for the host**, not a daily interruption, and one
  text a week per host is a bill that stays small and predictable.

## Decisions carried over

1. **Hosts opt themselves in**, now through a secret link instead of the Host
   Dashboard, because almost no host has a Comediq account yet and the whole
   point is to reach the 146 who do not.
2. **Provider:** not chosen. Twilio code is included and is the only
   provider-specific piece (`sendSms()`). Replace it to switch.
3. **No reply:** nothing changes.

Mics whose dates we cannot work out are never texted about.

## Go live checklist

0. **Change the workflow cron to Sundays** — see "One change still to make by
   hand" above. Until then the job runs daily.
1. Create the texting account and start sender registration (days to weeks).
2. DM the top hosts from /admin/host-data and get some phone numbers in. **Today
   zero hosts have one**, so a live run would send nothing anyway.
3. Add the Twilio values as GitHub secrets: `TWILIO_ACCOUNT_SID`,
   `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`.
4. Build the reply webhook.
5. Run the workflow by hand with "send" ticked, with one friendly host opted in.
6. Set the repository variable `HOST_TEXTS_LIVE` to `true` so the Sunday run sends.
