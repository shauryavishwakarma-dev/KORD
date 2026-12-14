-- 014_add_orbs_daily_quests_shop.sql
-- Orbs Economy, Daily-Resetting Quests (00:00 UTC), 28-Item Shop, and Atomic Anti-Cheat RPCs

-- 1. Extend public.profiles
alter table public.profiles
  add column if not exists orbs_balance integer not null default 0 check (orbs_balance >= 0),
  add column if not exists quest_streak integer not null default 0,
  add column if not exists last_quest_claim_date date,
  add column if not exists nameplate_style text,
  add column if not exists equipped_badges jsonb not null default '[]'::jsonb;

-- Update public_profiles view (expose safe cosmetics; keep preferences and orbs_balance private)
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
  custom_links,
  nameplate_style,
  equipped_badges
from public.profiles;

revoke select on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;

-- 2. Daily Quests catalog & user daily progress (auto-resets at 00:00 UTC)
create table if not exists public.daily_quests (
  id text primary key,
  title text not null,
  description text not null,
  action_type text not null,
  target_count integer not null default 1,
  orb_reward integer not null check (orb_reward > 0),
  icon text not null default 'Sparkles',
  accent_token text not null default 'var(--accent)',
  is_active boolean not null default true
);

alter table public.daily_quests enable row level security;

drop policy if exists "Authenticated users can view daily quests" on public.daily_quests;
create policy "Authenticated users can view daily quests"
  on public.daily_quests
  for select
  to authenticated
  using (true);

grant select on public.daily_quests to authenticated;

create table if not exists public.user_daily_quests (
  user_id uuid not null references auth.users(id) on delete cascade,
  quest_id text not null references public.daily_quests(id) on delete cascade,
  quest_date date not null default (now() at time zone 'utc')::date,
  status text not null default 'accepted' check (status in ('accepted', 'completed', 'claimed')),
  progress integer not null default 0,
  accepted_at timestamptz not null default now(),
  claimed_at timestamptz,
  primary key (user_id, quest_id, quest_date)
);

alter table public.user_daily_quests enable row level security;

drop policy if exists "Users can manage their own daily quests" on public.user_daily_quests;
create policy "Users can manage their own daily quests"
  on public.user_daily_quests
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.user_daily_quests to authenticated;

create table if not exists public.user_daily_bonus (
  user_id uuid not null references auth.users(id) on delete cascade,
  quest_date date not null default (now() at time zone 'utc')::date,
  claimed_at timestamptz not null default now(),
  primary key (user_id, quest_date)
);

alter table public.user_daily_bonus enable row level security;

drop policy if exists "Users can view their own daily bonus" on public.user_daily_bonus;
create policy "Users can view their own daily bonus"
  on public.user_daily_bonus
  for select
  to authenticated
  using (user_id = auth.uid());

grant select on public.user_daily_bonus to authenticated;

-- 3. Shop Items, User Cosmetics & Orb Transactions
create table if not exists public.shop_items (
  id text primary key,
  name text not null,
  description text not null,
  category text not null check (category in ('avatar_decoration', 'profile_effect', 'nameplate', 'badge')),
  rarity text not null check (rarity in ('common', 'rare', 'epic', 'legendary', 'mythic')),
  orb_price integer not null check (orb_price > 0),
  css_class text not null,
  is_active boolean not null default true
);

alter table public.shop_items enable row level security;

drop policy if exists "Authenticated users can view shop items" on public.shop_items;
create policy "Authenticated users can view shop items"
  on public.shop_items
  for select
  to authenticated
  using (true);

grant select on public.shop_items to authenticated;

-- Ensure user_cosmetics supports 'nameplate' as well
alter table public.user_cosmetics
  drop constraint if exists user_cosmetics_cosmetic_type_check;
alter table public.user_cosmetics
  add constraint user_cosmetics_cosmetic_type_check
  check (cosmetic_type in ('badge', 'avatar_decoration', 'profile_effect', 'nameplate'));

create table if not exists public.orb_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount integer not null,
  reason text not null,
  ref_id text,
  created_at timestamptz not null default now()
);

