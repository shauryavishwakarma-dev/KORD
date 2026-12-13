-- 010_profiles_privacy_and_dm_parity.sql
-- 1. Protect profiles.email from other users via a public_profiles view + strict RLS
-- 2. Add edited_at & is_pinned to public.messages with DM UPDATE/DELETE RLS

-- Public profiles view (excludes email)
create or replace view public.public_profiles as
select
  id,
  username,
  avatar,
  bio,
  banner_color,
  presence_status,
  status_emoji,
  status_text,
  last_seen_at,
  created_at
from public.profiles;

grant select on public.public_profiles to authenticated;

-- Restrict direct SELECT on public.profiles to the authenticated user's own row
drop policy if exists "Profiles are viewable by authenticated users" on public.profiles;
create policy "Users can view their own full profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

-- DM message parity columns (Edit & Pin in 1:1 DMs)
alter table public.messages
  add column if not exists edited_at timestamptz,
  add column if not exists is_pinned boolean not null default false;

-- Allow either DM participant to update (status / pin / sender edit) and sender to delete
drop policy if exists "Receivers can update message status" on public.messages;
create policy "DM participants can update messages"
  on public.messages
  for update
  to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id)
  with check (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists "Senders can delete their own messages" on public.messages;
create policy "Senders can delete their own messages"
  on public.messages
  for delete
  to authenticated
  using (auth.uid() = sender_id);

grant delete on public.messages to authenticated;
