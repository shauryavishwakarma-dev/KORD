-- 011_lock_public_profiles_anon.sql
-- Revoke unauthenticated (anon) SELECT access on public.public_profiles

revoke select on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;