alter table public.orb_transactions enable row level security;

drop policy if exists "Users can view their own orb transactions" on public.orb_transactions;
create policy "Users can view their own orb transactions"
  on public.orb_transactions
  for select
  to authenticated
  using (user_id = auth.uid());

grant select on public.orb_transactions to authenticated;

-- 4. Seed 7 Daily Quests
insert into public.daily_quests (id, title, description, action_type, target_count, orb_reward, icon, accent_token)
values
  ('daily-chatter', 'Daily Chatter', 'Send 10 messages in any channel or DM.', 'message_sent', 10, 100, 'MessageSquare', 'var(--accent)'),
  ('daily-huddle', 'Voice Check-In', 'Join a voice or video huddle.', 'huddle_join', 1, 150, 'Headphones', 'var(--success)'),
  ('daily-reactor', 'Emoji Maestro', 'React with emojis to 5 messages.', 'reaction_add', 5, 75, 'Smile', 'var(--warning)'),
  ('daily-pollster', 'Community Voice', 'Vote in or create a poll.', 'poll_action', 1, 100, 'BarChart3', 'var(--text-link)'),
  ('daily-thread', 'Thread Diver', 'Reply in 2 threaded conversations.', 'thread_reply', 2, 100, 'MessageCircle', 'var(--accent)'),
  ('daily-story', 'Story Explorer', 'Post a story or view 3 stories.', 'story_action', 3, 75, 'Sparkles', 'var(--warning)'),
  ('daily-social', 'Social Spark', 'Send a DM or accept/send a friend request.', 'social_action', 1, 100, 'UserPlus', 'var(--success)')
on conflict (id) do update set
  title = excluded.title,
  description = excluded.description,
  action_type = excluded.action_type,
  target_count = excluded.target_count,
  orb_reward = excluded.orb_reward,
  icon = excluded.icon,
  accent_token = excluded.accent_token,
  is_active = true;

