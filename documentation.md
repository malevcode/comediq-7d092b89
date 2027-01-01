# Comediq Documentation

Plain-English explanation of how the pieces fit together. If you are new here, start at the top.

---

## The Laugh tab

### What it is

`comediq.us/laugh` is the audience-facing side of the site. Comedians use the rest of the app to find open mics and book spots. The Laugh tab is for regular people who just want to go see comedy tonight.

It has two sub-tabs:

- **Find Shows** ,  a list of upcoming comedy shows
- **My Reviews** ,  reviews the logged-in user has written

### The control row

Everything you can do to the list lives in one row across the top: the two
sub-tabs, a search box, a map toggle, and a filter button. That row sits
directly under the fixed site header with nothing above it.

It used to be four stacked things: the page title and subtitle, a gap, a tall
tab bar, then a full-width "Map View" button on its own row, then a search box,
then two dropdowns on another row. That ate the top third of a phone screen and
you could barely see one show without scrolling. Now three to four show cards
fit above the fold on an iPhone.

Three changes bought that space:

- The page subtitle is gone, which shrinks the fixed header (the header
  measures its own height, so removing a line of text genuinely gives the
  space back).
- The page uses `page-content-offset-flush` instead of `page-content-offset`.
  Both clear the fixed header; the flush one skips the extra 0.75rem gap that
  pages with a heading need.
- The two dropdowns (borough and show type) moved behind the filter icon. A
  small dot on the icon tells you a filter is currently narrowing the list.

Because the tabs and the search live in the same row, the search, borough and
type state had to move up into `src/pages/Laugh.tsx`. `AudienceShows` no longer
owns them; it receives them as props and just renders the result.

### Map view

The map is a toggle, not a page. Pressing the map icon swaps the list for a map
in the same spot, and pressing it again swaps back. You stay on `/laugh` the
whole time, so your search and filters survive the trip. Tapping a pin opens a
drawer from the bottom with every show at that venue.

This mirrors how Perform already did it. Before, the button called
`navigate('/shows/map')`, which threw you onto a separate page and lost your
filters. That page (`/shows/map`) still exists and still works if you have it
bookmarked; nothing links to it any more.

### How a show gets from a database row onto your screen

Think of it like a relay race with four runners.

1. **The table.** Every show lives as one row in a Postgres table called `audience_shows`, hosted on Supabase. One row = one specific show on one specific night.
2. **The fetcher.** `src/api/audienceShows.ts` asks the database for shows. It does not ask for all of them. It filters (see "The four gates" below).
3. **The card.** `src/components/shows/AudienceShowCard.tsx` draws each show as a little card: title, venue, date, time, price, Instagram, buttons.
4. **The modal.** Tap a card and `src/components/shows/AudienceShowDetailModal.tsx` opens the full detail view: address, description, lineup, host, ticket link.

```
audience_shows table  →  fetchAudienceShows()  →  AudienceShowCard  →  AudienceShowDetailModal
   (Supabase)             src/api/                (the list)            (tap to open)
```

### The four gates a show must pass to be visible

A show can exist in the database and still never appear on the site. It has to get past all four:

| Gate | Meaning | If you forget |
|---|---|---|
| `verified = true` | A human checked this show is real | Show is invisible |
| `status = 'active'` and `is_active = true` | Not cancelled, not retired | Show is invisible |
| `is_recurring = false` | This is a real dated show, not a repeating "template" | Show is invisible |
| `source IS NULL` (or an approved partner) | See below | Show is invisible |

**The `source` gate is the one that bites people.** `source` records where a show came from. `NULL` means "a human added this to Comediq directly." Any other value means "a scraper pulled this from someone else's website," and those only show up if that venue has opted in via the `venue_sources` table. If you set `source` to some random string like `'user'`, your show silently disappears forever. It is enforced twice, in the fetch query and again in the database's row-level security policy, so you cannot sneak past it.

### Repeating shows: templates and instances

Some shows happen every week or every month. Comediq does **not** compute those dates on the fly. Instead it stores two kinds of rows:

- **The template.** `is_recurring = true`, plus `recurrence_pattern` ("weekly" or "monthly") and `recurrence_day` ("sunday"). This row is a recipe. It is never displayed.
- **The instances.** One row per actual date, with `is_recurring = false` and `parent_show_id` pointing back at the template. These are what people see.

So "The Girl Show, first Sunday of every month" is stored as 1 template + 6 dated instances (Oct 4, Nov 1, Dec 6, Jan 3, Feb 7, Mar 7).

**Important limitation:** nothing generates new instances automatically. There is no cron job. The old generator (`supabase/migrations/20260211011416_*.sql`) was a one-time script and only understands *weekly*. Monthly dates are typed in by hand. When The Girl Show runs out of dates in March 2027, someone has to add more.

### Shows with missing information

Hosts often send a date and nothing else: "next show is Oct 3." That leaves no venue and no start time.

The rule is: **a listing must always give the user somewhere to go.** Every show needs an Instagram handle or a ticket link, minimum. That way if the venue is unknown, a user can still tap through and find out.

To make this honest rather than fake:

- `show_time` is **nullable**. When it is empty the card shows "Time TBA" instead of a made-up 8:00 PM. Handled by `src/utils/formatShowTime.ts`.
- `venue_name` is still required, so unknown venues literally say "Venue TBA."
- The Instagram handle is shown right on the card as a tappable chip, not buried in the modal. Handled by `src/utils/instagramUrl.ts`, which copes with `@handle`, bare `handle`, or a full instagram.com URL.

### Money

`is_paid = true` plus `price_cents` turns on a Stripe checkout button and **Comediq collects the money**. Do not set this for a show unless there is an actual payout agreement with that host.

For everyone else, leave `is_paid = false` and put the cover charge in the free-text `ticket_price` field, for example `"$20 + 2 drink minimum"`. It renders as a badge. Ticket links go in `external_ticket_url` and send people to the host's own Eventbrite.

There is no separate column for drink minimums or cover charge. They live in `ticket_price` and `description`.

### Adding shows: the seed file

The everyday way to add shows is `scripts/ingest/audience_shows_seed.json`. Add an entry, merge it, then run the **Seed audience shows** workflow in GitHub Actions. It has a "dry run" checkbox that defaults to on, so an accidental click previews rather than writes; untick it to actually upload.

The script behind it (`scripts/ingest/seed_audience_shows.py`) looks each show up before inserting it, so running it twice adds nothing the second time. It reuses the same Supabase credentials the scraper already uses, so there is nothing new to configure.

One limitation: the workflow talks to Supabase over PostgREST, which can insert rows but cannot change the shape of a table. If a show has no confirmed start time, the `show_time` column has to be nullable first. When it is not, that show is reported as BLOCKED with the exact SQL to run, every other show still uploads, and re-running the job afterwards picks up the stragglers.

The SQL migrations in `supabase/migrations/` remain the historical record of what was added and when. They are not applied automatically by anything in this repo.

### Taking a show off the Laugh tab (cancelling a date)

Deleting a date from the seed file does **not** delist a show that is already
live, because the seed script only ever inserts rows that are missing. To pull a
date, do both of these in `audience_shows_seed.json`:

1. Remove the date from the show's `instance_dates`, so a future run never adds it back.
2. Add `{"title": ..., "show_date": ..., "reason": ...}` to the `cancellations` list.

Merging runs the **Seed audience shows** workflow, which flips that one dated
row to `status = 'cancelled'` and `is_active = false`. Two of the four gates
above then fail and the show disappears. Only a live, dated, curated row with
that exact title and date is touched, so re-running does nothing. Anyone who
already RSVP'd keeps their RSVP and is not told: the script does not message
people.

### Pinned shows on the Laugh tab

Two hand-picked cards sit at the very top of `/laugh`, above every show from
the database: the New Year's Eve show (big card with the flyer, button goes to
`/nye`) and Malev & Friends every Saturday at the Mush Hut (button opens
malevandfriends.eventbrite.com in a new tab, with a smaller "Reserve free on
Comediq" button to `/MalevAndFriends`). They are not database rows. They live in
one file, `src/config/pinnedShows.ts`, and are drawn by
`src/components/shows/PinnedShowCard.tsx`.

- **Change a detail:** edit the entry's fields (title, times, venue, prices,
  buttons). Write prices with cents, like "$40.00".
- **Take one down:** delete its entry, or set `showUntil` to a past date. The
  NYE card has `showUntil: "2027-01-01"`, so it disappears by itself on Jan 2,
  2027 (New York time).
- **Add one:** copy an entry. Order in the file is order on the page, and the
  first one gets the big flyer card.
- **No doubles:** a database show on the same date (or, for a weekly show, the
  same weekday) at the same venue is left out of the list below. `sameAs` in
  each entry says what counts as the same event.
- The pinned cards hide while someone is searching or filtering, and they are
  not on the map. Their buttons go straight to the show's own page instead of
  opening the detail popup.
- The NYE card copies `NYE_SHOW` in `src/pages/NYE.tsx`. If that changes, change
  this too. The checkout fee and the Premium bonus stay off this card on purpose
  (they are only shown at checkout).

### The four ways a show gets added

1. **The public form** at `/add-show` (`src/pages/AddShow.tsx`). Submits with `verified = false`, so an admin still has to approve it by flipping the flag in the database. There is no admin UI for this yet.
2. **A hand-written SQL migration** in `supabase/migrations/`. This is how batches of shows get seeded.
3. **Scrapers** in `scripts/scrapers/`, loaded by `scripts/ingest/ingest_to_supabase.py`. These set a `source`, so the venue must be approved.
4. **Geocoding backfill**, `npm run geocode:audience-shows`, which fills in latitude/longitude so shows appear on the map at `/shows/map`.

---

## Open mics

### Where mic data lives

Same shape as shows: the Supabase `open_mics_historical` table is the truth, and `public/mics.json` is a cache regenerated by the **Refresh mics.json** workflow (`npm run export:mics`). Never edit `mics.json` by hand, it gets overwritten.

**The table is `open_mics_historical`, and there is no table called `open_mics`.** The name is a trap: it reads like a leftover, but it is the live listings table. `apply_open_mic_updates.py` was pointed at a bare `open_mics` and every single lookup 404'd with `PGRST205`, so a whole batch silently applied nothing. If a query comes back "Could not find the table 'public.open_mics'", that is this mistake.

Two column names are traps. `hosts_organizers` is the host field, and **`changes_updates` holds the Instagram handle**, not a changelog.

A mic is hidden from the site by setting `active = false`, not by deleting it. The export filters on `active = eq.true`, so this drops it from the listings while keeping its history, ratings and comments.

### Naming a mic: the time goes first

**Convention: when a mic's name contains its start time, the time leads.**

`5 Buddha Room Hour Mic`, not `The Buddha Room 5 Hour Mic`.

The reason is that a number sitting after the venue name reads as a duration.
"The Buddha Room 5 Hour Mic" looks like a mic that runs for five hours. It is a
mic that starts at 5. Moving the time to the front removes the ambiguity
without losing any information, because a name like "6:30 Buddha Room Mic Show"
cannot be misread as a length.

The shape is:

```
<start time> <venue> <whatever the room calls it>
```

So `The Buddha Room 9:45 Mic Show` became `9:45 Buddha Room Mic Show`, and
`The Buddha Room 6:30` became `6:30 Buddha Room`.

Two related rules that come from the same problem, names that carry information
which can go out of date:

- **If a mic's start time changes, its name changes with it.** Leaving
  `5:30 Buddha Room Hour Mic` on a mic that now starts at 5:00 is a listing that
  lies. Rename in the same edit that moves the time.
- **A status label in a name has to be cleared by hand.** Nothing expires
  `*SKIPS 9/14*` or `*Resumes 8/27*`, so those names keep announcing a date
  after it has passed. `scripts/ingest/report_stale_labels.py` reads
  `public/mics.json` and prints the ones whose date is in the past. Run it
  before shipping a batch. It only reports; deciding whether a mic actually
  came back is a human call.

### How long is a mic?

**Assume 90 minutes unless the room specifically says it is a one hour mic.**

This matters most when a start time moves, because the end time has to move with
it. Changing a 6:00 to 6:30 and leaving the 7:30 end silently turns a 90 minute
mic into a 60 minute one, and nobody asked for that. Shift both.

### Variety (mixed) mics

A **variety mic** is a mixed open mic that also lets non-comedy acts (poetry,
music and so on) sign up. It is marked by setting a mic's `legacy_tag` to
`Variety`. That is the one tag column the export already carries, so nothing in
the database changes and nothing has to be migrated. The Filter menu on the
Open Mics screen has a **Mic Type** button, "Variety / mixed mics only", which
shows only those rows. The tag also shows up as the small pill on the detailed
list. The name of the constant is `VARIETY_TAG` in `src/types/openMic.ts`.

Setting it replaces the old `Pre-March 2026` text on that row. The batch note
keeps the old value. A verified mic with any `legacy_tag` still shows the
"Legacy" badge, so a brand new verified variety mic would wear that badge too.
Tagged so far: The Open Mic Downstairs (FRIGID), Easy Paradise (KGB Bar).

### Applying a batch of host updates

Host responses normally get processed into mic edits automatically. When that job does not run, the batch goes into `scripts/ingest/open_mic_updates.json` by hand and ships through the **Apply open mic updates** workflow (dry run defaults to on).

The file has three sections: `edits` (matched by `unique_identifier`, so each change targets one known row), `removals`, and `new_mics`. Every entry carries a `note` with the host's original wording, so anyone reviewing can check the change against what was actually said.

A venue's weekly cancellations calendar goes in `sign_up_instructions` as a full `https://` URL, not in `signup_url`. `signup_url` is written by the submit forms but no display component ever reads it, whereas `sign_up_instructions` is rendered through `makeLinksClickable` in both the mic list and the detail modal, so a URL there becomes a real link comics can tap.

After applying: run **Refresh mics.json**, then `npm run geocode:open-mics` if any mic changed venue. Edits that change `location` deliberately null out the geocoding fields so the geocoder picks them up.

---

## The Open Mics screen: list and map

`/open-mics` and `/perform` are the same component (`src/pages/OpenMics.tsx`); Perform renders it with an `embedded` prop that only controls the page header and padding.

The screen has two layouts, chosen by a `viewMode` state:

- **List** (the default on every load) is the tabbed day-by-day list.
- **Map** is a full-bleed map with a scroll-up drawer of cards grouped by daypart, built from `src/components/discovery/*`.

A toggle button in the filter bar switches between them. The same button is rendered in the map's floating bar, defined once in the component so the two cannot drift apart. The choice is not remembered: every fresh load starts on the list.

**Perform is open mics only.** The map drawer used to render a "Shows" section
above the mics, which meant audience shows appeared on the comedian side of the
app. Shows belong on Laugh. `DiscoveryFeed` no longer has a `showShows` prop and
no longer queries audience shows at all.

**Perform has a visible tab row.** It did not before: the tabs existed, but you
could only switch them by URL parameter or by whatever localStorage remembered,
so there was no way to reach them from the screen. There are now two visible
tabs, styled to match Laugh's row and sitting flush under the header:

- **Find Mics**: the existing open mics screen
- **My Mics**: everything you have marked: mics you liked, mics you saved, and
  mics you have a confirmed signup for, merged into one list with duplicates
  removed

My Mics (`src/components/mic/MyMicsTab.tsx`) invents no new database query. It
reads the same hooks the standalone `/liked` and `/saved` pages already use, plus
the existing signups hook, and filters the full mic list down to the union of
those three sets.

Two more layout traps worth knowing.

The header is **not a fixed height** ,  the title and subtitle wrap, so it ranges from about 76px on a wide screen to 124px at 320px. `PageHeader` measures itself with a `ResizeObserver` and publishes `--nav-height`; `--page-top-offset` is then `calc(var(--nav-height) + 0.75rem)`. Do not replace that with a fixed number: a number small enough to look right on a laptop tucks content under the header on a small phone, which is exactly the bug this replaced. The top ad bar lives *inside* the nav, so reinstating it grows the offset automatically.

The day tabs list every mic for that weekday, with no frequency or week-of-month narrowing. A monthly mic therefore appears on its day tab every week and its card carries the frequency label. Only the "Next" tab filters down to genuinely upcoming occurrences.

One layout trap worth knowing. In map view the map and the drawer are both `position: fixed`, so they escape whatever container they are in (which is why the map works the same on `/perform`, where the component sits inside a tab panel). The drawer's expanded height subtracts a fixed clearance for the bottom navigation, the ad strip, *and* the floating control bar at the top. Shrink that clearance and the expanded drawer covers the toggle, which strands the user in map view with no way back.

---

## Working with no signal (offline mode)

### The problem

Comediq is used on the subway. You are on the L train with no bars, you want to
check where tonight's mic is, and the site will not even load. Not because the
mic list is missing, but because the browser could not download `index.html`.

### The fix: a service worker

A service worker is a small script the browser keeps running in the background,
separate from the page. It sits between the app and the network, like a bouncer
who also happens to keep a photocopy of everything that comes through the door.
When the network is gone, it hands you the photocopy.

Ours lives at `public/sw.js` and is registered by
`src/utils/registerServiceWorker.ts` (called from `src/main.tsx`).

It keeps three separate boxes of photocopies:

| Cache | Holds | Why |
|---|---|---|
| `comediq-v1-shell` | `index.html`, the manifest, the logo | So the app can start with zero network |
| `comediq-v1-data` | `mics.json` | The actual list of 400+ mics |
| `comediq-v1-assets` | the hashed JS/CSS Vite builds, images | The code that makes the page work |

Each box uses a different rule:

- **The app shell** is *network first*. Online, you always get the newest
  `index.html`. Offline, you get the saved one.
- **`mics.json`** is *stale while revalidate*. You instantly get the saved list,
  and a fresh copy downloads quietly in the background for next time. You never
  wait on the network to see mics.
- **Assets** are *cache first*. Vite puts a hash in each filename
  (`index-BDvTmjBb.js`), so a changed file is a different filename. A cached one
  can never be out of date.

Anything that is a live read or write to Supabase (`/rest/v1/`, `/auth/v1/`,
`/functions/v1/`, `/realtime/`) is deliberately never cached. Serving someone a
stale login would be worse than serving them nothing.

### What "installed" means

`public/manifest.webmanifest` is what lets someone add Comediq to their home
screen and have it open without browser chrome. It is also the file Capacitor
and the app stores read for the app's name, colours, and icon.

### The one thing to remember

**Bump `VERSION` in `public/sw.js` when you change what gets cached.** The
version string is the name of all three caches, so changing it throws the old
ones away and starts clean. If you do not bump it and you change the caching
rules, existing visitors keep the old rules until they clear their site data.

### How you know it works

Build, serve `dist/`, load the page once, turn the network off, reload. You
should see the full mic list plus a black `OFFLINE · SHOWING SAVED MICS` strip
at the top of the screen (`src/components/OfflineBanner.tsx`, driven by
`src/hooks/useOnlineStatus.ts`). Verified on 2026-09-08: 407 mics rendered with
the network fully disabled and no page errors.

There is a second, older safety net underneath all this: `useOpenMics` also
saves the mic list to `localStorage` for 30 days
(`src/utils/micDataCache.ts`). The service worker is the belt; that is the braces.

---

## Mic check-in: proving you were actually there

### What changed

The "I Went Up" button used to be an honour system. You tapped it, a row was
written, done. You could tap it from bed. That made the data useless for
anything social or competitive, because none of it meant anything.

Now a check-in has to pass two gates.

### Gate 1: is the mic even happening? (the browser decides)

`src/utils/micCheckin.ts` reads the mic's `day` and `startTime` and works out
whether the check-in window is open. The window runs from **30 minutes before**
the listed start time to **3 hours after** it.

The tricky part is midnight. A Wednesday 11:00 PM mic is still the Wednesday mic
when it is 12:30 AM on Thursday and you have finally been called up. So the code
checks **both today and yesterday**, and takes whichever weekday matches.

If a mic's schedule is unparseable free text (`"call ahead"`), the time gate is
skipped rather than blocking someone from a mic they are genuinely standing in.

### Gate 2: are you actually at the venue? (the database decides)

This gate is in SQL on purpose. It is the `check_in_mic` function in
`supabase/migrations/20260908160000_verified_mic_checkins.sql`.

The browser sends its GPS reading. The database compares it against the
coordinates it already has for that venue in `open_mics_historical`, using
haversine distance, and decides.

**Why not do the maths in the browser?** Because anything the browser decides,
the person holding the browser can lie about. The browser could simply claim it
was near the venue. The database cannot be argued with.

The rule:

```
allowed distance = 150 metres + however much error the phone admits to (capped at 200m)
```

That second part matters. GPS in a basement bar is genuinely terrible, and a
phone that honestly reports "you are here, give or take 120 metres" should not
be punished for its honesty. The cap stops someone claiming 9,000 metres of
error and checking in from New Jersey.

### What gets written

| Column | Meaning |
|---|---|
| `latitude` / `longitude` | Where the phone said you were |
| `accuracy_meters` | How much error the phone admitted to |
| `distance_meters` | How far that actually was from the venue |
| `is_verified` | Whether it passed the distance test |

A verified check-in is worth **1 point**, awarded through the same
`award_mic_point` function that Confirm and Report already use. The unique index
on `(user_id, mic_id, checkin_date)` means one check-in per mic per day, so
tapping twice cannot farm points.

### Two deliberate holes

1. **The time gate is client-side.** `start_time` is free text typed by humans
   ("9:30 PM", "call ahead"), which is not solid enough to hard-gate on in SQL.
   The check-in timestamp is stored, so anything suspicious can be found later.
2. **A handful of mics have no coordinates** (1 of 407 as of September 2026).
   Those check-ins are accepted but stored with `is_verified = false` and earn
   no point. Geocode the mic and the problem goes away.

Direct `INSERT` into `user_mic_checkins` is no longer allowed. The RLS insert
policy was dropped, so the RPC is the only door in. Users can still read and
delete their own rows, which is what "undo my check-in" needs.

---

## Wrapping Comediq as a real app (Capacitor)

### What Capacitor is, in one paragraph

Capacitor takes the website you already built and puts it inside a real iOS and
Android app. The app is a full-screen browser with no browser chrome, plus a
bridge that lets JavaScript call native phone features. You do not rewrite
anything. `dist/` (the normal Vite build) becomes the app's contents.

That means there is exactly one codebase. A fix you ship to comediq.us is the
same fix that goes in the app.

### The pieces in this repo

| File | Job |
|---|---|
| `capacitor.config.ts` | App name, bundle id (`us.comediq.app`), and that the app's contents come from `dist/` |
| `src/utils/deviceLocation.ts` | Reads GPS. Uses the native plugin inside the app, the browser API on the web |
| `scripts/capacitor-permissions.mjs` | Writes the location permission entries into the native projects |

The native project folders, `ios/` and `android/`, are **not in the repo yet**.
They get generated once, on a Mac, by the commands below.

### First-time setup (do this once, on a Mac)

```bash
npm install
npx cap add ios          # needs Xcode
npx cap add android      # needs Android Studio
npm run cap:permissions  # writes the location permissions into both projects
```

Then commit the generated `ios/` and `android/` folders. They hold signing
config and app icons, so they belong in git. Their *build output* does not, and
`.gitignore` already excludes it.

### Every time after that

```bash
npm run cap:ios       # build the web app, copy it in, open Xcode
npm run cap:android   # same, opens Android Studio
```

`npm run cap:sync` does the build-and-copy without opening anything.

The rule to remember: **editing `src/` changes nothing in the app until you
sync.** If a change is not showing up on the device, you skipped the sync.

### Why there is a permissions script

Capacitor generates the native projects from a template that knows nothing about
what Comediq does. Location permission has to be declared per platform, in two
different files, in two different formats:

- **iOS** wants `NSLocationWhenInUseUsageDescription` in `Info.plist`, with a
  sentence explaining why. Apple shows that sentence in the permission prompt and
  rejects apps that leave it vague.
- **Android** wants `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION` in
  `AndroidManifest.xml`.

Forgetting either one produces the same confusing symptom: the permission prompt
never appears and location silently fails. `npm run cap:permissions` writes both,
and is safe to run repeatedly. It only ever adds what is missing.

### How location works in each place

`readPreciseLocation()` in `src/utils/deviceLocation.ts` has two paths and one
return shape, so nothing calling it needs to care which it got:

- **Inside the app**, `Capacitor.isNativePlatform()` is true, so it goes through
  the native plugin. That asks for the real OS permission and reads real GPS.
- **In a browser**, it falls back to `navigator.geolocation`.

The check-in gate logic in `src/utils/micCheckin.ts` deliberately does **not**
import Capacitor. It is pure functions over numbers and dates, which keeps it
testable in plain Node with no browser and no phone.

### Offline in the native app

The service worker (see the offline section above) is a web mechanism. Inside
the native app it is mostly beside the point, because the app's HTML, JavaScript
and `mics.json` are **bundled into the app itself**. They load from local storage
on the device whether or not there is signal. The subway case is handled by
Capacitor for free on native, and by the service worker on the web.

One consequence worth knowing: because `mics.json` is bundled at build time, the
app ships with a snapshot of the mic list. A logged-in user still fetches live
data from Supabase when they have signal. A user with no signal sees whatever
was current when that app version was built, until they get online once.

### Before submitting to the stores

Not done yet, and worth being honest about:

- **Icons.** `public/manifest.webmanifest` currently points at one 256px logo.
  Both stores want a full icon set, and iOS wants a launch screen.
- **Apple Developer Program**, $99/year, required before anything reaches
  TestFlight or the App Store.
- **Google Play Console**, $25 one time.
- **Privacy labels.** Both stores ask what data the app collects. Comediq
  collects location (for check-in), email (for accounts), and usage analytics.
- **The rejection risk.** Apple rejects apps that are only a website in a
  wrapper. The defence is native capability the browser does not give you: the
  GPS check-in is the strongest one, offline use is second, and push
  notifications would be third once built.

---

## Premium, and the affiliate free year

### How someone becomes Premium

`create-checkout-session` opens a Stripe Checkout session in `subscription` mode
for the price in `STRIPE_PRICE_PAID`. `stripe-webhook` then decides access:

- It matches on **price id, not amount**, so a fully discounted subscription is
  still recognised as Premium.
- It grants access while the subscription is `active` or `trialing`.
- It revokes on `canceled`, `unpaid` or `incomplete_expired`. **`past_due` is
  deliberately absent**, so a failed payment keeps access during Stripe's retry
  window rather than cutting someone off on the first decline.

### The 100 affiliate comedians

The goal is a free year with no card, that turns into a paying subscription only
if they choose to continue. Two halves make that work, and both are required.

**In the code:** `payment_method_collection: 'if_required'` on the Checkout
session. Stripe only asks for a card when something is owed today. The promo
makes the first invoice $0, so those comedians never see a card field. Everyone
paying full price still owes $20, so they are still asked.

**In the Stripe dashboard**, which is not in this repo and has to be set by hand:

| Setting | Value |
| --- | --- |
| Coupon, percent off | 100 |
| Coupon, duration | Repeating, 12 months |
| Coupon, applies to | the Full Pass product |
| Promotion code, max redemptions | **100** |

`max_redemptions` is the only thing enforcing the cap. Nothing in this codebase
counts redemptions, so if that field is left blank the offer is unlimited.

### What happens at month 13

The invoice becomes $20, there is no card on file, and it fails. Stripe moves
the subscription to `past_due`, then to `unpaid` once retries are exhausted, and
the webhook revokes Premium at that point. The comedian keeps access through the
retry window and has to add a card to stay.

---

## Mic of the Month, and the Leaderboard

### The contest bar

A single static bar sits just above the bottom navigation, linking to the
public voting form. It is `src/components/MicOfTheMonthBar.tsx`.

Two things make it different from the ad strip it replaced
(`MarqueeBanner`, still in the repo but no longer rendered):

- **It does not move.** The ad strip scrolled its items as a marquee. This one
  is one fixed row with one destination.
- **Everyone sees it.** The ad strip hid itself from paying subscribers, since
  it carried ads. A community contest is not an ad, and subscribers should get
  to vote, so there is no subscription check.

It still hides on the auth screens and inside a mic signup flow, where a
floating bar would compete with the thing the page is asking you to do.

### Where the voting link lives

`src/config/micOfTheMonth.ts`, one constant:

```ts
export const MIC_OF_THE_MONTH_FORM_URL = "";
```

Paste the Google Form URL there and the bar points at it and opens in a new
tab. Leave it empty and the bar points at the leaderboard instead, and the
leaderboard's button reads "voting opens soon". The contest never advertises a
link that goes nowhere, which is the only reason the fallback exists.

### The Leaderboard

`/leaderboard` ranks open mics by **upvotes**: the up arrow on a mic card,
stored as a `like` in `user_mic_ratings`.

Counting happens in the `mic_like_counts` database view rather than in the
browser, so the page pulls one small aggregate instead of every vote row. Mic
details (name, venue, borough, day, time) come from the static `mics.json`
that the rest of the site already reads, so the only database traffic the
leaderboard causes is that one count query.

Two consequences of building it that way, both intended:

- A mic that is not on the site cannot appear on the leaderboard. Deactivated
  mics and mics still marked `pending` are absent from `mics.json`, so their
  votes are counted by the view and then dropped here.
- Mics with zero upvotes are not listed. The board shows what people voted
  for, not every mic in the city.

`/top-mics` now renders this same page. It used to be a hand-written list of
five mics frozen at `WEEK_START = '2026-07-06'`, which had been stale for
months. The route is kept so old links and shares still work.

### The winner's card on the home page

Once a month's voting closes, the winner gets a card near the top of the home
page (`src/components/landing/Landing.tsx`, the `MicOfTheMonth` component) - mic name, venue, neighborhood, schedule, cost, host, a Sign up button, and a
link to the mic's own page.

**To update it each month**, edit the one object in
`src/config/micOfTheMonth.ts`:

```ts
export const MIC_OF_THE_MONTH_WINNER: MicOfTheMonthWinner | null = {
  month: "October",
  micId: "ea37784d-b08f-45fa-8eea-ae9005d3f1d7",
  votes: 16,
};
```

Change `month`, `micId` (the winning mic's `uniqueIdentifier` - find it in
`/mics.json` or by searching for the mic in the admin panel) and `votes` to
that month's result. Everything else on the card (name, venue, cost, sign-up
link, etc.) is looked up live from the mic's own record, not retyped here, so
it can't drift out of date. Set the whole constant to `null` to pull the card
down between contests.

This is a separate, older attempt at the same idea
(`src/components/MicOfTheMonthWinner.tsx` and
`src/config/micOfTheMonthWinner.ts`) that predates the current home page
design and was never wired into it - it's still in the repo, unused, rather
than deleted. The card described above is the one actually live on
comediq.us.

---

## Why shows were missing from the Laugh map

The map itself was never broken. `AudienceShowsMap` plots a show from its
`latitude` and `longitude`, and every show in the database had neither, so it
showed the honest message it was written to show: "25 upcoming shows found, but
none have stored coordinates yet."

`scripts/geocode-audience-shows.mjs` existed to fill those columns and **nothing
ever ran it**. Same failure the seed workflow's own header warns about: a script
that runs only when somebody remembers to click Run is a script that does not
run.

`.github/workflows/geocode_audience_shows.yaml` now runs it three ways:

- after "Seed audience shows" finishes, so a freshly seeded batch gets
  coordinates immediately (chained on completion, not on the same push, so it
  cannot race the insert)
- every three hours, which is what catches shows added through the /add-show
  form or a scraper
- manually, with dry run defaulted on

No new secrets. The geocoder uses the free public ArcGIS endpoint and the
Supabase credentials the other workflows already use. Shows are read live from
`audience_shows`, not from a static export, so there is nothing to publish
afterwards: the map is right as soon as the job writes.

### Why a missing pin beats a wrong one

Two guards were added, because the job as written would happily invent
locations.

A show whose venue is "Venue TBA" with no address is not a place. Geocoding it
returns the centre of New York City, and the show then appears pinned to a real
spot somebody could walk to. Placeholder venue names with no address are
skipped.

ArcGIS also returns coarse matches: `Locality`, `Postal`, `Region`. Those mean
it resolved the city, not the venue, and they frequently score *higher* than the
real street match. Coarse types are now dropped before the best candidate is
chosen, so a city-centroid hit can never win. If nothing specific matches, the
show keeps null coordinates and stays off the map, which is the correct answer
for a listing people navigate by.

---

## Button text colour, and why it kept going wrong

The app is designed dark-first. Most surfaces are translucent panels over a dark
background, and components write `text-white` on them freely. Light mode then
has to undo that, so `src/index.css` carries a blunt rule:

```css
.light .text-white { color: #07111f; }
```

Every `text-white` in light mode silently becomes dark navy. That is correct for
a label on a pale translucent panel and wrong for a label on a solid blue button,
where the background stays saturated in both themes.

There was a matching bug on the dark side. The default button variant read:

```
bg-primary text-[#fff] hover:bg-primary/90 dark:text-[#000]
```

The `dark:text-[#000]` put black text on every blue primary button in dark mode.
Worse, it could not be overridden from outside: a consumer passing plain
`text-white` does not remove a `dark:` variant through twMerge, so even buttons
that explicitly asked for white text went black. The Login button in
`PageHeader` was the visible symptom.

Both sides are fixed now:

- `dark:text-[#000]` is gone from the button variant.
- A narrow exception in `index.css` keeps `text-white` white in light mode when
  it sits on a solid button fill (`bg-primary`, the blue family, and the orange,
  green and red fills used for the same kind of button). It is a more specific
  selector, so it beats the remap without touching it.

The broad `.light .text-white` remap stays. Removing it would need every
translucent panel in the app audited, and that is a much larger job than this.

If you add a new solid-fill button colour, add it to that exception list or its
label will turn navy in light mode.

---

## The mic popup: one card, two ways to read it

Tap a mic's name anywhere on the site and a sheet slides up over the page.

The layout is copied, deliberately and closely, from MicMap, a site that
republishes Comediq's mic data and credits Comediq as its source. They had
arranged the same facts better than Comediq did. The arrangement was worth
taking. The data and the colours are Comediq's.

### Reading down the sheet

1. **Top bar.** Close, a grab handle, share, and a heart that saves the mic.
2. **Pills.** The borough, in that borough's colour, then the verification badge.
3. **Title**, then one flowing grey line: `at **Venue** · address · neighborhood · Every Friday`.
4. **Audience / Performer**, a small pill switch sized to its own text.
5. **The Next card**, tinted blue. The date, the headline facts, a rule, the
   sign-up note, and the action pills, all inside the one card.
6. **Three buttons**: check in, add to calendar, get directions.
7. Then plain sections, separated by hairlines, no boxes: the facts for your
   view, UPCOMING, ABOUT THIS MIC, WHERE.
8. A footer: when it was last verified, and a link for the host to claim it.

### The Performer / Audience switch

**Performer** is the default, because most people on Comediq are comics. The
switch loads nothing new. It is the same mic, sorted differently:

| | Performer | Audience |
| --- | --- | --- |
| Under the date | `5 min sets · paid to play` | `7:30 PM - 9:00 PM · $5 cash` |
| The note in the card | how to sign up | that no ticket is needed |
| Action pills | Sign up for spots, I'm going | I'm going |
| Section title | BEFORE YOU SIGN UP | KNOW BEFORE YOU GO |
| Facts | set length, cost to play, house rules | cover, doors, house rules |

### The UPCOMING row

The next five dates this mic runs, the first one highlighted.

These are worked out, not stored, so the code only shows them when the
schedule genuinely pins them down:

- **Weekly** mics get the next five same-weekday dates.
- **"2nd Thursday of the month"** mics get the next five of those.
- **Bi-weekly** mics get *nothing*. Knowing which Tuesday is the live one needs
  a starting date, and we do not store one. Guessing is worse than silence.
- **One-off** and **custom** mics get nothing, for the same reason.

This lives in `src/utils/micOccurrences.ts`.

### Also at this venue

Under WHERE, the other mics at the same venue, six maximum, as inline links.

Many venues run several mics under one name, so a list of six identical links
would be useless. When the other mic shares this mic's name it is labelled by
when it runs (`Wed 5:00 PM`); when it has its own name, that name is used with
the day after it (`BibbleBash 2 (Fri)`).

It matches on venue name against the mic list already in the browser, so it
costs no extra database requests.

### One accent, plus a borough label

MicMap runs a single red through its whole sheet. Comediq's single colour is
blue `#1a5fb4`: the switch, the Next card, the sign-up pill, the first date
chip, every link. In dark mode links lighten to `#8ec5ff` so they stay
readable on navy.

The borough colour is a **label, not a theme**. It appears in exactly two
places: the stripe across the top of the sheet, and the pill with the borough
name in it. This matters. An earlier pass ran the borough colour through
everything, which turned every Brooklyn mic brown.

That colour table used to live inside `OpenMicsDetailedList.tsx` where only
the cards could reach it. It now lives in `src/utils/boroughColors.ts` so the
card stripe and the popup can never drift apart.

Backgrounds are cream `#f5f2eb` in light mode and navy `#0d2244` in dark.

---

## Cleaning non-NYC mics out of the public Google Sheet

The public sheet linked from the site footer (`src/components/SiteFooter.tsx`) is
a hand-kept Google Sheet, not an export of the database. That distinction matters
and it trips people up.

The database in Supabase has a `city` column and an `active` column. The export
script reads both (see `scripts/export-mics.mjs`, which asks Supabase for
`active: "eq.true"`). So in the database, "only New York mics that are active" is
a one-line filter.

The Google Sheet has neither column. Its tabs are one per weekday, and the header
row is:

```
Open Mic | Day | Start Time | Latest End Time | Venue Name | Borough |
Neighborhood | Location | Venue type | Cost | Stage time |
Sign-Up Instructions | Host(s) / Organizer | Changes/updates | Last verified |
This Month's Changes | Other Rules | Reviews | unique identifier
```

There is no city column and no active flag anywhere in it. A filter written
against those names would quietly match nothing and look like it worked.

### So what tells you a sheet row is out of town

Only the `Location` text. A row for a Los Angeles mic reads
`2106 Hyperion Ave Los Angeles CA`, and a New York one reads
`17 Essex St, New York, NY 10002, USA`. That is the whole signal.

`scripts/apps-script/archive-non-nyc-mics.gs` is a Google Apps Script that uses
it. The rule is deliberately lopsided:

- If the location names a borough, "New York", "NYC", or the `NY` state code,
  the row stays. An NYC marker always wins.
- Otherwise, the row moves only on a clear out-of-town hit: another metro name
  like Los Angeles or Burbank, or another state code like `CA`, `PA` or `SC`.
- Anything else stays.

That last point is the important one. Rows like `242 East 14th Street 10003`,
`50 Avenue B` and `Secret location` name no city and no state. They are all real
NYC mics, and defaulting to "keep" is what saves them. A script that deleted
whatever it could not confirm would take all three.

Matched rows are appended to an `Archive - Non NYC` tab before they are deleted,
with the tab they came from in the first column, so a wrong match can be pasted
back. Deletion runs bottom-up so earlier row numbers stay valid as rows are
removed.

The script has two entry points. `previewNonNycMics` only logs what it would
take. `archiveNonNycMics` does the move. Run the preview first.

### Why this is not run from CI

Nothing in this repo has write access to that spreadsheet, and the deploy
environment cannot reach Google directly. The script is pasted into the sheet's
own Apps Script editor (Extensions > Apps Script) and run from there, by the
sheet's owner. Keeping it in the repo is just so the rule lives next to the
export script it complements, rather than only in a browser tab.

---

## Signing up: no plan to choose first

`/auth` used to open on a plan comparison. Full Pass at $20 a month on the
left, Basic at $0 on the right, and a small "Sign in" button underneath. To
make a free account you first had to read two pricing cards and work out that
the quieter one was the free one.

It now opens on the actual sign-in form. Three ways in, all of them free:

1. **Continue with Google.**
2. **Get a code emailed to you.** This one both signs you in and makes the
   account, because the code is sent with `shouldCreateUser: true`. There is
   no separate "sign up" to find.
3. **Sign in with a password**, for people who already set one.

### The plans did not disappear

They moved behind a link instead of standing in the doorway.

- `/auth?plans=true` still shows the comparison, now headed "Choose your plan"
  with a "Skip for now, just sign in" button under it.
- The two upgrade buttons that deliberately link there, on the home page and
  on the credit balance, still work exactly as before.
- A small "See Full Pass" link sits at the bottom of the sign-in page.

So anyone who wants to pay still can. Nobody has to decide about it before
making an account.

### One bug worth remembering

The shared block of sign-in controls was first written as a component declared
inside the `Auth` component. React treats a component declared during render
as a brand new type every time the parent renders, so it unmounts and remounts
the whole subtree. The email input would have been destroyed and rebuilt on
every keystroke, losing focus each time, which would have made the box
impossible to type in.

The fix is that it is a plain function returning JSX, called as
`{renderAuthMethods()}`. That inlines the elements into the parent's tree, so
React reconciles them normally and the input survives. The existing `Divider`
and `TierComparison` are declared the same risky way and get away with it only
because neither holds a cursor.

---

## Where you land after signing in, and the one question we ask

A comedian tried Comediq and said: after you sign up, the first thing you
should see is the mic list. The page he got instead meant nothing to him.

So two changes.

### Signing in lands on the mic list

`/auth` used to send people to `/` when nothing said otherwise. It now sends
them to `/perform`, which is the Find Mics list.

Only the default moved. When a link carries a `next` (a mic signup page
bouncing you through sign-in, say), that destination still wins.

### One question, over the top of the mics

New accounts get a small dialog: **Are you a comedian?** Answer yes and a
slider asks how long you have been doing it, 0 to 10, where 10 means 10 or
more. Answer no and that is the end of it.

It is a dialog rather than a page on purpose. The mic list is already loaded
behind it, so answering costs no navigation and nobody gets parked on a form.

Where the answers go:

| Answer | Column on `profiles` |
| --- | --- |
| Not asked yet | `is_comedian` is `NULL` |
| Yes | `is_comedian` true, `years_performing` 0 to 10 |
| No | `is_comedian` false |

`years_performing` already existed and already shows on comedian cards and the
profile editor, so the slider fills a field the app was using.

**The prompt is driven entirely by `is_comedian` being NULL.** Answer it once,
either way, and it never comes back. "Not now" hides it for the browser
session only, so it asks again next visit.

### Two things worth knowing

**The migration has to be applied.** The column arrives in
`supabase/migrations/20260925000000_profiles_is_comedian.sql`. No new RLS is
needed, because "Users can update their own profile (except admin status)"
already covers a column that is not `isadmin`.

**The app survives that migration being late.** Asking Postgres for a column
it does not have fails the whole row, and that row also carries `isadmin`,
`subscription_plan` and `credits_balance`. Without a guard, shipping this
before the migration would have silently stripped admin rights and downgraded
every subscriber. So `fetchProfileAccess` in `AuthContext.tsx` retries without
`is_comedian` when the first select errors, and reports the answer as already
given. One request normally, two only while the database is behind, and the
worst case is the prompt staying hidden instead of everyone losing their plan.

### A stray slider thumb, fixed

`src/components/ui/slider.tsx` hardcoded two thumbs. That is right for the
cost range filter in `MicFilters`, which passes two values, and wrong for any
single-value slider: a second thumb sat parked at the minimum. It now renders
one thumb per value, so both work.

### The old onboarding page is gone

`src/pages/Onboarding.tsx` asked a three-way role question and wrote to
`user_onboarding_responses`. It could never be reached: `needsOnboarding` was
hardcoded `false`, so the page bounced every visitor on arrival. Making that
flag mean something would have exposed a stale flow that asks different
questions and never sets `is_comedian`, leaving the new prompt nagging
forever. The page and its route were removed.

---

## Signing up: a bare door, then one questionnaire

There are two screens and they do different jobs.

### The door: `/auth`

**Continue with Google**, or an email box and *Send me a code*. That is the
whole page. No name, no role, no sliders.

The emailed code runs with `shouldCreateUser`, so the one box both makes an
account and signs an existing one back in. There is no separate signup to
find.

Anything more here is a reason to leave. Someone who has not decided to join
yet should not be looking at a wall of questions.

### The questionnaire: a dialog on the first signed-in load

Once there is an account, one dialog asks everything, then never comes back.

It lives here rather than on the door for two reasons. Signing in with Google
never touches the signup form, so anyone arriving that way was skipping every
question. And the questions only make sense once someone has actually joined.

The name box and the Comedian / Audience choice show first. **Nothing else
appears until they pick**, so the dialog opens short.

| Picks | Then asked | Lands on |
| --- | --- | --- |
| Comedian | Instagram, years doing comedy 0 to 10+, weekly mic spend $0 to $150+, affiliate opt-in | `/perform` |
| Audience | Comedy shows a year, 0 to 20+ | `/laugh` |

Affiliate reads: *I will post one Comediq story a month, to be considered for
shows and bookings.* Off by default.

Audience members are never asked for Instagram, years or spend. They have no
answer to give, and reaching comedians is the point of collecting a handle.

### What makes it appear, exactly once

`profiles.is_comedian` being NULL. Nothing else.

Answer it, either way, and the column is no longer NULL, so a returning user
signs in and goes straight into the site. Closing the dialog without
answering hides it for that browser session only.

Each path writes only its own columns, so `shows_seen_per_year` stays NULL for
every comedian and `years_performing` stays NULL for every audience member.
NULL means never asked, which is not a zero somebody gave.

### Where the answers live

| Answer | Column |
| --- | --- |
| Name | `profiles.stage_name` |
| Comedian or audience | `profiles.is_comedian` |
| Instagram | `comedian_social_links`, `platform: 'instagram'` |
| Years doing comedy | `profiles.years_performing` |
| Weekly mic spend | `profiles.weekly_mic_spend_usd` |
| Affiliate opt-in | `profiles.affiliate_interested` |
| Shows seen a year | `profiles.shows_seen_per_year` |

The write is an upsert, not an update. AuthContext creates the profile row in
its own effect, and an update against a row that does not exist yet matches
nothing and reports no error, so the answers would vanish and the Instagram
row would fail its foreign key.

### Why the input fields have no icon box

An input inside a `<form>` gets its background forced by a global rule in
`index.css`:

```css
form :where(input:not([type="checkbox"])…) {
  border-width: 0 !important;
  background-color: rgb(255 255 255 / 0.1) !important;
}
```

The fields used to be a flex row: a wrapper painted `bg-white/10` with an icon
sitting in it, then the input beside it. Both layers painted the same
translucent white, so the input area stacked to roughly 0.19 while the icon
gutter stayed at 0.10. The result was a visible darker square under the icon,
on a field that should read as one surface.

`bg-transparent` on the input could not fix it, because that global rule wins
on `!important`.

So there is no gutter any more. The wrapper is transparent and carries only
the border and the focus ring. The input paints the whole width. The icon is
positioned absolutely on top of it with `pointer-events-none`, so clicking it
still lands in the input.

Sampling real pixels across a field now gives `28,34,42` the whole way, give
or take one unit at the rounded corners.

The same shape is used on the door's email box and on the name and Instagram
boxes in the onboarding dialog. The dialog's inputs are not inside a `<form>`,
so nothing forces their background; `bg-white/10` on the input gives the same
value either way, which is why one set of classes covers both.

### Three migrations, none optional

| File | Columns |
| --- | --- |
| `20260925000000_profiles_is_comedian.sql` | `is_comedian` |
| `20260925120000_profiles_weekly_mic_spend.sql` | `weekly_mic_spend_usd` |
| `20260925180000_signup_audience_and_affiliate.sql` | `shows_seen_per_year`, `affiliate_interested` |

None needs new RLS: "Users can update their own profile (except admin
status)" already covers any column that is not `isadmin`.

**Until `is_comedian` exists the dialog never appears at all.**
`fetchProfileAccess` in `AuthContext.tsx` retries without the column and
reports it as answered, which is deliberate: a missing column fails the whole
row, and that row also carries `isadmin`, `subscription_plan` and
`credits_balance`, so without the guard a late migration would strip admin
rights and downgrade every subscriber. The cost is that the failure is silent.

---

## How time-block signup works

Comediq already had one way to sign up for an open mic: a single numbered
list, first come first served (there is also a lottery and a bucket-draw
mode for the same list). This is a second, different way to sign up, called
time-block mode, and only one pilot mic uses it so far.

**What a slot is.** Instead of one long list, the night is cut into named
time blocks, like 7:00pm, 7:10pm, 7:20pm. Each block has room for a few
people. You are not number 14 in a line, you are "in the 7:10 block."

**What happens when you press Sign up.** The page asks the database, right
then, "is there still room in this block?" If yes, you are added and the
button changes to "You're in" with a "Cancel my spot" option. If someone
else took the last spot a half second before you, you get a clear "that
slot is full" message instead of both of you thinking you have the spot.
Nothing is decided in the browser, the database itself checks and locks the
spot, which is what makes this safe even if two people tap Sign up on the
same block at the exact same time.

**What the host sees.** The mic's claimed host (and Comediq admins) can open
a plain table: which block, which comedian, in order. Nobody else can see
that table, not even other logged-in comedians.

**Where the data lives.** Everything reuses the tables the original list
mode already had:

- `mic_hosts` gets one new column, `slug`, a stable link like
  `/mic-slots/chuckles-mon` that a host can share. Only hosts who turn on
  time-block mode get a slug; every other host row is exactly as private as
  before.
- `mic_signup_events` (one row per night) gets new columns for time-block
  mode only: `slot_minutes` (how long each block is), `spots_per_slot`,
  `slot_count` (how many blocks), `min_signups` (stored, not enforced yet),
  `signup_rules` (the text shown above the blocks), and the mic and venue
  name written directly onto the row. That last part is deliberate: the
  signup page never has to look up the mic in the big 400-plus row mics
  table, it only ever reads this one event.
- `mic_signups` (one row per person per night) gets one new column,
  `slot_start`, which block they picked. The legacy list mode leaves this
  blank and is not touched by any of this.
- Two database functions do the real work: `get_time_block_slot_counts`
  (how many spots are left in each block, no names, safe for anyone to
  call) and `signup_for_mic_slot` (the one that actually takes a spot,
  locks the row, and checks capacity before it lets the insert through). A
  third, `get_mic_slot_host_view`, is the only way to read names, and it
  checks the caller is that mic's verified host or an admin before it
  returns anything.

**Not built yet.** A host screen for opening next week's signup sheet (right
now that is a manual database insert), payments, texts or emails to hosts,
the Wednesday auto-open of unfilled slots, auto-cancelling a mic under its
minimum signups, and the cancelled-mic story card. `min_signups` is stored
so a later phase can use it, nothing reads it yet.

---

## Confirm and Report on mic cards

Every mic card has two buttons with real words on them. **Report** (black, white
outline) sits top left. **Confirm** (white, black outline) sits top right. They
used to be a tiny flag and a tiny check that nobody noticed.

- The code is `src/components/mic/ConfirmReportWords.tsx`.
- **Anybody can confirm**, no account needed. **Reporting needs an account**: you
  sign in, then land back on the page you were on.
- **Points.** Signed in, every confirm earns 1 point and every report earns 1
  point, once per mic per month for each. It no longer matters who got there first.
- **Report asks what is wrong**: "It's not running", "Wrong info" or "Something
  else", with a box to say it. Only "It's not running" counts toward the two
  reports that take a mic off the list. The words land in Admin, Mic Reports,
  under "What people reported".
- **Limits**, so points and listings can not be gamed: 30 confirms and 20 reports
  a day per account, 15 confirms a day per visitor with no account.
- A comic's confirm never overrides a host who told us the mic is over.
- Database: `20261222214000_report_message_guest_confirm.sql` (tables
  `mic_reports` and `mic_confirm_taps`). The old functions are still there, unused.
- Tap a card's time row to open the details. **Last confirmed** shows the date
  and who said so (`MicConfirmedBy.tsx`): one line for the host and one for the
  last comic. The database function is `mic_confirmed_by`. When a helper logs a
  host's DM, that counts as the host. No stage
  name means it says "a comic on Comediq". Emails and phones are never shown.
- The "Bi-Weekly" tag left the corner because the day line already says it.

## Summarize

### Session: nav lives in the app, not the website

`BottomNavigation.tsx` now returns `null` unless
`Capacitor.isNativePlatform()` is true, same check `deviceLocation.ts`
already used to split native from web. The floating pill nav (Home,
Perform, Laugh, Profile, Search) only renders inside the Capacitor app
shell; the website no longer shows any nav bar.

### Session: time-block mic signup (pilot)

**What shipped.** A second signup mode, time-block, alongside the existing
first-come list. New page at `/mic-slots/:hostSlug` (`MicSlotSignup.tsx`):
shows the next date, the host's rules text, and a list of named time blocks
with spots left, a Sign up button, and Cancel my spot if you already have
one. A host/admin-only panel on the same page lists who is signed up for
each block. Logged-out visitors go through the existing `/auth?next=`
flow and land back on the same page.

**Why a new page instead of extending `MicSignup.tsx`.** That file is the
working, live, numbered-list signup sheet. Time-block mode is a different
shape (named blocks with their own capacity, not one ordered line), so it
got its own page and its own small API module
(`src/api/micSlotSignup.ts`), and the legacy page was not touched.

**Database.** One migration,
`20261019120000_mic_signup_time_blocks.sql`, entirely additive: a new
`time_block` value on the existing `signup_mode` enum, new nullable columns
on `mic_signup_events`, `mic_hosts` and `mic_signups` (see "How time-block
signup works" above), one new RLS policy (host rows become readable once
they have a public `slug`, every other host row is unaffected), and three
new Postgres functions (`get_time_block_slot_counts`,
`signup_for_mic_slot`, `get_mic_slot_host_view`). Nothing existing was
altered. Not yet run against the database, by design, Adam runs migrations
by hand.

**Points.** Reused the existing one-line `awardPoints('mic_signup', ...)`
call, same as the legacy signup flow. No ledger changes.

**Egress.** The signup page makes four small, scoped reads (host row by
slug, one event row, a counts-only RPC, the viewer's own signup row) and
never touches `open_mics_historical` or the full mics list. Estimated
under 1KB per page view; see the session's PR description for the
calculated breakdown, since the real number could not be measured until
the migration runs.

**Pilot only.** No existing mic had `signup_enabled` or `slots_enabled`
changed. Exactly one mic, set up by hand with a separate SQL script, uses
time-block mode so far.

**Not built.** Host UI to open next week's event (manual SQL for now),
payments, host texts or emails, Wednesday auto-open, auto-cancel under
`min_signups`, cancellation story cards. All deliberately deferred to a
later phase.

**Verified.** `tsc -b` and `npm run build` both clean.

### Session: steady icons on mic cards

The action row under every mic (`src/components/mic/MicActionBar.tsx`) is now
three slots: votes on the left, Register in the middle (only when the mic has
a signup link), and Instagram, map, confirm, report and share fixed on the
right. A mic with no Instagram gets a blank spacer in that spot, so the icons
sit in exactly the same place on every card.

### Session: Perform tabs only for signed-in users

The Find Mics / My Mics tab row on /perform (`src/pages/Perform.tsx`) now
only shows when someone is signed in. Signed-out visitors always land on
Find Mics, even if My Mics was the last tab they opened. For signed-in users
the tab row gets a thin 6px gap under the header so it no longer touches it.

### Session: website stops asking for location

The map on the homepage and /open-mics used to pop a "use your current
location?" prompt as soon as it loaded. Now `LocationService` in
`src/components/map/LocationService.ts` just answers "Union Square,
Manhattan" on the website, so no prompt ever shows. The native app still
reads real GPS. The "I went up" check-in (`src/utils/deviceLocation.ts`)
still asks for real location when someone taps it, because faking that
would let anyone check in from home.

### Session: centered hero on tablet widths

Between 640px and 767px wide the hero photo drops below the text, which left
the text hugging the left edge with empty space on the right. In that range
only, the hero text, mascot row, buttons and links are now centered. Phones
(under 640px) and desktop (768px and up, photo on the right) are unchanged.

### Session: Mic of the Month reskinned, no logic changes

**What shipped.** Pure visual pass on `/leaderboard` to match
`MotmMobile.dc.html`: flat rows separated by a top border instead of glass
cards, big accent colored rank numbers for the top 3, square icon vote
buttons (cream when voted) instead of a small pill, and stat chips (votes
so far, mics ranked) in place of the single colored instruction banner.

**Left alone on purpose.** The vote mutation, rank calculation, the
search-to-vote-on-an-unranked-mic flow, and the practice vote, none of
that changed. Also skipped the handoff's "You voted for N" chip, since
counting a user's own votes across the board is new logic, not a reskin.

**Removed.** The per-row borough color-coded left border. Visual only, not
part of the voting logic, and not in the handoff's plain row design.

**Verified.** `tsc` and `npm run build` both clean.

### Session: one Home for everyone

**What shipped.** `Index.tsx` now always renders `Landing.tsx`, signed in or
not, matching screens/Mobile.dc.html, which has no separate signed-in
layout. Deleted `src/components/Home.tsx` (the old dashboard: streaks,
borough analytics, next 7 days, quick actions, growth opportunities) and
the `/home` route, which now redirects to `/`.

**Not a data loss.** Every number on that dashboard came from Supabase and
from a Profile tab link (`?tab=saved`, `?tab=liked`, `?tab=signups`,
`?tab=playlists`) that still works exactly as before. The dashboard was a
second place to see that data, not the only place it lived.

**Also.** Landing's header now hides Log in once a user is signed in, adds
a `+ Listing` pill to the desktop nav to match Main.dc.html, and its mobile
menu is the same shared `HamburgerMenu` every other page uses instead of a
second, simpler dropdown it used to carry on its own.

**Verified.** `tsc` and `npm run build` both clean. Bundle size dropped
about 58kb from removing Home.tsx's recharts analytics code.

### Session: Laugh redesigned to match the comedy club handoff

**What shipped.** `AudienceShows` now features the next upcoming show in a
big photo hero (`FeaturedShowHero.tsx`) with Next up, RSVP, Tix, LaughPass
and Share, then groups the rest of the list by month under a plain header.
Reused the existing RSVP, ticket purchase and LaughPass logic (the last two
already honest "coming soon" toasts) instead of writing a second copy.

**Left alone on purpose.** `AudienceShowCard`'s own row layout. The handoff
shows a day/date/month block per row; the existing card already carries the
date, venue and every real action, so a full rebuild was not worth the
regression risk under "smallest change per file."

**Verified.** `tsc` and `npm run build` both clean.

### Session: Perform redesigned to match the comedy club handoff

**What shipped.** `MicActionBar` now shows like and dislike as two separate
counts (hidden at zero, not a combined score pill), added a host Instagram
button, and restyled the sign-up link into an accent colored Register pill.
Replaced three separate calendar actions (schedule, Google Calendar link,
download iCal) with one Add to calendar button opening a new bottom sheet,
`CalendarSheet.tsx` (Google, Apple, Other .ics), backed by a shared
`src/utils/micCalendar.ts` instead of a second copy of the date math. Day
tabs now show the date number under each day (Thu 15, Fri 16).

**Also.** `MicMiniMap` is now a lazy import behind Suspense, only requested
once someone taps Show map. Mapbox itself still ships in the main bundle
regardless, `src/components/map/index.ts` imports it statically for other
screens, that is a separate, bigger fix.

**Left alone on purpose.** The mic row's two column layout. The handoff shows
a strict time-first column; the existing row already surfaces time, name,
venue, stage time, cost and verified status, and reworking a 679 line
component's geometry was more regression risk than the gap was worth.

**Verified.** `tsc` and `npm run build` both clean.

### Session: mascot in the hero, one shared header logo

The homepage hero now puts the cartoon mascot (`public/landing/character.png`)
to the right of the big "Comediq" title. Every header (landing nav, landing
footer, and `PageHeader` on pages like /open-mics) now uses one component,
`src/components/Wordmark.tsx`: cream Q logo plus "Comediq" in wide Archivo
(110%). Change the logo there and it changes everywhere.

### Session: the seam under the email icon

**What it was.** The icon sat in its own flex cell on a `bg-white/10` wrapper,
and the input beside it painted `bg-white/10` again on top. Two translucent
layers where there should have been one, so the icon's cell read as a darker
square against the rest of the field.

**Why the obvious fix did not work.** `index.css` forces the background of any
input inside a `<form>` with `!important`, so `bg-transparent` on the input
was ignored.

**The fix.** No gutter. The wrapper is transparent and holds only the border
and focus ring, the input paints the full width, and the icon is absolutely
positioned over it with `pointer-events-none`.

**Verified by sampling pixels, not by looking.** Screenshotted the field,
decoded it in the page with a canvas, and read 24 points across a row clear of
the placeholder text: `28,34,42` all the way, with a one-unit drift only at
the rounded corners.

**Also.** The affiliate checkbox was a native control, which paints a pale
square on navy when unchecked. Swapped to the app's own `Checkbox`, and
re-ran the signup flow to confirm `affiliate_interested: true` still reaches
the database.

### Session: moving the questions to after the door

**The feedback.** The signup page opened on a role picker, a name box, two
sliders and a checkbox. Intimidating for someone who has not joined yet.

**What shipped.** `/auth` is now Google plus an email box, nothing else. Every
question moved into one dialog that appears on the first signed-in load and
never again.

**This also closed a hole.** Signing in with Google never passed through the
signup form, so anyone arriving that way answered nothing at all. Both routes
land in the same dialog now, because the trigger is `profiles.is_comedian`
being NULL rather than anything about how they signed in.

**The dialog opens short.** Name and the Comedian / Audience choice only.
Everything else is hidden until they pick, so nobody sees sliders they will
not be asked about.

**Deleted.** The sessionStorage stash that carried answers from the pre-auth
form through code verification. The account exists before any question is
asked now, so there is nothing to hold.

**Verified.** Four cases driven in a browser against a stubbed Supabase: the
signed-out door has one input, no sliders and no role buttons; a new comedian
writes name, is_comedian, years, spend, affiliate and an Instagram row and
lands on /perform; a new audience member writes only name, is_comedian and
shows_seen_per_year with no social row and lands on /laugh; and a user whose
is_comedian is already set sees no dialog at all.

### Session: splitting signup into comedian and audience

**Why.** The first cut asked every new account how many years they had been
doing comedy and what they spend on open mics. An audience member has no
answer to either, and their Instagram is of no use to us.

**What shipped.** The form opens on a Comedian / Audience choice, defaulting
to Comedian, and swaps its fields. Comedians get Instagram, two sliders and an
affiliate opt-in. Audience members get one slider, shows seen a year. Each
path writes only its own columns and lands on the page that suits it,
`/perform` for comedians and `/laugh` for audience.

**The affiliate opt-in** is a checkbox reading "I will post one Comediq story
a month, to be considered for shows and bookings", stored on
`profiles.affiliate_interested`.

**Verified.** Drove a browser through both paths against a stubbed Supabase
and read the request bodies. The audience path sends no Instagram row at all
and no `years_performing`, `weekly_mic_spend_usd` or `affiliate_interested`;
the comedian path sends all four plus the social link. Both at phone and
desktop widths. `npx tsc -b` and `npm run build` clean.

**Still needs applying.** All three signup migrations are on main and none has
reached the database. Until they do, the answers are dropped silently, by
design, because the guard that keeps a late migration from wrecking admin and
subscription state also swallows the error.

### Session: landing on the mics, and asking who is a comedian

**Why.** A comedian's feedback after trying the site: the first thing you see
after signing up should be the mic list.

**What shipped.** `/auth` now defaults to `/perform` instead of `/`, honouring
an explicit `next` as before. And a one-question dialog over that page asks
whether you are a comedian, with a 0 to 10+ slider if you are. Answers land on
`profiles.is_comedian` and the existing `profiles.years_performing`.

**The guard that mattered most.** The new column is read in the same select
that carries `isadmin`, `subscription_plan` and `credits_balance`. Postgres
fails the whole row for one unknown column, so shipping the code before the
migration would have stripped admin rights and downgraded every subscriber.
`fetchProfileAccess` retries without the column and treats the question as
answered, so the only casualty is a hidden prompt. Proved by stubbing a 42703
error and checking a premium account still rendered `subscriber-layout`.

**Two bugs found on the way.** The shared `Slider` hardcoded two thumbs, so
every single-value slider had a stray one parked at zero; it now renders one
per value, which keeps the two-thumb cost filter working. And making
`needsOnboarding` real would have un-buried `pages/Onboarding.tsx`, a
three-way role form that bounced every visitor while the flag was hardcoded
false and that never sets `is_comedian`; it was removed.

**Verified.** `npx tsc -b`, a production build, and a browser driven against a
stubbed Supabase across three profile states (never asked, already answered,
column missing) plus both redirect cases. Checked the slider reads "Just
started", "2 years" and "10+ years" at its ends, and that the dialog renders
dark on dark.

**Needs applying.** `supabase/migrations/20260925000000_profiles_is_comedian.sql`
has to reach the database before the prompt can appear.

### Session: taking the paywall out of the front door

**What shipped.** `/auth` lands on the sign-in form instead of a $20 vs $0
plan comparison. Google, an emailed code, or a password, all free, with the
code path creating the account on the spot. The plan comparison still lives at
`/auth?plans=true`, which is where the home page and credit balance upgrade
buttons already pointed, so the paid path is untouched.

**Also.** The Google and password buttons were styled for a light card and
rendered grey-on-grey in dark mode. They were only on `/auth/sign-in` before,
which few people saw. They are the front door now, so they got dark variants.

**The bug caught before it shipped.** The shared sign-in controls were first
written as a component declared inside `Auth`. React remounts a
render-declared component's whole subtree on every parent render, so the email
input would have lost focus on every keystroke. Rewritten as a plain render
function. Verified by driving a real browser: typed sixteen characters and
asserted the input was still `document.activeElement`.

**Verified.** `npx tsc -b`, a production build, and Playwright runs over
`/auth`, `/auth?plans=true` and `/auth/sign-in` in both themes, checking the
headings, the buttons on each, and that the plan cards appear only where they
should.

### Session: the mic popup, rebuilt

**What shipped.** `MicDetailModal.tsx` rewritten as a mobile sheet copying
MicMap's layout: a Performer / Audience switch, a Next card holding the date,
the sign-up note and the action pills together, three check-in / calendar /
directions buttons, hairline-separated fact sections, an upcoming-dates row,
and cross-links to other mics at the venue. Same props, so `OpenMics.tsx` and
`Profile.tsx` were not touched.

**The first attempt was an interpretation, not a copy.** It kept Comediq's
habit of wrapping every section in its own bordered card, made the switch a
full-width 50/50 grid, and promoted "I'm going" to a large standalone button.
The result read as generic. The fix was to copy the structure literally:
sections separated by hairlines rather than boxed, the switch sized to its own
text, the action pills demoted into the Next card, facts as icon plus bold
line plus quiet sub-line, and the three buttons carrying their full two-line
labels.

**Nothing new had to be built.** GPS check-in, the signup route, ratings, the
calendar builders and the mic list all already existed and were simply buried.
The one new piece is `micOccurrences.ts`, about eighty lines of date maths.

**Two rules that kept it honest.** The upcoming-dates row only appears for
schedules the data pins down, so bi-weekly mics get no strip rather than a
plausible wrong one. And the borough colour is confined to the top stripe and
its pill, after a pass that ran it through every element and turned Brooklyn
mics brown.

**Verified.** `npx tsc -b` (the real typecheck, not `--noEmit`), a production
build, and screenshots of both views in both themes against live `mics.json`,
including a Brooklyn mic to prove the accent split holds. The occurrence maths
was checked separately against known 2026 dates, including month boundaries
and "last weekday of the month".

**Note.** `npx eslint` is broken repo-wide, on untouched files too: a version
mismatch between ESLint 9.39 and the TypeScript plugin's
`no-unused-expressions` rule. Not caused by this change, but lint is not
currently a usable check.

### Session: Mic of the Month contest and the upvote leaderboard

**What shipped.** A static bottom bar linking to the public voting form, and a
real `/leaderboard` ranking mics by upvotes, replacing the frozen Top Mics
list. "Top Mics" in the hamburger menu is now "Leaderboard".

**The metric is upvotes, not uploads.** The first reading of the request was
file uploads per mic, which would have meant a new table, a storage bucket and
moderation. It is the up arrow already on every mic card, which was already
being collected and already aggregated by the `mic_like_counts` view. The
build went from weeks to hours on that one clarification.

**A check that was checking nothing.** `npx tsc --noEmit` had been the
typecheck all session. The root `tsconfig.json` uses project references with
`"files": []`, so that command compiles zero files and always passes. The
correct command here is `npx tsc -b`. This was caught by an undefined `Trophy`
icon that the passing typecheck ignored and that `vite build` also ignored,
since esbuild transpiles without checking types. It would have crashed the
hamburger menu on every page in production.

**Still open.** The voting form URL is not set, so the bar falls back to the
leaderboard. Anonymous read access to `mic_like_counts` was not verifiable
from the repo, because the RLS policies on `user_mic_ratings` were created in
the Supabase dashboard rather than in a migration. If the leaderboard is empty
when signed out but populated when signed in, that is the cause.

### Session: recovering from the Lovable sync, then the UI cleanup

**The part that had to come first.** A commit on `main` called "Added mic data
to database" (912acc1) was a merge of a Lovable branch that had forked from an
older point, before PRs #114 through #124. The merge resolved every conflict in
favour of the stale Lovable side, so it quietly reverted 2,684 lines of shipped
work. Nothing about the commit message said so.

What it had undone, all of it now restored:

| Thing | What the merge did |
| --- | --- |
| `TABLE` in the mic apply script | Reset to `open_mics`, a table that does not exist, so every mic batch was a silent no-op |
| LaughPass copy | Reverted to the old "$40/mo, 4 free weeknight tix" |
| Affiliate promo | Lost its skip-card-collection path |
| Malev & Friends | Dropped from the audience shows seed |
| Offline mode | Deleted (`sw.js`, service worker registration, offline banner, web manifest) |
| Capacitor app wrapper | Deleted (`capacitor.config.ts`, permissions script, dependencies) |
| Mic check-in | Deleted (`micCheckin.ts`, `deviceLocation.ts`, its migration, most of `WentUpToggle`) |
| `documentation.md` | Cut from 645 lines to 184 |

**How it was fixed.** Reverting the merge against its first parent brought all
of it back in one commit, with no conflicts. The two edits Lovable actually
meant to make were then re-applied on top: the `/add-mic` route pointing at the
existing `AddMic` page, and dropping `MarqueeBanner` from the app shell.

**Worth knowing for next time.** A Lovable branch that forked before recent PRs
will clobber them on merge, and the commit message will not mention it. Check
the merge base before trusting a Lovable sync.

**Then the UI work.** Five changes:

1. **Laugh tab header condensed.** Tabs, search, map toggle and filters collapsed
   into one row flush under the site header. Measured at iPhone width (390px):
   four show cards now sit fully above the bottom navigation with a fifth
   peeking, against roughly one before.
2. **Perform got a visible tab row** (it had none) plus a new **My Mics** tab
   showing liked, saved and confirmed mics, and the same flush top padding.
3. **Perform is mics only.** The "Shows" section is gone from the mic feed.
4. **Laugh's map is an inline toggle** with a pin drawer, matching Perform,
   instead of navigating to a separate page.
5. **Blue buttons are white-on-blue in both themes**, fixing both the dark-mode
   `dark:text-[#000]` bug and the light-mode `.light .text-white` remap that
   nobody had noticed.

**How it was checked.** Both themes, at 390x844, in a real browser with the
shows API stubbed: card counts and element positions measured rather than eyeballed,
computed button colours read back from the DOM, and the map toggle driven by
clicking it to confirm it does not leave the page. Typecheck and production
build both clean. ESLint is broken repo-wide on an unrelated
`@typescript-eslint` version mismatch, which predates this work.

### Session: wrapping Comediq in Capacitor

**Where this picked up.** The previous session shipped offline mode and
GPS-verified check-in (PR #114, merged). This one adds the native shell that
turns comediq.us into an actual iOS and Android app.

**What shipped.** Capacitor 7 (`@capacitor/core`, `@capacitor/cli`,
`@capacitor/geolocation`), a deliberately minimal `capacitor.config.ts`, a
`deviceLocation.ts` module that reads GPS natively inside the app and through
the browser API on the web, three npm scripts, and a permissions script that
writes the iOS and Android location entries so nobody has to remember two
different file formats.

**One decision worth recording.** The first version of `capacitor.config.ts`
overrode the iOS and Android URL schemes to force `https://localhost`, on the
theory that a secure context was needed for geolocation. That reasoning was
wrong: on native, location comes from the plugin calling CoreLocation and the
Android location services directly, not from the web geolocation API, so the
scheme is irrelevant to it. Overriding a default that cannot be tested from CI
is a bad trade, so the override came out. The config is now defaults plus a
background colour.

**A structural choice.** `readPreciseLocation` moved out of `micCheckin.ts` into
its own `deviceLocation.ts`. That keeps `micCheckin.ts` free of any Capacitor
import, so the window and proximity logic stays pure functions over numbers and
dates, testable in plain Node with no browser and no phone. Everything native
lives behind one small module.

**How we knew it worked.** The permissions script was run against realistic
Capacitor-generated `Info.plist` and `AndroidManifest.xml` templates: both came
out valid (parsed back with `plistlib` and `ElementTree`), existing keys
survived, and a second run correctly changed nothing. The Capacitor web
geolocation path was driven in real Chromium with the browser's location spoofed
to a real venue from `mics.json`: 8 assertions covering platform detection, the
reading itself, accuracy passthrough, the proximity verdict at the venue, 55m
away and 5km away, and a denied permission producing a readable message. The
offline test from last session was re-run against the new build and still shows
all 407 mics with the network cut. `tsc --noEmit` and `vite build` pass clean.

**What is NOT done, stated plainly.** The `ios/` and `android/` folders do not
exist yet and cannot be generated here: they need Xcode and Android Studio on a
Mac. Nothing in this PR has ever been compiled into an actual app binary or run
on a real device. It is the wiring, verified as far as a Linux CI box can verify
it, and the first `npx cap add ios` is the moment that claim gets tested for
real. Icons, the Apple Developer Program enrolment, and push notifications all
remain ahead.

**Still outstanding from last session.** The check-in migration
(`supabase/migrations/20260908160000_verified_mic_checkins.sql`) has not been
applied to the live database yet. Until it is, `check_in_mic` does not exist and
the check-in button fails with an error toast. Nothing else is affected.
### Session: the second September host-update batch

A second round of host replies arrived after the manual batch was staged. The
useful part of this session was working out how little was actually left to do.

**Most of it was already staged.** `scripts/ingest/open_mic_updates.json` already
covered Sick Hat, Chewsday, Energizer Honeys, Freddy's, both Comedy in Harlem
mics, the Secret Mic answers, Oddball Matt, Feelings Anonymous, Partea Lab,
Thursdays at the Rib, Buddha, Comedy Mob, Girl Dinner and the Grisly Pear
rename. Re-deriving those would have produced duplicate edits fighting the
existing ones, so the batch was diffed against the live export first. Only three
things were genuinely missing: the Eiffel Tower time, the Social Club address,
and damonmillard1's two mics.

**The batch is staged, not applied.** `mics.json` still shows the old values, and
"Apply open mic updates" is `workflow_dispatch` only. Nothing reaches the
database until someone runs it. That is easy to misread as "already done".

**Migrations are the wrong tool here and this was the second time that bit.**
The first pass of this work was written as a SQL migration, and nothing in this
repo applies migrations, which is the same reason the September shows never
landed. It was thrown away and rewritten as entries in the JSON batch. If a
change needs to reach the open mics table, it goes through
`open_mic_updates.json` and the workflow, which is the only path holding a
service-role key.

**Two mics were staged as `status = 'pending'`** rather than guessed at.
damonmillard1 gave times, prices and signup rules but never named a venue, and
the export filters `status = neq.pending`, so those rows sit in the database
invisible until someone fills the venue in. Inventing an address would have been
worse than leaving them hidden.

**Left alone on purpose.** West Side Comedy Club's "no 2 5 or 7 this week" maps
cleanly onto their ten rows, but those are one-week skips rather than closures
and the week had already passed, so a dated note would have been stale on
arrival. Golden Pen was reported cancelled on 7/5 for a Friday 6pm slot, but the
only Golden Pen record is Sunday 5pm and was verified 8/4, a month after the
report, so it stays. bjhealy23's "not running until September or October" never
named a mic, and it is now September.

**Laughing Buddha dropped three slots.** The Saturday 3:00 PM and Saturday 11:30 PM
mics at The Buddha Room, plus the 9:45 PM Buddha mic at Rodney's, are deactivated
rather than deleted. Worth noting there is also a Saturday 9:45 PM mic at The Buddha
Room that stays active: "the 9:45" is ambiguous across that host's 41 listings, and
the one being dropped is the Rodney's slot, not the Saturday one.

**Still open.** Sick Hat and Partea Lab are carrying their final dates in their
display names rather than an end date the system understands. After 10/7 and
9/10 respectively, each needs a `removals` entry in the next batch. Nothing
schedules that.

### Session: offline mode and real mic check-in

**Where we started.** Adam asked what progress had been made toward putting
Comediq in the Apple App Store and Google Play. Honest answer: none. A search of
the codebase, the git history across all 40+ branches, and every pull request
turned up no Capacitor, no React Native, no PWA manifest, no service worker, no
store metadata. The only app-store-adjacent thing that existed was
`AppWaitlistSection.tsx`, an email capture form on the landing page that says
"Coming Soon" and writes to an `App_waitlist` table. So this was a start, not a
continuation.

**The three decisions.** Wrap the existing site in Capacitor rather than rewrite
it natively. Gate check-ins on GPS radius *and* a time window rather than trusting
the honour system. Do offline first, because being usable on the subway is the
thing that makes the app worth installing at all.

**What shipped.**

1. *Offline mode.* A hand-rolled service worker (`public/sw.js`) plus a web
   manifest, an `OfflineBanner`, and a `useOnlineStatus` hook. Three caches with
   three different strategies, described in the section above. No build plugin
   and no new dependency: the whole thing is about 120 lines of plain JavaScript
   that any future reader can follow top to bottom.
2. *Verified check-in.* `WentUpToggle` went from a one-tap honour-system toggle
   to a two-gate check: the browser decides whether the mic is running, and the
   `check_in_mic` database function decides whether you are standing at it. New
   columns on `user_mic_checkins` record the reading, the claimed accuracy, the
   real distance, and the verdict. The direct insert policy was dropped so the
   function is the only way in.

**How we knew it worked.** The offline path was driven in a real headless
Chromium: load once online, cut the network, reload. All 407 mics rendered from
cache with no page errors. The check-in gate logic got 22 assertions covering
midnight rollover, wrong days, couch check-ins, and sloppy GPS. The SQL was run
against a throwaway PostgreSQL 16 instance and exercised through eight cases,
including the one where someone claims 9,000 metres of GPS error to check in from
five kilometres away. It gets turned down.

**Known gaps, listed so nobody is surprised.** `npm run lint` is broken on `main`
and was already broken before this work: ESLint 9.39 and the installed
`typescript-eslint` plugin disagree about the shape of the `no-unused-expressions`
rule. It is a dependency version mismatch, not a code problem, and fixing it was
out of scope here. Separately, the manifest currently points at a single 256px
icon; the stores will want a proper 512px set with maskable variants before
submission.

**What is still ahead for the stores.** Capacitor itself is not installed yet.
The remaining work is: add `@capacitor/core` and the iOS and Android platforms,
swap the web geolocation call for the native one, add push notifications, produce
the icon and splash sets, and enrol in the Apple Developer Program. The offline
and check-in work done here is the substance that makes the wrapper worth
reviewing, since Apple rejects webview wrappers that offer nothing a browser
already does.

### Session: September 2026, adding host-submitted shows to the Laugh tab

**What we were given.** Eight NYC comedy shows collected from Instagram DMs and flyers, in wildly different states of completeness. Some had full flyers with addresses and prices. Two were just a handle and a date.

**What we found.** Three of the eight had dates that had already passed (Zofia's Hideout Aug 27, Love & Laughs Sep 5, Flop House EV Sep 3). Two more had no venue and no time. And the database required a start time on every show, which meant listing an incomplete show would have forced us to invent one.

**What we decided.** Publish everything with a future date. Never invent data. Require every listing to carry an Instagram handle or a link so the user always has a next step. Do not route any host's door money through Comediq's Stripe.

**What we built.**

- Made `show_time` nullable so "Time TBA" is a real, honest state.
- Seeded 11 rows: 4 one-off shows, 1 monthly template for The Girl Show, and 6 dated instances of it. 10 of these are visible listings.
- Extracted one shared `formatShowTime` helper, replacing three near-identical copies scattered across the card, the modal, and the discovery card.
- Added a tappable Instagram chip to the show card, so the handle is visible without opening the modal.
- Made the submit form require an Instagram handle or a ticket link.

**The bug we found along the way.** The public submit form was setting `source: 'user'`. Because both the fetch query and the security policy only allow `source IS NULL`, **every show a host had ever submitted through the form was invisible**, even after being marked verified. One-word fix, but it meant the self-serve path had never actually worked.

**What we deliberately did not do.** No shows with past dates were listed at all, not even as placeholders. Three of them exist only as outreach messages in `HOST_OUTREACH.md`, waiting on hosts to send a future date.

### Session: rolling back the Open Mics redesign

A merged PR (#106) had replaced the standalone `/open-mics` screen with a map-first, bottom-sheet design that wasn't wanted, and it could not be undone through Lovable's version history.

It turned out to be an easy undo. The redesign never deleted the old screen; it wrapped it in a ternary keyed on the `embedded` prop, which is why `/perform` still looked normal while `/open-mics` did not. Deleting the ternary restored `OpenMics.tsx` byte-for-byte to its previous state. A full merge revert would have been worse, since it would have deleted files the Laugh tab now depends on.

That PR had also quietly stubbed out `useMicStatus`, hardcoding every mic to "unverified" and making `updateStatus` do nothing. Nothing renders its consumer today, so it was dead code rather than visible breakage, but it was restored.

The lesson worth keeping: because Lovable publishes the newest commit on `main`, rolling *forward* with a new commit is how you undo something. Do not go looking for a rollback button.

### Session: making the shows uploadable

The shows from the September batch were written as a SQL migration, and nothing in this repo runs migrations, so they never reached the database. Fixed by moving the show data into `scripts/ingest/audience_shows_seed.json` and adding a manual GitHub Actions workflow that uploads it using credentials the repo already had. The JSON was generated from the migration's own output, then verified to produce byte-identical rows.

### Session: the manual open mic batch

A backlog of host responses that the automatic processor missed, applied by hand. 15 edits, 2 removals and 2 new mics, each matched to a real record by id rather than by name.

Three things worth remembering. First, the mic named "PaulZach" is a Grisly Pear Midtown slot, so a name-based scan of the Midtown schedule looks like it is missing a 5:45 Tuesday when it is not. Testing against a full copy of the real 407 mics caught that before it created a duplicate. Second, the Secret Mic host answered a numbered list 1-5 with no questions attached, and it turned out to map cleanly onto the five records in day order. Third, "Feelings Wheelies" was never the mic's name, just the Instagram handle, which is a good reminder that the handle column and the name column drift apart.

Left alone deliberately: a note moving a mic from Brooklyn to a Manhattan address, where the host handle did not match the record. Changing a borough on a guess is worse than leaving it stale.

### Session: map view as a toggle

The Map View dropdown inside the list was replaced with a toggle that swaps the whole page to the map-first layout from the reverted redesign. Keeping those components on disk during that rollback rather than deleting them turned this from a rebuild into a re-wire.

The branch is now keyed on `viewMode` instead of `embedded`, which is what made the original redesign change `/open-mics` silently while leaving `/perform` alone. Now both routes behave the same and the user picks.

Driving it in a real browser caught a bug a diff review would not have: with the drawer expanded, it covered the floating bar containing the toggle, so clicking back to list view was impossible. Measuring the actual boxes (bar 132-192, drawer starting at 136) gave the exact clearance needed rather than a guessed constant.

**Still open.** No cron job regenerates recurring instances, so The Girl Show is hand-seeded through March 2027. No admin UI for verifying submitted shows, still a manual database edit. And `npm run lint` is broken on this repo for an unrelated reason: an eslint / typescript-eslint version mismatch that fails on a clean checkout too.

### Session: pruning the public mic sheet down to New York

The ask was to strip every row from the public Google Sheet that was not a New
York mic with `Active = TRUE`. Reading the sheet first turned up the catch: it
has no `city` column and no `Active` column. Those are Supabase column names,
and the sheet is kept by hand. Filtering on them would have matched nothing.

What the sheet does have is a `Location` column, so the filter was rewritten
against that. Checked against the live sheet, it flags 22 out-of-town rows:
nineteen around Los Angeles, plus Burbank, Rancho Cucamonga and Riverside in
California, one in Isle of Palms SC and one in Irwin PA. It leaves every row
carrying an NYC marker alone, and it also leaves the rows that name no city at
all, which are NYC mics that would otherwise have been lost.

Added `scripts/apps-script/archive-non-nyc-mics.gs`, which moves matched rows to
an `Archive - Non NYC` tab instead of deleting them outright, and has a
preview-only mode. It is run from the sheet's own Apps Script editor, because
nothing in this repo can write to that spreadsheet.

The `Active = TRUE` half of the request has no equivalent in the sheet and was
left alone rather than guessed at. The nearest thing the sheet has is the
`Last verified` column, which is free text.

### Session: variety mic tag, filter, and KGB room details

Adam asked for a "Variety" tag for mixed open mics, a filter for them, and the
Red Room detail on Easy Paradise. A new database column was the obvious design
and the wrong one here: nothing in this repo applies migrations, and the export
selects columns by name, so a column that does not exist yet would break the
nightly export. The tag lives in `legacy_tag` instead, the filter is one button
in `MicFilters.tsx`, and the three data changes are entries in the batch.

Easy Paradise now starts its details with "Held in the Red Room, on the 3rd
floor of KGB Bar." in `other_rules`, with the old text kept. The street address
was not touched, so no geocoding fields were cleared.

Not tagged: `Mixed mic!The Joy of Ranting` at the Windjammer. Its name says it
is mixed, but Adam did not list it.

### Session: the + button, "add a mic" for everyone

**What broke.** Tapping + and saving a mic showed an error about
`open_mics_historical`. The page wrote straight into that table, so it only
worked if the table's permission rules happened to line up for whoever was
logged in. Signed-out visitors have an insert rule but were never given the
actual permission to insert, and signed-in users had to pass a stricter check.

**The fix, in kid terms.** Instead of every visitor trying the front door of the
table, there is now a staff member at a desk: a database function called
`add_open_mic`. Anyone can hand them the form. They check the basics (name,
venue, day, start time), stamp the trusted parts themselves (status `trial`,
who added it, when), and put the mic in the table. Visitors cannot pick those
trusted parts.

**Showing it right away.** Signed-out visitors read a saved copy of the list
(`mics.json`) that only refreshes a couple of minutes after a change. Now the
list also asks the database for mics added in the last 30 days and merges them
in, so a new mic shows up for everyone immediately. The page also drops the new
mic into its own list and switches to the NEW tab, which sits between NEXT and
SUN.

**One manual step.** Nothing in this repo applies migrations. Run
`supabase/migrations/20261014120000_add_open_mic_rpc.sql` in the Supabase SQL
editor or the + button will keep failing.

### Session: bi-weekly mics hide on their off week

A bi-weekly mic runs every other week, but the site had no way to know which
week. It showed the mic every week. Now a bi-weekly mic can carry an "anchor",
any one date it runs, written at the end of its `frequency_custom_text` like
`anchor 2026-10-21`. The site counts in two-week steps from that date. On a day
tab (and in NEXT) the mic is hidden in the off week. No anchor means the old
behavior: always shown.

**The detail window shows the on-weeks too.** A bi-weekly mic with an anchor now
lists its next dates in the detail window (for example Oct 22, Nov 5, Nov 19),
and "Add to calendar" lands on a real on-week instead of today. Without an
anchor it still shows no dates, because guessing would be wrong half the time.

Anchors are set for 3 Sheets Comedy (anchor 10/21, it is off the week of 10/12)
and Thursdays at the Rib (anchor 10/8). Other bi-weekly mics still show every
week until someone tells us a date they ran. To add one, put `anchor YYYY-MM-DD`
in that mic's `frequency_custom_text` in `scripts/ingest/open_mic_updates.json`.

### Session: Brooklyn Improv and bi-weekly dates in the detail window

The Mic (`@themicattheimprov`) was listed at UCB in the East Village but runs at
the Brooklyn Improv in Williamsburg, 64 N 9th St. Its old pin was a generic
"New York" point near City Hall, so every location field was wrong. The geocoding
fields are nulled; **nothing in CI geocodes open mics, so `npm run
geocode:open-mics` still has to be run** to give it a real pin.

The bi-weekly anchor work from the previous session had also appended a second
batch entry for the same mic (Thursdays at the Rib). That breaks the one entry
per row rule, so the two were merged into one. Bi-weekly mics with an anchor now
show their upcoming on-weeks in the detail window.

### Session: new logged-out homepage

**What changed.** Signed-out visitors now see a redesign built from Adam's
Claude Design PDF (blue page, cream headlines, real photos). Signed-in users
still see the old `Home` screen. The new page lives in
`src/components/landing/` (`Landing.tsx` and `landing.css`). `Index.tsx` just
picks which one to show.

**How it works, in kid terms.** Think of the page as a stack of sections:
a top bar, the big "Comediq" intro, three numbers, tonight's mics, two big
doors (watch or perform), photos, a hosts box, and a waitlist button.

- **Tonight's mics are real.** The list is built from the same mic data the
  rest of the site uses. It keeps only mics that run today (it knows about
  monthly mics and bi-weekly anchors), sorts by start time, and hides ones that
  already started more than 30 minutes ago. The chips filter it: Free, and
  Beginner friendly (same venue list as the Beginner Friendly page). Tapping a
  row opens that mic's page. The little map loads later so the page paints fast.
- **Every button goes somewhere.** Perform, Laugh, Mic of the Month (the
  leaderboard or the voting form), For hosts (scrolls down), Log in, Browse
  shows, Find a mic, "See all N mics", Privacy, and the Instagram links.
  "Join the app waitlist" opens the existing waitlist form in a popup.
- **Pictures** were cut out of the PDF into `public/landing/`. They are
  screenshots of the design, so swap in the original photos when you have them.
- **Fonts**: Archivo (headlines) and Instrument Sans (body), loaded in
  `index.html`. They are the closest free match to the PDF, not the exact fonts.
- The old `Hero`, `Features`, `SponsorSection` and `ShowTNPromo` components are
  no longer used on the homepage. They were left in place, not deleted.
- The stats (1,250+, 500+, 4 scenes) are copied from the design, not computed.

### Session: Malev & Friends cancelled on Oct 24 and Oct 31

Both dates were removed from the show's `instance_dates` and listed under
`cancellations`, and the seed script learned how to cancel (see "Taking a show
off the Laugh tab"). It was tested against an in-memory fake of the table, not
the real database: a dry run changes nothing, a real run cancels exactly those
two dated rows and leaves a different show on the same date alone, and a second
run does nothing.

### Session: the "Find mics" button is back on the logged-in home

**What happened.** The logged-in home page used to have a one-tap button to the
mics. On Oct 3 an automatic "Reverted to commit..." from the Lovable bot rolled
`Home.tsx` back and deleted it. It was not part of anyone's recent edits, and
the later "put our work back" pass did not restore it.

**The fix.** A round blue button with the Comediq logo now floats at the bottom
right of the logged-in home page, just above the orange Mic of the Month bar.
One tap goes to `/perform`. It lives in `src/components/home/FindMicsButton.tsx`
and is added once at the top of `Home.tsx`. It hides itself when the phone
keyboard is open, like the other bottom bars.

**Watch out.** Lovable's "Revert" button rolls back whole commits and can
silently delete unrelated work, which is how this disappeared. Prefer a normal
git revert of the one bad change.

### Session: choose the dates when adding a bi-weekly, pop-up or custom mic

**The problem.** A host who picks Bi-Weekly, Custom or One-Off in the + add-a-mic
card never said which weeks or days. So the site could not tell people the mic
was off this week, and people showed up to the wrong week.

**The fix, in kid terms.** The card now asks. Pick the day first, then a small
calendar opens where only that weekday can be tapped.

- **Bi-Weekly:** tap the next date it happens. The card shows "Shows on: Oct 21,
  Nov 4, Nov 18..." so the host can see what the site will do. The site counts
  every two weeks from that date.
- **One-Off (Pop-Up):** tap the day, or several days.
- **Custom:** tap up to 12 dates, plus an optional short note like "1st and 3rd
  Thursday".

**How it is stored (no database change).** The dates are written at the end of
the mic's `frequency_custom_text`: `anchor 2026-10-21` for bi-weekly, and
`dates 2026-10-21,2026-11-04` for pop-up and custom. Helpers in
`src/utils/micOccurrences.ts` read them (`parseDateList`, `stripScheduleTags`).
The notes are capped at 60 characters so 12 dates always fit in the 200 limit.

**What the site does with them.** The Next tab, the day tabs (Wed and so on) and
the new homepage's "Tonight" list only show the mic on those dates. The mic
detail window shows the real next dates. Mics with no dates (older ones) behave
as before, so nothing already on the site disappears.

**Not done yet.** The older `/add-mic` page and the host request form still have
the old free-text box. The 1st and 3rd or 2nd and 4th week pattern is covered
by picking dates, not by a one-tap preset.

### Session: headshot upload failing

**What users saw.** After picking a photo on the profile page, the upload failed.
The message only said "Failed to upload headshot", and the browser console only
said "Headshot upload error" with no reason, so nobody could tell why.

**What we changed.**
- The reason is now shown. The toast and the console say which step failed
  (the photo upload to storage, or saving the link on the profile) and the
  exact error. If it fails again, the message points at the cause.
- The photo is shrunk first. Big phone photos (often 5 MB or more) are resized
  to at most 1024 pixels and saved as a JPEG, in the browser, before upload. If
  the browser cannot read the file (some HEIC photos), the original is uploaded.
- The file is always stored at `<user id>/headshot.jpg`, with a version added to
  the link so a new photo shows up right away instead of the old cached one.
- Upload and "save to profile" now happen as one step, so a half-finished
  upload cannot look like a full success.
- Wrong file types and files over 15 MB are rejected with a plain message.

**Still unknown.** If it keeps failing, the new message will say whether it is
storage (a rule on the `headshots` bucket) or the profile save (a rule on the
`profiles` table). Those rules live in Supabase, not in this repo's code.

### Session: one add-a-mic form, Laugh + in the toolbar, copy cleanups

**One form for adding a mic.** There used to be two very different forms: the
small card that opens from the green + on the Perform tab, and a long page
behind "Create a listing" in the menu. Now there is one. The "Create a listing"
page (`/add-mic`) shows the same small card with the same questions, so it fits
on one screen. Both save through one shared helper, `src/hooks/useAddMic.ts`
(the `add_open_mic` database function, the audit row, and putting the new mic on
screen straight away). After saving from the listing page you land on the Perform
tab with NEW open. The old long form is gone, so there is only one place to
change when a question changes.

**Laugh + moved.** The orange floating + on the Laugh tab is now a green + in the
top row, next to the filter button, in the same spot and style as the Perform +.
It still opens the add-a-show page (signed-out people go to log in first).

**Copy and cleanup.** "Questions or new mics?" is now "Questions or collabs? DM
@comediq.us", because we want people to add mics themselves. The "Try it, this
one does not count" practice mic on the Mic of the Month page is removed.

**Not changed.** The add-a-show form (`/add-show`) is a different kind of
listing and keeps its own questions.

### Session: simpler sign-up questions on the add-a-mic card

The card had two overlapping sign-up questions: a text box ("bucket pull, list,
etc.") and an "In-Person / Online / Comediq Slots / Other" dropdown. Now:

- **One box:** the hint says "[paste link here] or bucket or in person list".
  If the host pastes a link, the mic is saved as an online sign-up with that
  link. If they type words, it is saved as an in-person sign-up. No more second
  "https://..." box to fill in.
- **Lineup order dropdown** replaces the In-Person dropdown: Bucket / random,
  List in order of arrival, or Host chooses. It is optional. There is no new
  database column: the choice is added to the sign-up text as "Lineup: Bucket /
  random", so it shows wherever the sign-up instructions already show.
- The old dropdown also offered "Comediq Slots!". That option is gone from this
  card (it was already rarely the right answer for a new mic).

This card is shared by the + on the Perform tab and the Create a listing page,
so both changed at once.

### Session: glass bottom nav is back on the website, with a lava-lamp slide

**What happened.** The floating glass pill at the bottom (Home / Perform / Laugh /
Profile, plus the round search button) was added in the Oct 16 redesign. On
Oct 19 a commit ("Hide bottom nav on web, keep it native-app only") made it show
only inside the phone app, so on the website it vanished. It is back on the
website now. To hide it on the web again, put back the one line
`if (!Capacitor.isNativePlatform()) return null;` at the top of
`src/components/BottomNavigation.tsx`.

**The lava-lamp animation.** The highlight behind the selected button used to
jump from one button to the next. Now it is one soft blob that slides over:

- It uses a springy curve, so it slightly overshoots the button and settles back.
- It stretches wide and thin in the middle of the trip, then relaxes
  (the `lava-squish` animation in `src/index.css`).
- A blurred blue glow follows a split second behind it, which is the "lava" part.
- People who turn on "reduce motion" in their phone settings get no animation.

**The + buttons.** On a laptop the Laugh + sits in the top row with search, map
and filter, next to the Perform + style. Both are the same green + .

### Session: the new add-a-show form

**What changed.** `/add-show` (Create a listing, then A show, and the green + on the
Laugh tab) used to be a long form that asked for a weekday. It is now one
condensed card, like the add-a-mic card. Files: `src/components/EditableShowCard.tsx`
(the card), `src/pages/AddShow.tsx` (saves it), `submitShowListing` in
`src/api/audienceShows.ts`, `src/utils/showRecurrence.ts` (the date maths).

**What it asks.** Show name, venue, a **real calendar date** (not a weekday), start
time, doors time (optional), price, Instagram, ticket link, show type, a short
description, a picture, and whether the show repeats. No lineup order or stage
time, those are for open mics. A show still needs an Instagram or a ticket link.

**Repeating shows.** "One time only", every week, every 2 weeks, or every month
(same weekday and position, so a 1st Sunday show stays on the 1st Sunday). It
saves the way the Repeating shows section above describes: one hidden template
plus dated rows. It creates the next 8 weeks, 6 biweekly shows or 6 months up
front. Nothing creates more later, so a repeating show runs out of dates.

**The picture.** Shrunk in the browser (`src/utils/prepareImage.ts`) and uploaded to
the signed-in user's own folder of the public `headshots` bucket, because that
is the one place every signed-in user is already allowed to upload.

**LaughPass free ticket.** A checkbox: "Offer LaughPass members a free ticket", plus
how many free tickets per show. This is only **recorded** for now
(`laughpass_free_ticket`, `laughpass_ticket_limit`). LaughPass has no claim
flow yet, so nothing on the public site mentions it, on purpose, so we never
promise audiences a ticket that cannot be claimed.

**Confirm 1 day before.** A required checkbox: the host promises to confirm the
show is still on the day before each show (`confirm_active_agreed`). **The
reminders are not built yet.** Nothing emails the host, and nothing hides an
unconfirmed show. That needs a scheduled job and an email, and is the next piece
of work. `last_confirmed_active_at` is waiting for it.

**Needs one SQL step.** `supabase/migrations/20261021120000_show_listing_fields.sql`
adds the four new columns. Nothing in this repo applies migrations, so run it in
the Supabase SQL editor first. Until it is run, submitting a show tells the
person "Show listings are being set up" instead of saving.

**Still reviewed first.** New shows are saved unverified, so an admin approves them
before they appear on the Laugh tab. For a repeating show that means each dated
row. We do not ask the database to return the new row, because an unverified row
cannot be read by the person who submitted it, so asking for it back would fail.

### Session: day-before confirmation texts for mic hosts (built, not live)

**The idea.** The day before a mic, text its host "is it still on?". A YES marks the
mic confirmed and the card shows the date it was last confirmed (the "Verified
<date>" label already on every card). Full plan: `docs/HOST_TEXT_CONFIRMATION_PLAN.md`.

**What exists now, in kid terms.**
1. **The sign-up.** On the Host Dashboard a verified host sees a card to add their
   phone number and tick a consent box. Only verified hosts can, because their
   YES changes what the public sees. The number goes in a private table and is never
   put on the website's mic data.
2. **The mailman.** Every day around noon a GitHub job looks at tomorrow, finds the
   mics running then (it understands weekly, bi-weekly anchors, monthly and listed
   dates), and works out who to text. Weekly mics only get one text a month.
   Right now it only **prints** who it would text. It sends nothing, and writes
   nothing, until real texting is switched on.
3. **The answers.** A database function turns YES, NO or STOP into the right
   action: YES sets the confirmed date, STOP stops all texts.

**What is missing.** A texting company (the provider is not chosen), and the web
address the provider sends replies to. Until both exist, no text goes out and no
reply is read. The plan file has the go-live checklist.

**Safety.** The daily job is dry-run unless the GitHub variable `HOST_TEXTS_LIVE`
is `true`. It never texts someone who said STOP, never texts the same mic and
number twice for one date, and never texts about a mic whose dates it is only
guessing.

## Session: nav bar shine removed

- The bottom nav's selected button no longer has a glow or shadow behind it. It is
  just the cream pill that slides (the lava lamp motion is unchanged).
- Next: ShowTN "Next shows" menu (show of the night, this week, this month). It lives
  in a separate site, so it needs a read-only way to get shows from our database.

## Session: vote bar text and mascot side

- The bottom contest bar is now plain text, not a link: "Vote! by hitting like on good mics 👍".
- Home hero: on phones the mascot sits left of "NYC's comedy platform Comediq"; on desktop (md and up) it sits to the right.

## Session: shows go live right away

- New shows submitted on Comediq are approved automatically, like mics. A small database
  rule (trigger `auto_approve_native_show`) marks them `verified = true` when they are saved.
- The same SQL publishes shows that were already waiting. Partner-source shows are untouched.
- The add-show page and its toast now say the show is live right away.
- Heads up: a Lovable merge once wiped ~50 files (see PR "Undo the Lovable merge"). After any
  Lovable publish, check that the add-show form, vote bar and nav motion are still there.

## Session: web map upgrade plan

- Wrote `docs/WEB_MAP_UPGRADE_PLAN.md`: how to make the web maps look like Partiful's
  (custom navy map style, picture pins, count bubbles, big city title, one filter pill).
- No code changed. Phase 1 (the map style) needs a Mapbox Studio style URL.

## Session: show picture "bucket not found"

- Adding a show with a picture failed with "bucket not found": the `headshots` storage
  bucket did not exist in production. New SQL `20261102120000_ensure_headshots_bucket.sql`
  creates it (and its access rules). Safe to run twice. This is also what broke headshot uploads.
- The add-show page now lists the show even if the picture fails, and says so in the message.

### Session: add-a-mic form tidy-up

`EditableMicCard.tsx` (the card behind `/add-mic` and the + on the Perform tab)
used to scatter dashed underline boxes across three loose columns. It is now
one simple grid: a small label on top of every field, same height, same solid
border. Name and Venue take full rows, then Day / Starts / Ends / How often,
then Set length / Cost / Lineup order / Host, then Sign-up. Two columns on a
phone, four on a wider screen. Save and Cancel sit bottom right. Nothing about
what gets saved changed. Also dropped a duplicate address line (the venue box
already shows it). `DayOfWeekPicker` got an optional `className` so it can
match the other fields.

## Session: claiming a mic

- Claiming a mic failed for hosts with "new row violates row-level security policy for table mic_hosts".
- Claim now goes through a database function, `claim_mic_host` (SQL `20261110120000_claim_mic_host_rpc.sql`),
  which checks who is signed in and adds the host request. Same trick as `add_open_mic`.
- Claims still start unverified and wait for admin approval.

## Session: mic times always saved as "7:00 PM"

**The problem.** A mic typed as "7PM" or "7-9" was saved exactly as typed. Without a clear
AM or PM, a computer can read "7" as 7 in the morning, so the list sorted wrong.

**The fix, in three layers.**
1. **The database cleans times itself** (`supabase/migrations/20261110140000_normalize_mic_times.sql`).
   A rule runs every time a mic is added or its times change, from any screen, script or sheet.
   It turns "7", "7pm", "7:30p", "730" and "19:30" into "7:00 PM", "7:30 PM" and so on.
   No AM or PM means PM, because comedy happens at night. "7-9" typed in the start box
   becomes 7:00 PM to 9:00 PM. An end time with no AM or PM that lands before the start
   (11 to 1) means after midnight (11:00 PM to 1:00 AM). Anything it cannot read is left alone.
   The same SQL also fixes every mic already saved the old way.
2. **The add-mic forms clean times first** (`src/utils/micTime.ts`), so people see
   "7:00 PM" appear when they tap out of the box. The shared add-mic hook cleans them too.
3. **The mic list cleans times when it reads them** (`src/hooks/useOpenMics.ts`), so the
   old rows look right even before the SQL has run.

**Shows.** Show times use real time boxes and are stored as a time, so they cannot come out
in the wrong format. No change was needed.

**Mics fixed (found in the live list file):** Chopped and Unc (7PM-9PM), Blow Me (10:00pm-11:00),
Wednesday at Westside (12:30-2:30), Second Draft at Rodney's (6:00-7:15), Wreck the mic (8:00-9:30),
Cackling Crowe (end time "9"). Worth a glance: Wednesday at Westside is now 12:30 PM to 2:30 PM.

**How it was tested.** The JavaScript and the SQL were run on the same 25 examples in a real
Postgres engine and gave identical answers. The backfill was run on copies of the six bad rows.

## Summary of this session

- Added time cleaning in the database, the forms and the list, and a one-time fix of old mics.

## Session: Mic of the Day on the Next tab

**What it does.** Each day, the top of the Next tab features ONE mic that is really happening
that day, with a badge: SPONSORED (paid), MIC OF THE DAY (a Comediq pick) or MIC OF THE MONTH
(the contest winner). Tapping it scrolls to the mic and opens it. If none of the featured mics
runs today, the top slot shows the normal sponsor card, like before.

**How the pick works (think of a short list, checked top to bottom).**
1. A mic that paid to be featured (`sponsor`).
2. A mic Comediq chose (`comediq_pick`).
3. The Mic of the Month winner (added by itself from `src/config/micOfTheMonthWinner.ts`).
The first one on that list whose mic runs TODAY (in New York time) wins. A bi-weekly or pop-up
mic only counts on a date we know it runs. A sponsor can have start and end dates.

**Where to change it.** Edit `src/config/featuredMics.ts`: add one line per mic with its id
(from `public/mics.json`, "uniqueIdentifier"). The picking code is `src/utils/featuredMic.ts`;
`src/hooks/useMicOfTheDay.ts` hands it to the card. It makes no database calls.

**What changed.** The old version always showed one hardcoded mic whether or not it was
running. Now it follows the rules above.

**Tested.** Picked correctly on a Monday (winner runs) and a Tuesday (nothing runs), sponsor
beats pick beats winner, sponsor dates are respected, and late night in New York still counts
as that evening's day.

## Summary of this session

- Brought back Mic of the Day with sponsor, Comediq pick and Mic of the Month sources.

## Session: new Thursday mic from the poster

- Queued "Gdrink at Gnihton" (Thursdays 6:00 to 7:30 PM, 528 E 11th St, East Village, free with a
  Comediq account plus a one drink minimum) in `scripts/ingest/open_mic_updates.json`. Merging that file
  runs the "apply open mic updates" workflow, which adds the mic; the mic list file refreshes minutes later.
- The poster is the only source. The name is copied as printed and the venue name "Gnihton" is read from
  "at Gnihton", so both should be confirmed. No host or end time was given (end time uses the 90 minute default).
- Not done yet: signups for this mic (`signup_enabled` is false until its signup event exists) and the map pin
  (`npm run geocode:open-mics`). The three months free Premium idea was dropped.

## Session: "By Comediq" sticker and Mic of the Day (host claims and auction)

The database side is two files run in order, `20261111120000_mic_of_the_day_draw.sql` then `20261111180000_mic_of_the_day_auction.sql`
(also appended to `supabase/RUN_ME_pending.sql`). `supabase/RUN_ME_mic_of_the_day.sql` is just those two, in order, for pasting into the Supabase SQL editor. Nothing below works until that SQL has been run.

### The "By Comediq" sticker

`open_mics_historical.is_comediq_run` (true or false, default false) marks a mic Comediq runs
itself. When it is true the mic shows a tilted blue and white "By Comediq" sticker in the top
right corner of its listing card, on its detail page and in the quick-view. The sticker is one
component, `src/components/ComediqSticker.tsx`; Mic of the Day uses the same one in blue.
To mark another mic, set the column to true in Supabase and run **Refresh mics.json**.
Gdrink at Gnihton is the first: the SQL also turns its sign-up on, sets the host text to
"Comediq" and makes every admin account a verified host of it.

### Mic of the Day: how a day gets its mic

It started the day as a random draw and was changed the same day to an auction. The draw's
SQL file is still needed (it creates the tables); the auction file runs after it:
`supabase/migrations/20261111180000_mic_of_the_day_auction.sql`.

Think of the pinned spot as a parking space with a price on it.

1. **Standing picks.** Monday is Crash Landing Comedy and Thursday is Gdrink at Gnihton (rows
   in `mic_of_the_day_standing`, 0 = Sunday ... 6 = Saturday). They hold their day for $0.
2. **Before `paid_from` (Dec 1, 2026): free, first come.** The first verified host to claim
   an open date gets it and cannot be outbid. One free day per host
   (`free_claims_per_host`). Standing days cannot be claimed in this period.
3. **From `paid_from`: an auction.** The first claim costs `start_price_cents` ($15). Any
   other host can take the spot by paying `increment_cents` ($5) more than the current
   holder paid: $20, then $25, and so on. A standing day can be taken for $15. This works
   ahead of time and during the day itself.
4. **Nobody claims: the day stays empty.**

Hosts claim from the pinned spot on the Next tab (today) or any day tab (up to six days
ahead). A host who has not connected their mic is walked through it in the same dialog
("This is my mic" sends the normal host claim, then carries on to pay). A free claim needs
a host Comediq has verified, because it goes live at once; a paid claim only needs the host
claim to exist.

### Only on a day the mic really runs

A mic can only be claimed for a date it runs on (`motd_runs_on` in the database, the same
rules as `micKnownToRunOn` in `src/utils/micOccurrences.ts`):

- weekly: its weekday
- 1st, 2nd, 3rd, 4th or last of the month: that one date each month
- bi-weekly: only if its schedule text carries an anchor, written `anchor 2026-10-21`
- pop-up or custom: only on dates listed in its schedule text, written `dates 2026-11-10,2026-12-01`

A bi-weekly mic with no anchor, or a custom mic with only free text ("1st & 3rd Wednesday"),
cannot be claimed at all until someone adds the anchor or the dates. That is on purpose: we
do not pin a mic on a night we are only guessing it runs.

### Money and refunds

- Payment is a one-time Stripe Checkout through the existing `create-checkout-session`
  function (called with `kind: 'mic_of_the_day'`). The database sets the amount. The spot
  changes hands only in `stripe-webhook`, after the payment has succeeded.
- **Outbid within the hour: full refund, automatically.** When a holder is replaced, the
  database works out how long they were pinned *on the day itself* (`listed_seconds`). Under
  `refund_under_minutes` (60) the webhook refunds them through Stripe and records it. Being
  outbid before the day starts counts as zero minutes, so it is always refunded. Pinned for
  an hour or more and then outbid: no refund.
- **Two hosts paying the same price at once.** Starting checkout does not hold the date. The
  first payment to succeed gets it; the second is refunded in full at once ("Paid too late").
- **Refunds that did not go out** (Stripe was down, or an admin replaced a paying host) show
  under "Refunds owed" in Admin > MOTD, to be sent from the Stripe dashboard and marked.

### The moving parts

- `mic_of_the_day_entries`: the history. Every claim and bid is a row and none is deleted:
  the date, the mic, the host, the price, when it went live, when it was outbid, minutes
  pinned, and the refund (owed, sent, why). Status is `pending` (checkout started), `paid` or
  `won` (holds the spot; `won` is a free one), `outbid`, or `void` (paid too late).
- `mic_of_the_day_config`: one row of settings. Change a number there and the site follows.
- `motd_week()`: the ONE call the site makes. It returns today plus six days (who is pinned,
  what it costs to take), the settings and the signed-in host's latest bid per date, cached
  for 15 minutes (`src/hooks/useMicOfTheDay.ts`).
- `src/components/MicOfTheDaySlot.tsx`: the pinned spot and the claim dialog.
- Admin > MOTD (`src/components/admin/AdminMicOfTheDay.tsx`): the week, override (which is
  also how to comp a day), clear, reset, refunds owed and the bid history.
- `mic_of_the_day_draw_log`: a plain log of payments, refunds and admin changes.

### What was switched off, not deleted

- The random draw: its database functions (`motd_enter`, `motd_draw`, `motd_tick`) are still
  there but nobody can call them, and the hourly job is unscheduled. The winner email
  function (`supabase/functions/motd-notify`) is unused; nothing emails hosts today, so a
  host finds out they were outbid by looking at the site.
- The config-file version from the day before (`src/config/featuredMics.ts`,
  `src/utils/featuredMic.ts`), the older fixed card (`MicOfTheDayCard.tsx`), the instant claim
  button (`ClaimMicOfDayButton.tsx`) and the old admin panel (`AdminMotdControl.tsx`, now folded
  under "Older Mic of the Day tools") are all still in the repo. The old tables
  (`mic_of_the_day`, `motd_weekly_defaults`, `motd_nominations`) are untouched and unused.

## Summary of this session

- Added the "By Comediq" sticker and marked Gdrink at Gnihton as Comediq-run with sign-up on.
- Mic of the Day is now claimed by hosts: free and first come before Dec 1, 2026, then an
  auction from $15 in $5 steps, with an automatic refund for anyone outbid within an hour.
- A mic can only be claimed for a date it really runs on, including bi-weekly and monthly mics.
- Gdrink at Gnihton: the price text is "$5 or Subscribe!" and the mic uses Comediq's own sign-up sheet
  (`signup_method = comediq_slots`). For any such mic the Register button on the listing card now opens
  its sheet (`/mic/<venue>-<neighborhood>/signup`) instead of the link in the sign-up instructions.
- The Next tab always leads with a pinned mic when the week has one: today's, or if today has none,
  the next day that does. Today stays claimable from a link under it.

## Session: signup button color and the signup sheet error

- "Sign Up for Spots" on a mic card is now light blue (it was orange).
- Opening a mic's signup page (for example /mic/gnihton-east-village/signup) showed "Couldn't load signup
  sheet: operator does not exist: text = uuid". The page creates the next signup sheet through a database
  function that compares a mic id to a uuid; if that column is text in the live database, the compare fails.
  `20261112120000_fix_signup_text_uuid.sql` rewrites that function, the claim function and the event insert
  rule to compare as text, which works for either column type. Also appended to `supabase/RUN_ME_pending.sql`.
- Reproduced the exact error in a test database with a text column, and checked the fix there and on a normal one.

## Session: sign up for spots goes straight to the sheet

- `/mic/<slug>/signup` now opens with the signup sheet at the top: "X of 15 spots taken", the list of who is
  signed up, and the Sign Up button. The mic's details and the "Are you the host?" box moved below it.
- If the sheet cannot be opened, the page says why and has a Try Again button (before it only said "check back later").
- Gdrink at Gnihton: host set to @malevcomedy, and its signup settings (comediq_slots, signups and slots on) are
  written in the batch file so the next run does not turn the Sign Up for Spots button off. Adam claims the mic
  himself on his own account.
- Still needs the signup SQL from `supabase/RUN_ME_pending.sql` run in Supabase, or the sheet cannot be created.

- Running `RUN_ME_pending.sql` stopped at the ShowTN view with "operator does not exist: text >= date": in the live
  database `audience_shows.show_date` is text. The view now casts it (`show_date::date`) and was tested on both a
  text and a date column. Re-run the whole file; every statement is safe to repeat.

- The ShowTN view now lives in its own file, `supabase/RUN_ME_showtn_view.sql`, run AFTER `RUN_ME_pending.sql`,
  so a problem with the view cannot undo the rest. `RUN_ME_pending.sql` also holds other migrations (the Mic of the
  Day draw and auction ones, `20261111...`) that were added by a different session; they were not written or tested here.

## Session: opening a signup sheet (row-level security error)

- After the text/uuid fix, the Gdrink signup page said: new row violates row-level security policy for table
  "mic_signup_events". Cause: the page created the sheet from the visitor's browser, and the rule only allows it under
  a host row the visitor owns. Gdrink already has verified hosts (the admins, added by the Mic of the Day SQL), so the
  page was handed someone else's host row and the insert was refused.
- Now a database function, `get_or_create_signup_event` (`20261112130000_open_signup_event_rpc.sql`), opens the sheet:
  it returns the mic's next open sheet or makes one (first come, 15 spots) under the mic's verified host, or under the
  visitor as a new unverified host if the mic has none. `getOrCreateNextEvent` in `src/api/signups.ts` calls it.
- The date is now worked out in the visitor's own calendar day (it used the UTC day before, which is wrong after 8 PM in New York).
- Tested in a test database with text and uuid id columns: a normal visitor gets a sheet under the admin's host, a second
  visitor reuses it, and a mic with no host makes the visitor its host.

- The signup page failed again with "operator does not exist: text >= date": `mic_signup_events.event_date` is text in the live
  database too. `get_or_create_signup_event` now compares dates as text ('YYYY-MM-DD'), and was tested with every mix of
  text/uuid ids and text/date event dates. Re-run `20261112130000_open_signup_event_rpc.sql` (it replaces the function).
- The signup page now shows the same full mic card as the list (name, venue, day, time, set length, cost, host, sign-up
  notes, rules, map, actions) under the signup sheet. It replaces the short details box and the separate "Are you the
  host?" box (the card has Claim This Mic). The Sign Up for Spots button is hidden there, since you are already on it.

- Signup sheet on desktop (large screens only): the sheet is centered on the page (up to 56rem wide), with the
  Join form on the left and the "Who has signed up" list on the right. Phones are unchanged (list, then form).
  Signing up works: it was confirmed live on the Gdrink signup page.

## Session: lineup by arrival and check-in on the signup page

**What it is.** For Gdrink at Gnihton, signing up holds one of 15 spots, but the running order is set by when
people ARRIVE and check in at the mic (not first come, first served). On the signup page, people who have checked in
are numbered by arrival time, with "arrived 6:12 PM". People who signed up but are not there yet wait below, greyed out,
marked "not here yet". Tapping "I'm here, check me in" asks for your location once (on the phone app it comes from the
device with no browser prompt) and checks you in if you are within about 150 m of the venue.

**How it works inside.**
- It reuses the check-in the app already had (`check_in_mic`: your GPS against the venue's coordinates, window opens 30
  minutes before the start). Only verified check-ins (really at the venue) count toward the lineup.
- `supabase/migrations/20261112140000_checkin_lineup.sql` adds `mic_signup_events.lineup_by_checkin` (set on for Gdrink; a
  new weekly sheet keeps the setting of the last one), `get_event_lineup` (the running order) and the updated
  `get_or_create_signup_event`. Tested with text and uuid columns.
- `src/components/signup/ArrivalCheckIn.tsx` is the button; `MicSignup.tsx` shows the lineup (refreshes every 20 seconds).
- The sign-up note for the mic now reads "Your place in the lineup is set by when you arrive and check in at the mic."

**Needs coordinates.** A venue with no map coordinates cannot verify anyone, so nobody would show as checked in. Gdrink had
none yet. New workflow `geocode_open_mics.yaml` fills missing coordinates after each mic batch and every three hours
(or run it by hand from the Actions tab).

**Not browser-tested here.** The SQL was tested in a test database; the page code is type-checked only.

## Session: Claim This Mic error (two versions of the function)

- "Claim This Mic" showed "Could not choose the best candidate function between public.claim_mic_host(p_mic_id => text) and
  public.claim_mic_host(p_mic_id => uuid)". Two versions of the function existed: the text one from the Mic of the Day
  auction SQL, and a uuid one that my signup fix section re-created after it. The database cannot tell which to call.
- Fix: `20261113120000_drop_claim_mic_host_uuid.sql` drops the uuid one, and the signup fix no longer re-creates it.
  Anyone who already ran the old signup fix just needs to run: `drop function if exists public.claim_mic_host(uuid);`

## List your show (/list-your-show) and the link auto-fill

A landing page for independent producers. They paste an Eventbrite, Posh, Luma or Partiful
link, we fill in the show, they review it, and it posts as a normal show on the Laugh tab.

- **Page:** `src/pages/ListYourShow.tsx` (the sales page and the link box) and
  `src/components/ListYourShowForm.tsx` (the review form, biggest field first). The stats row
  numbers live in `src/config/listYourShow.ts`, the one place to update them. It reuses the
  existing `submitShowListing()` save, so the show lands in `audience_shows` with
  `submitted_by` set to the producer. The old `/add-show` flow is untouched.
- **Auto-fill:** the edge function `parse-show-link` fetches the page on the server (no paid
  services) and reads, in order: schema.org Event JSON-LD, then the platform's own page data
  (Posh and Partiful hide theirs outside the normal place), then Open Graph tags, then the page
  title. The parsing code is `supabase/functions/parse-show-link/parse.ts`. Only the four
  platforms are accepted, and redirects are followed by hand so they can never leave those sites.
  Times are shown in New York time.
- **One parse per paste.** The form edits never call the function again.
- **Never a dead end:** if the page can't be read, the form opens with the link and blank fields.
- **Logged out:** the form is saved in the browser (`comediq:list-your-show-draft`), they go to
  log in, and the page restores it when they come back to `/list-your-show`.
- **Duplicates:** new columns `source_platform` and `source_url` on `audience_shows`. `source_url`
  is unique, so the same link can't be posted twice. Not the same as the old `source` column,
  which must stay empty or the show disappears from the feed.
- **Ticket button** on the show links to the producer's original page (`ticket_url`).
- **Limit:** about 10 parses per signed-in user, or per IP when logged out, per hour. Counted in
  the `show_parse_requests` table (the function clears rows older than a day).
- **SQL to run:** `20261115120000_list_your_show.sql`. Deploy the function with
  `supabase functions deploy parse-show-link`.
- Fonts: the page uses Archivo (wide, like the logo wordmark) throughout.


## Session: confirming mics without Instagram DMs

- **Host confirm.** In the host dashboard, a verified host sees "Is this mic still running?" with "Yes, still running",
  "It changed" (opens the edit form) and "It ended" (removes the mic, with a warning). Yes updates the "Verified <date>" label.
- **Confirm by use.** When two different people have a location-verified check-in at a mic within 14 days, it counts as
  confirmed automatically. Every confirmation is saved in a log (`mic_confirmation_log`).
- **Unconfirmed label.** A mic nobody has confirmed for 60 days gets a grey "Unconfirmed" label and sorts below confirmed
  mics on the Next tab. It is never hidden. Because most mics are older than 60 days, the clock starts on 2026-11-16
  (`GRACE_STARTS` in `src/utils/micConfirmation.ts`), so the first labels appear 2027-01-15.
- SQL: `supabase/migrations/20261116120000_confirm_mics.sql`. Plan and next steps: `docs/HOST_OUTREACH_PLAN.md`.
- Tested: the SQL in a test database with text and uuid id columns (a stranger is refused, a host confirm sets both dates,
  an admin "ended" turns the mic off, one verified check-in is not enough, two are, unverified ones never count), and the
  60 day rule on sample dates.

## Session: SQL run directly on the live database

- A Supabase access token (saved on the session environment, never shown) lets the assistant run SQL through the Supabase
  Management API. Found and fixed, all verified against the live database:
  - `claim_mic_host` had two versions (text and uuid); the uuid one was dropped, so Claim This Mic works.
  - The verified check-in SQL from September had never been applied (no `check_in_mic`, no `is_verified` column).
    `20261116130000_verified_checkins_live_fix.sql` applies it for the live column types (mic_id and checkin_date are text).
  - The lineup-by-arrival SQL (`20261112140000_checkin_lineup.sql`) is now applied; the Gdrink sheet has the lineup rule.
  - Tested inside a rolled-back transaction: a check-in at the venue is verified, a second one the same day is refused, one
    5 km away is `too_far`, and two verified people confirm the mic by use.
- Still needed for Gdrink check-in: map coordinates (22 active mics have none). Nothing here can reach a geocoder.

- **Spec check (2026-11-16):** the `/list-your-show` build already matched the brief, so only two copy and weight tweaks were made:
  the third LaughPass card now reads "LaughPass members browse shows on Comediq.com every week." and headlines use weight 900.
  The brief mentions Potato Sans / Nunito; those are not in the repo. The site's brand font since the October redesign is Archivo
  (with Instrument Sans), which the page uses to match the logo wordmark, so it was left alone. Verified live: the `source_platform`
  and `source_url` columns, the unique link rule, the rate-limit table and the deployed `parse-show-link` function (version 2) all exist.
  The parser was run on sample pages shaped like each platform's markup; it has not been run against live pages from here.

## Session: easy claiming and bulk edits for hosts

**What was wrong.** On the live database every host claim (43 rows) was still waiting for approval and nobody had ever been verified.
Worse, a verified host had no permission to edit their own mic (only admins could update the table). So the host dashboard
could not do anything for anyone.

**What a host can do now.**
- **Claim many mics at once.** Pick one mic and the form offers every other mic at the same venue, or run by the same Instagram
  handle, already ticked. One tap claims them all (up to 30 at a time).
- **Instant approval for the first claim.** A mic with no verified host is approved on the spot; a person can hold 40
  auto-approved mics. Any later claim on a mic that already has a host waits for an admin. To take a host off a mic, set
  `is_verified` to false on that row of `mic_hosts`.
- **Change many mics at once.** In the Host Dashboard, "Change many mics at once": tick mics (or "select all" for a venue), tick the
  fields to change (Instagram, house rules, price, set length, sign-up instructions), type the new values, apply.
- **Change one mic.** The mic's own tab edit form, which now also saves through the database.
- Every change keeps the old value in `mic_edit_history` so it can be undone. The public mic list refreshes once per apply.

**Inside.** SQL `20261117120000_host_bulk_tools.sql` (already run on the live database): `claim_mic_hosts`, `host_update_mics`,
`mic_edit_history`, and `claim_mic_host` now uses the same rule. Code: `src/api/hostTools.ts`,
`src/components/host/HostBulkEdit.tsx`, `ClaimMicForm.tsx` (venue siblings), `HostMicEditForm.tsx` (saves through the function).
Tested in a test database with text and uuid ids and on the live one in a rolled-back run.


## Map: Storytime-style bubbles (2026-11-17)
> **Superseded on 2026-11-22.** Two things below are no longer true: bubbles are no longer
> stacked one-per-mic with a "+N" badge (it is one bubble per venue now), and the preview no
> longer lists every mic at the venue (it shows only what has not ended). See
> "The v3 redesign on the web" at the end of this file. Kept for history.

- File: `src/components/map/OpenMicsMapRefactored.tsx`. Switch: `USE_BUBBLE_MARKERS` (true). Set it to false to bring back the old Comediq pin layers, which are still in the file, just hidden.
- Every venue is a round bubble: the mic's cover photo, the Comediq logo for Comediq-run mics, or the venue's initials on a Comediq blue.
- Sizes: Comediq-run 54px, running today 44px, other days 34px. Unverified mics are faded. Bigger bubbles sit on top.
- Zoom: bubbles shrink to 45% when zoomed far out (so Manhattan looks dense, like Storytime) and grow to full size from zoom 14 in. No clustering into number dots.
- A venue with several mics shows one bubble per mic, stacked side by side (up to 3, then a "+N" count).
- Tapping a bubble opens a preview: venue name plus one swipeable card per mic there (time, cost, set length, "View mic"). "View mic" does what tapping a pin did before.
- Plan for web layouts and the host Manage tab: `docs/design/storytime-redesign/WEB_AND_HOST_PLAN.md`.

## Session: a fresh signup sheet every week

- **Problem:** the signup page showed every active sheet and only made a new one when there were none, so last week's list stayed
  live (Gdrink showed Nov 12's lineup on Nov 19).
- **Now:** "Archived" means a sheet is switched off but kept, with everyone who was on it. The page only shows sheets dated today or
  later (New York time). A database function, `ensure_weekly_signup_events()`, archives past sheets and opens the next sheet for every
  weekly Comediq-signup mic, copying the host and the lineup-by-check-in rule from the last sheet. The workflow
  `.github/workflows/weekly_signup_sheets.yaml` runs it every morning around 6-7 AM New York (or run it by hand from the Actions tab).
  Opening the page also archives old sheets. Bi-weekly mics are skipped (their sheet is made when someone opens the page).
- SQL `20261119120000_weekly_signup_sheets.sql` is already applied on the live database. Tonight's Gdrink sheet (Nov 19) was opened by
  hand and Nov 12's is archived with its 10 signups kept. Tested in a test database with text/uuid ids and text/date event dates.

## The v3 redesign on the web (2026-11-22)

The approved designs live in `docs/design/storytime-redesign-v3/` (SPEC.md plus the `.dc.html`
boards). They were already built in the mobile app (`malevcode/comediq-app`), and this session
built the same screens and the same logic on the website, so web and app behave the same.

Everything new sits under **`/v3`** in its own shell, with its own navigation. Nothing that was
already on the site was removed or rewritten: the old pages all still work at their old
addresses.

### One copy of the rules, shared with the app

The thing that matters most here is that the maths is not written twice. These files are ports of
the app's files of the same name, pure (no React, no database), so a comic sees the same thing on
their phone and on the site:

- `src/utils/venues.ts` - groups mic rows into venues, and works out what is happening now, what
  is next, and what has already ended.
- `src/utils/listingSchedule.ts` - the date maths behind "Add a listing": reading up to three
  picked dates and guessing the day and how often it runs, projecting future dates, and the
  pick / skip / un-skip rules.
- `src/utils/listingForm.ts` - the form's shape and the exact wording of every error message.
- `src/utils/listingApproval.ts` - the written statement of which fields need approval.

### 1. The map

One round bubble **per venue** now, not one per mic. The host's circular map icon if they have
one, the Q mark for a Comediq-run room, otherwise the venue's initials on a Comediq blue. Sized by
importance: Comediq-run largest, something on tonight medium, other days small. Bigger bubbles sit
on top, unverified ones are faded, and they shrink and overlap when you zoom out. The old "+N"
count badges are gone.

Tapping a venue shows **only what has not ended**: a header reading "<Venue> · <the time now> ·
N now, N next", then "Happening now · until 7:00 PM" with a **Join now** button first, then
"Next · 9:30 PM" with **Sign up**. A clock ticks every minute, so "Happening now" stops saying
that the moment the mic actually ends rather than when you next reload the page.

The cards show tonight only. A venue's mics on *other* days are summarised in one line instead of
getting a card each - The Buddha Room has 30 weekly mics, and showing them all gave it a
27-card swipe, which is not what the design shows. The real maximum at any venue is now 2.

On desktop (1024px and up) the map becomes a split view: a 420px list on the left, the map on the
right, and the preview opens over the map top right. Hovering a row in the list grows its bubble;
clicking either the row or the bubble selects the venue.

### 2. Home, mic detail, register, the tracker, sets, profile

- **Home** - a Comediq blue header and rows of venue cards. The rows are worked out from the mics
  we actually have ("Happening now", "On later tonight", "Comediq mics", "Bringer mics",
  "Free mics", "Later this week"), not hardcoded. Desktop turns each row into a four-column grid
  with a "See all" link, and pins Mic of the Day as a wide card at the top.
- **Mic detail** - one column with bottom sheets on a phone; two columns on desktop, with the
  Open mic card sticky on the right and the mini map under it.
- **Register** - the three dashed steps from the design, then a real sign-up: it writes a
  `mic_signups` row through the sheet machinery that already existed.
- **My mic tracker** - the four states from the design. Checking in calls `check_in_mic`, so the
  "are you actually close enough" decision is the database's, not the page's. Desktop says
  "check in from your phone", because it needs GPS.
- **Sets** and **Set review** - the `recordings` table is what the designs call Sets. Desktop
  shows it as columns and puts the set list and transcript side by side.
- **Profile** - avatar, stats, refer buttons, and your past mics.

Two places where the design shows a number we do not actually have, and the screen says less
rather than making it up:

- The tracker's "Now up: #3 · about 24 min to you". We know the running order and when each comic
  checked in, but nothing records who is **on stage right now**, and no host screen sets it.
  Guessing it from elapsed time could tell a comic they have twenty minutes when they have two,
  which is the exact mistake this whole flow exists to prevent. So the tracker shows your number,
  how long the list is, and how many people ahead of you have arrived.
- Profile's "Mics 142 / Sets 188 / Venues 37". There is no record of mics attended that is
  separate from recordings, so "Mics" would just be "Sets" under a second name. It shows
  Sets / Venues / Recorded instead.

### 3. Add a listing

Chooser, then a **one-page** form, then a preview, then success - at `/v3/listing`. The form uses
the inverse pyramid the spec asks for: the widest, biggest fields first, each row narrower than
the one above.

The calendar lets a host pick up to three dates and fills in the day and how often from them.
Three dates a week apart gives "weekly on Thursdays"; two weeks apart gives "every other
Thursday"; the 1st and 3rd Thursday across a month boundary gives monthly with the pattern
"1st and 3rd Thu", and future dates then land on the 1st and 3rd Thursday of every month. Dates on
different weekdays fill in nothing, because there is no single right answer. Tapping a date the
cadence projects **skips** it.

Venue search looks through the venues we already have, so a picked venue brings its coordinates
with it and the new listing appears on the map straight away. A venue nobody has listed yet can be
added by hand, and has no map position until the geocoding script runs.

Saving goes where the app sends it: a new listing is an `open_mics_historical` row with
status `trial`, `active` true and `creator_id` set. Pending edits go to `open_mics_requests`, and
skipped dates to `mic_skips`.

Three bugs were found and fixed while porting the app's save mapping. All three came from checking
every column it writes against the live table:

- `open_mics_historical` has **no `show_title` column**. The app writes one, which would have
  failed every single insert, for mics as well as shows. A show's title goes in `open_mic`.
- `price_per_slot` is a number column and the form's price is free text, so "$5 + 1 drink" is read
  as 5 and the readable text stays in `cost`.
- `slot_duration_minutes` is a whole number and must never be left as NaN.

The two cards on `/listing`, and `/listing-v2`, now point at this flow. The old `/add-mic` and
`/add-show` pages are untouched and still live at their own addresses.

### 4. The host Manage tab

Only shown to hosts: someone who created a listing, or who has claimed one in `mic_hosts`. It is
the one dark navy screen in the set, as the design asks.

Manage home lists your mics and shows with Live or Pending, the schedule, and an "N dates skipped"
chip. A listing's own page has the Live / Pending toggle, tags, upcoming dates with on/off
switches, and analytics. Turning a date off cancels it and hides the mic from Comediq that day,
straight away.

The save rule is the spec's, and it is enforced by what each call is *able* to touch rather than
by trusting the screen:

- Banner, map icon, tags and description go live immediately, through a database function that
  names those four columns itself. A host cannot reach any other column through it.
- Venue, day, time, price and signup method go to `open_mics_requests` for an admin. The live
  listing keeps running exactly as it is until the change is approved, and the confirm dialog says
  so in those words.

Analytics shows only what we actually count: saves, likes, check-ins and sign-ups. The design also
draws Views, Map taps and Recorded sets. None of those three is recorded anywhere - out of about
26,000 analytics rows, not one is a view of a mic's page - and a row of zeros on every listing
would read as "nobody looked at this", which is false. The card says in one line that they are not
counted yet.

The one thing on these boards that is not working is **uploading** the banner photo and the map
icon. Both fields are on the screen with their pencil buttons, and the database columns and the
permission to write them both exist, but there is no upload path yet, so the pencil says so
instead of failing quietly.

### Database changes

Three migrations, all add-only - no `DROP`, no `DELETE`, no `TRUNCATE`, and the single `UPDATE` is
inside a function scoped by a `WHERE` on one row. Policies and the function use new names rather
than dropping and recreating anything. All three are applied on the live database; the 804 mic
rows were not touched.

- `20261118000100` adds `map_icon_url`, `tags` and `description` to `open_mics_historical`, adds
  `open_mics_requests.mic_id` so a change request can point at the mic it is about, and adds
  `update_own_mic_presentation_v1`, the creator-only door described above.
- `20261118000200` adds the `mic_skips` table: the dates a recurring mic is not happening.
  Everyone can read it, because the map has to hide a cancelled night for every visitor, not just
  the host. Only the mic's creator or an admin can write it.
- `20261122120000` adds `open_mics_requests.day`, the one column that table was missing, so
  "move this mic to Wednesdays" has a proper field instead of being squeezed into free text.

An older `update_own_mic_presentation` (no `_v1`) also exists on the live database from an earlier
run. It is left in place, unused, rather than dropped.

### Two things worth knowing

- **`npm run typecheck` is new, and it matters.** The root `tsconfig.json` has `"files": []` and
  only project references, which means `tsc --noEmit` there checks *nothing* and exits 0. It had
  been reporting a clean bill of health on code it never looked at. The script points at
  `tsconfig.app.json`, which actually includes `src/`. It immediately found a real error.
- **`npm run lint` is broken, and was before this work.** ESLint 9.39.5 and
  `@typescript-eslint` 8.11.0 are incompatible, and it throws on every file in the repo, not just
  the new ones. Fixing it means moving one of the two versions, which is its own job.

## Summarize: list default, the real logo, claiming mics, the auth page, and Historical mics (2026-11-24)

Five pieces of work. Each was checked in a real browser, and each database change was add-only.

### /open-mics opens on the list again

Pointing /open-mics at the v3 map had left no list at that address. It is back on the list
screen, which owns the existing list/map toggle, so the map is one tap away and also still at
/perform. The last choice is remembered in `localStorage`. A first visit, a cleared browser, or
private mode where reading storage throws all fall back to the list.

Two buttons in the v3 screens said "Open the map" and pointed at /open-mics. They now say
"See all mics", because that is where they go.

### The real Q logo

`public/brand/comediq-q-logo.png` replaced the wide magnifying-glass mark everywhere: both
mapbox layer images, the bubble markers, the preview cards, the desktop map list, the venue
bubbles, the map legend, the tab bar, and the Home wordmark. The city pill carries the Q now
instead of a generic pin.

The path had been written out by hand in eight separate files, which is how half of them could
have ended up on the old asset. It is one constant now, `src/lib/brand.ts`, along with the 62%
inset a round bubble uses. Two boxes were quietly letterboxing a square mark (30x20 in the tab
bar, 36x24 on Home) and are square now, so the logo draws at its own shape at every size.

The old file is kept and simply not referenced. `brand.ts` says so, so new code does not pick
it back up.

### Claiming a mic, several venues at once

A host whose rooms were already listed had no way to attach them to their account.

There was already a claim feature, so this extends rather than replaces it. The older
`ClaimMicButton` and `mic_hosts` are untouched. The gap they left is the whole point:
`mic_hosts` grants hosting but never sets `creator_id`, and `creator_id` is what the host
Manage tab reads, so a mic claimed the old way never showed up in Manage.

"Claim this mic" appears on both mic detail pages and both map venue cards, but only for a mic
with no host, and it turns into "Claim pending" once claimed so the same link never invites a
second claim. Manage has a "Claim your mics" button and lists pending claims. The claim screen
at /claim-mics searches every host-less mic, shows venue, day and time per row, and has a
checkbox each so one host can tick several rooms across several venues and send them in one go.
Picks ride in the URL, which is what makes the login round trip work: tick three mics while
logged out, sign in, come back with the same three ticked.

New `mic_claims` table. A user inserts and reads only their own; an admin reads all; only an
admin updates; there is deliberately no delete policy, because a decided claim is a record. A
unique constraint on (mic_id, user_id) makes submitting twice a no-op. `approve_mic_claims_v1`
takes an array, so one claim and "approve all from this user" are the same call, and it sets
`creator_id` with COALESCE so an existing owner is never silently replaced.

One thing found along the way and not fixed: `mic_hosts` has row-level security switched on
with no policies at all, so the client cannot read it. That also means the old
`ClaimMicButton`'s "you manage this mic" and "pending" states never appear for anyone. It needs
a policy.

### Sign in and sign up in the brand

Archivo at weight 800 and 112% width on all seven headings, DM Sans everywhere else, the new
map photo on the left with the Q logo in a white circle, 2,000+ comedians a week and 300+
active open mics tracked, no shouting anywhere, and the navy palette throughout.

The fields would not restyle however they were classed, because `src/index.css` has a
site-wide rule on every input inside a form that sets the border, background and colour with
`!important`. Rather than weaken that, which every other form depends on, `src/pages/auth.css`
scopes an override to this page. Its selector repeats the class on purpose: there is also a
`.dark form` rule at the same strength later in the file, which a single class would have lost
to on order alone.

### Historical mics

A new page at /historical-mics listing every venue Comediq has ever tracked that ran an open
mic or a show. 282 venues. List by default with a map a tap away, the same shape as /open-mics,
and the same remembered choice.

Each card shows the venue and where it is, how many mics and shows it has run, how long it has
been listed, whether a mic is running now, its last mic, and whether it might take a new one.
Filters by name, borough, running or not, likely open, and has deal info; sorts by most mics,
longest listed, and most recently ended. The map uses the same bubbles as /open-mics, with past
venues at half opacity and the real Q mark for Comediq-run rooms. The 69 venues with no
coordinates appear in the list only, and the page says how many that is.

Signed-in users also see what a room pays, from producer reports, each judged against a plain
standard: a split is Fair at 70% or more to the producer, Great at 100% or with any cut of the
bar, and Below standard under 70%; a minimum is Fair at or under $250 for a two hour show and
scales with the hours. "Add deal info" opens a short form and submits as pending, so nothing
appears until an admin approves it in the admin area, which also has an outreach field per
venue.

One read-only view, `venue_history_v1`, does the rollup over venues, open_mics_historical,
mic_edit_history, mic_skips, nyc_comedy_shows and audience_shows. Nothing is duplicated.

Three things about this data are worth writing down, because they decide what the page can
honestly say:

- **Nothing records when a mic stopped.** `mic_edit_history` has one row in total and not a
  single one where `active` changed. So "ended" reads Unknown for every venue today. The lookup
  is written correctly and will fill in as history accrues. No date is ever invented.
- **`changes_updates` is not a notes field.** 650 of its 673 values are Instagram handles, and
  the app maps it as `instagramHandle` everywhere. Using it as the reason a mic ended would
  have printed "@acoustikgardenlounge" as the reason a room closed, so it is deliberately not
  used. The only field that genuinely means a reason is `mic_skips.reason`.
- **`days_listed` is a sum, not an elapsed time.** It adds up each mic's own run, so The Buddha
  Room, with 68 mics, totals 9,715 days. It drives the "longest listed" sort. The card's
  "Listed on Comediq" comes from `first_listed_at` instead, because printing the sum as months
  would have read "319 months".

Listing dates before March 2026 come from the original sheet and are approximate, and the page
says so, with "(approx)" on anything that old.

`venue_outreach` holds contact names, emails and notes and is admin-only, read and write. The
public page needs exactly one field from it, so a second view, `venue_open_to_new_v1`, exposes
only `open_to_new`. Contact details cannot reach the page through it: the view has two columns
and that is all.

### Two tooling notes

`npm run lint` is still broken repo-wide, and was before any of this: eslint 9.39.5 against
`@typescript-eslint` 8.11.0 throws on every file. Unused imports were cleaned by hand.

`npm run typecheck` is the one that matters, and it only started working recently. The root
`tsconfig.json` has `"files": []` with only project references, so `tsc --noEmit` there checks
nothing and exits 0.

## Session: Eye Candy "Fall '26 mic list" check

@eyecandycomedy posts a weekly mic list on Instagram (one story per day). I typed all 85 mics from the
seven screenshots and compared each one with the database, by day, venue and start time.

- **Mostly there already:** about 60 matched. A few differ in name or time (listed for Adam to decide,
  nothing changed).
- **Inactive, not missing:** 9 mics on the list were already in the database but switched off (for example
  Tammany Hall, Pillow Fight, Hot Mic). Adding them again would have made duplicates, so they were turned
  back on with `active: true` in `open_mic_updates.json`. Always search inactive rows before adding a mic.
- **Truly new:** 9 mics, added with only the name, day, time and venue (the list has nothing else). Their
  addresses come from the same venue's other rows.
- **The asterisk** on the list means "not every week". The footer is cut off in the screenshots, but the mics
  we already have with asterisks all carry biweekly or monthly labels. New asterisked mics are stored as
  `frequency: custom` with the text "Not every week... Check the host's Instagram for dates."
- **Not added:** Rant (Mood Ring) and Golden Hour (Social House Cafe), because we have no address for those
  venues and an address is not guessed.

## Summarize: cleaner mic card, locked claims (2026-11-30)

- **Calendar moved into the icon row.** The big "Add to calendar" button is gone from the open mic card. A small calendar icon sits next to the map pin and opens the same sheet.
- **"Show map" retired.** The pin icon and the address link already open the map, so the extra button was doing the same job twice.
- **Edit and claim share one line.** "Edit mic details" is now a small text link next to "Are you the host? Claim".
- **Claimed mics stay claimed.** If a mic already has a verified host, nobody else sees "Claim this mic". In the database, `mic_has_verified_host()` answers yes or no (it never says who), and `claim_mic_hosts()` saves a claim on someone else's verified mic as *pending* instead of approving it. An admin can still approve a real co-host. Migration: `20261130200000_lock_claimed_mics.sql`.
- **Signup page font.** Headings on the signup sheet page use DM Sans like the rest of the card instead of squished Archivo.
- **mics.json refresh token** (`GITHUB_MICS_REFRESH_TOKEN` in Supabase secrets) was expired; replaced with a 1-year fine-grained token (Contents: read and write, this repo only).

## Summarize: calendar links and readable sign-up text (2026-11-30)

- The calendar icon left the bottom action bar so the whole bar fits in one row.
- Open a mic's details dropdown and you now see two links: "Add to Google Calendar" (opens Google Calendar with the mic filled in) and "Add to Apple Calendar (iCal)" (downloads an .ics file that Calendar opens). The old icon opened a popup that only existed when the dropdown was open, which is why it looked dead.
- Sign-Up Instructions now sit on their own line as a normal paragraph. Before, they were squeezed into a flex row, which ate the spaces around links ("Checkhttps://...") and made a skinny column on phones.

## Summarize: the app's check-in flow on the website, and pick your own number (2026-12-02)

- **The three step cards are on the mic page now.** Sign up, Check in, Set, the same three cards and the same
  copy the phone app shows (`MicDetailScreen.tsx` in comediq-app), with the same three looks: plain, a royal
  tick when it is done, faded when you have not got there yet. They used to be two bottom sheets you had to
  open; on the page they let a comic standing in the room check in without tapping anything first. The sheet
  version is in git history. The cards live in `src/components/signup/MicCheckInSteps.tsx`.
- **Step 1 is one tap.** Signed in, "Sign me up" puts you on the list with the name and phone from your
  profile, no form. Signed out, it is "Sign in to sign up" and brings you back to the mic afterwards.
- **Step 2 opens 30 minutes before start**, the same window `evaluateCheckinWindow` has always used. The
  button reads your location in the browser and hands it to `check_in_mic`, so the distance test stays the
  database's: nothing in a browser console can fake standing at the venue. The three answers people actually
  get now say what to do: "Turn on location for comediq.com to check in", "You're 0.4 mi away. Check in when
  you get there." (that distance is the one the server measured), and "You're already checked in."
- **Your place and the whole list** show once you are in, with "You're #N", how many ahead of you have
  arrived, and everyone else marked Here or Not here yet. It refreshes every 20 seconds while the page is
  open.
- **Pick your preferred number.** After you check in, the list shows as a grid of numbered squares, which is
  the paper signup sheet. Taken squares are filled royal with the comic's initials, yours is a sky outline,
  open ones are white. Tap an open number to take it; tap yours to keep it. First come, first served: if it
  went while you were deciding, the grid refreshes and says "Someone just took #3. Pick another." Not checked
  in yet means the grid is read-only under "Check in at the venue to pick your number."
- **Hosts override anyone.** On a mic's signup sheet (`/mic/<slug>/signup`) a verified host sees the same grid,
  taps any square and picks who goes on it. The host always wins: whoever held that number loses it.
- **The database, add-only.** `mic_signups.preferred_position` (nullable integer) plus a unique index on
  `(event_id, preferred_position)` for rows that are not cancelled, so one comic per number per sheet. The
  pick lives on the comic's own row, which is what makes "picking a new number releases the old one" free.
  `claim_lineup_position(signup, position)` checks you own the signup, that you are checked in (the same
  `user_mic_checkins` record `check_in_mic` writes, shared now through `is_checked_in_for_event`), and that
  the number is within the sheet's spots; it answers `taken` when someone holds it.
  `host_set_lineup_position(signup, position)` is the host's version and takes null to clear a number.
  `get_event_lineup_v2` is the new running order: picked numbers where they were picked, then the rest of the
  comics who are here filling the empty numbers in check-in order, then whoever has not arrived.
  `get_event_lineup` (v1) is untouched, so a phone on the previous build keeps working. Migration:
  `20261202120000_preferred_lineup_position.sql`.
- **One column, not two.** Pick-your-slot shipped the day before this (2026-12-01) and kept the number in
  `mic_signups.signup_order`, drawn by `SlotBoard.tsx` on mics whose signup method is `comediq_slots`. Two
  columns holding the same fact is how a host ends up with two comics on #3, so `preferred_position` wins: it
  is the one with the unique index behind it and the one both apps read. `pick_lineup_slot` and
  `get_event_slots` are kept and now read and write `preferred_position` themselves, so a browser tab left
  open on yesterday's build takes a number everyone else can see. `SlotBoard.tsx`, `fetchEventSlots`,
  `pickLineupSlot` and `useEventSlots` are kept too, flagged superseded at the top, and nothing renders them.
  No rows had to move: both columns were empty. Migration:
  `20261202130000_one_lineup_number_column.sql`.
- **Numbers are on every sheet**, not only the mics flagged `lineup_by_checkin`, so `MicSignup.tsx` reads the
  lineup for all of them and the "I'm here" button shows for anyone on a list.
- **Testing a check-in without being at the venue:** in a dev build only,
  `localStorage.setItem("comediq.devLocation", "40.6632,-73.9911")` stands in for the GPS reading. It cannot
  loosen anything, because the server still measures the distance from whatever it is handed.
- **Known, untouched:** `report_stale_labels.py` lists 9 expired name labels (four Fear City "9/10", Sick Hat
  "Final: 10/7", and four "SKIPS" from Thanksgiving week). They predate this work and need a mic-name batch.
## Pick your slot (Comediq sign-up mics)

> **Superseded 2026-12-02.** The number moved from `mic_signups.signup_order` to
> `mic_signups.preferred_position`, every sheet has numbers now (not only
> `comediq_slots` mics), hosts can override anyone, and one grid draws them on the
> website and in the phone app. `pick_lineup_slot` still works and writes the new
> column. The section below is kept as the record of the first version.


Mics that use Comediq sign-up (Gnihton on Thursdays, Crash Landing on Mondays) work like a seat chart at a movie theater.

1. **Sign up ahead of time.** You get on the list for that night. No slot yet.
2. **Show up and check in.** When your phone says you are at the venue, tap "I'm here". The database checks the distance, so it cannot be faked.
3. **Pick your slot.** The list shows numbered slots 1 to 15. Tap an open one. First tap wins. If you change your mind, tap another open slot to move.

Rules, all enforced in the database (`pick_lineup_slot`), not just on the screen:
- You must be signed up AND checked in at the venue that day.
- One slot holds one person. If two people tap at once, one gets "taken".
- Cancelling your sign-up frees your slot.

Where the number lives: `mic_signups.signup_order`. `get_event_slots` lists who has which slot. `get_event_lineup` puts slot holders first, in slot order. The website screen is `SlotBoard.tsx`. Which mics use it: any mic whose sign-up method is `comediq_slots`.

### Summarize
- 2026-12-01: Built pick-your-slot (database, website). Replaces "order by arrival" for Comediq sign-up mics. The phone app screen is built separately in the app repo.
- 2026-12-02: Superseded by `preferred_position`, one grid on both platforms, and a host override. See the 2026-12-02 entry above.

## Summarize: a host switch for the numbers, and the stale labels cleared (2026-12-03)

- **"Let comics pick their number" is a host switch now.** Some rooms want the paper sheet. Some hosts run
  strictly in arrival order, where a grid of numbers only invites an argument. The switch sits under the
  signup sheet settings in the host panel, under the on-switch for the sheet itself, and only shows once the
  sheet is on: with signups off there is no list for a number to sit on.
- **Where it lives: on the mic, not on each weekly sheet.** The brief suggested
  `mic_signup_events.allow_number_picks` with "or on the mic if that's where host settings live", and it is
  the mic. `slots_enabled`, the only other host switch, is on `open_mics_historical`, which is what
  `SignupSheetToggle` writes. On the sheet it would have to be inherited by every new week the way
  `lineup_by_checkin` is, and a host who switched it off in October would find it back on in November.
  Column: `open_mics_historical.allow_number_picks`, boolean not null default true, so every mic that has
  numbers today keeps them. Migration: `20261203120000_allow_number_picks.sql`, add-only.
- **With the switch off:** the grid is gone for comics, the list runs in the order people check in, and
  `claim_lineup_position` answers "This host runs the list in check-in order." for every comic, including one
  moving a number they already hold.
- **The host override still works, and that is why `get_event_lineup_v2` did not change.** It still honours
  `preferred_position`; with nobody able to pick, every pick is null and the order is check-in order on its
  own, except where the host placed someone. The host keeps the grid either way and it reads "Comics cannot
  pick, but you can still put someone on one."
- **One thing to know:** a number a comic picked *before* the switch went off keeps its place, because
  nothing records whether a pick came from the comic or the host and the host's placements have to survive.
  The host can clear it from the grid they still see.
- **Read live, not from the mic list.** The switch is a one row read of `open_mics_historical` through
  `useMicSignupSettings`, sharing its query key with the toggle. The mic list is served from the static
  `mics.json`, so reading it there would keep showing the grid for minutes after a host switched it off.
- **The 9 stale name labels are cleared, and a tenth that appeared overnight.**
  `report_stale_labels.py` now reports 0 of 455 mics.
  - The four Fear City rows (Sun, Tue, Wed, Thu, all 9 PM) lose the passed `9/10` date and keep
    `*Show Dependent*`: that is a standing condition, not a dated one, so the mic still only runs when there
    is a show that night.
  - `6:30 Flop House Mic`, `Some Good Comedy`, `6 Gnihton Comediq Mic`, `Pure Chaos Mic @Flop House` and
    `Yikes` (the tenth, `*SKIPS 12/1*`, which expired the day the previous batch shipped) lose their spent
    `*SKIPS M/D*` labels. Each was one skipped night, not a closure, so the day and times are untouched.
  - **Sick Hat is no longer listed.** Its label was `*Final: 9/16 & 10/7*`, the hiatus began after 10/7 and
    the host never said it returns, so this is `active = false` rather than a rename, per the convention that
    a removal keeps the row and its history. It also has a `removals` entry in
    `scripts/ingest/open_mic_updates.json` now.
  - Names were edited to drop only the expired label text. Several of these ("Some Good Comedy", "Yikes")
    still lack the time-first prefix that `CLAUDE.md` asks for; adding one is a rename rather than a label
    removal, so it is left for a naming pass.
  - The ten rows were applied directly rather than by re-running
    `apply_open_mic_updates.py`, which would have re-asserted all 132 edits, 14 removals and 38 new mics in
    the batch file. The file is updated in place as the declared state, as the report instructs, so the next
    full run agrees with the database.

## Summarize: reserve a free spot at Malev & Friends (2026-12-03)

**The short version:** there is a new page at **comediq.com/MalevAndFriends**. You type your name and
email, pick how many people are coming, and your spot is saved. It is free. It works from anywhere, so
somebody watching a StoryTime story on their phone can reserve right then.

### What a visitor sees

1. **The show at the top.** The page looks up the next Malev & Friends show by itself and shows the date,
   time, venue and address. Right now that is Saturday, December 5, 9:00 PM, Brooklyn Art Haus,
   24 Marcy Avenue. When that show passes, the page moves to the next one with no work from anybody.
2. **If there is no show booked**, it says "Next show date coming soon" and asks for an email instead, so
   nobody leaves with nothing.
3. **The form**, biggest box first, which is why the name and email boxes are the tallest: full name,
   email, Instagram handle, party size (1 to 4), and a small optional "Have a promo code?" box. The button
   says "Reserve my spot".
4. **A thank you page** that says "You're in.", repeats the show details, and has an "Add to calendar"
   button that downloads a calendar file.

**There is no location check and no sign-in on this page, on purpose.** Checking in at a venue is a
different feature, for open mic lineups. Reserving a ticket has to work from a couch.

### The promo code

The code is read on the server, not in the browser, so nobody can fake it:

- Type **STORYTIME** (any capitalisation, extra spaces are fine) and the reservation is saved as
  `source = 'storytime'` with a deadline: **11:59pm New York time on the Monday after the show**. A
  Saturday, December 5 show gives Monday, December 7. A show that falls on a Monday gives the *next*
  Monday, not that same night. The thank you page then adds: "Post your StoryTime story by Monday,
  December 7 at 11:59pm. Tag @malevcomedy."
- **Any other code** is saved exactly as typed, with `source = 'promo'`.
- **No code** means `source = 'direct'`.
- An email left when no show is booked is `source = 'waitlist'`.

### Where the reservations go

A new table, **`show_reservations`**: `show_id`, `name`, `email`, `instagram_handle`, `party_size`,
`promo_code`, `source`, `story_due_at`, `story_posted`, `created_at`.

**Why a new table, when the rule was to reuse one.** Two tables already existed and neither could hold
these rows:

- **`show_rsvps`** needs a `user_id` and the code behind it (`rsvpForShow`) turns away anyone who is not
  signed in. This page has to take a reservation from somebody with no account. Reusing it would have
  meant removing that requirement, which is not an add-only change, and opening up anonymous writes on
  the table the signed-in RSVP feature also uses.
- **`ticket_purchases`** is built for Stripe: it demands a price in cents and a payment id. These
  reservations are free.

**Both tables were left exactly as they are.** Nothing was dropped or renamed.

Writes go through two database functions, `reserve_show_spot` and `join_show_waitlist`, instead of
straight from the browser. That keeps the promo rules and the Monday maths in one place and off the
visitor's device, where a wrong clock or time zone would get the deadline wrong. Emails and Instagram
handles are **readable by admins only**; a logged-out visitor can write a reservation and cannot read a
single one back.

### The admin list

**comediq.com/admin/reservations**, locked to admins the same way `/admintest` is (`isAdmin` from the
profile, and the table's own security rule says the same). It lists show, name and email, Instagram
handle, party size, source, story due date, and a **story posted checkbox** that saves as soon as it is
ticked. There are two dropdowns to narrow the list: by show and by source.

### The old Eventbrite flow is still there, untouched

As asked, nothing was deleted, so be aware there are now two ways to get a ticket to this show:

- Every Malev & Friends row in `audience_shows` still carries its
  **`external_ticket_url`** pointing at Eventbrite
  (`eventbrite.com/e/malevfriends-comedy-show-tickets-1976414851023`), and
  `src/components/shows/AudienceShowDetailModal.tsx` still offers it as a ticket link. So the show page
  inside the app still sends people to Eventbrite, while /MalevAndFriends takes the reservation here.
  **Clearing `external_ticket_url` on those rows is the one step that would retire Eventbrite,** and it
  was deliberately not done.
- `src/config/listYourShow.ts`, `src/pages/ListYourShow.tsx` and `src/pages/ListingV2.tsx` mention
  Eventbrite as somewhere a producer might already sell tickets. That wording is unrelated to this page
  and was left alone.

### Checked

All three code paths were run against the real database functions and then rolled back, so no test rows
were left behind: STORYTIME landed on Monday, December 7 at 11:59pm ET (stored as 04:59 UTC, and a July
date correctly stores 03:59 UTC on daylight time); another code saved as `promo` with the text kept; no
code saved as `direct`. A party size of 9 is clamped to 4, an email with no "@" is refused, a logged-out
visitor can reserve, and the same visitor reading the table back gets nothing.

Migration: `supabase/migrations/20261203140000_show_reservations.sql`, add-only.

## Summarize: Malev & Friends tickets, with a QR you can scan (2026-12-04)

**The short version:** reserving a spot now gives you a **real ticket** on screen, with a QR code. Scan it
and the ticket lands on your Comediq account, where you can find it again under Shows on your profile.

### Tapping the show now goes to the ticket page

On **/laugh**, tapping a Malev & Friends card no longer opens the little show popup. It goes straight to
**/MalevAndFriends?show=<id>** for that exact night. Every other show still opens the popup, untouched.
In the **phone app**, tapping that show opens the same web page in a browser window. A show counts as
Malev & Friends when its title matches `malev & friends` or `malev and friends`, in any capitalisation,
and that one rule lives in the database (`is_malev_show_title`) and in both apps so they cannot disagree.

If you land on /MalevAndFriends with no `?show=`, it still picks the next upcoming night by itself.

### The ticket

It is drawn in HTML and CSS, not as a picture, so the text stays sharp and the QR is a real QR. It
matches `docs/design/tickets/MalevFriends_Mock_Ticket.png` (now committed):

- Royal blue body, rounded corners, a faint diagonal grid and a soft glow.
- "Comediq presents" with the Q logo, then **Malev & Friends** on two lines in big cream letters.
- A **tilted cream card** reading "Show #14" with "Every Saturday" under it. The number is how many of
  these nights have run up to and including yours.
- Date, Doors, Show and Seat along the bottom. Doors is half an hour before the show unless the listing
  says otherwise.
- A **dashed perforation** with a notch bitten out of each edge, then the stub: the **QR code**, "Admit
  one" (or "Admit 3" if you brought people), "Ticket no. 0091", and the website address.
- On a phone it stacks: the main part on top, the perforation turns sideways, the stub and a bigger QR
  go underneath.
- A **LaughPass** tag appears next to the badge if you used your pass, and the StoryTime deadline line
  sits under the ticket, outside it.

### LaughPass

Under the promo code box the page now says one of three things: **"Claim with LaughPass"** if you are
signed in and a member, a **"Get LaughPass"** link if you are signed in but not, and **"Sign in to use
LaughPass"** if you are signed out. Being signed in also fills your name and email in for you.

Ticking the box is not enough on its own: the server checks your plan again before it writes anything,
using the same list of free plans the phone app uses. A non-member who tries gets **"LaughPass is for
members. Reserve without it or get LaughPass."** and no reservation is created.

### Scanning the QR: /t/<code>

The QR opens **comediq.com/t/<code>**.

- **Signed out:** you are sent to sign in, and straight back to the ticket afterwards.
- **Signed in:** the ticket is attached to your account, it says "Added to your show history", and links
  to your profile.
- If somebody else already claimed that code, it says **"This ticket is already on another account."**
- There is **no role check**. A comedian, an audience member and a producer all claim the same way,
  because the only thing the function looks at is who is signed in.

### Show history

**Website:** a new **Shows** tab on /profile, listing each ticket with the show name, date, venue and a
"View ticket" link. **App:** a "Show history" card on the profile that opens the ticket in a browser.
Both say "No shows yet. Find one on the Laugh tab." when empty.

### The database

One add-only migration, `20261204120000_malev_tickets.sql`. **Nothing was altered or replaced**: the
original `show_reservations` constraints and the `reserve_show_spot` function from 2026-12-03 are
untouched, and the new work sits beside them.

New columns on `show_reservations`: `user_id`, `laughpass`, `ticket_code` (unique), `ticket_no`,
`claimed_at`. New policy so a signed-in person can read their own rows, added **next to** the admin
policy rather than replacing it.

- `reserve_show_ticket(...)` **calls `reserve_show_spot`** rather than repeating it, so the STORYTIME
  rules still live in exactly one place. It then adds the code and the number, checks LaughPass, and
  attaches the ticket to the account if somebody is signed in.
- Ticket numbers run **per show** (1, 2, 3...) and are handed out under a lock, so two people reserving
  in the same second cannot both get ticket 7.
- Ticket codes are 8 characters from an alphabet with no 0, O, 1, I or L, so a code read off a screen
  and typed by hand still works.
- `claim_ticket(code)` attaches a ticket; `show_number(show_id)` counts the nights.

### Checked

Every path was run against the real functions and rolled back, so nothing was left behind: a signed-out
STORYTIME reservation (ticket 1, no owner), claiming it after signing in (owner and claim time set),
claiming it twice (fine), a second account trying the same code (refused), a non-member trying LaughPass
(refused, nothing written), a member using it (`laughpass` true), and ticket numbers counting up per
show with unique codes.

In a real browser: the ticket was screenshotted at 1280px and at 390px and compared with the mock, a
Malev card on /laugh landed on `/MalevAndFriends?show=12038103-...` with the reserve form and no popup,
and `/t/<code>` while signed out redirected to `/auth/sign-in?next=/t/<code>`. The three test
reservations the browser wrote were deleted afterwards.

`qrcode.react` is a new dependency. The iOS build number stays at **13**, which has not been uploaded.

## Summarize: shows published at /add-show now actually go live (2026-12-05)

**The bug.** You could add a show at /add-show, see "Your show is live", and then never find it anywhere.
It was not live. The form saved **every** listing into `open_mics_historical`, the open mic table, as a
"trial" mic. The Laugh tab does not read that table. It reads `audience_shows`, and only rows that are
verified, active and switched on. So a show saved the old way was invisible to everybody, including the
person who listed it.

**The fix.** When the thing being listed is a show, it now goes into `audience_shows` through a new
database function, **`publish_show`**, which writes it **verified, active and live immediately, with no
admin approval**, under the account of whoever listed it. **Mics are untouched** and still go through
`open_mics_historical` exactly as before.

### What changed on the website

- **You have to be signed in to list a show.** A show records who listed it, so /add-show now sends a
  signed-out visitor to sign in *before* the form instead of at the end. Whatever was typed is kept in
  the draft, so coming back loses nothing. Mics are unchanged: you can still fill a mic in signed out and
  sign in at the end.
- **The show form gained two small rows at the bottom:** an optional **promo code**, and the **free for
  LaughPass members** checkbox with a seat limit. The ticket link field (Partiful, Eventbrite, Posh, or
  anything else) was already there.
- **The success screen** still says "Your show is live" and now adds a **"See it on the Laugh tab"**
  button. For a show it also says "It is on the Laugh tab now, with no approval needed" instead of the
  mic wording about waiting for an admin.
- **Manage** lists the shows you have listed under "Your shows", with their date, venue and whether they
  are live or hidden. **Editing a show from Manage is not built yet.** For now, a wrong detail means
  listing it again and asking an admin to hide the old row.
- **"Get LaughPass" on /MalevAndFriends** now opens **https://showtn.com** in a new tab, instead of the
  old `/auth?...&plans=true` upgrade path.

### What changed in the app

`publishMic` takes the same fork: a show goes through `publish_show`, a mic goes to
`open_mics_historical` as before. The app's form has no promo code field yet, so it sends none. The app
has no "Get LaughPass" link anywhere, so there was nothing to repoint there.

### One thing worth knowing

`audience_shows` stores times as **24 hour** text ("20:00"), while the mic table stores them as
"8:00 PM". The first version of this fix formatted the time before saving it, and the Laugh card then
formatted it again and printed **"8:00 PM AM"**. Times for shows are now passed straight through from the
form, which already uses "HH:MM". Caught by looking at a real card in a browser rather than by the types.

### The row that was stuck

`open_mics_historical` **578ed856-152e-495c-9c53-48d4d07c91c5**, "The Canadian Thanksgiving Comedy Show",
is a show that was saved as a mic before this fix. It has **not** been deleted, moved or changed. It is
recorded here so it can be dealt with deliberately later; the choice is to list it again as a show and
hide the mic row, which needs an admin.

### Checked

- Signed in, published a test show dated a week out: it was verified, active, not recurring, `source`
  null, `submitted_by` set, and a **signed-out visitor saw it on /laugh straight away**. Setting
  `is_active = false` made it disappear from /laugh while the row stayed in the table, which is how it
  was left (`df45b063-8394-4abb-b499-94a16d356f3a`, "Test Show Please Ignore").
- Signed out, **/add-show redirects to `/auth?redirect=/add-show`**.
- Signed out, **/add-mic still opens the form as before**, so mics are unaffected.
- Publishing with no title, or a date that is not YYYY-MM-DD, is refused with a plain message, and a
  signed-out caller gets "Sign in to list a show."

Migration: `supabase/migrations/20261205120000_publish_show.sql`, add-only. No existing policy was
changed or dropped; `publish_show` is security definer because the public insert policy on
`audience_shows` deliberately refuses `verified = true`.

## Summarize: you own your shows, and you can edit them like Partiful (2026-12-06)

Three things: the Malev & Friends shows are now **yours** in the database, promo codes are **rows you
manage** instead of one word hardcoded in a function, and you can **edit a show by tapping it**, the way
Partiful works.

### Who owns the shows

Every Malev & Friends row had `submitted_by` empty, which meant nobody owned them and nobody could edit
them. All **17 rows** are now yours (`adammalev@gmail.com`, `4e092019-f3ed-4120-a4ff-41d2aa02f83e`).
Only empty values were filled in; nothing that already had an owner was touched.

The rows: `15a72b89-3ea6-4ad3-ab4e-922782c35f14` (the parent), `5caec9a5-d6ac-4be4-b9b3-b3b6e7f2beb4`,
`4980ddba-d375-44f2-b3ed-2ad458573bf5`, `da3a0759-6890-4905-92fb-a0db004f7682`,
`5ba1bead-a270-4288-b1ce-8aaa547699a9`, `5a8f0197-4297-4e5b-8a81-a07b22c5e245`,
`76fdb1aa-0fb3-4cf4-9e16-d4dffcbe1492`, `18616325-bd30-4a11-b82f-eada594ecc04`,
`12a080b5-4867-4acd-a3cf-ad28e03118c7`, `6b2b5a97-acc6-4d33-8311-c47495360942`,
`ee39cfc6-e7a4-466b-958f-66fbb7f13550`, `616b7615-09f4-4436-8b97-6af5fc286a25`,
`328ceb4c-2a58-4f25-ae06-7c36cce6ca2b`, `12038103-a886-4554-8a90-b0577e7fb475`,
`2b2f908e-0656-4168-a056-773e7f954db9`, `d74c8c37-6c7c-4eee-ab38-4b3a90e88097`,
`2dad0330-fec7-4b2a-80fb-bad3c6d6e1ac`.

### Promo codes are rows now

The word STORYTIME used to be written into `reserve_show_spot`. There is a **`show_promo_codes`** table
instead: a code belongs to a whole series or to one date, and carries a kind (`promo`, or `storytime`
which adds the Monday post deadline), an on/off switch, an optional max uses and an optional expiry.
**Only the show's owner (or an admin) can see or change its codes.** There is no delete: turning a code
off means `active = false`, so a spent code stays on the record.

STORYTIME is seeded as a row on the Malev & Friends series, so it works exactly as before.

**`reserve_show_ticket_v2`** does the reserving now. It looks the typed code up for that show first: if
it is not there, not active, expired or used up, it refuses with **"That code isn't active for this
show."** and **writes nothing**. Then it calls the original `reserve_show_ticket` and sets the source
from the code's kind. The old function is still there, untouched, behind it.

A code typed on the add-a-show form becomes a real code row once the show is live.

### Editing a show

**Manage** gives each show an **Edit** button and a **View** link. Edit opens **/manage/show/:id**, which
is the show's own page with everything tappable: title, flier, date, doors, show time, venue (searching
the same venue list the add form uses), description, ticket link and price. There is no separate form.
A dashed sky outline marks what can be tapped, and a pencil shows on touch screens where there is no
hover.

Nothing saves until you press **Save changes** on the bar that slides in once something differs.
**Discard** throws the edits away. For a show in a series there is a **This date / All upcoming dates**
toggle. After saving you get a tick and **"Saved. It's live."** There is no approval step. At the bottom,
**Hide this show** takes it off the Laugh tab behind a confirm; **nothing is ever deleted**.

The promo codes section sits below the ticket link, in edit mode only: each code with its kind, how many
times it has been used, and an active toggle, plus an inline row to add one that saves on Enter.

`update_own_show` enforces the rule in the database too: it refuses anyone who is not the owner or an
admin, and **"All upcoming dates" deliberately never carries the date across**, because moving every date
onto one date is never what anybody means.

### One thing that turned up

The Laugh card has never shown a show's description, only the popup did, and Malev & Friends cards stopped
opening that popup in the 2026-12-04 change. So a description edited here had nowhere to appear. The
show page now shows it under the date and venue, which is where a guest coming from Laugh actually lands.

### In the app

The add-a-show form gained the **promo code** field as its last and smallest row, saved into
`show_promo_codes` after publish. **Manage** lists your shows with an **Edit** button that opens
`comediq.com/manage/show/<id>` in a browser. There is no native editor on purpose: one editor, one place
to fix it.

### Checked

- Changed the **Dec 12** show to 9:30 PM with **"This date"**: Dec 12 moved, Dec 5, 19 and 26 stayed at
  9:00 PM. Then set a description with **"All upcoming dates"**: every upcoming date got it and **no date
  changed**. Both confirmed in a browser on /laugh and on /MalevAndFriends.
- Added **TESTCODE** (promo), reserved with it (the uses count read **1**), then turned it off and a new
  reserve with it was refused with no row written. **TESTCODE is left inactive, not deleted**, and its
  one reservation is named "TEST RESERVATION do not seat" so it is obvious.
- **STORYTIME through v2** still lands on Monday 11:59pm New York.
- A **non-owner** calling `update_own_show` is refused with "That show is not yours to edit.", and a
  signed-out visitor hitting /manage/show/:id gets a plain "That show is not yours to edit" page.

Migration: `supabase/migrations/20261206120000_promo_codes_and_show_editing.sql`, add-only. No policy or
function was changed or dropped; `reserve_show_ticket`, `reserve_show_spot` and `publish_show` are all
exactly as they were.

## Summarize: the cream bottom half, a tidier Mic of the month, and the app's profile on the web (2026-12-07)

### 1. Why the bottom of the screen went cream

**What you saw:** open the home page, tap through to another page like Mic of the month, and the top
looked right but the bottom part of the screen was cream until you tapped or scrolled.

**What was actually wrong.** The whole app sits on one big background layer that covers the screen
(it is in `src/App.tsx`). That layer is painted **cream in light mode and dark navy in dark mode**. The
site is always meant to be dark, but the thing that *tells* the browser "this is dark mode" is a piece
of JavaScript (next-themes) that only runs **after** the page has already started drawing. So for a
moment on every page, the browser did not know it was dark mode yet, and painted the layer **cream**.
The page's own content drew dark on top, which is why only the empty part at the bottom looked wrong.
A half-second colour fade on that layer stretched the moment out, and tapping or scrolling forced the
browser to repaint and it snapped to dark.

**The fix, in one place, not page by page:**

1. `index.html` now says `<html lang="en" class="dark">`. The word "dark" is in the file itself, so the
   very first paint of every page is already dark, before any JavaScript runs.
2. `src/index.css` paints the page canvas dark (`html { background-color: #07111f }`). That covers the
   first paint, the area you see when you over-scroll, and anything a floating layer cannot reach.

Nothing was removed; the old background layers are untouched and still there.

**Proof it was really this:** with the fix in place the layer reads `rgb(7, 17, 31)` (dark). Take the
word "dark" off the page and the same layer immediately reads `rgb(245, 242, 235)`, which is the cream.
Checked afterwards on `/`, `/laugh`, `/open-mics`, Mic of the month, `/profile` and `/MalevAndFriends`,
navigating between **every pair of those pages in both directions**, at 390px and 1280px: all dark, edge
to edge. (`/MalevAndFriends` is cream on purpose, that is its own design.)

**Honest note:** the exact "bottom half" picture never appeared in the headless test browser, which has
no phone address bar to move around. The mechanism above was found and proven instead, and it explains
every part of what you described, including why tapping fixed it.

### 2. Mic of the month

- No shouting: "December voting, live now" is a small sky-blue line in sentence case, and the heading is
  "Mic of the month" in Archivo 800. No all-caps text anywhere on the page.
- The two blue pills are gone. The stats are now plain: **186** votes so far, a thin divider, **50** mics
  ranked, with the numbers in Archivo and the labels in DM Sans.
- A new test (`e2e/leaderboard.spec.ts`) checks the **whole ranked list** is on screen on first load, that
  the number of rows matches the "mics ranked" count, and that no all-caps text or pill shapes came back.

### 3. The app's profile, now on the web

`/profile` and `/v3/profile` show a port of the phone app's profile, section by section in the same
order: edit gear, avatar with initials, name, credit, bio, social links, the three refer tiles, the
member row, comic stats, the performance heat map, your videos, show history, and profile completeness
at the bottom (and only when it is under 100%).

- **What you see depends on who you are**, the same as the app. Comedians get comic stats and the heat
  map. Audience members get their show history first and no comic stats. Producers also get a "Your
  shows" card linking to Manage. Everyone gets show history.
- **Desktop is the same single column**, centred and about 560px wide. The old six-tab grid is gone from
  this page.
- **Nothing is lost.** The old tabbed profile still works at **/classic/profile**, and the new page has a
  "More" row at the bottom linking to Liked mics, Saved mics, Playlists and Signups.
- Signed out, it is a simple card: "Sign in to see your profile" and a button.
- `profileLink`, `videoSource` and friends were ported to `src/utils/socialLinks.ts`, and the counting
  (`comicStatsFrom`, `fetchComediqPoints`, the heat map) to `src/api/profileStats.ts`, both copied from
  the app so the two platforms count the same way. Keep them in step.

**Screenshots** of all three account types at 390px and 1280px are in `docs/design/profile-port/`, along
with the before and after of the cream bug. They were taken with a **made-up sign-in held only in the
browser**, so nothing was written to the real database; that is why the numbers in them are zero.

**Worth knowing:** the web has no refer pages of its own, so the three refer tiles point at `/growth` and
`/claim-mics`, which are the closest real pages. Real refer pages would be a better home for them.

## Summarize: hosts set the spots and the set length (2026-12-08)

**What's new:** if you run a mic, you can now say **how many spots your list has** and **how long each
set is**, right on the mic's signup page. No admin, no waiting.

### Where it is

On the signup page (`/mic/<slug>/signup`), next to "Who has signed up", a host sees a small **Edit**
link. It opens a little panel right there on the page:

- **Spots on the list**, the big row: a number with minus and plus buttons, 1 to 60.
- **Minutes per set**, smaller: quick picks of 3, 4, 5, 7, 10, or Other for anything else.
- **Save**, then a tick and "Saved", and the grid of numbered squares redraws straight away.
- Underneath: "Changes this week's list and every list after it."

Everyone, host or not, sees the line read **"1 of 12 spots taken · 11 left · 5 min sets"**. The grid
draws exactly as many squares as there are spots.

The same two controls are on the mic's card in the host dashboard. In the phone app, the mic shows
"12 · 5 min sets" and a host gets an **Edit** link that opens the web page. There is no native editor on
purpose: one editor is one thing to keep right.

Two small tidies on the same screen: "Signup Sheet" is now "Signup sheet", and the little "1 / 15 spots"
badge is gone because the line above already says it.

### The rules it follows

- **Too few spots is refused.** If 4 people have signed up and you try to set 2, nothing is saved and it
  says "4 comics are already on the list. Set at least 4 spots."
- **A number nobody can hold any more is handed back.** If someone picked #14 and you drop the list to
  12, only that pick is cleared, and the panel tells you. That comic keeps their place by check-in time.
  Everyone else's number is left alone.
- **Next week starts at your number too.** New sheets open at whatever the mic is set to.
- **Only the mic's host can do it**, and the database enforces that, not the screen. Someone who is not a
  host sees no Edit link, and calling the function directly gets "Only this mic's host can change that."

### Who counts as the mic's host

The brief asked to reuse "the exact check `host_update_mics` uses: creator_id, an approved claim, the
sheet's host, or a site admin". **`host_update_mics` actually tests something narrower**: a site admin,
or a *verified* `mic_hosts` row. Rather than quietly pick one, the new `is_mic_admin` is the **union of
both**, so nobody who can already edit a mic loses the ability to set its spots, and all four signals the
brief named count. (Approving a claim sets `creator_id`, so the claim check is belt and braces.)

### Under the hood

`20261208120000_mic_slot_settings.sql`, add-only, nothing edited or dropped:

- `open_mics_historical.default_total_spots`, 1 to 60, null meaning "carry on as before" (15).
- `slot_duration_minutes` already existed and is reused. Its 1 to 30 check lives in the function rather
  than on the table, because older rows hold values a table rule would reject.
- `host_set_mic_slots(mic, spots, minutes)` saves both, updates this week's sheet, recounts how many
  spots are left, and returns how many picked numbers it had to clear.
- `get_or_create_signup_event_v2` **wraps** the original rather than replacing it: the original still
  opens the sheet and still defaults to 15, and the wrapper corrects a brand new sheet to the mic's own
  number. Both apps now call the wrapper.

### Checked

Everything was run on **throwaway mics inside transactions that roll back**, so no real mic was touched
(confirmed afterwards: no leftover test mics, and no real mic has a spot count set):

- Set 12 spots and 5 minutes: the sheet became 12 with 10 left, the mic saved 12 and 5, a comic on #3
  kept it, and a comic on #14 had theirs cleared (1 cleared, reported back).
- Setting 1 spot with 2 people signed up: refused with "2 comics are already on the list. Set at least 2
  spots.", and nothing changed.
- 61 spots and 45 minutes are both refused.
- A new sheet on a mic set to 12 opens at 12; a mic with nothing set still opens at 15.
- A non-host: `is_mic_admin` false, and the function refused.

**Not checked in a browser:** the panel itself only appears to a signed-in host, and there are no host
test credentials here, so the admin view was verified at the database level and by reading the code, not
by clicking it. Signed out, the page correctly shows no sheet and no Edit link.

## Summarize: counting visitors, featuring Comediq mics, and onboarding hosts in 2 minutes (2026-12-09)

Three things aimed at getting from about 430 visitors a day to 1,000 by December 31. **Nothing here costs
money**: the counting is our own table, and the charts are drawn by hand rather than by a paid service.

### 1. We count visitors ourselves now

A new table, `daily_visitors`, holds **one row per browser or device per day**. Your browser makes up a
random id, keeps it, and tells us once a day that it showed up. That id is **not a name and not an
email**; if you are signed in we also note who you are, and nobody but an admin can read any of it.

Bots are skipped (anything calling itself a crawler, and headless browsers). Everything is wrapped so a
browser that blocks storage, or a request that fails, can never stop the page loading.

The app does the same on launch and whenever you come back to it. **One note:** the brief said to use
AsyncStorage, which this app does not have, and adding it would have meant a new native module and a
fresh build. The app already uses `react-native-mmkv` for its offline cache, so that is used instead and
**build 13 stays valid**.

### 2. Mics that take signups on Comediq get the good spot

A mic counts as "on Comediq" when `slots_enabled` is on **or** its signup method is `comediq_slots`.
Those mics:

- **sort first** among mics starting at the same time, on the open mic list and in the app,
- carry a small **Q and the line "Sign up on Comediq"** (no badge shape),
- and get a **bigger bubble on the map**, on both web and app. Comediq-run mics are already the biggest
  and keep their Q.

### 3. A host can be live in two minutes

**/host/start** walks a host through it on one page: find your mic, claim it, set the spots and the set
length, turn signups on. Then **"Your mic is live"** with two buttons: **Print door poster** and **Copy
signup link**. None of that is new machinery, it is the claim flow, `host_set_mic_slots` and the signups
switch in the order a host needs them.

**/host/poster/:micSlug** is a letter-size door poster: the mic's name in big Archivo, a **large QR code**
to its signup page with the Q in the middle, and "Sign up here. Check in when you arrive." Royal
background, cream text. It prints on **exactly one page** (measured at 10 inches tall), and the print
rules hide the site around it. The mic's name already starts with its time by house convention, so the
poster does not repeat the time in the heading; it sits under the venue instead.

### For Adam only

**/admin/hosts** lists every active mic **not** yet taking signups here, with venue, day, time, host and
Instagram handle. Each row has **Copy DM** (the message is on the page so you can read it before sending),
**Open IG**, and a **Contacted** tick that is remembered in a new `host_outreach` table. Filter by day,
borough, and contacted or not. Nothing is ever deleted; unticking just clears the date.

**/admin/growth** draws **unique visitors a day for the last 30 days**, web and app, against a flat line
at 1,000, with the weekly marks (500 by Dec 7, 650 by Dec 14, 800 by Dec 21, 1,000 by Dec 31). Under it, a
plain row of numbers: today, the 7 day average, mics on Comediq signups against the target of 50, hosts
contacted this week, mic signups in the last week, and show reservations. Then the five most common
landing pages and the five most common referrers.

### Checked

- **Two visits from one browser and one from another gave exactly 2 rows for today**, the app row counted
  separately, and a second visit the same day added nothing. Junk ids are ignored. A logged-out visitor
  can write their own row and **read none**. The test rows were deleted afterwards (`daily_visitors` is
  back to 0); the rest was run in rolled-back transactions.
- A Comediq-signup mic shows "Sign up on Comediq" on the list and sorts above others at its time.
- `/host/start` sends a signed-out visitor to sign in; `/admin/hosts` and `/admin/growth` say "Not
  authorized" to anyone who is not an admin.
- The poster renders with its QR and measures one page.

Migration: `supabase/migrations/20261209120000_growth_tracking.sql`, add-only.

**Not checked in a browser:** the signed-in host and admin views need real accounts, which are not
available here, so those were verified at the database level and by reading the code.

## Session: a mic with a host cannot be claimed (undoing PR 328)

**The rule now:** if a mic already has a host, nobody can claim it. If it has no host, the first
claim wins and is approved on the spot. Think of a coat check: once a ticket is on the hook, the
next person can't hang theirs there.

**What "has a host" means:** someone else has a verified row in `mic_hosts`, OR the mic's
`creator_id` is someone else. It does NOT read the free-text `hosts_organizers` column
("@grislypear"), because 516 of 818 mics have that filled in and the real host has to be able to
claim their own mic.

**Every place a claim is made or approved (all now follow the rule):**

| Where you tap | Client code | Database |
| --- | --- | --- |
| "Claim This Mic" on mic pages | `ClaimMicButton` -> `claimHostStatus` | `claim_mic_host` |
| Mic of the Day "this is my mic" | `MicOfTheDaySlot` -> `claimHostStatus` | `claim_mic_host` |
| Host Dashboard "Claim a Mic" (bulk) | `ClaimMicForm` -> `claimMicHosts` | `claim_mic_hosts` |
| `/claim-mics` page and "Claim this mic" link | `ClaimMics`, `ClaimThisMicLink` -> `claimMics` | insert into `mic_claims` + trigger `mic_claims_first_wins` |
| Admin claims queue | `AdminClaimsPanel` -> `approveClaims` | `approve_mic_claims_v1` |

Nobody can write to `mic_hosts` directly: RLS is forced on with zero policies, so the functions
above are the only doors.

**How two people claiming at the same second is handled:** every door takes a per-mic lock
(`lock_mic_for_claim`, a Postgres advisory lock held until the transaction ends) before checking.
The second claimer waits in line, then sees the first one's host, then is refused. A unique index
was not used because live data already breaks it (see the audit below) and this change must not
touch live data.

**The UI:** `hosted_mic_ids()` returns the ids of every hosted mic (not who hosts them). The hook
`useHostedMicIds` feeds it to `micIsHosted` / `claimButtonState` in `src/lib/micClaimRules.ts`, and
the claim buttons and lists hide hosted mics.

**Files:**
- `supabase/migrations/20261210120000_hosted_mic_cannot_be_claimed.sql` (functions + one trigger, no data changes)
- `scripts/audit/claims_on_hosted_mics.sql` (read-only audit)
- `supabase/tests/claim_rules_test.sh` (runs against a throwaway local Postgres, never the live one)
- `src/lib/micClaimRules.test.ts` (`node --experimental-strip-types --test src/lib/micClaimRules.test.ts`)

**Audit result (run 2026-12-04, read-only):** one approved claim on an already-hosted mic.
PaulZach at Grisly Pear Midtown (Tuesday): first host claimed 2026-05-23, a second account was
also verified on 2026-07-27. That is before PR 328, so PR 328's new function did not cause it; it
may have been the backlog UPDATE, but `mic_hosts` keeps no "approved at" time so the database
can't say. No claims of any kind were made after PR 328 merged. `mic_claims` is empty. Nothing was
changed or deleted.

### Summary of this session
- Replaced PR 328's "approve everything" claim function with "hosted = refused, first unhosted claim wins".
- Same rule added to the `/claim-mics` path (now auto-approves too) and the admin approve function.
- Claim buttons hide on hosted mics. 10 database tests and 7 UI rule tests pass.
- Not deployed. The migration still has to be applied to Supabase.
## Summarize: the mic sheet fits one phone screen now (2026-12-10)

**What changed:** tapping a mic used to open a sheet about **1,000 pixels tall** on a phone that is 844
tall, so you had to scroll to reach the buttons. It now opens at about **460 pixels** and everything fits
with nothing cut off.

**It says a third as much.** Measured on three real mics, counting every word in the sheet:

| mic | words before | words after | height before | height after |
| --- | --- | --- | --- | --- |
| 6:30 Sinners Anonymous (free, in person, has a flier) | 132 | **55** | 1003px | **471px** |
| 6 Gnihton Gdrink (takes signups on Comediq) | 133 | **48** | 972px | **453px** |
| Girl Dinner (paid, no picture) | 119 | **51** | 931px | **445px** |

### The new order, top to bottom

1. Close on the left; share and save on the right.
2. The mic's name, big.
3. **One line** you can tap for directions: "Thu · 6:30 PM - 8:00 PM · St. Mark's Church · East Village".
   It never runs past two lines.
4. **One row of facts**, each said once, with small icons and no labels: "5-7 min · Free · Sign up in
   person" (or "Sign up on Comediq"). The old "Before you sign up" block that repeated all of this is
   gone.
5. The **next three dates** as small rounded squares. Today is filled blue and says "Today".
6. **One blue button**: "Sign up" if the mic actually takes signups here, otherwise "I'm going". Under it,
   three small buttons: Went up, Calendar, Directions. The sheet no longer offers "Sign up for spots" on
   a mic that signs people up in person, which was a straight contradiction.
7. **Hosted by Pastor Blunt · @thewordtonite**, the handle being a link.
8. A **"More"** link, closed to start, holding the house rules, the description, the full address, the
   borough, and the other mics at that venue.
9. One small link at the bottom: "Host this mic?"

### Other things that went

- **No shouting.** "BEFORE YOU SIGN UP", "UPCOMING", "ABOUT THIS MIC" and "WHERE" are gone. A check of the
  rendered sheet finds **no all-caps text at all** on any of the three mics.
- **No more Audience / Performer switch.** The sheet reads your account type instead. Signed out, you get
  the performer view.
- **The "Trial" badge is hidden from the public.** An admin still sees the status, as small grey text
  rather than a badge.
- **The borough is no longer a badge.** It lives inside More.
- **"Also at this venue"** only ever lists live mics, because the mic list it reads is already filtered to
  active ones.
- A **flier**, where there is one, now sits behind the **title area only**, dimmed, so the words stay
  readable. It used to wash out the whole sheet.

### Nothing was deleted

The old long sheet is kept whole at `src/components/MicDetailModalClassic.tsx`, with a note at the top
saying why. Nothing imports it; it is there to read.

### In the app

The app's mic screen never had the toggle, the badge or the shouted headings, so most of this did not
apply. What it did have was **three pill-shaped chips** (borough, "Starts 6:30 PM", "Every Thursday"),
and the brand allows no pills. Those are now one plain line, "Thu · 6:30 PM · Gnihton", and the borough
reads once in the sentence below it instead of twice.

### Checked

Screenshots of all three mics, before and after, at 390x844, are in `docs/design/mic-sheet-compact/`.
Each one fits the screen with More closed. `tsc` is clean in both repos and the app's 217 checks pass.

**Not done:** the screenshots are web mobile emulation only. There is no iOS simulator in this
environment, so the app's screen was checked by type checking and by reading it, not by running it.

**Also not touched:** `/mic/:slug` is a **different page** (`MicDetailPage.tsx`, kept for search engines)
with its own layout and its own all-caps labels. This work was the sheet. That page still shouts
"EAST VILLAGE · MANHATTAN" and "how to sign up", and wants the same pass.

## Summarize: map bubbles that stay the same size (2026-12-11)

### What changed

The map used to draw one HTML button per venue, and those bubbles **shrank as you zoomed out**, which
made a busy city look empty. They are now a single Mapbox symbol layer, drawn from images made once, and
every bubble is **the same size on screen at every zoom level**: 44 pixels across, or 56 with a sky blue
ring if the mic is featured.

Proved rather than eyeballed. Asking the map itself, at three zoom levels:

```
zoom 11: icon-size=1  overlap=true  ignorePlacement=true  image=52x52 @1x = 52css  (92 bubbles)
zoom 13: icon-size=1  overlap=true  ignorePlacement=true  image=52x52 @1x = 52css  (35 bubbles)
zoom 16: icon-size=1  overlap=true  ignorePlacement=true  image=52x52 @1x = 52css   (1 bubble)
```

`icon-size` is a flat `1`, not a zoom formula, so there is nothing that *can* scale with zoom. Bubbles
also no longer hide each other: `icon-allow-overlap` and `icon-ignore-placement` are both on, which is
the dense StoryTime look. Draw order is by `symbol-sort-key`: featured on top, then Comediq-run rooms,
then mics taking signups here, then the rest. Tapping a stack opens the one on top.

Screenshots at 390px, zoom 11, 13 and 16, are in `docs/design/map-bubbles-v2/`.

### The old map is still here

`USE_SYMBOL_BUBBLES` in `OpenMicsMapRefactored.tsx` turns the new layer off and the old HTML markers back
on. None of that code was removed, and the previous pin and dot layers are switched off rather than
deleted.

### Paid placement

New table `mic_map_promotions` (mic, a start and end date, an on switch, a note). A mic is featured while
a placement is **active and today falls inside its window**. Anyone, signed in or not, can read the
placements running today; **only an admin can add or change one**, and there is no way to delete one:
switching it off is what ends it. Admin screen at **/admin/map-placements**.

Checked with the database's own rules in force: a logged-out visitor sees only the running placement (not
the future one, not the switched-off one), and both a logged-out visitor and a signed-in non-admin are
refused when they try to add or change one.

### What Mapbox costs

**I could not read the current usage.** The account is `adammalev`, and the token in this project is a
public `pk.` one. Mapbox only reports usage to a secret `sk.` token with the `usage:read` scope, and the
usage endpoint answers `404` to a public token. **So the current monthly web map loads and the mobile MAU
are not recorded here.** To fill them in, either read them off the Mapbox dashboard or put an `sk.` token
somewhere I can use.

What can be said without those numbers: Mapbox's published free allowances are **50,000 web map loads a
month** and **25,000 mobile monthly active users**, and nothing in this change adds a paid feature.
Symbol layers, `addImage` and GeoJSON sources are all core Mapbox GL JS.

The arithmetic against the 1,000 daily visitor goal:

- 1,000 visitors a day, **if every one opened the map once**, is about **30,000 map loads a month**, which
  is roughly **60% of the free allowance**.
- The same visitors opening the map **twice** a day (list, then map; or a reload) is **60,000 a month**,
  which is **over** it.

So the goal does not break the free tier on its own, but it gets close enough that map loads are worth
watching, and worth not re-mounting the map on every navigation.

### Honest limits

- The venue's own logo is drawn into the bubble only when the server hosting it allows it. The images on
  `comediq.us` currently do **not** send the header that permits this, so those mics fall back to their
  initials. That is a server header on comediq.us, not a code change here. Logos served from Supabase
  storage work.
- **Sections 2 of the brief is not built**: the per-user-type map (audience sees shows and featured mics
  only, comedians see tonight's mics with a Tonight / This week / All mics toggle, producers see their own
  listings) has **not** been done, and neither has any of the app side. See the note below.

## Summarize: the public mic page matches the sheet (2026-12-12)

The `/mic/<name>` page is what someone finds from Google. It still looked like the old design while the
sheet that opens from the list had already been cleaned up, so the two said the same things in different
words and different cases.

### What changed

- **Nothing is shouted any more.** "EAST VILLAGE · MANHATTAN", "HOW TO SIGN UP", "YOU MIGHT ALSO LIKE"
  and the little uppercase labels over every box are gone. A check of the rendered page finds **no
  all-caps text at all**.
- **The name reads normally.** It used to be forced to lower case, so "6:30 Sinners Anonymous" showed as
  "6:30 sinners anonymous". It now reads as written, in the same Archivo as the sheet.
- **No pill shapes.** The rounded badges are gone; a check of the page counts **zero** of them.
- **The same facts row and host line as the sheet**, in the same words: "5-7 min · Free · Sign up in
  person", then "Hosted by Pastor Blunt · @thewordtonite". Both surfaces now read those strings from one
  file, `src/utils/micFacts.ts`, so they cannot drift apart again.
- **Each fact once.** The old page said the day, time, cost, stage time, host, venue, neighbourhood and
  borough in a tagline **and again** in a nine box grid underneath. The grid is gone; the meta line and
  the facts row say each of them once, and "Where" holds the address.

### The SEO content is untouched

The page title, the meta description, the keywords, the structured data, the written description and the
FAQ block are all exactly as they were. The search listing does not move.

**One thing worth knowing:** the written description and the FAQ answers **restate the facts** ("It costs
Free.", "Each comic gets 5-7 min."), so those words do appear a second time further down the page. That
is the SEO copy doing its job and it was out of scope here. It also contains a small grammar bug,
**"It costs Free."**, which comes from `micDescription` in `src/lib/seoShared.js` rather than from this
page. Worth a separate fix.

### Nothing was deleted

The old page is kept whole at `src/pages/MicDetailPageClassic.tsx` with a note at the top. Nothing
imports it.

### Checked

Screenshots at 390px and 1280px are in `docs/design/mic-page-compact/`. On both: no all-caps, no pills,
the three facts once each in the page's own layout, and the `<title>` still reads
"6:30 Sinners Anonymous Open Mic Thu 6:30 PM | Comediq".

## Summarize: the map shows what you came for (2026-12-04)

### One map, three audiences

The map used to show every comic the same thing: all 450-odd open mics, every night of the week, whoever
was looking. An audience member who had never done a set got a wall of 7pm sign-up lists, and a comic
looking for somewhere to go tonight had to read past six nights they could not attend.

Now the map asks who is looking first:

| Who | What the map draws |
| --- | --- |
| Audience, and anyone not signed in | This week's shows, plus the mic of the day and any paid map placement. No other mics. |
| Comedian | Mics, for the chosen slice of the week. **Tonight** by default. |
| Producer | The audience map, plus their own rooms, on whatever night. |

Signed out reads as audience on purpose: someone who has not told us anything is far likelier to want a
show to go to than tonight's sign-up list. Signed in with nothing stated reads as a **comedian**, because
that is what the rest of the site already assumes and a comic who skipped the signup question should not
lose the mic map over it.

The rule itself is one pure file, `src/utils/mapAudience.ts`, with a character-for-character twin in the
app. No React, no Supabase, no Mapbox in it, so the two platforms cannot drift apart on who sees what.

### Tonight / This week / All mics

Comedians get a small toggle over the map. Plain segmented text with a 2px rule under the live one — no
pills, no capsule, no caps. The choice is remembered in `localStorage` (`comediq.map.scope`), every read
and write wrapped, because `localStorage` throws outright in Safari private mode and a map that will not
draw because it could not remember a toggle is worse than one that forgets.

**Tonight means tonight in New York**, not in the browser's time zone. A comic in Los Angeles at 10pm on
Tuesday is looking at Wednesday's mics, because the mics are in New York.

**Tonight also means the frequency rules, not just the weekday.** A bi-weekly mic drops out on its off
week, and a "last Thursday of the month" room drops out on the other Thursdays. That logic was already in
`src/utils/micOccurrences.ts` in a strict form used for texting (`micKnownToRunOn`), and in a lenient copy
pasted inside `Landing.tsx`. The lenient one is now `micRunsOnDate`, exported from the same file, and
Landing imports it instead of carrying its own. Lenient means a mic whose schedule cannot be read — a
bi-weekly row with no anchor date — is **shown**, because the mic's own card spells out the real schedule
and hiding a mic we are merely unsure about is the worse mistake.

Today: 453 rows become **50 mics tonight**, **430 this week**, **453 under All mics** — 37, and then 180,
bubbles once the mics are grouped by venue.

### The featured bubble is not featured everywhere

A promoted mic gets the 56px bubble with the sky ring on the audience map **on any night** — that is what
the spot is sold as. On a comedian's **Tonight** map it only gets it when the mic is actually on tonight.
A big ringed bubble for a room that is shut is exactly the walk-across-town mistake this map exists to
prevent.

### A bug in the last session's draw order

PR #356 set `symbol-sort-key` to **0 for featured** and 3 for everything else, with the comment "Mapbox
paints the LOWEST sort key last, which puts it on top." That is true when `icon-allow-overlap` is **off**.
This layer has it **on**, and with overlap on the spec says the opposite: "features with a higher sort key
will overlap over features with a lower sort key". So every paid placement has been drawing
**underneath** its neighbours, and a tap on a stack has been opening the bubble at the **bottom** of it.

Measured rather than read: two icons at one coordinate, keys 0 and 3, read the pixel at that coordinate.
It is the key-3 one. The keys are now featured **3**, Comediq-run 2, signup 1, the rest 0, and both the
web and the app pick the **highest** key under the finger. The numbers live in one exported `BUBBLE_SORT`
in each repo so they cannot be flipped again by accident.

### Host logos: it was our own server

Logos were falling back to initials because the image came back with no `Access-Control-Allow-Origin`, so
the canvas the bubble is drawn in could not be read back. Traced to the source rather than guessed:

- **Every map icon a host uploads already goes to Supabase Storage** (`uploadMicIcon` → the public
  `headshots` bucket), and Supabase sends `access-control-allow-origin: *`. Checked live. Those were never
  broken.
- **The ones that were broken are ours.** `cover_image_url` and the show fliers point at
  `comediq.us/images/...`, which is this repo's own `public/images/`, served by Vercel. `curl -I` on
  `https://comediq.us/images/sinners-anonymous-flier.jpg` came back 200 with **no** CORS header at all.

  Worth being precise about *who* it broke, because the site answers on **two** domains: a visitor on
  `comediq.us` was always fine, because the image is then same-origin and the canvas never gets tainted.
  A visitor on **`comediq.com`** loading a `comediq.us` flier was the broken case, and that is the one
  the header fixes. It is also why this went unnoticed: it depends which domain you opened.

So this was the "our own host config" branch of the brief, and the fix is six lines of `vercel.json`:
`Access-Control-Allow-Origin: *` and `Cross-Origin-Resource-Policy: cross-origin` on `/images/`,
`/lovable-uploads/`, `/brand/`, `/map-pins/` and `/landing/`. **No Supabase Storage copy, no
`map_icon_storage_url` column, no migration** — there was nothing to copy, because the host-uploaded
logos were already in Storage and the rest are files we serve ourselves.

The images are loaded with `crossOrigin="anonymous"`, which `venueBubbleImages.ts` already did.

**Still a fallback, by design:** a logo on a host's *own* domain that does not send the header still draws
as initials. That is their server, not ours.

### The audience map is small, and the reason is permissions

Four show bubbles this week, not 178. That is not a bug in the filter. The SELECT policy on
`audience_shows` is `verified AND coalesce(status,'active')='active' AND coalesce(is_active,true) AND
(source IS NULL OR the source is an approved venue_source)`, and it is that last clause that does the
work. Counted live as an anonymous visitor on 2026-12-04: **28 shows readable in total, 10 upcoming, 4
inside the eight-day window**. The other 476 rows are scraped from venues that have not approved us in
`venue_sources`, and nobody outside an admin can see them.

Worth knowing because it is the ceiling on the audience map: **the map gets better when `venue_sources`
grows, not when the code changes.**

### "It's free."

`micDescription` in `src/lib/seoShared.js` wrote "It costs Free." for the 102 listings whose cost column
says Free. A cost starting with "free" now reads **"It's free"**, keeping whatever the host wrote after
it, so "Free (1 drink minimum)" becomes "It's free (1 drink minimum)." The FAQ answer uses the same
helper. Everything else is still priced: "It costs $5 cash."

**Not fixed, and worth a look:** 37 listings have a cost of just "Paid", so they still read "It costs
Paid." That is a data problem — no amount is recorded — and changing the copy would be guessing at a
price.

### Checked

- Screenshots at 390px, zoom 11, 13 and 16, for the **audience** and **comedian Tonight** views, in
  `docs/design/map-bubbles-v2/`. Each one centred on that view's own densest cluster so zoom 16 is not an
  empty street.
- The layer was asked, not eyeballed, at every zoom: `icon-size=1`, `icon-allow-overlap=true`,
  `icon-ignore-placement=true`, with the featured 56px image present and the shows drawing as rounded
  squares on the audience map.
- **Panning with All mics on holds 60fps.** 180 venues in the source, 56 bubbles on screen at zoom 12,
  181 frames over a 3,012ms pan across the city.
- `tsc -b` and `npm run build` both clean.

`?mapRole=` and `?featuredMic=` on `/v3/map` draw someone else's map, and add a featured bubble, without
signing in as them or writing a `mic_map_promotions` row that would hand out a paid spot for free. Both
are `import.meta.env.DEV` only and compile out of the production bundle, like the `__cqMap` handle the
map already exposed.

## Session: "Check-in closed" looked like "signup is closed"

A host (Crash Landing Comedy, Red Eye, Mondays) asked when signup opens, because the mic page said
"Check-in closed". Signup was already open: the weekly sheet is made the day after the last mic, so
Monday's sheet opens Tuesday, and it already had 8 people on it.

The real problem: the public mic page (`src/pages/MicDetailPage.tsx`) had no Sign up button. The only
button was the day-of "Went up" check-in, which says "Check-in closed" until 30 minutes before the
mic. Like a restaurant door with only a sign saying "kitchen closed": people assume you can't book.

Fix: a "Sign up" button first in the button row, only for mics that take signups on Comediq
(`takesSignupsHere`). It goes to `/mic/<venue-slug>/signup`, the same place the mic popup's Sign up
button goes.

### Summary of this session
- Added a Sign up button to the mic page. Checked in a browser: it shows on Crash Landing Comedy
  and lands on its signup sheet.
- No database change. Signup timing was already right (opens about 6 days before each mic).

## Summarize: a bare "Paid" cost reads as a sentence (2026-12-06)

### The last fix left a second half

PR #356 fixed "It costs Free." in `micDescription` (`src/lib/seoShared.js`) and wrote down what it did
not fix: 37 listings whose cost column says only **"Paid"**, which rendered as **"It costs Paid."** The
note said changing the copy would mean guessing at a price. It does not have to — the listing says the
room charges and nothing more, and so can the sentence.

### What changed

A cost of exactly `Paid` (any casing) now reads **"It's a paid mic"**:

| Cost column | Before | Now |
| --- | --- | --- |
| `Paid` | It costs Paid. | **It's a paid mic.** |
| `Free` | It's free. | It's free. |
| `Free (1 drink minimum)` | It's free (1 drink minimum). | It's free (1 drink minimum). |
| `$5` | It costs $5. | It costs $5. |

No price is invented. The combined sentence still joins properly: "It's a paid mic and each comic gets 5
minutes."

The change is in the shared `costClause` helper, so the **FAQ answer moves with it**: "How much does the
mic cost?" now answers "It's a paid mic." on those 37 listings instead of "It costs Paid." That is the
same copy on both surfaces, which is the point of the helper.

### Scope, deliberately narrow

Only the bare word matches (`/^paid$/i`). A cost like `Paid ($5)` would still read "It costs Paid ($5)",
which is awkward — but no listing is written that way. Checked against the live `open_mics_display`
table: every row whose cost mentions "paid" is the single word `Paid`, 37 of them. If a host ever enters
an amount beside the word, it is a data cleanup, not a copy rule.

### Checked

- `micDescription` run over `Paid`, `paid`, `Free`, `Free (1 drink minimum)`, `$5` and `Paid ($5)`: each
  reads as the table above.
- The live cost column queried read-only for every value containing "paid" — one distinct value, `Paid`.

## Summarize: we know who hosts every mic, and how to reach 146 of them (2026-12-07)

### The gap, in numbers

Before tonight there was no host contact information anywhere in the project.
Not sparse — absent. What there was instead: two free-text columns in the mic
sheet that people had typed names and Instagram handles into over several years.

| Before | |
| --- | --- |
| Active NYC mics | 341 |
| Mics with no host name typed anywhere | 95 |
| Mics with no Instagram handle anywhere | 33 |
| Phone numbers stored | **0** |
| Email addresses stored | **0** |
| `mic_host_contacts`, `mic_confirmation_texts` from the old plan | never created |

### Why the old plan never ran

`supabase/migrations/20261021130000_host_confirmation_texts.sql` has been sitting
in the repo since October describing two tables, two functions and a daily job.
None of it exists in the database, and it **cannot be applied**: it declares
`mic_id uuid references open_mics_historical(unique_identifier)`, and that
column is `text`. The migration fails on the first statement. The plan doc
confidently described machinery that was never there — including a
`host_phone` column on `open_mics_historical`, which also does not exist.

Everything new uses `text` mic ids. The old file is left alone, because
migrations here are add-only.

### After the backfill

A view, `mic_host_parse_v1`, reads hosts out of the free text; a function,
`backfill_mic_host_people()`, inserts what it finds and never updates, so a
corrected name is never overwritten by the text it came from.

| After | |
| --- | --- |
| Hosts in the directory | **146** |
| Mic-to-host links | **316** |
| Active NYC mics with a host | **308** of 341 |
| Mics with no host at all | **33** |
| Hosts with a name | 57 |
| Emails recovered from free text | 4 |
| Phone numbers | still 0 — that is what the DMs are for |

Four emails is not many, but they were already sitting in
`sign_up_instructions` and nobody had ever pulled them out, so they were free.

The parse earns its keep on the edges:

- **Emails are blanked before handles are hunted.** Otherwise
  `comedymics@gmail.com` becomes the handle `gmail.com`, and that mic looks
  contactable when it is not.
- **`instagram.com/name` counts as a handle.** "Comedia Times Square" stores
  only the URL; an `@` search misses it. That mic now links to @grislypear.
- The two corrections cancel out, which is why "33 mics with no handle" is true
  both before and after — but it is **not the same 33**. Comedia Times Square
  left the list and ComedyMicsGmail The Stand joined it.
- **Co-hosts are kept.** "@fallonboles and @vassileiakazee" is two hosts, which
  is why 146 hosts cover 308 mics with 316 links rather than 308.

### A handle is not always a person

This is the one thing to know before DMing anybody. Grouping by handle is right
for outreach — the handle is what we can DM — but it merges people:
**@westsidecomedyclub has eight different host names typed across its ten
mics**, and @rodneysopenmics has three mics run by three different people. The
admin report prints the variants next to the host and labels it "likely a room
account", so nobody opens a DM with "Hey Rory" to a club's front desk.

### The 17 hosts to DM first

They cover **175 of the 308 linked mics** between them — 57% of the listing from
17 conversations.

| Host | Instagram | Mics |
| --- | --- | --- |
| (no name) | @laughingbuddhacomedy | 35 |
| Dee Major | @micdupnyc | 28 |
| (no name) | @grislypear | 18 |
| Jonesy | @thefearcitycomedyclub | 12 |
| (no name) | @comedybydrew | 11 |
| (no name) | @bkmade_openmics | 10 |
| QED Staff | @qedastoria | 10 |
| 8 different names | @westsidecomedyclub | 10 |
| Jad/Brooks/Kyle | @bushwickcomedyclub | 6 |
| Sonja Savanovic | @sonja_savanovic | 6 |
| (no name) | @the_secret_mics | 6 |
| Tiny Host | @thetinycupboard | 6 |
| Jake Lemonade | @greenpointcomedyclub | 4 |
| Audrey Mora | @industryroom | 4 |
| (no name) | @comedymobnyc | 3 |
| (no name) | @flophouseopenmic | 3 |
| Corey Cooley | @rodneysopenmics | 3 |

### /admin/host-data

The stats row, then every host sorted by how many mics they run, then the 33
mics with nobody to ask. "Copy DM" writes the message with that host's own mic
names and their own secret link. CSV export covers both tables.

### /host/confirm/:token

No sign-in. The token in the URL is the whole key, and the page never learns the
row id. Laid out as an inverse pyramid — the name is the biggest field on the
page, because 89 of the 146 hosts have no name at all — down to the small
consent tick. The host can also answer yes/no per mic.

**A "no" is logged and nothing else.** It writes a `host_said_no` row and never
touches `open_mics_historical`. A host tapping the wrong row must not empty the
listing; Adam reviews them.

### Weekly, not daily

The old design texted the host of each mic the day before it ran. Now one text
per host on Sunday at noon New York, listing every mic of theirs that runs that
week. Per-mic was the wrong unit: phone numbers belong to people, and
@laughingbuddhacomedy would have had 35 contact rows holding the same number and
been texted most days of the week.

The list uses the **strict** occurrence predicate (`micKnownToRunOn`), so a
bi-weekly mic with no anchor date is left out rather than claimed. The map uses
the lenient twin, because hiding a mic is the worse mistake there and claiming
one is the worse mistake here.

**The 35-mic text** would be nine SMS segments. The body is capped at about two
and the rest becomes "+12 more".

**"Reply STOP to stop." was added to the agreed copy**, as a named constant. A
recurring automated text needs a visible way out; that is a rule, not a nicety.

### Cost, measured rather than guessed

The fixed part of the message is 95 characters, leaving 65 for the mic list
inside one segment. Running every host's real list through that: **128 of 146
fit in one segment, 18 need two** — 1.12 average, 164 segments a week.

At 140 hosts that is about **$13.60 a month**, and the fixed fees (number,
campaign) are a third of it, so doubling the host count barely moves the total.
Full arithmetic is in the plan doc. The two per-message rates still need
checking against Twilio's own page before anyone commits — they are an estimate,
not a quote.

### Still off

**LIVE is still off and no text has ever been sent.** Today zero hosts have a
phone number, so a live run would send nothing anyway. The reply webhook is not
built, so a YES would go nowhere. Both are in the plan doc's "Not built yet".

### Checked

- **Everything was proved on the live engine in a transaction that rolled back**,
  per the add-only rule: 10 checks over token scoping, phone normalisation to
  E.164, consent and opt-out, a host claiming someone else's handle, and that a
  "no" logs exactly one row and leaves `active` alone. Verified afterwards that
  no test rows survived.
- **The three tables return `[]` to the publishable key.** Checked with curl, not
  assumed: no phone, email or token leaks to anon.
- **The parse view did not**, and now does not. It was readable with the anon key.
  Everything in it is already public in `mics.json`, but it turns host emails
  buried in free text into a clean `email` column one request away, so a second
  migration revokes it from `anon` and `authenticated`. The backfill function is
  security definer and kept working — re-run after the revoke, returned `(0,0)`.
- **The host form works end-to-end as anon.** `host_confirm_load` with a real
  token returns Corey Cooley and his three Rodney's mics; with a junk token it
  returns nothing.
- `backfill_mic_host_people()` is idempotent: the second run added 0 and 0.
- **21 checks in `scripts/test-host-weekly-texts.ts`** against a fake database —
  the Sunday-to-Saturday window, the bi-weekly off week, the unreadable
  schedule, the already-texted skip, the inactive mic, co-hosts texted
  separately, the 35-mic truncation, and that a dry run never writes a log row
  and never reaches Twilio.
- `tsc -b` and `vite build` both clean. `mic_hosts`, the claims table, still has
  its 50 rows and was not touched.

**One thing not checked:** `npx eslint` cannot run on TypeScript files in this
repo at all — it dies loading `@typescript-eslint/no-unused-expressions`
("Cannot read properties of undefined"). That is pre-existing and reproduces on
untouched files; it was left alone.

**One change still to make by hand:** the GitHub workflow
`.github/workflows/host_confirmation_texts.yaml` still says daily
(`cron: "0 16 * * *"`) and needs to become `"0 17 * * 0"`. The push was refused
— GitHub does not let an OAuth app without the `workflow` scope touch
`.github/workflows/` — so the two-line diff is written out in the plan doc
instead. It is harmless until go-live (a scheduled run is a dry run unless
`HOST_TEXTS_LIVE` is true, and there are no phone numbers to text yet), but it
has to be fixed before the first real send or hosts get a text a day.

## Summarize: the Malev & Friends ticket (2026-12-08)

### What you get now

Reserve a spot at comediq.com/MalevAndFriends and you get the ticket from
`docs/design/malev-friends-ticket/Ticket.dc.html`, filled in with your name,
the real date and times, the show number and a ticket number. Three buttons
under it: **Add to calendar**, **Save ticket**, **Share to your story**. A link
that reopens it any time, and it shows up under **My tickets** on your profile.

Screenshots of the real thing are committed next to the design:
`shot-phone-390.png` and `shot-desktop-1280.png`.

### Most of this already existed

Worth saying plainly, because the ask read like a greenfield build. The 2026-12-04
session already shipped the reserve flow, a ticket on screen, `/t/<code>`, the
profile list, per-show ticket numbers and an .ics. This session **replaced the
look, fixed what was wrong underneath and added what was missing**, rather than
starting again. `MalevTicket.tsx`, the old design with the QR, is untouched and
still in the repo.

### The ticket itself

`<ShowTicket />`, new, beside the old one.

The board is 1080x440. The landscape version **is** that board, drawn at its
natural size and scaled by a single CSS transform to fit whatever container it
is in. So it is faithful at every width, and the PNG export is the same
component at scale 1 with nothing to drift. Under 640px it switches to a
**stacked** layout, which is a different arrangement rather than a shrunken one:
body on top, a dashed tear line with a notch bitten out of each side, stub
underneath.

Everything from the board is there: royal body, deep stub, the rotated
dark-map grid, the sky spotlight, Archivo 800 at 112% stretch, the tilted cream
"Show #N" sticker with "Every Saturday" under it, and the real Q logo in a cream
circle with a sky glow on the stub.

**Two deliberate changes to the board.** The design has no guest name on it, and
a ticket needs one, so the name sits on the stub under "Malev & Friends", which
is where a real ticket carries it. It went there rather than in the body
because measuring the body first showed the name would have pushed it to about
459px inside a 440px frame and been clipped. The stub had 90px of room spare.

**The QR is gone from the visible ticket**, because the new design has the logo
in that spot instead. Claiming by QR still works: `claim_ticket` is untouched,
and `/t/<code>` is now a better route to the same thing.

### Nothing is hardcoded

Every value is read from the `audience_shows` row: date, doors, show time,
venue, address. Which matters more than it sounds, because **2026-12-12 starts
at 21:30 and every other Saturday starts at 21:00**. A hardcoded 9pm would be
wrong on the very next show.

**The next show now skips cancelled dates.** The old query had no filter on
`is_active` or `status`, so a skipped Saturday would have been advertised as the
next night. 2026-10-24 and 2026-10-31 are both stored as skipped. It also picked
up the recurring parent row, which shares a date with the first instance. Both
are fixed in `next_malev_show()`.

### The show number

Two add-only columns, `audience_shows.show_number_base` and
`show_number_base_date`, and `malev_show_number()` counts whole weeks from the
base. Set the base **once on the recurring parent row** and every instance
inherits it; setting it on one instance overrides the parent for that night.

A cancelled night still uses up its number, so the fifteenth Saturday is show
#15 whether or not #14 happened.

**Until you set the base it falls back to the old `show_number()`**, which is
why the screenshots say "Show #15": that is the old count of rows, not the real
number. Set `show_number_base` and `show_number_base_date` on
`15a72b89-3ea6-4ad3-ab4e-922782c35f14` and it corrects itself everywhere.

### The three buttons

- **Add to calendar** downloads an .ics with a `VALARM` set to `TRIGGER:-PT2H`,
  the venue address in `LOCATION` and the ticket link in the description. A
  separate "Or add it to Google Calendar" link does the same in Google, with the
  times converted to UTC using the real New York offset worked out from the date
  rather than assumed, because this show runs all year.
- **Save ticket** writes a 1080x440 PNG.
- **Share to your story** writes a **1080x1920** PNG with "I'm going." above the
  ticket and comediq.com/MalevAndFriends under it. On a phone it opens the share
  sheet so it can go straight into a story; elsewhere it downloads.

Both PNGs are drawn from the same component, rendered off-screen at natural
size. `html-to-image` is the only new dependency and is free. Nothing leaves the
browser: there is no image service, the canvas is drawn locally.

### /t/<key> and a number that means something

`ticket_no` was sequential **per show**, so ticket 7 exists for every night and
is not a usable link. A new add-only `ticket_serial` column is sequential
site-wide, and that is what gets printed.

**A ticket number is not a secret.** Numbers run 1, 2, 3 and the ticket has a
guest's name on it, so `/t/7` from a stranger would let anyone walk the list and
read every name. So:

- `/t/<code>`, the 8 character code, opens the ticket for **anybody holding it**,
  with no sign-in. That is the link printed on the ticket and sent in email.
- `/t/<number>` resolves **only for the account the ticket belongs to**.

That is a deliberate departure from "a permanent ticket link /t/<ticket_no>".
The number is what is printed, the link works permanently, and nobody can
enumerate the guest list.

`/t/` also no longer demands a sign-in before showing anything, which it used
to. Signing in is offered underneath, to keep it under My tickets.

### Cancelling

"Can't make it?" on the ticket, and a one tap `?cancel=1` link in the reminder
email. It sets `cancelled_at` and **never deletes the row**, so at the door a
cancellation and a no-show still look different. Nothing numeric is decremented:
`rsvp_count` was never maintained by the reserve flow in the first place, so
every count filters on `cancelled_at` instead, including the heads total on the
admin page.

### The door

`/admin/reservations` **opens on the next show** rather than every night ever,
and has three new columns: ticket number, status (reserved, cancelled, checked
in) and a **Check in** button with an Undo. Check-in is admins only and the
function checks again server side.

### Reminders: built, not sending

Two emails per guest: the morning of, and two hours before, both with the ticket
link, the address, a map link and the one tap cancel. The function works out
what is due itself and runs **hourly**, so a 21:30 night and a 21:00 night both
get their two hour reminder without separate schedules. It only looks at
reminders that have not gone out, and marks one sent **only after** the provider
accepts it, so an outage retries instead of silently skipping somebody.

**Nothing will send until two things are done, and neither is code.**

1. `RESEND_API_KEY` has to be set. Comediq already has an email sender, Resend,
   used by `motd-notify`, so there is no new service and nothing new to pay for.
   But **no email has ever actually been sent from this project**: every
   `mic_of_the_day_entries.notified_at` is null, so the key has almost certainly
   never been set.
2. The hourly job has to be scheduled. `pg_cron` is already installed, so this
   needs no GitHub workflow. The `cron.schedule` snippet is in
   `docs/design/malev-friends-ticket/REMINDERS.md`. It is not in a migration
   because it contains a service role key and migrations are in git.

**Cost: nothing.** About 258 emails a month at 30 guests a show, against
Resend's free 3,000. No SMS, which would cost per message and need carrier
registration; every reservation already has an email address and almost none has
a phone number.

Until the key is set, calling the function reports what it **would** have sent
with the addresses masked, so the schedule can be proved before any mail goes
out.

### Checked

Run in a real browser at **390px** and at 1280px, against the live database:

- Reserve, ticket appears filled in, stub sits **under** the body on a phone and
  **beside** it on desktop, no sideways scroll at 390px.
- The .ics really contains `BEGIN:VALARM`, `TRIGGER:-PT2H`, `America/New_York`
  and `Brooklyn Art Haus`.
- The Google Calendar link carries a real `dates=` range.
- **Save ticket** produces a PNG over 20KB, so it is a drawn ticket and not a
  blank canvas.
- **The story PNG is measured from its own header: exactly 1080 by 1920.**
- Reopen `/t/<code>`: same name, same ticket number.
- Cancel, and it stays cancelled when reopened.

Three test reservations are left in the database, named `E2E TEST ...` with
`e2e@example.com`, per the add-only rule. **All of them are cancelled**, so none
holds a seat.

The database work was proved separately on the live engine inside a transaction
that rolled back: the show number from a base, a cancelled night keeping its
number, an instance override, the ticket key lookup by code and by number, a
number refused while signed out, cancel being idempotent, the row surviving, the
show untouched, and check-in refused for a non-admin. The reminder logic was
proved the same way: both kinds due, marking one leaving the other, and
cancelling removing both.

`tsc -b` and `vite build` clean.

### Two things that were already broken here

Neither was caused by this work and neither was touched.

- **`npx playwright test` cannot start.** `playwright.config.ts` imports
  `lovable-agent-playwright-config`, which is not installed and is a 0.0.0
  placeholder on npm. It fails the same way on the pre-existing leaderboard
  spec. A `playwright.local.config.ts` was added beside it so the tests above
  could actually run. It also pins an installed headless shell, because the
  revision Playwright wants will not download here.
- **`npx eslint` cannot lint TypeScript**, dying on
  `@typescript-eslint/no-unused-expressions`. Pre-existing, reproduces on
  untouched files.

## Session: the Gnihton Thursday mic is closed for good (2026-12-14)

The venue cancelled it permanently. A new 1-minute mic elsewhere will be its own
listing, not this row.

**The database was already done** before this session: `open_mics_historical`
(`21c4c8b9-8cc2-42d6-8a60-2534c75dfdaf`) was already `active = false`,
`signup_enabled = false`, and every `mic_signup_events` row for it, including
Thu 2026-12-17, was already `is_active = false`. Nothing needed writing there.

Two things were not done, and both would have bitten later:

- **`public/mics.json` still listed it**, under its old name "6 Gnihton Gdrink".
  That file is the static fallback the site falls back to, so the mic was still
  reachable there. Regenerated with `node scripts/export-mics.mjs`, which
  filters on `active = true`; it is gone from `mics.json` and `venues.json`.
- **`scripts/ingest/open_mic_updates.json` would have switched sign-ups back
  on.** The applier re-asserts the whole file on every push to main, and this
  mic's entry set `signup_enabled: true` and `slots_enabled: true`. The entry is
  kept, not deleted, and now sets `active`, `signup_enabled` and `slots_enabled`
  to false, so the file agrees with the database instead of fighting it.

**Mic of the Day needed no change.** `mic_of_the_day_standing` still has this mic
on day_of_week 4, and that row was left alone, because `motd_resolve` guards the
standing pick with `motd_mic_is_out`, which already excludes any mic that is not
`active`. Checked: Thursdays 12/17, 12/24, 12/31 and 1/7 all resolve to
`mic_id: null, state: "open"`. The separate `motd_weekly_defaults` table (read by
`resolve_motd_for`) never pointed at this mic.

Nobody had signed up for 12/17, so there was nobody to tell.

One loose end left deliberately: `slots_enabled` is still `true` in the database.
It does nothing while the mic is inactive with sign-ups off, and the ingest file
will set it false the next time the applier runs.

## Summarize: Game Day and Game Night maps (2026-12-14)

- The main map (`OpenMicsMapRefactored`, so /perform, /v3/map and the desktop
  split) and /shows/map now draw two game-style looks from
  `src/utils/gameMapStyle.ts`, built in code over Mapbox Streets v8 tiles: no
  Studio style, no new paid service, no extra API calls. Designs and mockup are
  in `docs/design/map-styles/`. The old streets-v12 / dark-v11 looks stay behind
  `USE_GAME_MAP`.
- Comedians get Game Night; audience, producers and signed-out visitors get Game
  Day. Profile has a "Map look: Auto / Day / Night" card, saved to the add-only
  column `profiles.map_theme` (default 'auto'). This replaces following the
  system's light or dark setting on the map only.
- Dev only: `?mapTheme=day|night` and `?mapRole=comedian` pick a look without
  signing in.
- Cost guard: on /perform the map is created the first time Map is shown and
  kept alive (hidden) when switching back to List.
- Restrict the public Mapbox token by URL in the Mapbox console to comediq.com,
  www.comediq.com and the Lovable preview domains (see `MapInitializer.ts`).
- **Mapbox free tiers:** 25,000 mobile MAU and 50,000 web map loads a month.
  Check console.mapbox.com/account/statistics monthly.
- Markers sized to the marker spec: 36px circles, 42px for a Comediq-run room
  (the real logo when the venue has one), shows as rounded squares, all the
  same size on screen at every zoom. Featured is the sky ring, not a bigger
  bubble. 36px is under a 44px tap target, so the hit area is held at 44px
  separately (`HITBOX_PX` in `src/components/map/venueBubbleImages.ts`).
- The public token's URL restriction and the free tiers are also written down
  in `MAPBOX_SETUP.md`, next to the setup steps, so whoever sets the token up
  next sees them.
- Screenshots at zoom 12, 14, 16, mobile width: `docs/design/map-styles/screenshots/`.
  `site-openmics-map-mobile.png` is the running site at 390px wide, signed out,
  showing Game Day with the venue bubbles over it.

## 2026-12-14: The Cancelled page (comediq.com/cancelled)

**What it is:** a notice board. It tells you which mics are skipping, cancelled or changed, so you do not walk to a dark room.

**How it works:**

1. When anyone turns a mic off or changes its day, time, venue, address or price, the database writes a note in `mic_edit_history` (the `log_mic_public_changes` trigger).
2. Skipped nights are already stored in `mic_skips`.
3. The page asks the database one question, `mic_changes()`, and lists the answers: skipping today, skipped in the next 14 days, cancelled in the last 30 days, changed in the last 30 days.
4. If you are signed in, your saved mics come first.

**Limit:** cancellations and changes from before this day were not recorded. Only the Gnihton cancellation was added by hand.

## Summarize

- Built `/cancelled` with a footer link (`src/pages/MicChanges.tsx`, migration `20261214190000_mic_changes.sql`).
- The migration is already applied to Supabase. It only adds things.

## 2026-12-14: The Media page (comediq.com/media)

**What it is:** the Comediq Media website, shown inside comediq.com.

**How it works:** think of a window. `comediq.com/media` is a window that looks
straight at `comediqmedia.com`. There is only one real page, so the two can never
be different.

- **To change the page:** edit the `street-stories-studio` project and click
  Publish in Lovable. Both addresses update. Do not edit it in this project.
- The window is `src/pages/Media.tsx`. `src/App.tsx` shows it with no Comediq
  menu or popups on top.
- **Limit:** Google reads the words from comediqmedia.com, not from
  comediq.com/media. If comediqmedia.com is down, /media is blank.

## Summarize

- Added `comediq.com/media`, a full-screen view of comediqmedia.com.

## Session: hosts can see their own host records (Grisly Pear / Karan)

Karan Mehra (Grisly Pear) wrote in November that he claimed his mics but "can't edit" and his host
dashboard was empty. Findings, checked against the live database on 2026-12-14:

- He is a verified host of all 21 Grisly Pear mics. The "3 of 21" message was from before the
  Nov 26 fix that approves claims on the spot, so his earlier claims were still pending.
- Editing works for him: `host_update_mics` ran for his account in a pretend edit that was rolled back.
- The empty dashboard was a real bug. `mic_hosts` had row level security forced on with **no
  policies**, so the website could not read any host record, so every host looked like a
  non-host (no Manage tab, empty dashboard). The docs already listed this as "found, not fixed".
- **Fix (add-only):** the policy `mic_hosts_select_own` lets a signed-in person read only the
  rows where `user_id` is their own. Tested before and after on the live database in rolled-back
  blocks: Karan reads his 24 rows and none of anyone else's, and a direct insert is still blocked.
  Writes stay closed: the claim functions are still the only way in.
  File: `supabase/migrations/20261214120000_mic_hosts_select_own.sql` (already applied live).
- Still not applied live: `20261210120000_hosted_mic_cannot_be_claimed.sql` (the `hosted_mic_ids()`
  function does not exist in the live database).

## 2026-12-14: The Skip button (anyone can say "this mic is skipping this week")

**What it is:** a new button on every mic card, next to the check and the flag. Mic cancellations used to reach us as Instagram stories and screenshots. Now any signed-in comic can tap Skip.

**How it works:**

1. Tap Skip, confirm in the little popup. The database function `skip_mic_night` adds a skipped date for that mic's next night (today counts). The button turns light red.
2. Everyone else sees the mic as skipping too, because the site, the map and the `/cancelled` page all read the same table, `mic_skips`.
3. It ends one of two ways. **The week passes:** a skip is a dated row and nothing reads a past date, so it just goes away. **Someone hits the check:** the check button runs `reconfirm_mic_night`, which removes skips that a comic tapped.
4. Skips set by a host or an admin are never removed by the check. A new column, `mic_skips.source`, tells them apart (`user_report` or the default `host`).

**Safety:** you must be signed in. One account can add at most 10 skips a day. The tap goes through a database function, so the table itself stays closed to everyone else.

**Limits to know about:**

- It guesses "next night" from the mic's weekday. For a mic that runs every other week, a skip can land on a week it was not running anyway.
- One person can mark a mic skipping, and one check from anyone undoes it. That is on purpose.
- Only the website has the button. The mobile app already hides skipped nights but has no Skip button yet.
- The older discovery cards (`ConfirmReportButtons`) did not get the button, only the main mic cards.

**Also today:** Digiii (Mon 7:30 PM at Crystal Lake) was skipped for 12/14 and 12/28 by hand from its Instagram story.

**Files:** `supabase/migrations/20261214230000_community_mic_skip.sql` (already applied live), `src/hooks/useMicSkipNight.ts`, `src/components/mic/MicActionBar.tsx`, `src/hooks/useMicSkips.ts`.

**Tested:** in a rolled-back block: first tap skips, second tap says already skipped, the check removes the user skip, a host skip survives, signed out is refused. Typecheck clean.

## Summarize

- Added the Skip button and two database functions. Anyone signed in can mark a mic skipping this week; the check or the end of the week undoes it.
- Skipped Digiii for 12/14 and 12/28 from a host story.
- Moved the weekly SESH review to Mondays 11:58 AM, read the Grisly Pear calendars (four fixes found, waiting on a yes), and changed all Flop House Register links to flophousecomedy.com/openmics.

## 2026-12-15: Grisly Pear calendars checked against Comediq

Read both public Google calendars (the club's source of truth) for 12/14 to 12/21 and compared them with the database. Fixed what the calendar clearly says:

- Midtown Tuesday 9:00 PM now ends 10:30 PM, and Tuesday 10:30 PM ends 12:00 AM (were 15 minutes too long).
- Midtown Saturday 4:00 PM now ends 6:00 PM (was 5:30).
- The Spanish mic (Sundays 2:00 PM) now ends 4:00 PM (was 3:30).
- Added two new weekly Village mics, Saturday 4:00 PM and Sunday 4:00 PM (5:30 PM end), created on the calendar on 12/12. Status trial.

Left alone, to ask Karan: Midtown Sunday 4:00 PM, PaulZach Tuesday 5:45 and 7:00 PM, and Midtown Monday 12/14 are on Comediq but not on the calendar for those dates. Only one week was read, so holiday weeks are unchecked. This is a one-time check, not a sync: nothing reads the calendars automatically yet.

## Summarize

- Calendars were compared by hand and four differences applied. No automatic calendar sync exists.

## 2026-12-15: Comic Strip Live Tuesday mic added (from the venue's reply)

Adam emailed Comic Strip Live's booker (dfcomicstriplive@gmail.com) to check the venue's mics. The reply said: the Tuesday mic starts at 6 PM and runs to 7:30, time on stage is 5 to 10 minutes depending on turnout, and the correct email is dfcomicstriplive@gmail.com.

- **Added:** "6 Comic Strip Live Mic", Tuesday 6:00 to 7:30 PM, 5-10 minutes, sign up by email at that address. Status trial.
- **Carried from 2024, not reconfirmed:** cost $14 cash with a drink.
- **Placeholders:** the name (the room never gave one) and no host listed.
- **Thursday email, answered:** Adam confirmed the same email replaces `gladyscomedy@yahoo.com` on the Thursday Gladys Simon mic, so its sign-up text now reads "Sign up by email: dfcomicstriplive@gmail.com". Nothing else on that mic changed.
- **Still waiting on Adam:** the "every other Saturday at 5 PM" mic needs a price, end time, name and which Saturdays before it can be added.
- **Not answered by the reply:** Wednesday, Thursday and Friday questions.

## Summarize

- Added the Comic Strip Live Tuesday mic from the venue's reply. Two follow-ups are open (Thursday email, the every-other-Saturday mic).

## 2026-12-15: Not Booked Mic is now Golden Pen Mic

Comic Strip Live's Friday 6:00 PM mic was "Not Booked Mic". Vinnie Pedi now runs it as Golden Pen Mic. Adam said to fix and merge it on 2026-12-15, so it is applied through the batch file on merge. The migration file was not run.

**What changes:** the name, and the mic's own account (the handle on the card) becomes `@golden_pen_mic`. `@vinnie_pedi` stays as the person running it, so the page shows both ("Hosted by @vinnie_pedi, @golden_pen_mic").

**Sign-ups move too (Adam confirmed):** the sign-up text now says sign-up is posted every Thursday by `@golden_pen_mic` (it said `@wedidnotgetbookedmic`). Same wording otherwise.

**What does not change:**
- The web address. A mic's address comes from a stored `slug`, not from its name, and the database only fills the slug when it is empty. So `/mic/not-booked-mic` keeps working and no redirect is needed.
- Day, time, price, drink and set length.

**One trap, avoided:** the batch file that the website applies on every merge already had an entry for this mic setting `changes_updates` to `@vinnie_pedi`. Leaving it would have quietly put the old handle back the next time any batch merged. That entry is rewritten in place to the new values.

**How to apply:** merging the pull request applies it, because the batch workflow writes to the database on merge. The new file `supabase/migrations/20261215120000_golden_pen_mic_rename.sql` is the same change as one scoped, repeatable update, for anyone who prefers to apply it by hand. It was not run.

**Not changed, worth knowing:** `public/mics.json` is rebuilt by the workflow after the apply, so it was left alone (it is one 1 MB line). The old "Active in August" note on this mic is stale. The mic page's header pill says "Free" even though the cost is $7; that is a display quirk older than this change.

**Tests:** `node --test scripts/ingest/golden_pen_mic.test.mjs` (6 tests; 3 fail before the change, all pass after). Checked in a local copy of the site: `/mic/not-booked-mic` shows Golden Pen Mic with both handles, and the Comic Strip Live venue page lists it.

## Summarize

- Golden Pen Mic rename merged 2026-12-15 (rebased onto main after the Comic Strip Live Tuesday PR). Applied through the batch file; the migration file was not run.
- Gladys Simon Thursday mic: sign-up email moved to dfcomicstriplive@gmail.com (Adam confirmed).

## 2026-12-15: SpeakEasy LaughHard now credits its own account

Zofia's Hideout Monday 7:00 PM mic ("SpeakEasy LaughHard"): the host and the handle shown on the card were both `@freely_jamie`, the host's personal account. Both now read `@SpeakEasyLaughHard`, the mic's own account, so comics reach the mic and not a private personal profile (the DM also showed that account is private). Adam's message said `@jamie_freeland`; the data and the DM both say `@freely_jamie`, so that is what was replaced. The older inactive "Chewsdays Innit" row also lists Jamie Freeland as a host; it was left alone.

## Summarize

- Replaced the host and account handle on SpeakEasy LaughHard with `@SpeakEasyLaughHard`.

## Summarize: the mic graveyard, revival comments, and a tombstone map (2026-12-15)

### What a 5th grader needs to know

**How a mic becomes inactive.** When we message a host and they never write back,
or a venue cancels for good, the mic stops being "active". It is never deleted.
Two new boxes on the mic record remember what happened: `inactive_at` (the day
it went quiet) and `inactive_reason` (a short word like `no_response` or
`cancelled_by_venue`). There is also `inactive_note` for one plain sentence,
like "Venue said it wasn't bringing in money." A helper called
`mark_mic_no_response` does all of this in one go and only an admin can run it.

**How the graveyard page finds it.** The Historical mics page does not keep a
list of dead mics. It asks the database a question and the answer builds the
page. The question is a view called `venue_history_v3`, which is the old
`venue_history_v2` plus the three new boxes. Because the page already decides
"is this venue running?" by looking at whether any of its mics are active, a
mic that goes inactive falls into the graveyard on its own. Nobody types
anything into a list.

**How comments and revival status work.** Signed-in people can post an update on
any venue: a status from a short menu ("Trying to revive it", "Checked in with
the owner or management", "They seem interested in comedy again", "They are not
interested", "General update") and an optional note of up to 500 letters. The
card shows the newest one as a "Revival status" line plus how many updates there
are, and a "Comments" button opens the rest. If anyone says "Trying to revive
it", the card gets a badge so other comics can join them. You can hide your own
comment and report somebody else's; nothing is ever really deleted, it is just
marked hidden. One person can post ten updates an hour, no more.

**What the select style is.** All the dropdowns share one look, in
`src/theme/selectStyle.ts`. The browser's own little arrow used to sit on the
edge of the box and sometimes outside it. Now we turn that arrow off and draw
our own, 12 pixels in from the right edge, and we leave 40 pixels of empty
space on the right so long words like "Running now and past" can never slide
underneath it.

**Why the map is shaped like a tombstone.** The page is the mic graveyard, so
the map is a headstone: straight sides, a flat bottom, and a half circle on
top, with a thick white edge. The curve on top is exactly half as wide as the
map, measured in the browser, because a percentage would make an egg shape
instead of a circle. The zoom buttons sit at the bottom, so the curve never
covers them.

**What happens when you pick a venue.** Click a dot and the map flies to it and
the matching card lights up. Let go of it, by clicking the map, clicking the
same dot again, pressing Escape, hitting "Show all venues", or changing a
filter, and the map zooms back out to show **every** venue in the current
filter. It does not go back to where the camera used to be, it shows everything.
The choice is not saved in the web address, so reloading never puts you back
inside one venue.

**What each marker colour means now.** Dark blue is a Comediq featured mic,
light blue is an active mic, white is an inactive one in the graveyard.

### What changed in the marker colours

The old key said something different, so this is a real change:

| Colour | Used to mean | Now means |
| --- | --- | --- |
| Dark blue | Active | **Comediq featured mics** |
| Light blue | Not confirmed in 30 days | **Active mics** |
| White | No mic here now | **Inactive mics, the graveyard** |

The "Not confirmed in 30 days" bucket is gone from the key, because the key
now has exactly three rows. A running room that has not been confirmed lately
simply reads as active.

### Gnihton, the first graveyard entry

The venue and its mic both already existed and there were no duplicates, so
nothing was created. One scoped update set `inactive_at`, `inactive_reason` to
`cancelled_by_venue`, and the note. The card reads: "Went inactive: Cancelled by
the venue, Dec 2026 · Venue said it wasn't bringing in money."

Two honest notes. Gnihton has **no map position**, so it cannot appear as a
white dot; it is in the list and the search only. And it reads **"Open to a new
mic: Unlikely"**, not Likely, because the existing rule marks a room unlikely
when its mics averaged under two months, and this mic has no listing start date
so its run measures as zero days.

### A bug this found

`venue_history_v3` was first created with `security_invoker = true`, which v1
and v2 do not use. That made its subqueries read the mic table **as the
visitor**, and a visitor cannot see inactive mics, so every graveyard field came
back empty through the website while reading fine in the SQL editor. The view
now matches v1 and v2. Nothing sensitive is exposed: the three fields are the
date and reason the card prints in public anyway.

### Checked

In a real browser at 390px and 1280px: the three dropdown arrows sit fully
inside their boxes with the text clearing them (measured, not eyeballed), the
page does not scroll sideways, the graveyard line is on the page, "Not running"
narrows the list, and a signed-out visitor gets a "Sign in" link instead of the
comment form. The tombstone arch measures exactly half the container width with
a flat bottom and a 9px white border on both sizes, and the key has exactly
three circle swatches in the three colours with real counts.

In the database: an already-inactive mic was marked `no_response` (chosen on
purpose so the test could not hide a live mic) and appeared in the graveyard
view with its reason; one comment of each of the five statuses was added to
Gnihton and the card showed the revival line, the count and the "Someone is
trying to revive this" badge; a note over 500 letters was refused; the eleventh
comment in an hour was refused. The five test comments were then **hidden by
flagging them, not deleted**.

**Not checked:** the map tiles themselves. Mapbox needs a token from an edge
function that does not answer in this sandbox, so the shape, the key and the
controls were checked but no tiles or markers were drawn. Clicking a real
marker, and the fly-to and zoom-back-out, are covered by code and by the DOM
tests only.

## Session: Malev & Friends tickets go through Comediq, not Eventbrite

StoryTime now sends people to Comediq for Malev & Friends tickets (free ticket +1 with the code
`STORYTIME`). The /laugh page still showed "RSVP (Free)" and a "Tix" button that opened Eventbrite.

What changed (live data, three rows of `audience_shows`, matched by id only):
- `allows_rsvp` set to false, so the RSVP (Free) button is gone.
- `external_ticket_url` changed from
  `https://www.eventbrite.com/e/malevfriends-comedy-show-tickets-1976414851023` (written here so it can be
  put back) to `https://comediq.com/MalevAndFriends`, the Comediq booking page that takes the code.
- Rows: the weekly series `15a72b89-3ea6-4ad3-ab4e-922782c35f14`, Dec 19 `d74c8c37-...`, Dec 26 `2dad0330-...`.

Code: the show popup said "View on Eventbrite" for ANY outside link. It now only says that when the link
really is Eventbrite, otherwise "Get Tickets" (`AudienceShowDetailModal.tsx`).

### Summary of this session
- RSVP (Free) removed and Tix now goes to comediq.com/MalevAndFriends for Malev & Friends.
- Show dates made later from the series copy the series row, so they get the new link too (not checked
  in code).

## 2026-12-16: The Girl Show moved to The PIT (Fishbowl)

The host (@the_girlshow) told Adam in a DM that the show moved from the Whiskey Cellar to The PIT, in the Fishbowl room. It is still monthly, but the dates are irregular: **1/8, 2/19 and 3/12, all at 6:30 PM.**

**What changed (all in `scripts/ingest/audience_shows_seed.json`, applied when the PR merges):**
- The show's template now says The PIT (Fishbowl), 123 E 24th St, 6:30 PM, with a new description. New dated rows are created from it for Jan 8, Feb 19 and Mar 12.
- The three old Whiskey Cellar dates still in the future (Jan 3, Feb 7, Mar 7) are cancelled the documented way: removed from `instance_dates` and listed in `cancellations`, which flips each one to cancelled and inactive. Nothing is deleted.

**Things to know:**
- **Weekday mismatch:** the summary said "Thu", but Jan 8, Feb 19 and Mar 12, 2027 are all **Fridays**. The dates came straight from the DM, so the dates were used. The weekday is not stored anywhere for these rows.
- **Price:** the old "Free (donations accepted) + 1 drink minimum" belonged to the Whiskey Cellar, so it was cleared. The new rows show no price until Adam hears what The PIT charges.
- **Address:** 123 E 24th St is from memory of where The PIT is, not from the DM. The map pin is added by the geocoding job.
- **Not updated:** the old template row in the database still says Whiskey Cellar. The seed tool only adds rows, and the Laugh tab only shows dated shows, so it never appears. The earlier shows (Oct 4, Nov 1, Dec 6) keep their Whiskey Cellar details, which is correct for when they happened.

## Summarize

- Moved The Girl Show to The PIT (Fishbowl) with the three new dates and cancelled the three old ones.

## 2026-12-16: Rodney's Friday host change and Ellen Maloney's Wednesday mic on hold

Two Instagram screenshots from Adam:

- **Friday:** a Dec 1 post by @pikodegallo13 and @rodneysopenmics: "Host: Niko De Gallo. Show up, Go up. 1 Drink Min = 5 mins. Every Friday 5pm. Sign Up 4:45pm." The Friday Rodney's mic was "Rodney's Mic w/ Ryan Harroff" at 5:30 PM ($2 and a drink). It is now **"Rodney's Mic w/ Niko De Gallo", 5:00 to 6:30 PM, 1 drink minimum, 5 minute sets, sign up 4:45 PM**.
  - **Assumption:** Niko took over Ryan's slot. Same venue and day, 30 minutes apart, so the row was edited in place. If both really run, Ryan's mic needs to come back as its own row.
  - The end time (6:30) is 90 minutes because the post gives none. The handle on the card is Niko's own `@pikodegallo13`; the sibling Rodney's mics use `@rodneysopenmics`.
- **Wednesday:** a DM from Ellen Maloney (@ellenmaloneyy): the Wednesday 6 PM mic at Rodney's is "currently canceled till further notice". **Deactivated** (not deleted), like the Antidepressant Mic hiatus. To bring it back, rewrite its entry as an edit with `active: true`.
- **Checked, no change:** Monday 9:45 PM with Corey Cooley matches the schedule post.

Also confirmed live today: The Girl Show's three new dates at The PIT (Jan 8, Feb 19, Mar 12) and the three cancelled Whiskey Cellar dates.

## Summarize

- Updated Rodney's Friday mic (new host, 5 PM) and put Ellen Maloney's Wednesday mic on hold.

## 2026-12-18: Greenwich Village Comedy Club checked against Drew's flyer

Adam sent the Dec 15 Drew Tessier Comedy email flyer ("Greenwich Village Comedy Club OPEN MICS, $5 cash") and asked that every active GVCC mic match it. A star on the flyer means "1 hour, 10 comics or less, and you must stay the entire time".

| Day | Flyer | Comediq |
|---|---|---|
| Sunday | 2pm*, 3pm* | matches |
| Monday | 2pm*, 3pm* | **2pm was missing (added)**; 3pm had no starred-rule text (added) |
| Wednesday | 1pm*, 2pm*, 3pm*, 4pm, 5pm | matches (4 and 5 are 90 minutes, no star, as on the flyer) |
| Friday | 2pm*, 3pm*, 4pm* | matches; a typo "you much stay" fixed to "you must" on all three |

**Left alone:**
- The Tuesday 5:15 PM "GVCC Mic" (host Steve Arons) is a different host and is not on Drew's flyer.
- The inactive Friday 1 PM and Sunday 1 PM rows are not on the flyer, which fits.
- Sign-up emails differ only in capital letters (DrewAndPetermic vs DrewAndPeterMic). Email addresses ignore capitals, so they were not touched.
- The flyer says "Follow me @DrewTessierNYC", but the rows credit `@comedybydrew`. Unclear whether that is the same person's mic account, so nothing was changed.
- The new Monday 2 PM mic has status trial and a 5 minute set length copied from its sibling mics (the flyer gives none).

## Summarize

- Matched the Greenwich Village Comedy Club mics to Drew's flyer: added Monday 2 PM, added a rules line to Monday 3 PM, fixed a typo on three Friday mics.

## 2026-12-18: GVCC Tuesday 5:15 PM mic confirmed

Adam asked to check all Greenwich Village Comedy Club mics. Drew's 12 mics already matched his Dec 15 flyer (PR #391, merged earlier today). The one mic not on the flyer, the Tuesday 5:15 to 6:30 PM "GVCC Mic" hosted by Steve Arons, was last verified in April. Adam confirmed it is still running, so its verified date is now 12/18/26. Nothing else changed.

Still open: the flyer says @DrewTessierNYC while the rows credit @comedybydrew, and Drew's mics are all named "GVCC Open Mic" without the start time first.

## Summarize

- Tuesday 5:15 PM GVCC Mic (Steve Arons) confirmed running by Adam; verified date set to 12/18/26.

## 2026-12-18: Golden Pen Mic gets its own page address

The Golden Pen rename (Dec 15) kept the old address `/mic/not-booked-mic` on purpose. Adam asked to change it.

- **New address:** `/mic/golden-pen-mic`. The stored `slug` on the mic's row (uid 3cbcd790) changes through the batch file. The name was checked free first; the database refuses two mics with the same slug.
- **Old links keep working:** `vercel.json` now has a `redirects` list, and `/mic/not-booked-mic` goes permanently to the new address. This is the first page redirect on the site. To move another mic's address later, change its slug the same way and add one line to that list.
- **Sitemap:** `public/sitemap.xml` is rebuilt on deploy, so it was not edited by hand.
- **Two hosts, so two redirects.** comediq.com is not served by Vercel: it is Lovable's hosting behind Cloudflare, with its own build, and it ignores `vercel.json`. So the redirect also lives in the app: `OLD_MIC_SLUGS` in `src/lib/seoShared.js` maps the old slug to the new one, and the mic page sends you to the new address on any host. When moving a mic's address, add a line in both places. comediq.com only picks this up once the Lovable build is republished; until then its copy of the data still says not-booked-mic and that address keeps working there.
- **Tests:** `node --test scripts/ingest/golden_pen_mic.test.mjs` (7 tests) now checks the new slug and the redirect.

## Summarize

- Golden Pen Mic moved to /mic/golden-pen-mic; the old /mic/not-booked-mic address redirects there.
- comediq.com runs on Lovable hosting, not Vercel, so the old-address redirect is also in the app (OLD_MIC_SLUGS).

## 2026-12-19: 1 minute spot sign-up on /MalevAndFriends

Adam is ending Malev & Friends at Brooklyn Art Haus on 2026-12-19. For the last 20 minutes of that night, any comedian in the room can do a 1 minute spot, so the page now has a sign-up box for it.

- **What a guest sees:** a blue box at the top of /MalevAndFriends titled "Do a 1 minute spot tonight", with name, Instagram and email fields. Instagram or email is enough.
- **Where it saves:** a new table, `malev_spot_signups`, written only through the `join_malev_spot` function. Same pattern as the free reservations (`show_reservations`). Nobody can read the table from the browser. Adam reads the list in the Supabase dashboard.
- **When it hides:** the night is set by `MALEV_SPOT_NIGHT` in `src/components/MalevSpotSignup.tsx` (2026-12-19). After that New York date the box disappears on its own.
- **Add-only:** the migration only creates a table and a function. Nothing existing was changed.
- **Files:** `supabase/migrations/20261219200000_malev_spot_signups.sql` (the database part), `src/api/malevSpots.ts` (calls the function), `src/components/MalevSpotSignup.tsx` (the box), one line added to `src/pages/MalevAndFriends.tsx`.

**To go live:** run the migration in the Supabase SQL editor first, then merge and click Publish in Lovable.

## Summarize

- Added a 1 minute spot sign-up box to /MalevAndFriends for the 2026-12-19 show (last night). Saves to a new `malev_spot_signups` table through `join_malev_spot`.

## 2026-12-20: Hosts see their mics in Manage, and the claim page fixes

**What was wrong (from Karan at Grisly Pear):**
1. Karan is the verified host of 24 mics, and each mic page said "You manage this mic". But `/manage` was empty.
2. On `/claim-mics` the big button at the bottom was hidden under the site's bottom nav on phones.
3. The "Claim sent" and "Claim your mics" headings were dark text on a dark page.
4. The claim page offered him mics he already hosts.

**Why it happened, like you're 10:** there are two ways to "own" a mic. You either *made* it (the `creator_id` on the mic), or an admin *approved* you as its host (a row in `mic_hosts`). Manage only looked at the first way. Karan got his mics the second way, so Manage saw nothing.

**The fix:**
- `fetchMyMicRows` in `src/api/listings.ts` now also pulls mics where the user has a verified `mic_hosts` row, so they show up in Manage.
- `src/pages/ClaimMics.tsx` hides mics you already host, makes the headings white, and lifts the pinned button above the bottom nav.

**Heads up:** inside Manage, the banner, icon, tags and description editor uses a creator-only database function, so a host who didn't create the mic may get an error there. Editing from the mic page itself works.

## Summarize
- Manage now lists mics you host through `mic_hosts`, not just ones you created.
- Claim page: readable headings, button no longer covered on phones, no re-offering mics you already host.

## Summarize Section: 2026-12-21 (Xmas Eve tickets on /MalevAndFriends)
- comediq.com/MalevAndFriends now shows a white card at the top for the paid Xmas Eve Kosher Chinese Comedy Show (Thu Dec 24, 8:30 PM, St. Marks Comedy Club, $15 online, $20 at the door) with a "Get tickets · $15" button to a Stripe Payment Link.
- The card hides itself the day after the show. To feature the next paid show, change the `SPECIAL_SHOW` fields at the top of `src/pages/MalevAndFriends.tsx`. No database change.

## Summarize Section: 2026-12-21 (Mic routes page)
- New page **comediq.com/routes**: Adam's mic routes, the mics he actually hits in order.
- Two sections: "Go-to routes" (the route he'd do any given weekday, like the Monday four-mic route) and "Recent nights" (real dated nights).
- Each stop shows the time, neighborhood, venue (linked to its Comediq mic page) and the mic's name. Each go-to route has an "Open the route in Google Maps" button with every stop in order.
- The routes live in `src/data/micRoutes.ts`. Adam texts or voice-notes Claude the night's mics, and Claude adds a block there. No database change.
- First route: Monday, Dec 21: The Stand 5 PM, Zofia's Hideout 7 PM, Rodney's 9:45 PM, KGB Bar 11 PM.
- Added /routes to `scripts/generate-sitemap.mjs`.

### Session: /confirm, where anyone can help confirm mics

**Moved Dec 22 2026: this page is now `/adminconfirm`.**

**What it is.** `/confirm` hands you one open mic host at a time with an Instagram DM already written. You send it from
your own Instagram, tap "I sent it", and later log what the host said. Anyone with a free Comediq account can use it:
interns, comics, producers.

**How it works, like you're ten.** Picture a stack of phone calls to make, with ten kids helping.

1. The page takes the top card and writes your name on it for 20 minutes, so nobody else calls the same person.
2. When you say "sent", that card goes away for everyone for 21 days.
3. When the host answers, you press what they said:
   - **All on** or **Some nights off** confirms their mics for the month (the same confirm a card tap makes).
   - **Some nights off** or **All off for now** adds the nights you tick to `mic_skips`. Only that night is hidden.
   - **Mic is over** changes nothing on the site. It is saved for an admin to check.
   - **Don't message me** means nobody is ever handed that host again.
4. You get 1 point per host who answers, not per mic, so a 35 mic club is still 1 point.

**What helpers cannot see.** Phones, emails and the private `/host/confirm/:token` links. `host_check_board()` never
returns them. Only an admin's thank-you message has the private link; everyone else sends `/claim-mics`.

**Limits.** 50 sends a day per person, so Instagram does not flag them. A night can only be hidden by the person who
messaged that host, only for that host's mics, only in the next three weeks.

**Where things live.**
- `src/pages/confirm/ConfirmHosts.tsx`: the page.
- `src/utils/hostCheckMessages.ts`: the messages and which nights to ask about. Tests sit beside it.
- `src/api/hostChecks.ts`: talks to the database.
- `supabase/migrations/20261222033000_public_host_checks.sql`: the `host_checks` table and the `host_check_*` functions.

**To see mics hosts say are over:** `select * from host_checks where reply = 'over'`.

**One trap.** The bottom nav and the "Vote!" bar hide while you type and pop back when you tap away, which put them over
the button mid-tap and swallowed the first tap. Both are off on `/confirm`, like on mic signup.

### Session: /cancelled goes deeper, and no mic is ever lost

**What it is.** `/cancelled` answers "is that mic still on?" in this order:

1. **Skipping this week.** Still running, off on a date in `mic_skips` in the next 7 days, with the reason. Next week folds away.
2. **Unconfirmed.** Still listed, but we asked the host on `/confirm` 14 or more days ago and nothing has happened since: no
   reply, no confirm, no check-in at the venue. Any one of those takes it off this list by itself. A mic tagged
   `unconfirmed` is here too (see the next section).
3. **Cancelled.** Has a date it ended. Shows where, when, the reason, a public note, likes, and what comics remember.
   "Show older mics" loads the ones that stopped before we tracked dates, or whose host never answered.
4. **Changed in the last 30 days.** New time, price or venue.

**One drawer for every mic, like you're ten.** `open_mics_historical` is one big drawer. A mic that ends gets a sticky note,
it does not get thrown out. Every page looks in the same drawer:

- Perform and Open Mics show rows with `active = true`.
- `/cancelled` shows the skipping, quiet and ended ones.
- `/historical-mics` groups them by venue, and "Past mics here" opens the ended ones.

**Two guards in the database.**
- `keep_mic_on_delete`: a delete on `open_mics_historical` turns into an archive (`inactive_reason = 'removed_from_list'`,
  never shown in public). The admin delete buttons go through this too.
- `stamp_mic_inactive`: when a mic is switched off by any route, `inactive_at` is filled in.

**Old copies are hidden, not deleted.** If an inactive row has the same day and start time as a running mic at the same
venue (or with the same name), the page skips it, so a renamed mic does not look cancelled.

**What comics remember.** `mic_memories` holds what was good, what was bad and why it ended. Signed-in people post, 10 an
hour at most. No name or user id is ever sent to the page. You can hide your own, an admin can hide any, everyone else reports.

**Admin only.** When a host tells a helper on `/confirm` that a mic is over, it waits at the top of `/cancelled` until an
admin taps "Make it official". "Add reason" on any ended mic edits the reason and note.

**A trap.** Admins live in `user_roles`, not `profiles.isadmin`. A check that uses only `is_current_user_admin()` refuses
every admin. Always write `has_role(auth.uid(), 'admin') or is_current_user_admin()`. `cancel_mic`, `mics_reported_over` and
`flag_mic_memory` have that mistake and are unused; use `admin_cancel_mic`, `admin_mics_reported_over` and `flag_memory`.

**Files.** `src/pages/MicChanges.tsx`, `src/components/mic/DeadMic.tsx`, `src/components/venue/VenuePastMics.tsx`,
`src/api/micStatus.ts`, migrations `20261222040456` and `20261222040552`.

### The "Unconfirmed" list on /cancelled

Some mics might not be running, but we are not sure yet. To put one on the
Unconfirmed list, add the word `unconfirmed` to its `tags` in
`open_mics_historical`. Take the word off and it leaves the list. The mic stays
`active`, so it also stays on the main list.

Mics set to `active = false` show under "Cancelled" on the same page, and stay there.

### Session: /confirm gets faster, reads replies, and counts the month

**One tap to send.** "Copy and open Instagram" copies the message, opens the host, checks them off and brings up the next
one. If you did not send it, "Put it back" undoes it (`host_check_undo`). After 50 in a day the page stops you.

**Where the list comes from.** `host_check_board_v2()` reads `open_mics_historical` live, `active = true` and
`city = 'New York'`. Not `mics.json` and not a copy. Switch a mic off and it is gone from the next message.

**It says what we already know.** Nights in `mic_skips` are named in the message instead of asked about.

**One ask at a time.**
1. First DM: is it on, and what is a good number and email.
2. Second DM: if we still have no way to reach them, ask again. If we do, offer free signup on Comediq.

**Reading a reply, like you're ten.** Paste what the host wrote. `src/utils/readHostReply.ts` cuts it into small pieces and
looks for words like "off", "yes", "the 24th" and "except Friday". It fills in the answer, the nights, the phone and the
email. It never saves by itself, because "off the 24th" read wrong would send comics home. No AI, no cost.

**Two kinds of text permission.** `text_consent_at` is the WEEKLY text on the host form. A number given in a DM was promised
ONE text a month, so it sets `monthly_text_ok_at` instead, and the weekly sender never picks it up. The monthly sender does
not exist yet. When it is built, read `monthly_text_ok_at is not null and opted_out_at is null`.

**Helpers can save a number but never see one.** The page only learns yes or no (`has_phone`, `has_email`). A number on file
is never replaced, except by an admin.

**This month.** `host_check_month('2026-12')` counts one month in New York time. An answer counts toward the month its message
was sent. "New shows" means a title and venue never seen before, because the club scrapers add hundreds of repeat dates.
New mics are counted by `submission_date`, which `stamp_mic_added` now fills in for every insert.

**Also fixed.** `/auth` now honours `?redirect=` as well as `?next=`, so `/host/start` and show RSVPs send people back.

**Tests.** `node --experimental-strip-types --test src/utils/hostCheckMessages.test.ts src/utils/readHostReply.test.ts`

### Session: the full list on /confirm

**Back and Forward** walk through every host in one fixed order, sent or not. The same order is used on the **All** tab.
Moving off a host you did not send to lets go of it, so somebody else can take it.

**All** shows every host with a coloured square for this month (New York time). The rules are in `src/utils/hostStanding.ts`:

- Mid blue: sent, no answer yet.
- Light blue: said yes, or the nights they asked to skip are marked off.
- White: off, over, asked us to stop, or wants a change that is not on the listing yet.
- Hollow: not messaged this month.
- Dashed: no contact in 60 days. `/confirm` only began in December 2026, so for older contact we use the last time
  their listing was checked.

**Changes to make.** When a host gives a new time or place, tick "They want a change". It opens `host_checks.change_open_at` and
the host turns white. "The listing is fixed" closes it. It does not edit the listing for you.

**A trap in reading replies.** "All on except Christmas Day, and Monday now starts at 7" once marked Mondays off, because
"off" carried into the next bit. Now "off" carries only onto a bare date. Add a test for every misread reply you find.

### Venues

Every mic points at one venue: `open_mics_historical.venue_slug` matches
`venues.slug`. The venue row holds the address, neighborhood, borough, city,
and now `instagram` (no @), `email`, `phone` and `website`. A blank means we
have not found it yet. Never guess one. The table is public, so only put
business contacts in it.

#### Summary, Dec 22 2026
Added the four contact columns, filled 13 venues from public sources, set host
handles on NYC mics, and added Eastville's Monday 6 PM mic.

### Session: hosts confirm their own mics at /confirm

**The addresses.**
- `comediq.com/confirm/<code>`: a host's private link. No login. This is what we DM.
- `comediq.com/confirm`: the same idea without a code. Find your mic, tap Confirm. No account needed.
- `comediq.com/adminconfirm`: where Adam and helpers send the DMs. It used to live at `/confirm`.

**What a host sees.** Three pages, each made to fit one phone screen with no scrolling.
1. **Is this mic on?** One question, the dates in one line, and two big answers: "Yes, it's on every night" or "No, I'm
   skipping some nights". The dates to tap only show after "No". "Cancelled for good" asks what happened. A host with
   several mics is first asked about all of them at once, then can go one by one.
2. **How do we reach you?** Name, email, phone and the mic's Instagram. "Add a co-host or fix my listing" opens three more
   boxes. All optional.
3. **Run your lineup free.** What signup on Comediq looks like, and a button to claim the mic.

**How it saves.** Every tap on page 1 saves right away, mic by mic. Stop at mic 5 of 12 and the link opens at mic 6 next
time. The DM only counts as answered on `/adminconfirm` once every mic has an answer.

**What a link can not do.** Links get forwarded, so a link never shows a phone or email, never replaces one we already
have, never changes an Instagram, and never takes a mic down. New handles, co-hosts and fixes land in the host's note as a
change to make. A mic that is "over" waits at the top of `/cancelled` until an admin makes it official.

**On the mic card.** Last confirmed now says "by the host" when it was the host, next to the last comic who confirmed.

**The app line.** Put the public TestFlight link in `APP_TEST_LINK` in `HostAnswer.tsx` and "try the app" shows up at the
bottom of every page. It is empty for now, so the line is hidden.

**Files.** `src/pages/confirm/HostAnswer.tsx`, `HostConfirmHome.tsx`, `ConfirmHosts.tsx` (the sender page),
`src/api/hostLink.ts`. Database: `20261222193000_host_answer_link.sql` (table `host_mic_answers`) and
`20261222205000_mic_confirmed_by.sql`, both applied Dec 22 2026.

**Tested.** Live database, inside a transaction that undid itself. Every page in a phone-size browser with pretend data.

### Session: Confirm and Report in words

Swapped the check and flag icons for the words Confirm and Report in the card's
top corners, and added who last confirmed a mic to the details drop down.

### Session: the confirm page, simpler

The first version opened with a grid of "On" boxes, and it was not clear what to do. Now it asks the question first and
only shows the dates to a host who says they are skipping.

### Session: say what you're reporting, and a point for everyone

Reports now take a message. Confirming no longer needs an account. Every signed-in
confirm and report earns 1 Comediq point.

### Session: bigger dates on the confirm page

The dates on "Is this mic on?" are now big and bold, one line per month. They have no boxes, so they do not look like buttons.

## 2026-12-24: /NYE ticket page

**What it is:** comediq.com/NYE (any casing works) shows the New Year's Eve flyer for "Neuburger, Malev & Friends" (12/31/26, Grisly Pear Midtown, 243 W 54th St) and two ticket buttons:
- General admission, $44 ($40 + 10% convenience fee)
- Ticket + meet & greet, $71.50 ($65 + 10% convenience fee)

**How it works, like you're 10:** the page is just a picture and two buttons. Each button opens a Stripe Payment Link, which is a checkout page Stripe hosts for us. Comediq stores nothing. Stripe collects the buyer's name, and you check names at the door.

**Where things live:**
- Page: `src/pages/NYE.tsx`. The show details and both links sit in one `NYE_SHOW` object at the top.
- Flyer: `public/events/nye-2026-poster-v2.jpg`.
- Route: `/NYE` in `src/App.tsx`.

**Which Stripe account:** the links are on the **NiceStrangers** Stripe account (same LLC), because that's the only account the Stripe connector can reach. Comediq's own Stripe key exists only as a Supabase edge function secret. To move the links to Comediq, make two Payment Links in the Comediq dashboard and swap the two `url` values.

## Summarize
- Added /NYE with the flyer and $40 / $65 Stripe ticket links (NiceStrangers account for now).
- 2026-12-24 (later): added a 10% convenience fee to cover Stripe. It's built into each Stripe price, so it goes up with quantity. GA is $44 and meet & greet is $71.50, with new links. The first no-fee links are switched off in Stripe and tell anyone who opens them to go to comediq.com/NYE.

## 2026-12-24: NYE premium perk and a cleaner /NYE page

**What changed:**
- /NYE no longer shows the bottom nav, the "Vote! by hitting like" bar, or the footer links. It's a landing page with one job: sell tickets. The hiding is a `nye` entry in the path checks in `BottomNavigation.tsx`, `MicOfTheMonthBar.tsx` and `SiteFooterWrapper` in `App.tsx`.
- The page and all four Stripe confirmation messages now say every ticket comes with **2 free months of Comediq Audience Premium** (free tickets to independent comedy shows in NYC), and "we'll email you how to turn it on".

**NYE premium perk, read this:** none of it is automatic yet. Comediq has a `subscription_plan` field on profiles (free / premium), but there's no expiry date, and no "claim free tickets to indie shows" feature exists. For now, delivering the perk is manual:
1. Get buyer emails from Stripe (NiceStrangers account, payment links tagged `event: nye-2026-grisly-pear`).
2. Email them. Once they have a Comediq account, an admin sets them to premium.
3. Remember to switch them back after 2 months (nothing does it on its own).
Building real Audience Premium (expiry dates, free ticket claims) is a bigger project for later.
- 2026-12-24 (later still): Adam wants the headline price kept simple. The buttons now say **$40** and **$65**, each with a smaller "+ 10% processing fee" line, and the fee is described as covering Stripe + venue. Checkout still charges $44 / $71.50. The old no-fee $40 / $65 links stay switched on as a fallback.
- The Audience Premium bonus is no longer shown on /NYE. Buyers only see it on Stripe's confirmation screen after they pay (Adam's call, a surprise perk).

## 2026-12-24: NYE tickets moved to Comediq's own Stripe

**Why:** the NiceStrangers checkout showed "NICE strangers" in the corner, which looked sketchy for a Comediq show.

**How it works now, like you're 10:**
1. You tap a ticket button on /NYE.
2. The button goes to a tiny server helper called `nye-checkout` (a Supabase edge function, code in `supabase/functions/nye-checkout/index.ts`).
3. The helper uses Comediq's Stripe key, the same one the Comediq subscription checkout already uses (stored as the `STRIPE_SECRET_KEY` secret, never in the code), to open a Stripe checkout page, and sends you there.
4. You pay $44 (GA) or $71.50 (meet & greet). The checkout asks for "Name for the door list".
5. Stripe sends you back to `/NYE?paid=ga` (or `mg`). The page then shows "You're on the list!" plus the 2 free months of Audience Premium bonus. The bonus never shows before you pay.

**Checked:** both buttons open live checkouts (`cs_live_...`), and the NiceStrangers account says it has no such checkout, so the money goes to the other account: Comediq's.

**Where to find buyers:** Comediq Stripe dashboard, Payments, filtered by metadata `event = nye-2026-grisly-pear`. The door name is in each payment's custom field.

The old NiceStrangers payment links are switched off and point people to comediq.com/NYE.

## 2026-12-24: NYE copy fixes + card saved for the Premium opt-in

- **Oxford comma:** it's "Neuburger, Malev, & Friends" everywhere (page, SEO, flyer alt text, Stripe item names).
- **Fee only at checkout:** the /NYE buttons show just $40 and $65. The $4 / $6.50 processing fee is shown for the first time on the Stripe checkout.
- **Card saved:** `nye-checkout` now makes a Stripe customer and saves the card (`setup_future_usage: off_session`). The success link carries `session_id` back to /NYE. That's groundwork for the coming 1-click "start my free Premium trial" button: it can find the buyer's card without asking for it again.

### Summarize
- PR: Oxford comma, fee hidden until checkout, card saving turned on.
- Still to build: the 1-click Premium opt-in after checkout, charged only once the trial ends.

## 2026-12-24: 1-click Audience Premium trial for NYE buyers

**The trial, like you're 10:**
1. You buy an NYE ticket. Checkout saves your card (see the entry above).
2. Stripe sends you back to `/NYE?paid=ga&session_id=cs_...`.
3. The "You're on the list!" box shows 4 plans:
   - $20: 1 show a month
   - $30: 1 show a month + up to 3 guests
   - $40: unlimited shows
   - $50: unlimited shows + up to 3 guests
4. Under the plans are **Start my 2 free months** and **No thanks**.
5. "Start" calls the `nye-premium-optin` edge function. It checks that the checkout really was paid for this show, then starts a Stripe subscription on the same card. That costs $0 today, has a 60 day trial, and bills the plan price monthly after that. Tapping twice won't make two trials.
6. "No thanks" just hides the offer on that phone (saved in localStorage). Nothing happens in Stripe.

**Files:** `supabase/functions/nye-premium-optin/index.ts`, `src/components/NyePremiumOptIn.tsx`, and a one-line hookup in `src/pages/NYE.tsx`.

**Stripe products:** the 4 monthly prices are made the first time someone picks each plan. Find them by lookup key `audience_premium_p20_monthly` (and p30, p40, p50).

**Payouts:** checked that Comediq's Stripe pays out weekly (Mondays) to the Chase business account.

**Not automatic yet:**
- These 4 plans don't exist inside the app yet, and `stripe-webhook` ignores them on purpose. A trial subscription does not flip anyone's account to premium. Find trial people in Stripe (Subscriptions, metadata `source = nye-2026-grisly-pear`) and give access by hand.
- Cancelling: buyers contact Comediq, and you cancel the subscription in Stripe.
- Turn on Stripe's "email customers before a trial ends" setting in the dashboard so nobody is surprised on day 61.

### Summarize
- Shipped a 1-click 2-month Premium trial after NYE checkout, with 4 plans ($20 to $50). It bills only after the trial.
- Confirmed Stripe payouts go to Chase.
- Manual for now: giving in-app access and cancelling.

## 2026-12-24: NYE paid box: venue list, phone map, credits copy, app beta

After paying, the "You're on the list!" box now also shows:
- **Venue list:**
  - St. Marks Comedy Club, Brooklyn Art Haus, Greenwich Village Comedy Club, Fear City Comedy Club, Broadway Comedy Club
  - The Grisly Pear, Rodney's, Comic Strip Live, West Side Comedy Club, The Stand
  - "...and dozens more independently produced comedy shows each month."
- **A phone-shaped map** (`src/components/NyeVenueMap.tsx`) with a sky-blue bubble per venue.
  - It uses the site's existing Mapbox token and the dark map style.
  - Coordinates come from Comediq's own `open_mics_historical` rows.
  - It only loads after purchase, so the regular /NYE page stays light.
- **How it works copy:** "Each month's show options go out at the start of the month. Use your Comediq credits online to choose which shows, at which venues, you'll go to that month."
- **Get the Comediq app:** a beta tester blurb. The TestFlight button appears once `APP_TEST_LINK` in `src/pages/NYE.tsx` is filled in. It's empty for now because no public TestFlight link exists in the repo yet.

None of this shows on /NYE before purchase.

### Summarize
- Added venues, map, credits explainer and app beta section to the post-purchase box.
- Waiting on: the public TestFlight link to switch on the beta button.

## 2026-12-25: comediq.com/NYE link preview shows the show poster

**Problem:** texting comediq.com/NYE showed the generic Comediq logo card, because iMessage reads the page's raw HTML and never runs the app.

**Fix, like you're 10:** at build time, `scripts/prerender-head.mjs` already writes a separate HTML file per page with its own preview tags. Now it also writes `/NYE` and `/nye`.
- Their preview image is the show poster, `public/events/nye-2026-poster-v2.jpg` (1080x1350).
- Their title is "Neuburger, Malev, & Friends: Times Square NYE Comedy".
- Every other page still shows the logo. `headFor` takes an optional `image` now, and the default is the logo.
- The page's own `<SEO>` uses the poster too, so it matches once the app loads.

**Heads up:** comediq.com is Lovable hosting. It picks this up only after the Lovable build is republished. iMessage also caches previews, so a link already sent in a thread may keep the old card. A fresh send (or a new thread) shows the poster.

### Summarize
- comediq.com/NYE (and /nye) previews now show the poster. The rest of the site is unchanged.

## 2026-12-25: NYE ticket confirmation emails

**Problem:** buyers paid but got no email (a buyer messaged on Instagram).

**Fix, like you're 10:** a helper called `nye-confirm-emails` (`supabase/functions/nye-confirm-emails/index.ts`) runs every 5 minutes. A pg_cron job, also named `nye-confirm-emails`, calls it. Each run it:
1. Looks at every paid NYE checkout on Comediq's Stripe.
2. Skips anyone already emailed. The payment carries a `confirm_email_sent` note in Stripe.
3. Tries to send the branded "You're on the list!" email (poster, date, venue, door name, tickets, Premium link) through Resend.
4. If Resend fails, it tells Stripe to email its own receipt instead (`receipt_email`). That receipt comes from Stripe's address with "Comediq LLC" as the name.

**Status 12/25:**
- All 4 buyers so far got the Stripe receipt fallback.
- Resend answered 401, meaning the `RESEND_API_KEY` secret on Supabase is missing or expired. Fix that, and set `MALEV_FROM_EMAIL` to `Comediq <bookings@comediq.com>`, and future emails will be the branded version from that address. The domain must be verified in Resend for that to work.
- `?dry=1` lists who would be emailed without sending anything.

### Summarize
- Every NYE buyer now gets an email within 5 minutes. All 4 past buyers have been emailed.
- To do: fix the Resend key so the branded email from bookings@comediq.com goes out instead of the Stripe receipt.

## 2026-12-27: ADAM10 promo code + Eye Candy comparison

**ADAM10:** comediq.com/NYE checkout now has an "Add promotion code" box (`allow_promotion_codes` in `nye-checkout`). ADAM10 takes 10% off the order. Codes live in the `PROMOS` list in `supabase/functions/nye-checkout/index.ts`, and each one creates itself on Stripe the first time it's needed. Note that the screenshot a buyer sent was the **Grisly Pear's own ticket site**. Codes there are set up by the venue, not Comediq.

**Eye Candy comparison:** the full side-by-side of their Winter '26 list against our database is in `docs/ingest/eyecandy-winter-26-comparison.md`. 5 mics are missing, 5 more are probably missing, 7 are switched off, and about 10 have a different time or venue.

### Summarize
- ADAM10 is live on Comediq's NYE checkout.
- Eye Candy check is done. Missing mics are listed for research and host outreach.

## 2026-12-28: comediq.com/showtn (copy of showtn.com)

**What:** comediq.com/showtn (any casing) now shows the same page as showtn.com, the LaughPass landing page. Same words, same 3 plans ($10 = 1 ticket, $18 = 2, $27 = 4 a month), same tier details and FAQ. The file is `src/pages/ShowTN.tsx`.

**How it works, like you're 10:** showtn.com and Comediq share the same Supabase backend. So the page's buttons call the same two helpers showtn.com calls:
1. `waitlist-signup` saves the email, plan and zip code.
2. `create-checkout` (paid plans only) opens Stripe so they can pay.

Signups from either site land in the same place. No backend changes.

**Also:** no bottom nav, Mic of the Month bar or footer on this page, like /NYE. The link preview title and description come from `scripts/prerender-head.mjs`.

**If showtn.com changes** its prices or wording, edit `PLANS` and `FAQ` at the top of `ShowTN.tsx` to match.

**NYE edits in the same PR:**
- `nye-checkout`: show time, 21+ and the 2-drink minimum are now on the checkout and on the Stripe receipt. Already live (deployed v7).
- `nye-confirm-emails`: the same details were added to the email. **Not deployed yet.**

### Summarize
- comediq.com/showtn is live after Lovable republishes. It mirrors showtn.com and uses the same signup and checkout.
- Stripe check on 12/27: account healthy, 0 card declines recorded, 11 paid NYE orders.

## 2026-12-28: NYE detailed resend, add-a-mic layout fix, Instagram @comediqapp

**NYE emails:** `nye-confirm-emails` (deployed v5) has a new `?resend=1` mode. It sends once more to any buyer who hasn't had the version with show details (7 PM, arrive by 6:45, 21+, 2 drink/item minimum). Each such payment is marked `details_email_sent` so nobody gets it twice. Ran it: all 11 paid orders were re-sent. They went as Stripe receipts, because Resend still answers 401. Before re-sending, the function writes the details into the payment's description, which Stripe prints on the receipt. It also clears and re-sets `receipt_email` so Stripe sends again.

**Add-a-mic page (`/v3/listing`, `src/pages/v3/listing/listing.css`):**
- On iPhone the End time box poked past the right edge. Safari gives time inputs a built-in minimum width, so they now get `appearance: none; min-width: 0`.
- "Every other week" ran into "Monthly". Every choice had an equal-width slot and couldn't wrap. Now each choice is sized by its text and a long one wraps to 2 lines.

**Instagram:** the handle changed to @comediqapp. Every Instagram link and "DM @comediq.us" on the site now says @comediqapp: menu, landing page, header, hero, listing pages, host confirm, ShowTN, and the structured data. The `hello@comediq.us` email address is unchanged.

### Summarize
- All 11 NYE buyers got a receipt with the show details.
- The add-a-mic form fits the screen with no overlapping words.
- The site points to @comediqapp on Instagram.

## 2026-12-28: Ticket sales dashboard (/admin/tickets) and ticketing issue log

**How it works (simple version).** Stripe is the cash register. Comediq and NiceStrangers
each have their own register. When you open comediq.com/admin/tickets, the page asks a
small server helper (`supabase/functions/ticket-sales`) to read both registers. The helper
first checks that you are an admin, then sends back one list of orders. The page adds them
up by day, price, promo code and how people found us. Nothing is saved or changed.

- Comediq sales use the existing `STRIPE_SECRET_KEY` secret.
- NiceStrangers sales need a `STRIPE_KEY_NICESTRANGERS` secret (read-only restricted key).
  Until it is added, the page says so.
- Only `paid` and `free` orders count in totals. Holds, releases and refunds are listed only.
- "How they found us" shows "not asked" when Stripe has no answer for an order.
- Admin here means the `admin` row in `user_roles`, not `profiles.isadmin`.

**Ticketing issue log** (both sites): `TICKETING_LOG.md` in the private nicestrangers repo.

### Summarize
Built one admin page for ticket sales across both Stripe accounts, and wrote down every
ticketing problem, its fix and what prevents it next time.

## 2026-12-28: Eye Candy host DMs

Drafted Instagram DMs for the 10 mics missing from Comediq: `docs/ingest/eyecandy-host-dms.md`. Send them from @comediqapp. Each asks the host to confirm day, time and signup before we add the mic.

### Summarize
- 10 DMs drafted. Host handles still need looking up, since they are not in our data.

## 2026-12-28: Eye Candy import tracker spreadsheet

**File:** `docs/ingest/eyecandy-mic-import-tracker.xlsx`, 3 tabs:
- **How To Use:** what to fill in, the steps for each mic, a follow-up DM that asks for email and phone and pitches Comediq signups, an example row, and progress counts that update themselves.
- **New Mics:** the 10 mics to chase. Each row has the day, time, venue, proposed Comediq name (start time first), what Comediq has now and a ready-to-send first DM. Yellow columns are for you: host IG, email, phone, DM date, replied, confirmed, signup method, using Comediq signup. "Ready to import" turns READY once a host IG is in and the day and time are confirmed.
- **Fix Existing:** 15 mics already on Comediq that are switched off, or whose time or venue differs from Eye Candy.

**Rule:** nothing is imported until it says READY. Eye Candy is a secondary source.

### Summarize
- Tracker built. Next step: find host handles and send the DMs.

## 2026-12-28: Eye Candy fixes applied to existing mics

**What:** 13 of the 15 "Fix Existing" rows from the Eye Candy tracker went into `scripts/ingest/open_mic_updates.json`. Merging to main runs the Apply open mic updates workflow, which writes them and republishes mics.json. Each change targets one row by `unique_identifier`, and its note cites Eye Candy and Adam's approval.

- **Back on, generic duplicate off:**
  - Pick Me Mic (Mon 6:30) replaces the generic 6:30 Flop House Mic.
  - Finite Jest (Wed 6:30) replaces the generic 6:30 Flop House Mic.
  - Sunday Scaries (Sun 4:00) replaces the generic 4 Flop House Mic.
- **Back on:**
  - Yard Sale (Mon 6:45, Alphaville).
  - We're All Friends Here (Cobra Club, 2nd/4th Mondays), also moved to 7:30.
- **Time moved, end moved with it:**
  - The Champs 6:00
  - Laughing Friends 5:00
  - Raw Charisma 7:00
  - Mr. Owl Presents 6:30 (renamed)
  - Listen Up Queers! 4:00
  - Chopped and Unc 7:15, now at Fiction Bar (same 308 Hooper St address)
- **Renamed the verified active row instead of reviving a duplicate:**
  - Wednesdays at Suite (now 7:00)
  - Ladies Stand Up (Men Sit Down) at the PIT

**Held, because the host's own word beats Eye Candy's:**
- **Antidepressant Mic:** the host posted a hiatus until January 2027. It stays off until @antidepressantmic confirms it's back.
- **Eiffel Tower:** the host's IG said 8:15 at Easy Lover (12/13). Eye Candy says 8:30 at Eris. Ask the host first.

The tracker's Fix Existing tab is marked to match. `report_stale_labels.py`: no expired labels.

### Summarize
- 13 existing mics fixed. 2 held pending host confirmation.

**Gotcha hit while applying:** a removal does not stick for a row that also has a `new_mics` entry. The applier re-asserts `new_mics` after removals and defaults `active` to true, so the Monday and Sunday generic Flop House rows came straight back on. The fix is to set `"active": false` inside that `new_mics` entry's `row`.

## 2026-12-28: Tokyo Comedy Night Open Mic taken down

Host @kanseicomedy said the show ended and asked for the listing to be deleted. It was switched off (`active = false`) through the updates batch rather than deleted, per the add-only rule. It no longer shows on the site.

### Summarize
- One ended mic removed from listings at the host's request.

## 2026-12-28: Hosts can end their own mic; /cancelled gets Ended and a map

**Why:** a host whose show ended (Tokyo Comedy Night) could only turn off dates one by one, then had to DM us to delete the listing.

**How it works, simply:**
- **End this mic button.** Hosts find it at the bottom of their listing in Manage (`/manage/:id`). Tapping it asks "End <mic>?", takes an optional note for comics, then calls `endMyMic` (`src/api/listings.ts`).
- **The database function** `host_end_mic_v1` lives in migration `20261228090000_host_end_mic.sql`.
  - It lets in only the mic's creator, or a verified host in `mic_hosts`.
  - It sets `active = false`, turns off signups, and records reason `host_stopped` plus the note.
  - It never deletes. The existing trigger stamps the end date.
- **After ending,** the Manage page swaps the date switches for "This mic has ended", with a link to /cancelled. Bringing a mic back is an admin turning it on again.
- **/cancelled (`src/pages/MicChanges.tsx`)** splits the old Cancelled list in two:
  - **Ended:** reason `host_stopped`, meaning the host closed it out.
  - **Cancelled:** everything else.
- **Where they were.** A map below those lists reuses `HistoricalVenueMap`, showing only venues that lost a mic. Tapping a pin opens `/historical-mics?venue=<slug>`, which starts in map view with that venue picked. Its card already lists that room's past mics.
- **/historical-mics** links back to /cancelled under its header.

**Tested:**
- The database function was tested in a rolled-back transaction: a stranger is refused; the creator's mic goes off with the reason, note and date.
- /cancelled was rendered with mocked data: Tokyo appeared under Ended, a venue-closed mic stayed under Cancelled, and the map section appeared.
- Typecheck is clean.

### Summarize
- Hosts can end a mic themselves. /cancelled shows Ended and a map. Both pages link to each other.

## 2026-12-28: LaughPass buttons go to the real plans page

The LaughPass buttons on the show cards in the Laugh tab (`/laugh`) used to pop up "Subscribe for $20/month and get 2 comedy show tickets every month. Coming soon!". LaughPass is live, and that price was wrong. They now open `/showtn`, the LaughPass plans page. The files are `FeaturedShowHero.tsx` (the big top card) and `AudienceShowCard.tsx` (each smaller card).

### Summarize
- Dead "coming soon" LaughPass buttons now open the real plans page. Click-tested on both buttons.

## 2026-12-28: Girl Dinner listing filled in

From Women Stand Up NYC's Instagram post (Aug 12), the Girl Dinner mic (Tuesdays 7:30 PM, Comedy Village) now has:
- **Hosts:** @leohnaw and @renee.saisquoi.
- **Instagram:** @womenstandupnyc.
- **Signup:** online, through the link in their bio (7 PM signup).
- **Who it's for:** a women and LGBTQ+ mic.

Time and price already matched the flyer. It isn't marked verified, because the post is months old.

### Summarize
- Girl Dinner listing completed from the host's flyer.

## 2026-12-28: Sesh this week, and a Girl Dinner follow-up

**Sesh** posts a new open mic schedule every week. Each Sesh mic is a one-time pop-up in `new_mics`, with its date in `frequency_custom_text` (`dates YYYY-MM-DD`). Map and date views show a pop-up only on that date. This week's schedule came from seshcomedy.com/mics.php:
- Wed Dec 30, 6:30 PM: new row.
- Fri Jan 1, 7:15 PM: the existing row's date moved.
- Sat Jan 2, 7:00 PM: the existing row's date moved.

**Each week, the steps are:**
1. Read the signup page.
2. Move the date on any matching day and time row.
3. Add a new pop-up for anything new.

**Girl Dinner follow-up:** its old `new_mics` entry was undoing the signup and price edit, because that entry is re-applied after edits. The fix was updating the entry itself, the same trap as the Flop House rows.

### Summarize
- Sesh is up to date for Dec 30 to Jan 2. Girl Dinner now shows online signup and the full price.

## 2026-12-28: The Secret Mics off until Jan 4

@the_secret_mics posted "No mics till Jan 4th!" Each of their six mics got a skip in `mic_skips` (reason quoted, source `host`) for its one night before then:
- Mon 12/28: Hot Take and The Secret Mic.
- Tue 12/29 and Wed 12/30: East Village.
- Fri 1/1: The Pit.
- Sat 1/2: Pioneers.

Skips show on /cancelled under "Skipping this week" and hide the mic that night. Nothing needs undoing: the skips simply expire after their dates.

The Friday NYCC Midtown "Secret Mic" is a different account (@lucianobunny), so it was left alone.

### Summarize
- Secret Mics skipped 12/28 to 1/2, back Jan 4.

## 2026-12-28: NYE page show details

/NYE (`src/pages/NYE.tsx`) now covers:
- A hype paragraph: steps from Times Square, Dovi Neuburger and Adam Malev, and special guests from Dovi's Comedy Jewniverse.
- Doors 6:30 PM, show 7:00 to 8:30 PM, and the 2 drink minimum. These live in the `details` list in `NYE_SHOW`.
- A meet & greet note: a professional photographer takes pictures with Dovi and Adam after the show.

**Instagram links** come from `adamInstagram` (malevcomedy) and `doviInstagram` in `NYE_SHOW`. If a handle is blank, the name shows in bold with no link. Dovi's handle is blank until Adam confirms it.

### Summarize
- The NYE page now has the logistics, the headliners and the photographer perk. Dovi's IG link is waiting on his handle.
- 2026-12-28 follow-up: dropped the word "Co-headliners" from the NYE page at Adam's request.

### NYE poster and spelling fix (Dec 28, 2026)

- The co-producer's name is spelled **Neuburger**.
- The page, link preview and emails now use one picture: `public/events/nye-2026-poster-v2.jpg`. It has the right spelling and a QR code to comediq.com/nye.
- The two older pictures are kept, but nothing new should point to them.

**Session summary:** fixed the spelling and swapped the poster.

- (Dec 28) NYE page links Instagram @adammalev and @dovineuburger. Handles live in `NYE_SHOW` in `src/pages/NYE.tsx`.

## Show backstage: /s/nye (Dec 28, 2026)

The database part was applied Dec 29. The file is `supabase/migrations/20261228200000_show_bts.sql`.

Think of it as one link per show with a backstage door.

- **Guests** open the link, tap Continue with Google, and see the lineup and sponsors.
- **Comics** you add by email also see when to go on, when they get the light, and when to get off.
- **Producers** can drag names around, change times, see who bought tickets, add crew and add sponsors.

How it works inside:

- `show_bts` is one row per show (the link name, start time, sponsors, Stripe tag).
- `show_bts_lineup` is one row per comic. Each comic starts when the one before ends, unless you type a time. Light time = off time minus the light minutes.
- `show_crew` is the guest list for the backstage door.
- The `show-orders` function asks Stripe for the buyers, and only answers producers.
- Page: `src/pages/ShowPage.tsx`.

**Session summary:** built the page, the ticket list function and the database file.
## Session: UI cleanup, 2026-12-29 (explained simply)
We looked at 5 pages on a phone, a tablet and a computer, and ran an automatic reading test (axe).
- Some blue words sat on a blue background and were hard to read. We made them lighter.
- Some buttons had only a picture, so screen readers said nothing. We gave them names.
- Some tap spots were tiny. We made them taller.
- Buttons now shrink a tiny bit when pressed, so you can feel the tap.
- The visitor number now says 15,000+ a month.
Rules for next time live in `docs/ui-guidelines.md`.

## Session: NYE checkout inside the page, 2026-12-29 (explained simply)
Before: tapping a ticket button sent you away to Stripe's website.
Now: the Stripe payment form opens right on comediq.com/NYE, under our flyer.

1. You tap a ticket button.
2. The page asks `nye-checkout` (with `&embed=1`) for a one-time pass called a "client secret".
3. `NyeCheckout.tsx` loads Stripe's script and draws Stripe's form in a box on our page. Card numbers go to Stripe, never to us.
4. After paying you land on `/NYE?paid=...`, same as before.

**Safety net:** if the form cannot load, you are sent to Stripe's own page like before. There is also a "Pay on Stripe's page" link under the form.

**Switch:** `STRIPE_PUBLISHABLE_KEY` in `src/pages/NYE.tsx`. Empty means the old behaviour. Paste the `pk_live_...` key to turn the new one on.

**Apple Pay:** inside our page it only shows once comediq.com is added under Stripe's payment method domains.

### Summarize
- Built the in-page checkout. Price, fee, promo code, door name, receipt and saved card are unchanged.

## The new site at /new (2026-12-29, explained simply)

We built a second version of the website, side by side with the real one. It lives at **comediq.com/new** and nothing on the live pages changed.

**What it is.** The layout copies the shape of a free Framer template called "Kringle": a big moving ribbon at the top, a giant sentence that lights up word by word, a stack of cards, a menu with prices, a pile of cards you can flick, and a footer that shows up like a curtain lifting. Only the shape is borrowed. Every word, number, color and photo is Comediq's.

**The pages.**
- `/new` home: the ribbon with "comediq" on it (drag it, it pulls), the big sentence, tonight's mics, the four ways to use Comediq, and the Mic of the Month card pile.
- `/new/work` every mic, by day and city. On a computer, a little card follows your mouse with the time and cost.
- `/new/work/<mic>` one mic, painted in its own blue. A mic card grows into this page when you click it.
- `/new/services` prices (only real ones: Basic $0, Full Pass $20 a month, LaughPass $10, $18 or $27 a month, free for hosts), how to get up at a mic in 4 steps, questions and answers.
- `/new/about` real numbers (counted live from the mic list), values you can drag around, and Adam.
- `/new/contact` a form where the biggest box comes first and each one after is smaller. It opens your own email app to hello@comediq.us. Nothing is saved anywhere.
- Anything else under `/new` shows a friendly "This one bombed" page.

**Where the files are.** Pages: `src/pages/new/`. Pieces: `src/components/new/` (the ribbon is `RibbonHero.tsx`, the styles are `newSite.css`, every style starts with `.nq` so it cannot touch other pages). Real quotes for the card pile go in `src/config/newSiteKindWords.ts`. It is empty on purpose: we never make up quotes.

**How the motion works.**
- Colors never meet with a hard line. A soft fade band (`Blend.tsx`) sits between sections, and the bottom of every page is a rounded curtain over the navy footer.
- Moving between `/new` pages uses the browser's View Transitions: the old page lifts away, the new one fades up, and a mic card grows into the mic page. Browsers without it get a short fade.
- Things ease up into place once as you scroll (`data-reveal`), lists ripple in 30ms apart.
- Everything you can press shrinks a hair (0.97) when pressed.
- If your phone or computer asks for less motion, the ribbon stands still (you can still drag it), nothing slides, and pages change instantly.

**Small changes outside the new folders.** `src/App.tsx` got the `/new` routes, and the site-wide footer and bottom bar now step aside on `/new` (it has its own). `MicOfTheMonthBar.tsx` hides on `/new` because the card pile shows the winner. The new pages are marked "noindex" so Google keeps ranking the live pages.

**Checked.** Screens at 1280, 820 and 390 wide, axe (WCAG 2.2 AA) with no problems on any new page, no sideways scrolling, and a recording of scrolling and page changes with almost no layout jumping (CLS 0.004 or less).

### Summarize
- New Kringle-style site at /new, /new/work, /new/work/:slug, /new/services, /new/about, /new/contact and a /new 404. Real Comediq data only; no invented quotes, team or awards. Live pages untouched.

## The tight mic list, light and dark, and "What are you doing tonight?" (2026-12-29, explained simply)

Adam picked Option C, "Tight list", from the three Perform designs. This is it, live on the list at `/perform` and `/open-mics` (and every other page that shows `OpenMicsDetailedList`).

**One row per mic.** On a computer each mic is one left-aligned line: the time (big, blue), the mic name with "venue, neighborhood · 5 min sets" under it, the price big ("$5") with the rest small under it ("+ 1 drink"), a group of icon buttons (like with its count, map, host Instagram, add to calendar), and a big Register button on the right. On a phone it is a card: time and price on top, the name, the venue, then the icons and Register. Tablets get a middle version.

**How the price is read.** "Free" for anything starting with free. Otherwise the leading "$5" or "$5.90" goes big and the rest goes small. A bare "5" is shown as "$5". If the text does not start with a price ("Buy a drink"), the whole text shows instead. An empty cost says "Cost not listed", not "Free", because unknown is not free. Set length shows as "N min sets" only when it is a plain number. All of this is in `src/utils/micRowFormat.ts`.

**Nothing was dropped, some things moved.** Tap the venue line (it has a little arrow) to open the details. That is where these live now: Confirm and Report, the verified date, when it runs, the full cost and stage time text, the host, sign-up instructions, the address and "All mics at this venue", house rules, who confirmed it last, Sign up for spots, Add to my schedule, Google and Apple calendar, Dislike, "Skipping this week?", Share, Edit and Claim. "Unconfirmed", "Skipping this week", "Sign up on Comediq" and the Comediq sticker still show on the row itself. Mics with no sign-up link show "How to sign up", which opens the details. The calendar icon opens a small menu: Google Calendar or Apple Calendar.

**Light and dark, just for the list.** The rest of the site stays dark. The list area is light by default (cream page, white cards, navy text, blue buttons) and has a Light / Dark switch next to "Showing 24 of 331". It starts from your phone or computer's setting and remembers your choice. Dark is deep blue with blue cards and a cream Register button. The Mic of the Day box and the sponsor card turn solid deep blue on the light theme so their white text stays readable. The floating bottom bar got a darker glass so its icons show on cream.

**Files.** New: `src/components/MicRowTight.tsx` (the row), `src/components/mic/micListTheme.css` (all colours, scoped under `.mq`), `src/hooks/useMicListTheme.ts` (the switch), `src/components/mic/MicListThemeToggle.tsx`, `src/utils/micRowFormat.ts`. Changed: `OpenMicsDetailedList.tsx` renders the new row (the old card is still in that file and still used for the full card on a mic's sign-up page), `OpenMics.tsx` wraps the list in the theme, `MicActionBar.tsx` now exports its two link helpers, `BottomNavigation.tsx` darker glass.

**The chooser on /new.** The top of the `/new` home page now asks "What are you doing tonight?" with two big answers: Perform (goes to `/perform`) and Laugh (goes to `/laugh`). Side by side on a computer, stacked on a phone. The ribbon is still there under it, and the 15k+ sticker now rides on the ribbon. The old "Find a mic tonight" button in the hero is gone because Perform does that job. Files: `src/components/new/TonightChooser.tsx`, styles at the bottom of `newSite.css`. The live home page `/` is unchanged.

**Checked.** Screens at 1280, 820 and 390, light and dark, before and after, in `/home/claude/microw-shots/`. Like, details, calendar, Register and the theme switch were clicked in a test (logged out, so Like sends you to sign in; nothing was written). axe with WCAG 2.2 AA tags.

### Summarize
- Mic list is now Option C "Tight list" (`MicRowTight`), with a scoped Light / Dark theme (light default, follows the device, remembered). Everything from the old card is kept, the extras moved into the details.
- `/new` home asks "What are you doing tonight?" with Perform and Laugh as the two main actions.

## Session: mic list taste pass and sky background, 2026-12-29 (explained simply)
- Behind the mic list there is now a soft sky: light blue at the top fading to cream, with blurry clouds that drift slowly and lean a little toward your mouse and when you scroll. In dark mode it is a night sky. It lives in `src/components/mic/SkyBackdrop.tsx` and the bottom of `src/components/mic/micListTheme.css`. If your phone asks for less motion, the sky stays still.
- Mic cards and the search panels are now frosted glass (see-through, blurred) so the sky shows through a little, but solid enough that all text stays easy to read.
- What your eye sees first, on purpose: the price (biggest), then the time, then the mic name, then where it is. Register is the only solid button, so it is obvious what to tap. The small icon buttons are outlined so they don't compete.
- Checked with the reading test (axe) in light and dark, phone and computer: no problems.

## /new polish: sky, glass buttons, the stage and the mic (2026-12-29, explained simply)

The new site at `/new` now looks like the same family as the mic list. Nothing outside `/new` changed.

**The sky.** Behind every `/new` page there is the same soft sky as the mic list: light blue at the top of the screen fading to cream, with blurry clouds that drift and lean toward your mouse and when you scroll. The cream sections are now see-through, so the sky tints through them, and the dark sections fade in and out with no hard line. The footer is still the navy curtain. File: `src/components/new/NewSky.tsx`. With less motion asked for, the sky stands still. With less transparency asked for, the clouds go and the sections are solid.

**One button system.** Every button on `/new` is one of two kinds.
- Main button: blue glass with cream text (on dark sections it turns cream glass with navy text). Only one per section, so it is always obvious what to tap.
- Second button: clear glass with a thin blue edge. Used for "See all mics", day filters (the picked day turns blue), "Show more", "Next card", "Report a change" and the other plans.
- Everything shrinks a hair when pressed and has a clear focus ring.

**The hero.** "What are you doing tonight?" is still first, with two big glass tiles: Perform ("Find an open mic and get up") and Laugh ("Find a show to watch"). Next to it is a drawn comedy stage: brick wall, curtains, a spotlight that breathes slowly, a stool and a mic on a stand, with dust drifting in the light that moves away from your mouse. File: `src/components/new/StageScene.tsx`. The "comediq" ribbon is still under it.

**The mic everywhere (but not too much).** One mic drawing (`src/components/new/MicGlyph.tsx`) is used for the small label above each section heading (plain words, no all-caps badge), the step markers, the questions list, the progress bar, loading cards, the 404 and the footer.

**New sections on the home page** (ideas from the "Fluence" template, rebuilt in our colours):
- "The problem": three cards about finding a mic tonight, knowing the cost and sign-up, and keeping track of your sets. All true.
- "How it works": Pick, Check, Get up, with a bar that fills and ends in a mic, over a quiet blue dot pattern that ripples.
- "By the numbers": numbers that count up, only real ones: 15,000+ visitors a month, the live mic count, the live room count, 4 scenes.
- A slow strip of real venue names from the mic list.
- Questions and answers (the same true answers as the Plans page, now in `src/components/new/faq.ts`).
- The big opening sentence comes into focus word by word as you scroll.

**Glass cards.** Tonight's mic cards, Up close, the plan cards, the numbers, the problem cards and the contact form are frosted glass, solid enough that all text passes the reading-contrast test. Tonight's cards show the time and price first and big.

**Money always has cents.** "$5.00", "$20.00 a month", "$10.00". "Free" stays "Free". This is done by a tiny helper, `src/components/new/money.ts`, used on every `/new` page.

**Checked.** Typecheck, build, screenshots of every `/new` page at 1280, 820 and 390 wide, frames taken while scrolling (no seams or flashes), and the reading test (axe, WCAG 2.2 AA) with no problems on any page. Pictures are in `/home/claude/newpolish-shots/`.

### Summarize
- `/new` now has the mic list's sky and glass look, one shared button system, a drawn comedy stage in the hero, a repeated mic symbol, new Problem / How it works / Numbers / venue strip / Questions sections, and every price shown with cents. Files are all under `src/components/new/` and `src/pages/new/`.
## Session: glass buttons, money with cents, Appearance in settings, 2026-12-29 (explained simply)
- **Prices always show cents.** "$5" is now "$5.00", "$5.9" is "$5.90". "Free" and "Cost not listed" stay as they are. The small note under the price ("+ 1 drink") is still there. One rule in `src/utils/micRowFormat.ts` (`formatMoney`, `withCents`, `formatCostText`), used by the list row, the details, the map pins and the mic pop-up.
- **Buttons are glass but still obvious.** Register is blue glass with cream words (cream glass with navy words in dark). Every other button is clear glass with a clear edge. Liked or "on" buttons turn solid blue. Buttons shrink a touch when pressed, show a clear outline when you tab to them, and go solid if your phone asks for less see-through effects. Exact numbers are in `docs/ui-guidelines.md` under "Buttons" so the app and /new can match.
- **No more mystery icons.** Each mic's actions say what they do: "Like 2", "Map", "Instagram" (shortened to "IG" on a computer where space is tight), "Calendar". On phones they are one row of four, with the word under the icon, and Register is a full-width button under them. The search bar buttons say "Map", "NY", "Add mic", "Filter" ("Filters on" when a filter is set).
- **Colours match.** Only the Comediq blues, navy, cream, sky and white in the list. The borough stripe colours (which had brown, orange and purple) are now shades of blue, with lighter versions on dark cards. The bright blue search bar buttons and the orange "back to top" circle are now on-brand too.
- **Light / Dark moved to settings.** It is no longer in the list. Find "Appearance (mic lists): Light / Dark / Match my device" in the site menu (phone menu, and an "Appearance" button in the computer's top bar) and in a small "Settings" box on /profile (shown signed in or not, since it is saved on this device). "Match my device" is the default. Changing it anywhere updates every open list right away, even in other tabs. The old switch file (`MicListThemeToggle.tsx`) is kept, just not shown.
- **Files.** New: `src/components/settings/AppearanceSetting.tsx`, `src/components/settings/DesktopAppearanceMenu.tsx`. Changed: `useMicListTheme.ts` (now has "system"), `MicRowTight.tsx`, `micListTheme.css`, `micRowFormat.ts`, `micFormat.ts`, `MapUtils.ts`, `MicDetailModal.tsx`, `MicDetailModalClassic.tsx`, `boroughColors.ts`, `OpenMics.tsx`, `MicFilters.tsx`, `HamburgerMenu.tsx`, `PageHeader.tsx`, `SiteFooter.tsx`, `V3ProfileNew.tsx`.
- **Checked.** Typecheck and build pass. Screens at 1280, 820, 390 and 360, light and dark, plus the menus and /profile, in `/home/claude/glassbtn-shots/contact-sheet.png`. Reading test (axe, WCAG 2.2 AA): no problems on /perform light and dark, phone and computer. No sideways scroll.

### Summarize
- Prices show cents everywhere, buttons follow one glass system with words on every action, list colours are palette only, and Light / Dark / Match my device lives in the menu and on /profile.

## Session: compact mic cards, swipe, City in settings, app-style bottom nav, 2026-12-29 (explained simply)
From Adam's in-person review, phone first. Files: `src/components/MicRowTight.tsx`, `src/components/mic/micListTheme.css` (bottom section), `src/hooks/useSwipeToAct.ts`, `src/utils/instagramHandle.ts`, `src/components/mic/InstagramHandleLink.tsx`, `src/hooks/useMicListCity.ts`, `src/components/settings/CitySetting.tsx`, `src/components/BottomNavigation.tsx` + `bottomNav.css`.

- **Each mic is at most 4 lines until you open it.**
  1. "TUE · 4:00 to 5:30 PM · 5 min sets" on the left, the price big on the right ($5.00). A short note like "+ 1 drink" rides along only if it fits; the full cost is always in the details.
  2. The mic name, bold, one line.
  3. A pin with "venue, neighborhood" (tap it to open maps) and the host's "@handle" (tap it to open Instagram).
  4. One row of small icon buttons: Like (with its count), Map, Instagram, Calendar, More, then Register on the right.
  No words under the icons any more; every icon has a name for screen readers and a tooltip on hover.
- **Confirm and Report** are tiny words in the top-left and top-right corners of each card. Same dialogs as before.
- **Swipe (phones):** drag a card right to Confirm, left to Report. A blue (Confirm) or navy (Report) panel shows behind it; once you drag far enough it lights up, and letting go opens the normal "are you sure" dialog. Drag back, or tap Cancel, to back out. Scrolling up and down still works: the card only moves sideways after a clear sideways drag. No vibration. If your phone asks for less motion, the card does not slide but the swipe still works. Keyboard and mouse use the corner words.
- **More (the ... button)** opens the full details like before: when (full day), full cost, stage time, host with a Copy button, sign-up instructions, address and "All mics at this venue", house rules, who confirmed it and when, Google / Apple calendar, Sign up for spots, Add to my schedule, Dislike, Skipping this week, Share, Edit and Claim. The "Comediq run" sticker and "Sign up on Comediq" moved in here too.
- **Instagram handles** follow one rule everywhere (`src/utils/instagramHandle.ts`): on a phone, tapping tries the Instagram app (`instagram://user?username=...`) and opens instagram.com if the app does not take over within 0.9 seconds; on a computer it opens instagram.com in a new tab. The link is the web address, so press-and-hold copy and "open in new tab" work. Copy (in the details) copies "@handle" and says "Copied".
- **Share** uses the phone's share sheet, or copies the mic page link if there is none.
- **Search row** is one line: the search box, Map and Filter. "Add mic" left this row; adding a mic is still in the menu ("Create a listing") and at `/open-mics?addMic=true`.
- **City moved to settings**, next to Appearance: phone menu (Settings section), the computer's top bar button (now called "Settings") and /profile. It is saved on this device (default New York, then whatever you last picked) and the list changes right away. Picking a city in the map view or in Filters also saves it.
- **Mic of the Day:** the button just says "Submit your bid" (the second line is gone). Bid amounts now show cents.
- **Sky** is lighter and airier (more white and cream, softer clouds); dark mode is a softer night with brighter clouds, so the cards float as separate glass pieces.
- **Bottom nav now matches the app:** a white glass pill with Home, Map, Laugh, Stats and your profile picture (initials, or a person icon when logged out), the active tab a royal blue blob, and a round white Search button on the right. Dark appearance: navy pill, cream blob. Map opens the mic map (`/open-mics?view=map`), Search opens the list and puts the cursor in the search box, Stats goes to the leaderboard (hosts: their dashboard, like the app's Manage tab), Profile goes to /profile. The app has no Laugh tab; the website keeps Laugh in the pill so it stays one tap away. The old nav is kept, not shown, in `BottomNavigationClassic.tsx`. The "Vote!" strip now sits just above the nav instead of under it, and the list has room at the bottom so the nav never covers a Register button.
- **Fit on screen (390 x 844 phone):** 2 cards fully visible before, 4 after. 360 x 780: 2 before, 3 after. 1280 desktop: 6 before and after.
- **Checked:** typecheck and build pass; screens at 390, 360, 820 and 1280, light and dark; a simulated swipe (mid-swipe and the dialog), Copy, Share fallback, map and Instagram links, the City setting, the nav's Map and Search; axe (WCAG 2.2 AA) with no problems on /perform light and dark at 390 and 1280. Contact sheet: `/home/claude/mobilecard-shots/contact-sheet.png`.

### Summarize
- Mic cards are 4 lines with icon-only actions, corner Confirm / Report, swipe to confirm or report, and the full details behind More. City lives in settings. The bottom nav looks like the app's.

## /new: photo reel and ribbon intro (Dec 29, 2026)

- **Photo reel** (`src/components/new/PhotoReel.tsx`): two rows of real Malev & Friends photos slide past on the /new home page, comics on the mic on top and the crowd laughing below, moving in opposite directions. Hover pauses them. With reduced motion they sit still and you can scroll them sideways.
- The photos live in `public/new/photos/` as `mf-<number>-640.webp` and `mf-<number>-1200.webp`. They were shrunk from the originals in Adam's Dropbox folder "Malev and Friends/best comedy show pics" (the number matches the original file name). To add one, export both sizes and add a line to the `STAGE` or `CROWD` list.
- **Ribbon intro** (`RibbonHero.tsx`): when the page opens, the blue "comediq" ribbon unrolls from left to right with a big wave that settles over about 1.4 seconds, and the word streams faster at first. After that it flows a little quicker than before. Reduced motion still gets one still frame.

## One card for every show and mic (Dec 29, 2026)

Every list of mics or shows now uses the same card, colors and button spot, so nothing looks different from page to page.

- **Mics:** Perform, Free mics (`/free-mics`), Beginner mics (`/beginner-friendly`) and neighborhood pages (`/neighborhoods/...`) all use the Perform card (`MicRowTight`) through `src/components/mic/StandardMicList.tsx`. That file has `MicListPageShell` (the sky, light/dark from settings) and `StandardMicCards` (the card list). New mic list pages should use these two.
- **Shows:** Laugh tab shows (from the database) and pinned shows (NYE, Malev & Friends) use `src/components/shows/ShowRowTight.tsx`, built from the same CSS classes as the mic card: when and price on top (price always with cents), name, venue and @handle, then Share, Map, Instagram, Calendar, More, and the blue main button on the right ("Get tickets", or "Reserve" for free RSVP shows). More opens the details.
- **Laugh tab** now has the same sky, the same light/dark setting and the same top bar as Perform: search, Map, Filter on one line, then the Find Shows / My Reviews tabs. The + button is gone, like on Perform; adding a show is in the menu ("Create a listing").
- An empty icon slot (no Instagram, no calendar) keeps its space, so the main button is the same width on every card.
- Old cards kept, unused: `AudienceShowCardClassic.tsx`, `PinnedShowCardClassic.tsx`.
- Pinned shows have two new fields in `src/config/pinnedShows.ts`: `whenShort` (top line) and `priceShort`, plus optional `calendar`.

## 2026-12-30: Perform opens the list, and smaller menu settings

**Perform always opens the mic list.** `/open-mics` used to remember your last view (list or map). Anyone who opened the map once landed on the map every time after that. Now the page always starts on the list:
- The Map button switches to the map.
- The bottom nav's `?view=map` still opens the map directly.

The code change: `viewMode` in `src/pages/OpenMics.tsx` starts at `'list'`.

**Phone menu settings are one line of two small dropdowns:** City and Appearance, in `src/components/settings/MenuSettingsRow.tsx`. These replace the big select and three big buttons. Both dropdowns use the same saved values as before, and /profile and the desktop Settings popover still use the full-size versions.

### Summarize
- Perform opens the list, the map is one tap away, and the menu settings take up a single line.

## NiceStrangers sales function (Dec 30, 2026)

`nice-sales` hands NiceStrangers ticket orders to nicestrangers.com/sales. No login: you need the secret link. Only a scrambled copy (hash) of the secret is in the code.
## 2026-12-30: Perform tab, app-style map, no Vote strip, smaller Mic of the Day

- **Vote strip removed.** "Vote! by hitting like on good mics" (`MicOfTheMonthBar`) is no longer rendered in `src/App.tsx`. The file is still there in case the contest comes back.
- **Bottom nav changes** (`src/components/BottomNavigation.tsx`):
  - The map icon tab is now **Perform**. It opens `/open-mics?view=list` and stays lit on both the list and the map. Home is lit only on `/`.
  - The Mic of the Month (Leaderboard) tab is gone. Hosts still get their Dashboard tab.
- **Phone map view** (`src/pages/OpenMics.tsx`):
  - The search box, the NY dropdown and the + button are gone (City and Add a mic are in the menu, and Search is the nav's round button).
  - In their place: a white Filter pill on the left and a Map / List switch in the middle, like the app.
  - The map uses the plain light streets map (`USE_GAME_MAP = false` in `OpenMicsMapRefactored.tsx`), like the app.
- **Mic of the Day "open" card** (`src/components/MicOfTheDaySlot.tsx`):
  - The slanted sticker is replaced by a small "Mic of the Day" word in the top-right corner, like Confirm / Report.
  - "Submit your bid" is a Register-size button on the right (`mq-btn-primary mq-reg`).

### Summarize
- Perform opens the list, the map looks like the app, the nav lost the leaderboard, and the Vote strip and the big Mic of the Day button are gone.

## /new: app tabs in the top bar (Dec 30, 2026)

- The glass top bar on /new now shows the same four tabs as the Comediq app: Perform (`/perform`), Map (`/open-mics?view=map`), Laugh (`/laugh`), Profile (`/profile`). They live in `NAV_ITEMS` in `src/components/new/NewLayout.tsx`, and the phone menu uses the same list.
- The button on the right is one "Get the app" button that opens the App Store. The link is `APP_STORE_URL` in `src/components/new/micData.ts`, built from the App Store Connect app id in comediq-app's `eas.json` (6815501519). Apple shows "page not found" there until the app is approved and released.
- The old new-site pages (Mics, Plans, About, Contact) moved to `SITE_PAGES`, which the footer still links to.
- The "Real rooms, real laughs" label above the photo reel is gone.
- The "Skip to content" link is fully hidden until someone reaches it with the keyboard, so it can never show above the top bar.

## Summarize: Ticket page is Comediq only (Dec 30, 2026)

comediq.com/admin/tickets shows Comediq sales only. NiceStrangers has its own page at nicestrangers.com/admin/tickets and uses no Supabase. The `nice-sales` function is retired (kept in `supabase/functions/_archive`).

## App beta sign-up and new contact email (Dec 30, 2026)

- **Contact email** is now bookings@comediq.com everywhere on the site (was hello@comediq.us).
- **"Get the app"** on /new opens the beta sign-up form at `/new/beta` (also `/beta`) until the app is live on the App Store. At launch, change `GetTheApp` in `src/components/new/NewLayout.tsx` back to `APP_STORE_URL` from `micData.ts`.
- **The form** (`src/pages/new/NewBeta.tsx`) asks, biggest field first: email, phone, years doing stand-up, times on stage a week, and money spent on open mics a week (a dropdown switches it to "earned"; spent is the default). Money is typed with cents and saved in cents. After sending, it says we will email a beta link and they get to give feedback directly to Adam.
- **Where it goes:** new table `public.app_beta_signups` (migration `20261230170000_app_beta_signups.sql`, add-only). Visitors can only add rows; only admins can read them. To see sign-ups: `select * from app_beta_signups order by created_at desc;` in Supabase.

## Summarize Section: 2026-12-30 (NYE venue rules)

The Grisly Pear asked for their house rules on our ticket page. They are now in `NYE_SHOW.details` in `src/pages/NYE.tsx`. Goes live when Publish is clicked in Lovable.

Open issue: the `RESEND_API_KEY` secret is rejected (401), so NYE buyers get only Stripe's plain receipt, not our email.

## Glass home is the front page, glass bar everywhere, rotating login (Dec 30, 2026)

- **comediq.com (`/`) is now the glassy home page** (`src/pages/new/NewHome.tsx`). The old home is kept at `/home-classic`. Logged-in or not, everyone lands here. On phones it has the app-style bottom bar too (hidden on computers, where the glass top bar does the job).
- **Home sections, top to bottom:** Perform/Laugh cards with the stage and ribbon; a moving strip of tonight's New York mics (`TonightTicker.tsx`, start time and venue, tap one to open it); the manifesto (new wording, Adam's name links to @malevcomedy); the photo reel; Numbers; Four ways in; Mic of the Month; FAQ. Problem cards, the Tonight grid and How it works are still in the file but not shown.
- **Numbers** are five equal tiles. Visitors a month (15,000+) is the only typed-in number. Cities is the length of the city list in `useMicListCity.ts`. Mics actively listed, rooms with mics running, and inactive or cancelled mics come live from the Supabase function `mic_list_counts()` (migration `20261230200000_mic_list_counts.sql`, add-only, returns counts only). The inactive tile links to `/historical-mics`.
- **Glass top bar on every page:** `src/components/PageHeader.tsx` is now the glass bar (logo, Perform, Map, Laugh, Profile, Get the app; menu on phones and for admins). The old navy bar is kept in `PageHeaderClassic.tsx`. Pages that never had a bar (Profile, Free mics, Beginner mics, neighborhood pages, Historical mics, Cancelled, LaughPass, NYE) get it from `GlassHeaderForBarePages` in `App.tsx`. The v3 pages (`/v3/...`, `/manage`, `/sets`) still use their own bar.
- **Login page** (`/auth`) shows one of the three designs from the design board (Big mic, Skyline, The Q), a different one on each visit, saved on the device (`src/components/auth/LoginArt.tsx`, art in `public/login/`). The old login page is kept in `AuthClassic.tsx`.
## Summarize Section: 2026-12-30 (NYE confirmation email)

- `nye-confirm-emails` now includes the Grisly Pear house rules. `?rules=1` sends that version once to everyone, only through Resend.
- The Resend key is still rejected, so nothing was sent by that test. Plan: send from bookings@comediq.com instead.

## Light login card (Dec 30, 2026)

- The sign-in page form is now a cream card on the light sky backdrop: white fields with a thin warm-grey edge, a plain blue edge on focus (no glow), dark navy text and the solid blue main button. The art panel (one of three looks per visit) now shows the real Comediq logo and uses the brand font, Bricolage Grotesque.
- Bricolage Grotesque now loads on every page (`index.html`), so the glass top bar shows the real font everywhere, not just on the glassy pages.
- Light field colours live at the bottom of `src/pages/auth.css`; the dark rules above them are kept.

## Light sky backdrop on Track sets, LaughPass, NYE, Add a listing (Dec 30, 2026)

- These pages now use the same light blue-to-cream sky as the glassy pages, with navy text and royal blue buttons (`.cq-sky-page` in `src/index.css`). Inside a sky page, the shared component colours (cards, muted text, borders) switch to light versions, so cards are white instead of blue.
- `useLightPage()` (`src/hooks/useLightPage.ts`) turns the site's dark mode off while one of these pages is open and puts it back when you leave.
- LaughPass: the yellow buttons are now royal blue (blue and white only), and the white logo is the real Q logo.
- NYE: ticket buttons are royal blue with white text, and prices show cents ($40.00, $65.00).
- Track sets: the orange Add Performance button is royal blue.
- Add a listing: light versions of its form styles are at the bottom of `src/pages/v3/listing/listing.css` (class `lf-light`); the dark rules are kept.

## Historical mics Part 2, wordmark and fonts (Dec 30, 2026)

- **/historical-mics** now starts with everything from /cancelled ("Is that mic still on?": skipping this week, unconfirmed, ended, cancelled with when and why, where they were, what changed), then "Every venue that has had comedy" with the filters, list and tombstone map. The sections are one shared component, `MicStatusSections` in `src/pages/MicChanges.tsx`; /cancelled still works and shows the same thing.
- **Tombstone map** opens on the New York scene: it fits to the NYC rooms when there are any; rooms in other cities are still on the map (`HistoricalVenueMap.tsx`).
- **Wordmark** everywhere is "Comediq" with a capital C and no ® (it is not a registered mark), in the wordmark font: Archivo ExtraBold at 110% width. On blue, the logo is the cream Q with no box (`/landing/logo-mark.png`).
- **Display font** on the glassy pages, the login page and LaughPass is Archivo (slightly wide, 105%) instead of Bricolage Grotesque. Body text stays DM Sans / Geist.
- The small mic tile in front of section labels is gone.

## Mic and show cards: only the name is bold (Dec 30, 2026)

- On every mic and show card, the name is the only bold text. Time, price, venue, @handle and the tiny Confirm/Report are regular weight and a size smaller (overrides at the bottom of `src/components/mic/micListTheme.css`). The app card got the same change (comediq-app `MicListView.tsx`).

## Home hero trimmed (Dec 30, 2026)

- The hero is just "What are you doing tonight?", the Perform card ("Find an open mic") and the Laugh card ("Find a show"), with no icons, then one note: built for NYC by Adam Malev (@malevcomedy, links to Instagram), expanding to other comedy cities, questions to @comediqapp or bookings@comediq.com (all links).
- The "Open mics and comedy shows" label is gone.
- The stage picture (`StageScene.tsx`) is hidden, not deleted: the file and its import stay, so it can go back in `NewHome.tsx` or be used elsewhere.

## Mic of the Day bar, one line (Dec 30, 2026)

- The open Mic of the Day bar on Perform has the title and the "Submit your bid" button on one row, then one line under it: "Hosts: Get your mic pinned to let everyone find yours 1st" (`MOTD_HOST_PITCH` in `src/config/micOfTheDay.ts`). The small corner word "Mic of the Day" was dropped since the title says it.

### Home hero: centered on computers, line breaks on phones, Q badge (Dec 30, 2026)
- On computers (720px and up) the hero is centered: the question, the two Perform/Laugh cards side by side, and the note below all line up in the middle. The note is one flowing paragraph that only wraps when it runs out of room.
- On phones the note splits into four lines with no periods: "Built for NYC by a working comedian", "Adam Malev (@malevcomedy)" (Instagram link), "and expanding to other comedy cities", "DM Questions to @comediqapp or email bookings@comediq.com".
- The "15k+ visitors a month" badge is now the Comediq Q logo shape, filled white with a black outline (`src/components/new/LogoBadge.tsx`). The old starburst is still in `Starburst.tsx`, just not used here.

### Two fonts, scrollable ticker, hero copy (Dec 30, 2026)
- **Fonts:** the site now uses just two. Archivo is the Comediq font (the logo's font): every big headline is Archivo heavy and wide, like the wordmark, including "Every comedian you love..." and the headings on the older pages (they used a squished 68% cut, now 110%). Instrument Sans is the body text everywhere, same as the app. Geist, DM Sans, Bricolage, Fredoka and Nunito were swapped out and no longer load.
- **Ticker:** no mic icon on each chip. It is a real scroll box now: swipe or scroll it yourself. A small loop in `TonightTicker.tsx` keeps it drifting and pauses while you touch, hover or focus it, plus a couple of seconds after.
- **Hero copy:** "What are you going to do tonight?", Laugh says "Find a comedy show", and on phones "or email bookings@comediq.com" is its own line.
- **Badge:** the Q-logo badge has no black outline, just white with a soft shadow.

### The wavy microphone replaces the ribbon (Dec 30, 2026)
- **What it is.** The big moving thing on the home page is now a floppy blue microphone with "Comediq" written down the handle. Its cable runs off the right side of the screen.
- **How it moves.** Think of a pool noodle on a string. A slow wave rolls through it all the time. Drag it anywhere and it bends, let go and it wobbles back. Tap it and a bump runs down the handle. On first view it gets tossed in from the right.
- **Where it lives.** `src/components/new/MicHero.tsx` puts it on the page. `src/components/new/micEngine.ts` does the drawing and the wobble math (plain canvas, no library). It sits in the same spot as the ribbon, in `src/pages/new/NewHome.tsx`.
- **Less motion.** If your phone or computer asks for less motion, the mic stands still and only bends while you drag it.
- **To bring the ribbon back.** `RibbonHero.tsx` is kept, just not used. Swap `<MicHero />` for `<RibbonHero />` in `NewHome.tsx`.

### Speed fix: still sky + pages load on demand (Dec 30, 2026)
- **Why it was slow:** the sky behind the glassy pages had three huge, blurred clouds drifting all the time. Every frame the browser re-blurred the whole screen, and every glass panel had to re-blur on top of that. The home page ran at about 22 frames a second on a computer.
- **Fix 1:** the clouds now hold still and skip the blur filter (they are soft gradients already, so it looks the same). The home page now runs at a smooth 60.
- **Fix 2:** the site used to download the code for all 43 pages up front (4.6 MB of script). Now each page's code loads only when someone opens that page (`lazy()` in `App.tsx`), so the home page downloads about 1 MB.
- **Supabase:** the mic list comes from `mics.json` on the website host, not Supabase. Supabase data per page view measured at: home 7 KB, Perform 28 KB, Open mics 19 KB, Laugh 5 KB, Historical mics 207 KB (the one heavy page).

### Feedback bar, centered home, new numbers (Dec 30, 2026)
- **"Do you like our icy redesign?"** A glass bar under the top nav on the glassy pages (`src/components/new/FeedbackBar.tsx`). Tap thumbs up or down and the vote saves right away, signed in or not, along with details about the visit (page, device, screen, language, time zone, where they came from; plus user id, email, phone and name if signed in). A text box then opens in place; Submit adds the note. It then says the feedback was submitted and, if they are not signed in, invites them to sign in to keep track of the mics and shows they like. Once done or closed it stays hidden on that browser.
  - Table `site_feedback` (anyone can add a row, only admins can read). The note is added through `add_site_feedback_text`, which only fills an empty note on a row from the last day. Migration `20261230220000_site_feedback.sql`.
  - To read it: `select created_at, vote, feedback, user_email, meta from site_feedback order by created_at desc;`
- **Menu:** no numbers, everything centered.
- **Home:** all text centered. Manifesto reads "Every comedian you LOVE started with 5 shaky minutes at an Open Mic" with no period.
- **Tickers:** both strips (tonight's mics and the rooms strip) have no mic icons and can be swiped or scrolled. Shared loop: `useAutoScroll.ts`.
- **Numbers:** 15,000 monthly visitors in one thin wide box (the only typed-in number), then four live squares in a 2 by 2 block: cities with active mics (with their names), mics listed, rooms running, inactive or cancelled (links to /historical-mics). They come from `mic_list_counts_v2()` (new, beside the old function). Small towns roll up into their scene: Island Park and Montclair count as NYC, Upstate NY as Hudson Valley, Riverside and Rancho Cucamonga as LA. Austin has no active mics, so it shows 3 cities until it does.

### Mic cards, historical mics, numbers take 2, rooms strip (Dec 30, 2026)
- **Mic cards:** the price is plain (not bold) and the stage time sits right under it as "3-5 min" or "5 min" (no "sets"; `formatStage` in `micRowFormat.ts`). The day and time line no longer repeats the stage time. Confirm and Report are a darker grey. The action buttons are smaller (34px), and the button that used to say "Sign-up info" now says "Register" too (it still opens the details when there is no sign-up link).
- **Mic list spacing:** the list starts right under the top bar, the empty space the Mic of the Day spot used to reserve (160px) is gone (it now takes only the room it needs), and the count line sits closer to the cards.
- **Historical mics:** intro, then the map (now the default view), then the filters and list, then "Is that mic still on?". Skipping this week shows one line per mic (name, time, venue, host's Instagram) two across on wider screens, with a Details button per row and a "Show all details" button that opens every row. The host handle is matched from `mics.json` by slug, so no extra database read.
- **Numbers:** 15,000 monthly visitors is now the biggest number on the page; the four live numbers are small rectangles in a 2 by 2 block, and cities reads as three lines (3 / cities / NYC, LA, Hudson Valley).
- **Rooms strip:** each room shows its day and start time in tiny blue type above the name, and tapping it opens that mic's page.
- **Why the Supabase tests "fail":** every database test here ends with `raise exception 'TEST RESULTS ...'` on purpose. Raising an error makes Postgres throw away everything the test did, so test rows never stay in the database (the add-only rule). The numbers in the error message are the test's answer.

### Beta form for fans and producers too (Dec 30, 2026)
- `/new/beta` (Get the app) now starts with "I am a..." checkboxes: Comedian, Comedy fan, Comedy producer (pick any mix). Everyone gives email and phone. Comedians also get the stand-up questions (years, sets a week, money spent or earned), fans get "comedy shows you go to a month", producers get "your show's name or Instagram". Those extra questions only show when that box is ticked.
- New sign-ups go to `app_beta_signups_v2` (new table beside the old one, which keeps its comedian-only rows). Migration `20261230240000_app_beta_signups_v2.sql`. To read: `select created_at, roles, email, phone, years_standup, sets_per_week, shows_per_month, producer_show from app_beta_signups_v2 order by created_at desc;`

### Beta form v3: questions per role (Dec 30, 2026)
- `/new/beta` asks everyone for **name, email, phone**, then shows a block of questions for each box ticked:
  - **Comedians:** years doing stand-up, times on stage a week, money spent or earned on mics a week.
  - **Comedy fans:** 3 favorite comedians, shows in the past year, money spent on shows in the past year, where they have seen comedy (comedy club, bar, theater, arena or stadium, Instagram, YouTube, TikTok, other social media, other venue), and an optional favorite comedy memory.
  - **Producers:** shows a year and ticketing site are required (Ticketmaster, SeatEngine, Eventbrite, Posh, Partiful, or other with a name box). Optional: fees, yearly revenue, yearly costs, your profit, other digital tools, audience demographic, biggest complaint.
- Ticking a known ticketing site fills in its fees (the producer can edit them). The fee notes live in `src/pages/new/betaQuestions.ts` with where each came from, checked Dec 30, 2026: Eventbrite US 3.7% + $1.79 per ticket plus 2.9% processing per order; Posh 10% + $0.99 per ticket; Partiful depends on event size and price and is not published as one rate; Ticketmaster and SeatEngine are set per venue. Update them there if the sites change prices.
- Saves to `app_beta_signups_v3` (name, email, phone, roles, plus an `answers` column with each role's answers). Migration `20261230250000_app_beta_signups_v3.sql`. To read:
  `select created_at, roles, name, email, phone, answers from app_beta_signups_v3 order by created_at desc;`
- The previous version of the page is kept as `NewBetaRolesClassic.tsx` (not routed). Rows from earlier versions stay in v1 and v2.

### Show pages (/s/:slug): who sees what (checked Dec 30, 2026)
- **Producers** (admins, or whoever submitted the show) get Show, Lineup (editable), Tickets and Crew & ads, plus a note saying only they see those.
- **Crew** added on Crew & ads get Show and a read-only Lineup.
- **Everyone else** has to sign in and then sees only the Show tab: title, venue, time, image and the lineup names with Instagram handles. No ticket buyers, no money, no editing.
- This is enforced in the database, not just hidden in the page: `get_show_page` returns `role` from `show_role()`; lineup and crew tables only let producers edit and crew read; the `show-orders` function (ticket buyers) returns 403 unless `show_role` is `producer`. Tested Dec 30 as a random signed-in user: role empty, 0 crew rows, 0 lineup rows readable.

### Dropdown arrows with breathing room (Dec 30, 2026)
- Every plain dropdown (`<select>`) on the site now draws its own chevron 14px in from the right edge with 40px of right padding, so the arrow never touches the border (global rule at the bottom of `src/index.css`; light chevron on dark surfaces). Dropdowns that already draw their own arrow (`appearance-none`, `.mq-select`) keep theirs; the menu's city and theme dropdowns got a little more room too.
- Historical mics filters: the three dropdowns and the Map/List button are now the same size (two per row on phones, 180px each on wider screens). "Running now and past" now reads "Now and past" so it fits.
- CLAUDE.md has the rule: dropdown arrows never touch the edge.

### NYE door list password and public lineup (Dec 30, 2026)
- **/admin/tickets:** admins still see every Stripe order. Anyone else gets a "Door list" box: type the password **NYE** (any case) and the NYE ticket list opens with names, ticket counts, ticket type and amount paid. No emails. The password is checked by a new edge function, `ticket-door` (`supabase/functions/ticket-door`), not by the page, so the list cannot load without it; a wrong password waits a second before answering. To change the password without touching code, add a Supabase secret `TICKET_DOOR_PASSWORD`.
- **/nye:** a "The lineup" card for everyone: Host Ari Shield; comedians Liz Glazer, Eitan Levine, Adam Malev (@adammalev), Dovi Neuburger (@dovineuburger). Edit `NYE_SHOW.lineup` in `src/pages/NYE.tsx`. The old "See the lineup" link (to the sign-in page /s/nye) was replaced by this card.

### NYE playbill at comediq.com/playbill (Dec 30, 2026)
- New page `src/pages/Playbill.tsx` (+ `playbill.css`), route `/playbill`. A yellow "Run Of Show" band (black text) sits at the top. Below it is a playbill you flip through: swipe, tap the arrows or use the arrow keys, and the page folds over from the left edge like paper (plain swap with reduced motion).
- Pages: cover (show, date, venue, times), host Ari Shield, Liz Glazer, **ad page**, Eitan Levine, Adam Malev, Dovi Neuburger, thank-you page. Comedians after the host are alphabetical by last name and the cover says "in no particular order", so the running order is not revealed. The ad sits between the first comedian and the second.
- Bios are 3-4 sentences written from public bios and press (checked Dec 30, 2026), each with an Instagram link: @lizglazer, @eitanthegoalie, @malevcomedy, @dovineuburger. Ari Shield's bio is short and has no Instagram yet: only his podcast (The Ari Shield Show) and producing turned up publicly. Edit `PAGES` in the file to change any of it.
- The ad: fill in `AD` at the top of `Playbill.tsx` (sponsor, tagline, body, button text, link). Until then the page reads "Ad space, reserved for tonight's sponsor, a local kosher business."
- Links to it: the lineup card on /nye ("Read the playbill"), the Stripe checkout text under the pay button and the Stripe receipt line (nye-checkout v11), and the confirmation email plus its Stripe-receipt fallback (nye-confirm-emails v9). Buyers who already got their email were not re-sent anything.

## Fancy listing: /fancy (2026-12-30, explained simply)

A mic page that works like an invite page (the kind Partiful makes). The first one is "so chill mic".

**What it is today: a preview.** Think of a play kitchen. Every button works, but no real food gets cooked. What you type stays in your own browser. Nothing goes to Supabase and no texts are sent.

**Where the pieces are.**
- `src/config/fancyListings.ts`: the facts about each mic (name, time, spots, flyer). Add a mic here and it gets `/fancy/<name>`.
- `src/pages/Fancy.tsx`: the page and all its buttons.
- `src/pages/fancy.css`: the colors and the floating lights.
- `src/App.tsx`: the two addresses, with the site's menu and footer hidden on them.

**What you can try.** RSVP (Going, Can't go, Maybe), pick a spot number, waitlist, comments, hearts, replies, photos, reminders, share. "Host view" (top right) changes the theme, spots, privacy, password, questions, polls and sends a pretend text blast. "Reset preview" starts over.

Host view can also edit the title, time, description, host name, links, music link and background color, turn RSVPs off, mark the mic weekly, and export the guest list as a spreadsheet file.

**Not real yet.** Signups shared between people, text messages (they cost money per text) and phone login.

**Rules.** No real guest names or faces. The page is hidden from Google (noindex) and nothing links to it. The flyer is loaded from the host's own public listing; take it down if the host asks.

### Summarize Section: 2026-12-30 (/fancy)
- Read the live Partiful listing for "so chill mic" and built the same page at /fancy as a preview, plus a pick-your-spot lineup.
- Next step: show the host. If she says yes, make signups real with new (add-only) Supabase tables.

## Fancy listing, round 2 (2026-12-31, explained simply)

**What changed:** /fancy now copies the things a Partiful *host* sees, not just the guest page.
There are two pages: `/fancy/so-chill-mic` and `/fancy/zodiaco-remixes`.

**Where the pieces live**
- `src/config/fancyListings.ts`: one card of facts per event. Add a card, get a page.
- `src/pages/Fancy.tsx`: the page you look at (guest view, host view, edit mode).
- `src/pages/fancy/Settings.tsx`: the host's "Event Settings" list.
- `src/pages/fancy/Sheet.tsx`: the panel that slides up from the bottom.
- `src/pages/fancy/state.ts`: what the page remembers, plus small helper math.
- `scripts/prerender-head.mjs`: makes the flyer show up when you text the link.

**How it remembers things:** like a notebook inside *your* phone's browser. Nobody else sees it.

**Money:** if a host types a Venmo, Cash App, PayPal or GoFundMe name, the Pay buttons open
that real app. The money goes straight to the host. Comediq takes nothing and cannot check it
arrived, so the guest ticks "I sent the payment".

**Still pretend:** texts, reminders, other guests, mutuals, the password lock, and co-host
accounts. Selling checked tickets (Stripe) is not built.

### Summarize Section: 2026-12-31 (/fancy round 2)
- Added from Adam's screenshots: share cards, guest list tabs, Interested, Your RSVP card,
  photo Capture and Upload, comment reactions, host bar, edit mode with fonts and extra
  sections, theme and effect pickers, Event Settings, Chip In payments, questionnaire.
- Added the Zodiaco Remixes party as a second page.
- Clicked through at 390, 820 and 1280 wide with no errors and no sideways scroll.

### Guest list first, money on its own page (Dec 31, 2026)
- **/admin/tickets** is the guest list: names and ticket counts, no money. Door password **NYE** (admins are signed in and also see emails).
- **/admin/tickets/money** asks for the password **Epstein**, then shows the money. The `ticket-door` function only sends real amounts when that password is right.
- For admins the money password is a screen lock: their account can already read the sales.

### DOVICOMP comp code (Dec 31, 2026)
- **DOVICOMP** at the comediq.com/nye checkout takes $44.00 off, once. That is one free general ticket. Extra tickets on the same order are full price.
- Comps live in the `COMPS` list in `supabase/functions/nye-checkout/index.ts`. Do not use a 100% off code: it would make every ticket in the order free.

### One ticket page, two passwords (Dec 31, 2026)
Replaces the separate money page. **comediq.com/admin/tickets**, guest list first:
- **NYE:** names, ticket count, ticket type, promo code, and ticket revenue without the 10% processing fee.
- **EPS:** all of that plus emails (until Jan 3), what each order paid, processing and Stripe fees, net, and a CSV.
- Signed-in admins skip the password and see the guest list, then the money report.
- The old money page is archived as `src/pages/admin/TicketMoney.tsx.archived`.

### 70 ticket limit and waitlist (Dec 31, 2026), explained simply
- The 7 PM show has 70 seats on comediq.com/nye. At 60 sold the page says "10 tickets left", then "Fewer than 10".
- At 70 it says sold out. New buyers only get a card **hold** (the money is set aside, not taken) and are told a 9 PM show might be added.
- To give someone a seat: Stripe dashboard, Payments, open the uncaptured payment, **Capture**. To let them go: **Cancel** (or do nothing, the hold expires by itself).
- The limit is `CAP` in `nye-checkout`. Tickets sold on the Grisly Pear's own site are not counted.
- The waitlist email is in `nye-confirm-emails`. It needs a working `RESEND_API_KEY`.

### Summarize
- Added the seat limit, the low ticket notice, the sold out waitlist and its email.

- Dec 31: on the password ticket list, meet & greet buyers are listed first, waitlist last.

### Personal tickets at comediq.com/myticket (Dec 31, 2026), explained simply
- Every order gets a secret code. Its link `comediq.com/myticket?t=<code>` shows the buyer's name, how many people it admits, a ticket number and a QR code.
- The code is worked out from the Stripe order (`my-ticket` function), so nothing is saved anywhere.
- The door still checks **names**. The door list shows the same ticket number. The QR only reopens the ticket; there is no scanner.
- `comediq.com/myticket?demo=1` shows a made-up sample.

### Summarize
- Added the ticket page, its function, and ticket numbers on the door list.

## comediq.com/playbill (NYE booklet, organized Dec 31, 2026)

It is a little book you swipe. Pages: cover, tonight's schedule, one page per comedian, the sponsor ad, links, goodbye.
Three buttons under the book jump to Tonight, Comedians or Links.

- **Change words:** edit `PAGES`, `SCHEDULE` or `LINKS` in `src/pages/Playbill.tsx`.
- **Add a photo:** save it as `public/events/nye/first-last.jpg` (like `liz-glazer.jpg`). No code needed.
- **Add the sponsor:** fill in `AD` at the top of the same file.
- **Private stuff:** the public book only links to `/admin/tickets`, which asks for a password.

### Summarize
Added schedule, links, jump buttons, comedian websites, and photos for Adam and Dovi. Later on Dec 31: added Ami Kozak, photos for everyone (cropped from the posters), a new flyer (`nye-2026-poster-v3.jpg`), and made the yellow bar a rounded card as wide as the top menu. The sponsor is still needed.

- Dec 31: the door list password box on /admin/tickets now shows what you type, so nobody guesses at typos at the door.

- Dec 31: Ami Kozak's playbill page leads with his stand-up and links his YouTube clip (the `video` field on a person in Playbill.tsx).

## Playbill editing and LaughPass (Dec 31, 2026)
- A comedian signs in on Comediq. If the name on their account (or their stage name) matches a name on the playbill, their page shows an **Edit my page** button.
- They can change their name, blurb, Instagram, picture and up to 3 links. Saves go to the `playbill_edits` table and appear right away.
- The first account to save a page keeps it. To undo a bad edit, set `hidden = true` on that row; the page goes back to the original text.
- The LaughPass page sends people to the `laughpass-monthly` function, which opens a Stripe checkout for $20.00 a month (1 show a month). Stripe is the member list.

### Summarize
Comedians can fix their own playbill page, and the playbill now sells LaughPass.

- Dec 31: typed text on the door list password box was white on white (the site defaults to dark mode). The door list now uses `useLightPage()` like other light pages. Use it on any new light page that has a form.

- Dec 31, 6 PM: Liz Glazer is off the bill (her page is kept in `ARCHIVED` in Playbill.tsx), Daniel Geneen is added, and there is a new after party page: Seventeen (formerly 1 OAK), 453 W 17th St, tickets on spkeasy.

## NYE sold out (Dec 31, 2026)

The venue said the room is full. comediq.com/nye now says "sold out" and offers one thing: a meet & greet waitlist spot ($65.00 plus fee). It is a card hold, not a charge. The checkout itself (`nye-checkout`) also refuses anything else, so old links cannot buy a ticket. All talk of a 9 PM show is removed.

**Summary of this change:** page, home listing, link preview, checkout and waitlist email all say sold out.

## Emails must end in .com (Dec 31, 2026)

Type an email that does not end in `.com` (like `name@gmail.coms`) and the site says "Please use an email that ends in .com" and will not send the form. The rule lives in one file, `src/lib/comOnlyEmail.ts`. Signing in on `/auth` still allows older .edu or .org accounts, but typos like `.coms` are refused there too. Stripe's own checkout page is not covered, because Stripe controls it.

**Summary of this change:** one site-wide guard on every email box.

## Show mics (Jan 1, 2027)

A **show mic** is a show that turns into an open mic when it ends. We recommend 1 hour of show, then 1 hour of mic.

1. The person who listed the show taps **Add the mic after my show** (after publishing, or from Manage).
2. The database (`make_show_mic`) creates a normal mic that starts when the show ends, with Comediq sign-up on. The mic remembers its show (`show_id`) and the show remembers its mic (`show_mic_id`).
3. On Perform it says "Show mic" and sits first among mics with the same start time.
4. **Submit as Mic of the Day** (`show_mic_of_the_day`) pins it free if nobody else holds that date.

**Summary of this change:** one button turns a show into a show mic. Needs migration `20270101200000_show_mics.sql`.

## Home page painting fix (Jan 1, 2027)

Frosted glass means the computer has to re-blur whatever is behind a box every time it moves. Too much of that and Chrome can leave holes in the page. So the new site (`.nq` in `src/components/new/newSite.css`) turns the blur off and makes the top bar almost solid.

**Summary:** Adam saw a half-drawn top bar and blank stripes. We could not reproduce it on our own copy, so this removes the most likely cause. If it still happens after Publish, look next at the sticky sky (`NewSky.tsx`) and the scrolling photo rows.

## Fancy listing, round 3 (2027-01-01, explained simply)

**Looks:** the guest page now copies the original's layout. On a computer: a thin menu on the
left, words in one column, the flyer on the right with round RSVP buttons. On a phone: title,
flyer, then the details, with a small menu at the bottom.

**Speed:** the build writes the title and flyer straight into the page's HTML
(`scripts/prerender-head.mjs`), so you see something before the app finishes downloading.

**Moved:** "Pick your spot" is now a dropdown inside the RSVP panel. "Remind me" and "Share"
live under the round "..." button.

**Not copied on purpose:** their logo, their paid fonts, and real people's profile photos.

### Summarize Section: 2027-01-01 (/fancy round 3)
- Adam saw a long blank load and a page that did not look like the original.
- Rebuilt the layout from the live page at computer and phone widths. Added the instant first paint.

## Map like the app, and lined-up mic cards (2027-01-01, explained simply)

**Map:** one full-screen map on every device, like the app. Filter, Map / List and Locate sit on
top, then Tonight / This week / All mics. Tap a circle to see that room's mics. There is no bottom
drawer and no side list (`src/pages/OpenMics.tsx`). The old drawer and side-list files are still in
the repo, just not used on this page.

**Cards:** price is always first, stage time second, any cost note third, in a fixed-width column
(`src/components/mic/micListTheme.css`). The full cost note and the "Verified" date now show on the card.
Dislike, Skipping this week and Share are still under the "..." button.

On computers the round phone menu is hidden on Open Mics, because the top bar already does its job.

### Summarize Section: 2027-01-01 (map and cards)
- Adam asked: fix the covered map, make it look like the app, compare with the old cards, line up $ and stage time.
- Checked at 390, 820 and 1210 wide: price, stage time and Register each share one position.

## Add a listing: the covered button (2027-01-01)

**What broke:** on phones, the floating menu at the bottom sat on top of the
"Preview listing" button, so hosts filled out the form and could not go on.

**Fixed:**
- The floating menu is hidden on the add-a-listing page on phones
  (`V3Layout.tsx`). The back and close buttons still get you out.
- Free shows (price 0) no longer need a ticket link, and words like "n/a" are
  not saved as a link.
- The show form was saving every show as "Free", even paid ones. It now saves
  the price the host typed.

**Summarize Section:** A menu was covering a button. We moved the menu out of
the way and fixed two small ticket mistakes found next to it.
## Confirm, report and points (Jan 1, 2027)

- **Confirm** saves a row in `mic_confirm_taps` and refreshes the mic's "Last confirmed" date.
- **Report** saves a row in `mic_reports` (read on the admin page). "Not running" also adds a flag in `mic_flags`; two people in one month takes the mic off the list.
- **Points** from both go through `award_mic_point`, which now only the server can call.
- **Known gap:** those points land in `user_points`, but the profile page reads `profiles.points_balance` and `points_ledger`, so they do not show yet.

**Summary:** walked through the flow with Adam and locked the point-giving function.

## Tonight's shows, NYE card, small phones (2027-01-01)

- The Laugh tab now decides "today" by New York time. Before, it used London-style
  time, so a show vanished at 7pm on its own night.
- The sold out New Year's Eve card stopped showing (`showUntil` is Dec 31).
  Nothing was deleted; `/nye` still works.
- The first-time Welcome popup now scrolls on small phones.
- Tested adding a mic and a show on two phone sizes with a fake login and a
  blocked database. Both published.

**Summarize Section:** Adding a mic or show works on a phone, and tonight's show
stays up tonight.

## Big Chuckles: flyer, Fancy page, guest list (2027-01-01)

- Shows listed by a host now show their flyer on the Laugh tab card.
- `/fancy/big-chuckles` is a party-style page for Rene's night. Its RSVP
  buttons are still a preview (saved only on that phone). The two blue buttons
  at the top go to the real show and mic.
- Real show reservations now save (the database rules were never turned on).
- The host sees who reserved under Manage, then the show. Mic sign-ups are on
  the mic's own page under "Tonight's list".

**Summarize Section:** Rene got a flyer, a pretty page, and a real guest list.
