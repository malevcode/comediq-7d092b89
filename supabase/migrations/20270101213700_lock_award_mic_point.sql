-- Jan 1, 2027: award_mic_point was callable by anyone with the public key, so
-- anyone could hand themselves points. Only the server functions that already
-- call it (security definer, owned by postgres) need it. Applied live with
-- Adam's OK.
revoke execute on function public.award_mic_point(uuid, text, text, numeric) from public, anon, authenticated;
