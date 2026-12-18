# Comediq bug audit

Audited 2026-11-10 on branch `design/storytime-redesign`. Read-only: nothing was edited, merged or deployed.

**How to read the labels**

- **CONFIRMED** means I traced it end to end in the code in this repo.
- **SUSPECTED** means the code looks wrong but I could not finish the trace.
- I did not query the live Supabase database or call any deployed function. Every database finding describes what the migrations in `supabase/migrations/` say. If someone changed a policy by hand in the Supabase dashboard, the live state may differ.
- Data findings come from `public/mics.json` as committed on this branch (last changed 2026-10-26, 417 mics).

---

## Top 5 bugs, ranked by user impact

1. **Anyone on the internet can lock any user out of their account.** The `create-email-account` function takes an email with no login required and, if asked, overwrites that account's password with a random one. That includes your admin account.
2. **Names, phone numbers and emails on signup sheets are readable by anyone.** The database rule for signup sheets lets any visitor, logged in or not, read every row for an active event, including the phone column.
3. **Anyone can publish unlimited live listings with no login and no throttle.** The add-a-mic function puts a row live for every visitor immediately. A script could flood the directory with fake mics, and comics would show up to rooms that do not exist.
4. **Mics added outside the four city buttons disappear for everyone.** A mic whose city comes back as "Island Park" or "Riverside" matches none of NY / HV / LA / ATX, so no visitor can ever see it in the list. Four live mics are in this state now.
5. **A start time typed without AM/PM is read as morning.** "8:00" becomes 8 AM. The mic sorts to the top of its day, gets labelled daytime, and shows in "Next" at the wrong time. Four live mics have this now.

---

## Full list

### High

#### H1. Unauthenticated password reset on any account — CONFIRMED
- **Files:** `supabase/functions/create-email-account/index.ts` lines 81-96 and 112-137; `supabase/config.toml` (`[functions.create-email-account]`, `verify_jwt = false`)
- **Code:**
  ```ts
  const { email, prepareExisting } = await req.json().catch(() => ({ email: '' }))
  ...
  if (isDuplicateEmailError(error)) {
    if (shouldPrepareExisting) {
      await confirmExistingUser(normalizedEmail)
    }
  ```
  ```ts
  body: JSON.stringify({
    email_confirm: true,
    password: createTemporaryPassword(),
  }),
  ```
- **What breaks:** The function never checks who is calling or whether the account is unconfirmed. The web app only sends `prepareExisting: true` for unconfirmed accounts (`src/pages/Auth.tsx` lines 434-437), but that check lives in the browser. A direct POST with any registered email replaces that user's password. It also tells the caller whether an email has an account (`status: 'exists'` vs `'created'`), and creates pre-confirmed accounts for emails nobody verified.
- **Smallest fix:** In `confirmExistingUser`, read the user first and return without changing anything when `email_confirmed_at` is already set.

#### H2. Signup sheet phone numbers and emails are public — CONFIRMED (in migrations)
- **Files:** `supabase/migrations/20251125222255_bcd78fa2-c4bf-43e0-9091-0b6edf2aac4a.sql` lines 107-114; `supabase/migrations/20260324212009_6d907c57-53b9-4f2f-9400-d1923da354bf.sql` lines 7 and 17-21; `supabase/migrations/20260812001000_grant_signup_sheet_access.sql` line 2; `src/api/signups.ts` line 245
- **Code:**
  ```sql
  CREATE POLICY "Anyone can view signups for active events"
  ON public.mic_signups FOR SELECT
  USING ( event_id IN ( SELECT id FROM public.mic_signup_events WHERE is_active = true ) );
  ```
  ```sql
  GRANT SELECT ON public.mic_signups TO anon, authenticated;
  ```
  ```ts
  guest_phone: signupInfo?.phone?.trim() || null,
  ```
