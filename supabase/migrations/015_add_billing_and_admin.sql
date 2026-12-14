-- 015: Billing, Pro Subscriptions, Server Invites, Moderation Reports, Admin Console & Composite Indexes
-- Idempotent migration

-- 1. Extend public.profiles with billing & moderation columns
alter table public.profiles
  add column if not exists plan_tier text not null default 'free',
  add column if not exists subscription_status text not null default 'inactive',
  add column if not exists billing_customer_id text,
  add column if not exists plan_expires_at timestamptz,
  add column if not exists is_admin boolean not null default false,
  add column if not exists is_suspended boolean not null default false,
  add column if not exists suspended_reason text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_plan_tier_check'
  ) then
    alter table public.profiles
      add constraint profiles_plan_tier_check
      check (plan_tier in ('free', 'pro', 'enterprise'));
  end if;
end $$;

-- 2. Anti-escalation trigger: regular authenticated users cannot self-modify privileged billing/admin columns
create or replace function public.guard_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_is_admin boolean := false;
begin
  -- Allow service_role / postgres / SQL editor migrations
  if current_user in ('postgres', 'service_role', 'supabase_admin') or auth.uid() is null then
    return new;
  end if;

  select coalesce(p.is_admin, false) into caller_is_admin
  from public.profiles p
  where p.id = auth.uid();

  if not caller_is_admin then
    new.is_admin := old.is_admin;
    new.plan_tier := old.plan_tier;
    new.subscription_status := old.subscription_status;
    new.billing_customer_id := old.billing_customer_id;
    new.plan_expires_at := old.plan_expires_at;
    new.is_suspended := old.is_suspended;
    new.suspended_reason := old.suspended_reason;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_profile_privileged_columns on public.profiles;
create trigger trg_guard_profile_privileged_columns
before update on public.profiles
for each row
execute function public.guard_profile_privileged_columns();

