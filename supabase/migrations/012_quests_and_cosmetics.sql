-- 012_quests_and_cosmetics.sql
-- Discord-style Quests, Orbs currency, Profile Banners & Avatar Frames

alter table public.profiles
  add column if not exists orbs integer not null default 0,
  add column if not exists equipped_banner text,
  add column if not exists equipped_frame text,
  add column if not exists unlocked_cosmetics text[] not null default '{}',
  add column if not exists completed_quests text[] not null default '{}';

-- Update public_profiles view so other users can see equipped banners & frames (no email, no orbs/inventory)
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
  equipped_frame
from public.profiles;

revoke select on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;

-- Claim a quest reward atomically (prevents double-claiming or forged reward amounts)
create or replace function public.claim_quest_reward(p_quest_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_reward integer;
  v_profile public.profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  v_reward := case p_quest_id
    when 'first_message' then 150
    when 'social_butterfly' then 150
    when 'community_explorer' then 200
    when 'profile_stylist' then 120
    when 'voice_pioneer' then 250
    when 'story_teller' then 200
    when 'chatterbox' then 300
    else null
  end;

  if v_reward is null then
    raise exception 'Unknown quest ID: %', p_quest_id;
  end if;

  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  if p_quest_id = any(v_profile.completed_quests) then
    return jsonb_build_object(
      'already_claimed', true,
      'orbs', v_profile.orbs,
      'completed_quests', v_profile.completed_quests
    );
  end if;

  update public.profiles
  set
    orbs = orbs + v_reward,
    completed_quests = array_append(completed_quests, p_quest_id)
  where id = v_uid
  returning * into v_profile;

  return jsonb_build_object(
    'already_claimed', false,
    'reward', v_reward,
    'orbs', v_profile.orbs,
    'completed_quests', v_profile.completed_quests
  );
end;
$$;

grant execute on function public.claim_quest_reward(text) to authenticated;

-- Purchase and optionally equip a banner or avatar frame atomically
create or replace function public.purchase_cosmetic(p_item_id text, p_equip boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_price integer;
  v_kind text;
  v_profile public.profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  case p_item_id
    -- Banners
    when 'nebula' then v_price := 150; v_kind := 'banner';
    when 'sunset-blaze' then v_price := 180; v_kind := 'banner';
    when 'cyber-grid' then v_price := 200; v_kind := 'banner';
    when 'aurora' then v_price := 250; v_kind := 'banner';
    when 'crimson-eclipse' then v_price := 300; v_kind := 'banner';
    when 'royal-velvet' then v_price := 350; v_kind := 'banner';
    -- Avatar Frames
    when 'neon-pulse' then v_price := 120; v_kind := 'frame';
    when 'emerald-aura' then v_price := 150; v_kind := 'frame';
    when 'solar-flare' then v_price := 200; v_kind := 'frame';
    when 'frost-crystal' then v_price := 220; v_kind := 'frame';
    when 'cyber-ring' then v_price := 280; v_kind := 'frame';
    when 'royal-crown' then v_price := 350; v_kind := 'frame';
    else
      raise exception 'Unknown cosmetic item: %', p_item_id;
  end case;

  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  if not (p_item_id = any(v_profile.unlocked_cosmetics)) then
    if v_profile.orbs < v_price then
      raise exception 'Not enough Orbs (need %, have %)', v_price, v_profile.orbs;
    end if;

    update public.profiles
    set
      orbs = orbs - v_price,
      unlocked_cosmetics = array_append(unlocked_cosmetics, p_item_id),
      equipped_banner = case when p_equip and v_kind = 'banner' then p_item_id else equipped_banner end,
      equipped_frame = case when p_equip and v_kind = 'frame' then p_item_id else equipped_frame end
    where id = v_uid
    returning * into v_profile;
  elsif p_equip then
    update public.profiles
    set
      equipped_banner = case when v_kind = 'banner' then p_item_id else equipped_banner end,
      equipped_frame = case when v_kind = 'frame' then p_item_id else equipped_frame end
    where id = v_uid
    returning * into v_profile;
  end if;

  return jsonb_build_object(
    'orbs', v_profile.orbs,
    'unlocked_cosmetics', v_profile.unlocked_cosmetics,
    'equipped_banner', v_profile.equipped_banner,
    'equipped_frame', v_profile.equipped_frame
  );
end;
$$;

grant execute on function public.purchase_cosmetic(text, boolean) to authenticated;
