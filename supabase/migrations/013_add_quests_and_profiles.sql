-- 013_add_quests_and_profiles.sql
-- Discord-grade Profiles, Private User Notes, Quests, User Quests, User Cosmetics, and Discoverable Communities

-- 1. Extend public.profiles
alter table public.profiles
  add column if not exists pronouns text,
  add column if not exists banner_url text,
  add column if not exists avatar_decoration text,
  add column if not exists profile_effect text,
  add column if not exists custom_links jsonb not null default '[]'::jsonb,
  add column if not exists preferences jsonb not null default '{}'::jsonb;

-- Expose safe profile fields in public_profiles view (NO email, NO preferences)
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
  created_at,
  equipped_banner,
  equipped_frame,
  pronouns,
  banner_url,
  avatar_decoration,
  profile_effect,
  custom_links
from public.profiles;

revoke select on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;

-- 2. Extend public.communities for Discover Servers
alter table public.communities
  add column if not exists category text not null default 'Tech & Dev',
  add column if not exists is_public boolean not null default true;

-- Allow authenticated users to browse public communities in Discover
drop policy if exists "Authenticated users can view public communities" on public.communities;
create policy "Authenticated users can view public communities"
  on public.communities
  for select
  to authenticated
  using (is_public = true or owner_id = auth.uid() or public.is_community_member(id, auth.uid()));

-- Allow authenticated users to join public communities
drop policy if exists "Authenticated users can join public communities" on public.community_members;
create policy "Authenticated users can join public communities"
  on public.community_members
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.communities c
      where c.id = community_id and (c.is_public = true or c.owner_id = auth.uid())
    )
  );

-- 3. Private User Notes table
create table if not exists public.user_notes (
  owner_id uuid not null references auth.users(id) on delete cascade,
  target_user_id uuid not null references auth.users(id) on delete cascade,
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (owner_id, target_user_id)
);

alter table public.user_notes enable row level security;

drop policy if exists "Users can manage their own notes" on public.user_notes;
create policy "Users can manage their own notes"
  on public.user_notes
  for all
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

grant select, insert, update, delete on public.user_notes to authenticated;

-- 4. Quests catalog table
create table if not exists public.quests (
  id text primary key,
  title text not null,
  description text not null,
  category text not null default 'Social',
  action_type text not null,
  target_count integer not null default 1,
  reward_type text not null check (reward_type in ('badge', 'avatar_decoration', 'profile_effect')),
  reward_id text not null,
  reward_label text not null,
  accent_color text not null default 'var(--accent)',
  is_active boolean not null default true,
  expires_at timestamptz
);

alter table public.quests enable row level security;

drop policy if exists "Authenticated users can view quests" on public.quests;
create policy "Authenticated users can view quests"
  on public.quests
  for select
  to authenticated
  using (true);

grant select on public.quests to authenticated;

-- 5. User Quests progress table
create table if not exists public.user_quests (
  user_id uuid not null references auth.users(id) on delete cascade,
  quest_id text not null references public.quests(id) on delete cascade,
  status text not null default 'accepted' check (status in ('accepted', 'completed', 'claimed')),
  progress integer not null default 0,
  accepted_at timestamptz not null default now(),
  claimed_at timestamptz,
  primary key (user_id, quest_id)
);

alter table public.user_quests enable row level security;

drop policy if exists "Users can manage their own quest progress" on public.user_quests;
create policy "Users can manage their own quest progress"
  on public.user_quests
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.user_quests to authenticated;

-- 6. User Cosmetics (unlocked badges, avatar decorations, profile effects)
create table if not exists public.user_cosmetics (
  user_id uuid not null references auth.users(id) on delete cascade,
  cosmetic_id text not null,
  cosmetic_type text not null check (cosmetic_type in ('badge', 'avatar_decoration', 'profile_effect')),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, cosmetic_id)
);

alter table public.user_cosmetics enable row level security;

drop policy if exists "Authenticated users can view unlocked cosmetics" on public.user_cosmetics;
create policy "Authenticated users can view unlocked cosmetics"
  on public.user_cosmetics
  for select
  to authenticated
  using (true);

drop policy if exists "Users can insert their own unlocked cosmetics" on public.user_cosmetics;
create policy "Users can insert their own unlocked cosmetics"
  on public.user_cosmetics
  for insert
  to authenticated
  with check (user_id = auth.uid());

grant select, insert on public.user_cosmetics to authenticated;

-- 7. Seed 6 Kord-native quests
insert into public.quests (id, title, description, category, action_type, target_count, reward_type, reward_id, reward_label, accent_color)
values
  ('first-huddle', 'First Huddle', 'Join a voice or video huddle with friends or a channel.', 'Voice', 'huddle_join', 1, 'avatar_decoration', 'pulse-ring', 'Pulse Ring', 'var(--success)'),
  ('community-builder', 'Community Builder', 'Join or create a community server on Kord.', 'Community', 'server_join', 1, 'badge', 'pioneer', 'Pioneer', 'var(--accent)'),
  ('poll-master', 'Poll Master', 'Create or vote in 3 polls across any channel or DM.', 'Engagement', 'poll_action', 3, 'badge', 'decision-maker', 'Decision Maker', 'var(--warning)'),
  ('thread-explorer', 'Thread Explorer', 'Reply in 3 threaded conversations.', 'Conversation', 'thread_reply', 3, 'avatar_decoration', 'cyber-grid', 'Cyber Grid', 'var(--text-link)'),
  ('storyteller', 'Storyteller', 'Post a 24h story or react to 5 messages.', 'Expression', 'story_or_react', 5, 'profile_effect', 'aurora-glow', 'Aurora Glow', 'var(--accent)'),
  ('social-spark', 'Social Spark', 'Add a friend or send 10 messages in real time.', 'Social', 'message_or_friend', 10, 'avatar_decoration', 'solar-flare', 'Solar Flare', 'var(--warning)')
on conflict (id) do update set
  title = excluded.title,
  description = excluded.description,
  category = excluded.category,
  action_type = excluded.action_type,
  target_count = excluded.target_count,
  reward_type = excluded.reward_type,
  reward_id = excluded.reward_id,
  reward_label = excluded.reward_label,
  accent_color = excluded.accent_color,
  is_active = true;

-- 8. Server-verified Quest Reward Claim RPC
create or replace function public.claim_quest_cosmetic_reward(p_quest_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_quest public.quests%rowtype;
  v_uq public.user_quests%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_quest from public.quests where id = p_quest_id and is_active = true;
  if not found then
    raise exception 'Quest not found or inactive';
  end if;

  select * into v_uq from public.user_quests where user_id = v_uid and quest_id = p_quest_id for update;
  if not found then
    raise exception 'Quest not accepted yet';
  end if;

  if v_uq.progress < v_quest.target_count then
    raise exception 'Quest progress (% / %) not yet complete', v_uq.progress, v_quest.target_count;
  end if;

  if v_uq.status <> 'claimed' then
    update public.user_quests
    set status = 'claimed', claimed_at = now()
    where user_id = v_uid and quest_id = p_quest_id;
  end if;

  insert into public.user_cosmetics (user_id, cosmetic_id, cosmetic_type)
  values (v_uid, v_quest.reward_id, v_quest.reward_type)
  on conflict (user_id, cosmetic_id) do nothing;

  return jsonb_build_object(
    'quest_id', p_quest_id,
    'reward_type', v_quest.reward_type,
    'reward_id', v_quest.reward_id,
    'reward_label', v_quest.reward_label
  );
end;
$$;

grant execute on function public.claim_quest_cosmetic_reward(text) to authenticated;