- **What breaks:** The grant covers the whole table, so `guest_phone` and `guest_email` are readable by anyone holding the public anon key (which ships in the site's JavaScript). No later migration drops either policy.
- **Smallest fix:** Replace the table-wide grant with a column grant that leaves out `guest_phone` and `guest_email` for `anon` and `authenticated`. Hosts already have their own policy and RPC (`get_mic_slot_host_view`).

#### H3. Anyone can publish live listings with no limit — CONFIRMED
- **Files:** `supabase/migrations/20261014120000_add_open_mic_rpc.sql` lines 20-25, 39-40, 53, 61
- **Code:**
  ```sql
  left(trim(p->>'day'), 20),
  left(trim(p->>'start_time'), 20),
  ...
  true, 'trial', now(), auth.uid(), 0
  ...
  grant execute on function public.add_open_mic(jsonb) to anon, authenticated;
  ```
- **What breaks:** Open posting is the intent, but nothing throttles it and nothing checks the values. `day` can be any 20 characters, `start_time` any 20 characters. Each row is `active = true` right away, and `fetchRecentFromSupabase` (`src/hooks/useOpenMics.ts` lines 131-142) pushes it to every visitor within one page load.
- **Smallest fix:** Inside the function, reject a `day` that is not one of the seven weekday names, and refuse when the same caller (or anon as a whole) has inserted more than a handful of rows in the last hour.

#### H4. Open AI endpoint that bills you per call — CONFIRMED
- **Files:** `supabase/functions/parse-mic-data/index.ts` lines 14-15 and 85-92; `supabase/config.toml` (`[functions.parse-mic-data]`, `verify_jwt = false`)
- **Code:**
  ```ts
  const { text, images } = await req.json();
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  ...
  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
  ```
- **What breaks:** No login and no admin check. Anyone who finds the URL can send text and images to Gemini on your Lovable AI balance. This is an admin import tool that the public can call.
- **Smallest fix:** Set `verify_jwt = true` and add the same admin check the `admin-dispatch-*` functions use.
- **Related, SUSPECTED:** `parse-notes` and `parse-mic-updates` have `verify_jwt = true` but no user check in the code (`parse-notes/index.ts` line 64, `parse-mic-updates/index.ts` line 45). The public anon key is itself a valid JWT, so these are probably callable by anyone too. I did not test it.

#### H5. Users may be able to make themselves admin or premium — SUSPECTED
- **Files:** `supabase/migrations/20260513170000_add_roles_and_credits.sql` lines 20-23; compare `supabase/migrations/20250728153905-97a2d7b5-7b48-4ace-a399-24642835f784.sql` lines 6-14
- **Code:**
  ```sql
  CREATE POLICY IF NOT EXISTS "profiles_update_own"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
  ```
- **What breaks:** The older policy blocks changing `isadmin`. This newer one has no such guard, and Postgres allows a write if any one policy allows it. If it is live, a signed-in user can set their own `isadmin`, `subscription_plan` and `credits_balance`. This is the same mistake `20261004120000_narrow_open_mic_update_policy.sql` describes and fixes for the mics table.
- **Why only suspected:** `CREATE POLICY IF NOT EXISTS` is not valid Postgres, so this migration may have failed and the policy may not exist. Check with `select policyname, with_check from pg_policies where tablename = 'profiles';`.
- **Smallest fix:** If the policy is there, `DROP POLICY "profiles_update_own" ON public.profiles;`.

### Medium

#### M1. Mics outside the four city values are invisible — CONFIRMED
- **Files:** `src/pages/OpenMics.tsx` lines 83-88 and 403; `src/components/host/VenueAutocomplete.tsx` line 62
- **Code:**
  ```ts
  const matchesCity = mic.city === filters.city;
  ```
  ```ts
  else city = ctx.text;
  ```
- **What breaks:** The add-a-mic form stores whatever town name Mapbox returns. The list only shows mics whose city is exactly `New York`, `Upstate NY`, `Los Angeles` or `Austin`. Live now: "Wreck the mic @ the Wreck" (Island Park), "The Workout" and "The Barrel Room" (Riverside), "Carp Tarp" (Rancho Cucamonga). The person who adds the mic sees it, because the page switches their filter to the new city (`OpenMics.tsx` lines 601-603). Nobody else can.
- **Smallest fix:** In `extractMapboxLocation`, do not take the town name. Map by state only: NY to `New York`, CA to `Los Angeles`, TX to `Austin`. Then correct the four rows.

#### M2. Start time accepts anything, and bare times read as morning — CONFIRMED
- **Files:** `src/components/EditableMicCard.tsx` lines 123 and 220-225; `src/utils/micCheckin.ts` line 35
- **Code:**
  ```ts
  if (!startTime.trim()) newErrors.startTime = 'Start time required';
  ```
  ```ts
  const match = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?$/i);
  ```
- **What breaks:** The only check is "not empty". The parser treats a time with no AM/PM as 24-hour. Live now: "Second Draft" `6:00`, "Wreck the mic @ the Wreck" `8:00`, "Wednesday at Westside" `12:30`, "Blow Me" `10:00pm` with end time `11:00`. Three more mics have a blank or broken end time ("Eiffel Tower", "The Secret Mic", "Cackling Crowe Entertainment" `9`).
- **Smallest fix:** In `validate()`, require the start time to match `H:MM AM/PM`. Then correct the four rows.

#### M3. Returning visitors see the previous visit's mic list — CONFIRMED
- **Files:** `public/sw.js` lines 63-80 and 120-124; `src/hooks/useOpenMics.ts` lines 144-148
- **Code:**
  ```js
  if (cached) return cached;
  ```
  ```ts
  return [...base.filter((m) => !recentIds.has(m.id)), ...recent];
  ```
- **What breaks:** The service worker answers `/mics.json` from its cache first and refreshes in the background. So the list a returning logged-out visitor sees is always one visit old. The live top-up only adds mics submitted in the last 30 days. It does not remove a mic that was cancelled or fix one whose time changed. A room that closed yesterday still shows as running tonight.
- **Smallest fix:** In `sw.js`, serve `/mics.json` network-first and fall back to the cache only when the network fails. The offline case still works.

#### M4. "Next" uses the phone's clock, not the mic's city — CONFIRMED
- **Files:** `src/pages/OpenMics.tsx` lines 225-227
- **Code:**
  ```ts
  const now = new Date();
  const currentDay = now.toLocaleDateString("en-US", { weekday: "long" });
  const currentTimeMinutes = now.getHours() * 60 + now.getMinutes();
  ```
- **What breaks:** A comic in LA browsing New York mics (or the reverse) gets "Next" and "finished today" off by three hours, and off by a day near midnight. The site lists two time zones (95 LA mics, 302 NY).
- **Smallest fix:** Compute `now` in the selected city's zone, the way `resolve-motd` already does with `Intl.DateTimeFormat(..., { timeZone: 'America/New_York' })`.

#### M5. Expired labels still in live mic names — CONFIRMED
- **Source:** output of `python scripts/ingest/report_stale_labels.py` against this branch's data
- **What breaks:** 8 names carry dates that have passed. "Sick Hat \*Final: 9/16 & 10/7\*" ended five weeks ago and is still listed as active. "Skin Tag \*SKIPS 9/14\*". Four "\*Show Dependent\* 9/10 Fear City Mic" rows. Two Rose mics still say "\*Starts 10/29\*".
- **Smallest fix:** Rewrite those entries in `scripts/ingest/open_mic_updates.json`, and deactivate Sick Hat.

#### M6. The whole site ships as one 3.9 MB JavaScript file — CONFIRMED
- **Files:** `src/App.tsx` lines 12-66; `dist/assets/index-BZjrTScJ.js` (3,911,917 bytes, built Nov 4)
- **Code:**
  ```ts
  import AdminInterface from "./pages/AdminInterface";
  ```
- **What breaks:** Every page is imported up front, so a phone on the subway downloads the admin dashboard, the charts and the map library before it can show a list of mics.
- **Smallest fix:** Wrap `AdminInterface`, `DevView`, `Wrapped` and the map pages in `React.lazy`. No other change needed.

#### M7. Typing a venue by hand files the mic under New York — CONFIRMED
- **File:** `src/components/host/VenueAutocomplete.tsx` lines 221-230, and line 131 (`bbox=-74.3,40.45,-73.65,40.95`)
- **Code:**
  ```ts
  city: 'New York',
  ```
- **What breaks:** The Mapbox lookup only searches a box around NYC. An LA or Austin host whose venue is not already in the database has to use the manual option, which hardcodes New York. Their mic then shows in the wrong city.
- **Smallest fix:** Add a city picker to the manual path, defaulting to the city filter the user is already on.

### Low

#### L1. A stale link makes the list page re-render forever — CONFIRMED
- **File:** `src/pages/OpenMics.tsx` lines 195-219
- **Code:**
  ```ts
  }  else {
    retries = 0;
    setVisibleCount(visibleCount + 100)
  }
  ```
- **What breaks:** Open `/open-mics#some-mic-that-no-longer-exists`. The page looks for the element, fails, raises the count, and the effect runs again. It repeats about every 1.5 seconds for as long as the tab is open.
- **Smallest fix:** Stop when `visibleCount` is already at or past the number of mics.

#### L2. A bi-weekly or monthly mic that ran earlier today is checked against the wrong date — CONFIRMED
- **File:** `src/pages/OpenMics.tsx` lines 245-248 versus 335-338
- **Code:**
  ```ts
  return 7 * 24 * 60 + micStartMinutes - currentTimeMinutes;
  ```
  ```ts
  if (daysUntil < 0) {
    daysUntil += 7;
  }
  ```
- **What breaks:** One function says the next run is next week. The other still returns today. So a bi-weekly mic that ran at 5 PM today shows in "Next" as coming up in seven days, on its off week.
- **Smallest fix:** In `getNextOccurrence`, add 7 days when the day is today and the start time has passed.

#### L3. The cost filter resets itself when data reloads — CONFIRMED
- **File:** `src/pages/OpenMics.tsx` lines 137-142
- **Code:**
  ```ts
  useMemo(() => {
    setFilters((prev) => ({ ...prev, costRange: [0, maxCost] }));
  }, [maxCost]);
  ```
- **What breaks:** State is set inside `useMemo`. Whenever the max cost changes, for example when fresh data replaces the cached list, the user's cost range is thrown away.
- **Smallest fix:** Change `useMemo` to `useEffect`, and only widen the range if the user has not touched it.

#### L4. Austin is offered but empty — CONFIRMED
- **File:** `src/pages/OpenMics.tsx` lines 87 and 648
- **Code:**
  ```ts
  { label: "ATX", value: "Austin" },
  ```
- **What breaks:** There are zero Austin mics in the data. Picking ATX shows "No upcoming open mics found" and a "Clear All Filters" button that cannot help, since the city is kept. The page headline still promises Austin.
- **Smallest fix:** Remove the ATX option until Austin rows exist.

#### L5. 17 New York mics have no map pin — CONFIRMED
- **Source:** `public/mics.json`, rows where `latitude` is null
- **What breaks:** These mics appear in the list but not on the map. Examples: "Girl Dinner", "On The Wagon", "The Goated Mic", "So Chill", three at 241 East 24th Street.
- **Smallest fix:** Run `npm run geocode:open-mics`.

#### L6. `/dev-view` and `/admintest` have no route-level gate — SUSPECTED
- **Files:** `src/App.tsx` (routes `/dev-view` and `/admintest`); `src/pages/DevView.tsx` line 61; `src/pages/AdminInterface.tsx` line 294
- **What breaks:** `AdminInterface` does check `isAdmin` before rendering. `DevView` only reads `user`. The migration comment in `20261004120000` says it "serves an editable spreadsheet of every listing to anyone who finds the URL". Saves are now blocked by the database, so this is exposure, not damage. I did not read the full page.
- **Smallest fix:** Add the same `if (!isAdmin) return ...` line to `DevView`.

#### L7. Anyone can mark a mic cancelled, and the rate limit trusts a header the caller controls — SUSPECTED
- **File:** `supabase/functions/verify-mic/index.ts` lines 24 and 43-45
- **Code:**
  ```ts
  const clientIP = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  ```
- **What breaks:** No login needed, and the once-a-day limit is keyed on a hash of that header. I did not trace what a pile of `cancelled` votes does to a listing.
- **Smallest fix:** Require a signed-in user for `cancelled`.

#### L8. Possible public read of every profile column — SUSPECTED
- **File:** `supabase/migrations/20260806000000_grant_public_profile_display_fields.sql` lines 14-31
- **Code:**
  ```sql
  CREATE POLICY "profiles_public_display_fields_select"
  ON public.profiles FOR SELECT TO anon, authenticated USING (true);
  ```
- **What breaks:** The intent is that only `user_id`, `username` and `stage_name` are public, enforced by a column grant. That only holds if the default table-wide `SELECT` grant was removed from `anon`. No migration revokes it. If it is still there, `phone` and `stripe_customer_id` are readable by anyone.
- **Smallest fix:** `REVOKE SELECT ON public.profiles FROM anon;` then re-run the column grant.

#### L9. Possible duplicate listings — SUSPECTED
- **Source:** `public/mics.json`, same venue, day and start time
- "Tapped Comedy Open Mic" and "3RD Thursday's Comedy Open Mic" (Tapped Craft Beer, Thursday 8 PM). "Salty's Mic" and "Cackling Crowe Entertainment" (VFW Post 8691, Tuesday 7 PM). "BK Made Open Mic" and "Sheet Talkers" (BKLYN Made Comedy, Thursday 6 PM). These may be legitimate alternating weeks. Worth a look by someone who knows the rooms.

---

## Recurring costs

| Service | Where | Notes |
|---|---|---|
| Lovable AI gateway | `parse-mic-data`, `parse-notes`, `parse-mic-updates` | Usage-billed. Exposed to the public today (H4). |
| Twilio SMS | `scripts/send-host-confirmation-texts.ts` lines 77-81; `.github/workflows/host_confirmation_texts.yaml` | Per text. Runs daily, only sends when the repo variable `HOST_TEXTS_LIVE` is `true`. |
| Mapbox | `src/components/map/MapInitializer.ts`; `VenueAutocomplete.tsx` line 131; geocode scripts | Free tier, then billed per map load and per geocoding request. Restrict the token to comediq.us. |
| Stripe | `create-checkout-session`, `stripe-webhook` | Per-transaction fees only. Both webhooks verify the signature. |
| Supabase | everything | Plan plus egress. The static `mics.json` design keeps egress low for logged-out visitors. |
| GitHub Actions | 4 scheduled workflows (nightly, every 3 hours, daily, daily) | Free on a public repo. Uses paid minutes if the repo is private. |
| Fly.io | `pocketbase/fly.toml`, `pocketbase/Dockerfile` | A PocketBase server config sits in the repo next to `src/api/pb/`. If that app is still deployed and unused, it is a bill for nothing. I could not tell from the code. |
| Clerk | `@clerk/react` in `package.json`, `src/lib/clerkOAuth.ts` | Auth runs on Supabase. If a Clerk account exists it may be unused. |
| Vercel | `vercel.json`, `api/stripe-webhook.ts` | Hosting plan. |

---

## Opinions (not bugs)

- **Security lives in too many places.** Admin is decided by `profiles.isadmin` and by `user_roles`, policies are layered across 123 migrations, and two migrations exist only to undo earlier ones. One short file that states who can read and write each table, checked against `pg_policies`, would have caught H2, H5 and L8.
- **Functions default to open.** Nine of seventeen edge functions have `verify_jwt = false`. Flip the default: closed unless there is a written reason.
- **Free text is the root of the data bugs.** City, day, start time, cost and last-verified date are all strings typed by hand. `lastVerified` alone has four formats in live data (`07/13`, `08/10/26`, `04/13/2026`, `Unverified`). Dropdowns for day and city and a real time picker would remove M1, M2 and most of M7.
- **The same schedule logic is written three times.** `OpenMics.tsx`, `micOccurrences.ts` and `Landing.tsx` each decide whether a mic runs on a date, and they disagree (L2). `micKnownToRunOn` is the careful one. Use it everywhere.
- **`OpenMics.tsx` is 1,018 lines** and holds two near-identical render functions for list and map view. Not urgent, but every filter change has to be made twice.
- **Labels in names do not scale.** `*SKIPS 9/14*` in a title needs a person to remember to remove it. `frequency_custom_text` already supports dated exceptions. A skip date belongs there.
- **Two Stripe webhooks exist** (`api/stripe-webhook.ts` on Vercel and `supabase/functions/stripe-webhook`). Pick one and delete the other so a plan change is not processed twice or by stale code.

---

**The ONE bug to fix first: H1.** `create-email-account` lets a stranger reset anyone's password with a single request. It is a few lines to fix and nothing else on this list can lock you out of your own site.