-- 3. Server Invites
create table if not exists public.server_invites (
  code text primary key,
  community_id uuid not null references public.communities(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  max_uses int,
  uses int not null default 0,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.server_invites enable row level security;

drop policy if exists "Server invites readable by authenticated" on public.server_invites;
create policy "Server invites readable by authenticated"
  on public.server_invites for select
  to authenticated
  using (true);

drop policy if exists "Community members can create server invites" on public.server_invites;
create policy "Community members can create server invites"
  on public.server_invites for insert
  to authenticated
  with check (
    auth.uid() = created_by
    and public.is_community_member(community_id, auth.uid())
  );

drop policy if exists "Creators or owners can delete server invites" on public.server_invites;
create policy "Creators or owners can delete server invites"
  on public.server_invites for delete
  to authenticated
  using (
    auth.uid() = created_by
    or exists (
      select 1 from public.communities c
      where c.id = community_id and c.owner_id = auth.uid()
    )
  );

grant select, insert, delete on public.server_invites to authenticated;

-- Public invite preview RPC (safe for /invite/:code preview before or after login)
create or replace function public.get_invite_preview(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  inv record;
  comm record;
  m_count int := 0;
begin
  select * into inv from public.server_invites where code = p_code;
  if not found then
    -- fallback: also allow communities.invite_code
    select * into comm from public.communities where invite_code = p_code;
    if not found then
      return null;
    end if;
    select count(*) into m_count from public.community_members where community_id = comm.id;
    return jsonb_build_object(
      'code', p_code,
      'community_id', comm.id,
      'name', comm.name,
      'description', comm.description,
      'icon', comm.icon,
      'member_count', m_count,
      'expired', false
    );
  end if;

  select * into comm from public.communities where id = inv.community_id;
  if not found then
    return null;
  end if;
  select count(*) into m_count from public.community_members where community_id = comm.id;

  return jsonb_build_object(
    'code', inv.code,
    'community_id', comm.id,
    'name', comm.name,
    'description', comm.description,
    'icon', comm.icon,
    'member_count', m_count,
    'expired', (
      (inv.expires_at is not null and inv.expires_at < now())
      or (inv.max_uses is not null and inv.uses >= inv.max_uses)
    )
  );
end;
$$;

grant execute on function public.get_invite_preview(text) to anon, authenticated;

-- Atomic accept invite RPC
create or replace function public.accept_server_invite(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  inv record;
  target_comm_id uuid;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select * into inv from public.server_invites where code = p_code for update;
  if found then
    if inv.expires_at is not null and inv.expires_at < now() then
      raise exception 'Invite link has expired';
    end if;
    if inv.max_uses is not null and inv.uses >= inv.max_uses then
      raise exception 'Invite link reached max uses';
    end if;
    target_comm_id := inv.community_id;
    update public.server_invites set uses = uses + 1 where code = p_code;
  else
    select id into target_comm_id from public.communities where invite_code = p_code;
    if target_comm_id is null then
      raise exception 'Invalid invite code';
    end if;
  end if;

  insert into public.community_members (community_id, user_id, role)
  values (target_comm_id, uid, 'member')
  on conflict (community_id, user_id) do nothing;

  insert into public.conversation_members (conversation_id, user_id, role)
  select c.id, uid, 'member'
  from public.conversations c
  where c.community_id = target_comm_id and c.is_private = false
  on conflict (conversation_id, user_id) do nothing;

  return target_comm_id;
end;
$$;

grant execute on function public.accept_server_invite(text) to authenticated;

-- 4. User Reports
create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_user_id uuid,
  message_id uuid,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

alter table public.user_reports enable row level security;

drop policy if exists "Users can submit reports" on public.user_reports;
create policy "Users can submit reports"
  on public.user_reports for insert
  to authenticated
  with check (auth.uid() = reporter_id);

drop policy if exists "Admins and reporters can read reports" on public.user_reports;
create policy "Admins and reporters can read reports"
  on public.user_reports for select
  to authenticated
  using (
    auth.uid() = reporter_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true)
  );

drop policy if exists "Admins can update reports" on public.user_reports;
create policy "Admins can update reports"
  on public.user_reports for update
  to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

grant select, insert, update on public.user_reports to authenticated;

-- 5. Admin Audit Logs
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.admin_audit_logs enable row level security;

drop policy if exists "Admins can read audit logs" on public.admin_audit_logs;
create policy "Admins can read audit logs"
  on public.admin_audit_logs for select
  to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

drop policy if exists "Admins can insert audit logs" on public.admin_audit_logs;
create policy "Admins can insert audit logs"
  on public.admin_audit_logs for insert
  to authenticated
  with check (
    auth.uid() = admin_id
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true)
  );

grant select, insert on public.admin_audit_logs to authenticated;

-- 6. System Announcements
create table if not exists public.system_announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  severity text not null default 'info' check (severity in ('info', 'warning', 'critical')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.system_announcements enable row level security;

drop policy if exists "Announcements readable by authenticated" on public.system_announcements;
create policy "Announcements readable by authenticated"
  on public.system_announcements for select
  to authenticated
  using (true);

drop policy if exists "Admins manage announcements" on public.system_announcements;
create policy "Admins manage announcements"
  on public.system_announcements for all
  to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

grant select, insert, update, delete on public.system_announcements to authenticated;

-- Allow admins to manage daily_quests & shop_items from AdminDashboard
drop policy if exists "Admins manage daily_quests" on public.daily_quests;
create policy "Admins manage daily_quests"
  on public.daily_quests for all
  to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

drop policy if exists "Admins manage shop_items" on public.shop_items;
create policy "Admins manage shop_items"
  on public.shop_items for all
  to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

grant insert, update, delete on public.daily_quests to authenticated;
grant insert, update, delete on public.shop_items to authenticated;

-- 7. Admin RPCs (server-side verified)
create or replace function public.admin_get_overview()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_admin boolean := false;
begin
  select coalesce(is_admin, false) into caller_admin from public.profiles where id = auth.uid();
  if not caller_admin then
    raise exception 'Admin access required';
  end if;

  return jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'active_24h', (select count(*) from public.profiles where last_seen_at > now() - interval '24 hours'),
    'active_7d', (select count(*) from public.profiles where last_seen_at > now() - interval '7 days'),
    'total_messages', (select (select count(*) from public.messages) + (select count(*) from public.channel_messages)),
    'total_servers', (select count(*) from public.communities),
    'open_reports', (select count(*) from public.user_reports where status = 'open'),
    'pro_subscribers', (select count(*) from public.profiles where plan_tier in ('pro', 'enterprise')),
    'total_orbs', (select coalesce(sum(orbs_balance), 0) from public.profiles)
  );
end;
$$;

grant execute on function public.admin_get_overview() to authenticated;

create or replace function public.admin_grant_orbs(p_target_user_id uuid, p_amount int, p_reason text default 'Admin adjustment')
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_admin boolean := false;
  new_bal int := 0;
begin
  select coalesce(is_admin, false) into caller_admin from public.profiles where id = auth.uid();
  if not caller_admin then
    raise exception 'Admin access required';
  end if;

  update public.profiles
  set orbs_balance = greatest(0, orbs_balance + p_amount)
  where id = p_target_user_id
  returning orbs_balance into new_bal;

  insert into public.orb_transactions (user_id, amount, reason)
  values (p_target_user_id, p_amount, coalesce(p_reason, 'Admin adjustment'));

  insert into public.admin_audit_logs (admin_id, action, target_id, metadata)
  values (auth.uid(), 'grant_orbs', p_target_user_id::text, jsonb_build_object('amount', p_amount, 'reason', p_reason));

  return new_bal;
end;
$$;

grant execute on function public.admin_grant_orbs(uuid, int, text) to authenticated;

-- 8. Composite Production Indexes
create index if not exists idx_messages_pair_created
  on public.messages (sender_id, receiver_id, created_at desc);

create index if not exists idx_channel_messages_conv_created
  on public.channel_messages (conversation_id, created_at desc);

create index if not exists idx_user_daily_quests_user_date
  on public.user_daily_quests (user_id, quest_date);

create index if not exists idx_orb_transactions_user_created
  on public.orb_transactions (user_id, created_at desc);
