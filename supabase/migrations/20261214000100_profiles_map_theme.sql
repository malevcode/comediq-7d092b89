-- Map look, set in Profile: 'auto' (by role), 'day' or 'night'.
-- Add-only. Comedians get Game Night on 'auto', everyone else Game Day.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS map_theme text NOT NULL DEFAULT 'auto';
