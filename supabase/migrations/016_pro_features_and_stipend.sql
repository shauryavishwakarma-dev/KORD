-- 016: Pro Features (Monthly 500 Orbs Stipend + Public Pro Supporter Badge)
-- Idempotent migration

alter table public.profiles
  add column if not exists last_stipend_at timestamptz;

-- Expose plan_tier in public_profiles so Pro supporter badges & animated banners render across users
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
  equipped_badges,
  plan_tier
from public.profiles;

revoke select on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;

-- Atomic RPC: claim 500 monthly Orbs stipend for active Pro / Enterprise subscribers
create or replace function public.claim_pro_monthly_stipend()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  prof record;
  new_bal int := 0;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select plan_tier, subscription_status, last_stipend_at, orbs_balance
  into prof
  from public.profiles
  where id = uid
  for update;

  if prof.plan_tier not in ('pro', 'enterprise') or prof.subscription_status <> 'active' then
    raise exception 'Active Pro subscription required';
  end if;

  if prof.last_stipend_at is not null and prof.last_stipend_at > now() - interval '30 days' then
    raise exception 'Monthly stipend already claimed within the last 30 days';
  end if;

  update public.profiles
  set
    orbs_balance = orbs_balance + 500,
    last_stipend_at = now()
  where id = uid
  returning orbs_balance into new_bal;

  insert into public.orb_transactions (user_id, amount, reason)
  values (uid, 500, 'Pro monthly stipend');

  return jsonb_build_object('new_balance', new_bal, 'amount', 500);
end;
$$;

grant execute on function public.claim_pro_monthly_stipend() to authenticated;
