-- 006_discord_features.sql
-- Additive migration for Discord-style Voice Channels, Channel Categories,
-- Role Colors, and User Profile Popouts.

-- 1. Update public.conversations with channel_type and category
alter table public.conversations
  add column if not exists channel_type text not null default 'text' check (channel_type in ('text', 'voice')),
  add column if not exists category text not null default 'TEXT CHANNELS';

-- 2. Update public.profiles with bio and banner_color
alter table public.profiles
  add column if not exists bio text default '',
  add column if not exists banner_color text default '#18181b';

-- 3. Update public.community_members with optional role_color
alter table public.community_members
  add column if not exists role_color text;

-- 4. Ensure authenticated role has full table permissions
grant select, insert, update, delete on public.conversations to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.community_members to authenticated;