-- 5. Seed 28 Shop Items (10 Avatar Decorations, 8 Profile Effects, 4 Nameplates, 6 Badges)
insert into public.shop_items (id, name, description, category, rarity, orb_price, css_class)
values
  -- 10 Avatar Decorations
  ('dec-pulse-ring', 'Pulse Ring', 'Rhythmic neon indigo pulse halo.', 'avatar_decoration', 'common', 150, 'kord-dec-pulse-ring'),
  ('dec-frost-crown', 'Frost Crown', 'Icy crystalline shimmer ring.', 'avatar_decoration', 'common', 200, 'kord-dec-frost-crown'),
  ('dec-sakura-drift', 'Sakura Drift', 'Orbiting pink blossom petals.', 'avatar_decoration', 'rare', 300, 'kord-dec-sakura-drift'),
  ('dec-matrix-glitch', 'Matrix Glitch', 'Emerald digital scanline frame.', 'avatar_decoration', 'rare', 350, 'kord-dec-matrix-glitch'),
  ('dec-lightning-arc', 'Lightning Arc', 'Crackling electric cyan sparks.', 'avatar_decoration', 'epic', 500, 'kord-dec-lightning-arc'),
  ('dec-solar-flare', 'Solar Flare', 'Rotating fiery plasma corona.', 'avatar_decoration', 'epic', 550, 'kord-dec-solar-flare'),
  ('dec-cyber-grid', 'Cyber Grid', 'Dual-tone holo cyan & magenta HUD ring.', 'avatar_decoration', 'epic', 600, 'kord-dec-cyber-grid'),
  ('dec-prismatic-halo', 'Prismatic Halo', 'Smooth spinning conic rainbow aura.', 'avatar_decoration', 'legendary', 850, 'kord-dec-prismatic-halo'),
  ('dec-golden-sovereign', 'Golden Sovereign', 'Animated liquid-gold metallic sheen.', 'avatar_decoration', 'legendary', 950, 'kord-dec-golden-sovereign'),
  ('dec-void-rift', 'Void Rift', 'Swirling dark-violet event horizon ring.', 'avatar_decoration', 'mythic', 1400, 'kord-dec-void-rift'),

  -- 8 Profile Effects
  ('fx-aurora-glow', 'Aurora Glow', 'Flowing northern lights gradient waves.', 'profile_effect', 'rare', 350, 'kord-fx-aurora-glow'),
  ('fx-starfield-warp', 'Starfield Warp', 'Twinkling drifting deep-space stars.', 'profile_effect', 'rare', 400, 'kord-fx-starfield-warp'),
  ('fx-sakura-petals', 'Sakura Petals', 'Gentle falling blossoms across the card.', 'profile_effect', 'epic', 550, 'kord-fx-sakura-petals'),
  ('fx-ember-rise', 'Ember Rise', 'Glowing fire sparks floating upward.', 'profile_effect', 'epic', 600, 'kord-fx-ember-rise'),
  ('fx-cyber-rain', 'Cyber Rain', 'Diagonal neon synthwave rain streaks.', 'profile_effect', 'epic', 650, 'kord-fx-cyber-rain'),
  ('fx-matrix-cascade', 'Matrix Cascade', 'Subtle falling emerald glyph columns.', 'profile_effect', 'legendary', 900, 'kord-fx-matrix-cascade'),
  ('fx-holo-shimmer', 'Holo Shimmer', 'Iridescent foil light sweep.', 'profile_effect', 'legendary', 1000, 'kord-fx-holo-shimmer'),
  ('fx-plasma-storm', 'Plasma Storm', 'Pulsing violet/cyan atmospheric lightning arcs.', 'profile_effect', 'mythic', 1500, 'kord-fx-plasma-storm'),

  -- 4 Nameplates
  ('np-neon-horizon', 'Neon Horizon', 'Cyan-to-violet animated gradient.', 'nameplate', 'rare', 300, 'kord-np-neon-horizon'),
  ('np-sunset-blaze', 'Sunset Blaze', 'Warm amber-to-rose shimmer.', 'nameplate', 'rare', 300, 'kord-np-sunset-blaze'),
  ('np-emerald-pulse', 'Emerald Pulse', 'Mint-to-emerald glow.', 'nameplate', 'epic', 500, 'kord-np-emerald-pulse'),
  ('np-royal-gold', 'Royal Gold', 'Liquid gold metallic sweep.', 'nameplate', 'legendary', 800, 'kord-np-royal-gold'),

  -- 6 Collectible Badges
  ('badge-orb-hunter', 'Orb Hunter', 'Dedicated Kord quest adventurer.', 'badge', 'common', 150, 'kord-badge-orb-hunter'),
  ('badge-night-owl', 'Night Owl', 'Active when the stars are out.', 'badge', 'common', 200, 'kord-badge-night-owl'),
  ('badge-huddle-legend', 'Huddle Legend', 'Always down for a voice huddle.', 'badge', 'rare', 350, 'kord-badge-huddle-legend'),
  ('badge-streak-master', 'Streak Master', 'Maintains an unbroken daily quest streak.', 'badge', 'epic', 500, 'kord-badge-streak-master'),
  ('badge-void-walker', 'Void Walker', 'Explorer of the cosmic Kord void.', 'badge', 'legendary', 750, 'kord-badge-void-walker'),
  ('badge-kord-sovereign', 'Kord Sovereign', 'Elite collector of Kord cosmetics.', 'badge', 'mythic', 1200, 'kord-badge-kord-sovereign')
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  category = excluded.category,
  rarity = excluded.rarity,
  orb_price = excluded.orb_price,
  css_class = excluded.css_class,
  is_active = true;

-- 6. Atomic Anti-Cheat RPCs
create or replace function public.claim_daily_quest_orbs(p_quest_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'utc')::date;
  v_quest public.daily_quests%rowtype;
  v_uq public.user_daily_quests%rowtype;
  v_profile public.profiles%rowtype;
  v_new_streak integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_quest from public.daily_quests where id = p_quest_id and is_active = true;
  if not found then
    raise exception 'Daily quest not found or inactive';
  end if;

  select * into v_uq
  from public.user_daily_quests
  where user_id = v_uid and quest_id = p_quest_id and quest_date = v_today
  for update;

  if not found then
    raise exception 'Quest not accepted today';
  end if;

  if v_uq.status = 'claimed' then
    raise exception 'Quest already claimed today';
  end if;

  if v_uq.progress < v_quest.target_count then
    raise exception 'Quest progress (% / %) not complete', v_uq.progress, v_quest.target_count;
  end if;

  select * into v_profile from public.profiles where id = v_uid for update;

  update public.user_daily_quests
  set status = 'claimed', claimed_at = now()
  where user_id = v_uid and quest_id = p_quest_id and quest_date = v_today;

  if v_profile.last_quest_claim_date = v_today then
    v_new_streak := v_profile.quest_streak;
  elsif v_profile.last_quest_claim_date = (v_today - interval '1 day')::date then
    v_new_streak := v_profile.quest_streak + 1;
  else
    v_new_streak := 1;
  end if;

  update public.profiles
  set
    orbs_balance = orbs_balance + v_quest.orb_reward,
    quest_streak = v_new_streak,
    last_quest_claim_date = v_today
  where id = v_uid
  returning * into v_profile;

  insert into public.orb_transactions (user_id, amount, reason, ref_id)
  values (v_uid, v_quest.orb_reward, 'Daily Quest: ' || v_quest.title, p_quest_id);

  return jsonb_build_object(
    'new_balance', v_profile.orbs_balance,
    'orb_reward', v_quest.orb_reward,
    'quest_streak', v_profile.quest_streak
  );
end;
$$;

grant execute on function public.claim_daily_quest_orbs(text) to authenticated;

create or replace function public.claim_daily_bonus_orbs()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'utc')::date;
  v_claimed_count integer;
  v_profile public.profiles%rowtype;
  v_bonus constant integer := 200;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if exists (select 1 from public.user_daily_bonus where user_id = v_uid and quest_date = v_today) then
    raise exception 'Daily bonus already claimed today';
  end if;

  select count(*) into v_claimed_count
  from public.user_daily_quests
  where user_id = v_uid and quest_date = v_today and status = 'claimed';

  if v_claimed_count < 3 then
    raise exception 'Complete and claim at least 3 daily quests first (% / 3)', v_claimed_count;
  end if;

  insert into public.user_daily_bonus (user_id, quest_date) values (v_uid, v_today);

  update public.profiles
  set orbs_balance = orbs_balance + v_bonus
  where id = v_uid
  returning * into v_profile;

  insert into public.orb_transactions (user_id, amount, reason, ref_id)
  values (v_uid, v_bonus, 'Daily Master Bonus (3+ Quests)', v_today::text);

  return jsonb_build_object(
    'new_balance', v_profile.orbs_balance,
    'orb_reward', v_bonus
  );
end;
$$;

grant execute on function public.claim_daily_bonus_orbs() to authenticated;

create or replace function public.purchase_shop_item(p_item_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item public.shop_items%rowtype;
  v_profile public.profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_item from public.shop_items where id = p_item_id and is_active = true;
  if not found then
    raise exception 'Shop item not found';
  end if;

  if exists (select 1 from public.user_cosmetics where user_id = v_uid and cosmetic_id = p_item_id) then
    raise exception 'You already own this item';
  end if;

  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  if v_profile.orbs_balance < v_item.orb_price then
    raise exception 'Not enough Orbs (need %, have %)', v_item.orb_price, v_profile.orbs_balance;
  end if;

  update public.profiles
  set orbs_balance = orbs_balance - v_item.orb_price
  where id = v_uid
  returning * into v_profile;

  insert into public.user_cosmetics (user_id, cosmetic_id, cosmetic_type)
  values (v_uid, v_item.id, v_item.category);

  insert into public.orb_transactions (user_id, amount, reason, ref_id)
  values (v_uid, -v_item.orb_price, 'Purchased: ' || v_item.name, v_item.id);

  return jsonb_build_object(
    'new_balance', v_profile.orbs_balance,
    'item_id', v_item.id
  );
end;
$$;

grant execute on function public.purchase_shop_item(text) to authenticated;
