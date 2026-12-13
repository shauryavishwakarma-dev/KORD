-- 008_server_delete_and_management.sql
-- Additive migration for reliable server/channel deletion, member leave/kick,
-- and management RLS policies & RPCs.

-- 1. Helper functions (security definer, avoids self-referential RLS recursion)
create or replace function public.is_community_admin(comm_id uuid, uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.communities c
    where c.id = comm_id and c.owner_id = uid
  )
  or exists (
    select 1 from public.community_members cm
    where cm.community_id = comm_id
      and cm.user_id = uid
      and cm.role in ('owner', 'admin')
  );
$$;

create or replace function public.is_conversation_admin(conv_id uuid, uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = conv_id and c.created_by = uid
  )
  or exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = conv_id
      and cm.user_id = uid
      and cm.role = 'admin'
  );
$$;

-- 2. Updated RLS Policies for Deletion & Updates
-- Communities: owner_id can update and delete
drop policy if exists "Community owners can update their communities" on public.communities;
create policy "Community owners can update their communities"
  on public.communities
  for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Community owners can delete their communities" on public.communities;
create policy "Community owners can delete their communities"
  on public.communities
  for delete
  to authenticated
  using (auth.uid() = owner_id);

-- Community members: user can leave OR owner/admin can kick
drop policy if exists "Users can leave or be removed by community owner" on public.community_members;
create policy "Users can leave or be removed by community owner or admin"
  on public.community_members
  for delete
  to authenticated
  using (
    auth.uid() = user_id
    or public.is_community_admin(community_id, auth.uid())
  );

-- Conversations: creator, group admin, or community owner/admin can update and delete
drop policy if exists "Creators can update conversations" on public.conversations;
create policy "Admins and creators can update conversations"
  on public.conversations
  for update
  to authenticated
  using (
    auth.uid() = created_by
    or public.is_conversation_admin(id, auth.uid())
    or (community_id is not null and public.is_community_admin(community_id, auth.uid()))
  )
  with check (
    auth.uid() = created_by
    or public.is_conversation_admin(id, auth.uid())
    or (community_id is not null and public.is_community_admin(community_id, auth.uid()))
  );

drop policy if exists "Creators can delete conversations" on public.conversations;
create policy "Admins and creators can delete conversations"
  on public.conversations
  for delete
  to authenticated
  using (
    auth.uid() = created_by
    or public.is_conversation_admin(id, auth.uid())
    or (community_id is not null and public.is_community_admin(community_id, auth.uid()))
  );

-- 3. Safe Server Delete RPC
create or replace function public.delete_community(p_community_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
begin
  select owner_id into v_owner_id
  from public.communities
  where id = p_community_id;

  if v_owner_id is null or v_owner_id <> auth.uid() then
    raise exception 'Only the server owner can delete this server';
  end if;

  delete from public.poll_votes
  where poll_id in (
    select p.id from public.polls p
    join public.conversations c on c.id = p.conversation_id
    where c.community_id = p_community_id
  );

  delete from public.polls
  where conversation_id in (
    select id from public.conversations where community_id = p_community_id
  );

  delete from public.channel_bookmarks
  where conversation_id in (
    select id from public.conversations where community_id = p_community_id
  );

  delete from public.huddles
  where conversation_id in (
    select id from public.conversations where community_id = p_community_id
  );

  delete from public.saved_messages
  where channel_message_id in (
    select cm.id from public.channel_messages cm
    join public.conversations c on c.id = cm.conversation_id
    where c.community_id = p_community_id
  );

  delete from public.message_reactions
  where channel_message_id in (
    select cm.id from public.channel_messages cm
    join public.conversations c on c.id = cm.conversation_id
    where c.community_id = p_community_id
  );

  delete from public.channel_messages
  where conversation_id in (
    select id from public.conversations where community_id = p_community_id
  );

  delete from public.conversation_reads
  where conversation_id in (
    select id from public.conversations where community_id = p_community_id
  );

  delete from public.conversation_members
  where conversation_id in (
    select id from public.conversations where community_id = p_community_id
  );

  delete from public.conversations
  where community_id = p_community_id;

  delete from public.server_roles
  where community_id = p_community_id;

  delete from public.community_members
  where community_id = p_community_id;

  delete from public.communities
  where id = p_community_id;
end;
$$;

-- 4. Safe Channel / Group Delete RPC
create or replace function public.delete_channel(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_community_id uuid;
  v_created_by uuid;
begin
  select community_id, created_by
  into v_community_id, v_created_by
  from public.conversations
  where id = p_conversation_id;

  if not found then
    raise exception 'Channel or group not found';
  end if;

  if not (
    v_created_by = auth.uid()
    or public.is_conversation_admin(p_conversation_id, auth.uid())
    or (v_community_id is not null and public.is_community_admin(v_community_id, auth.uid()))
  ) then
    raise exception 'Not authorized to delete this channel';
  end if;

  delete from public.poll_votes
  where poll_id in (
    select id from public.polls where conversation_id = p_conversation_id
  );

  delete from public.polls
  where conversation_id = p_conversation_id;

  delete from public.channel_bookmarks
  where conversation_id = p_conversation_id;

  delete from public.huddles
  where conversation_id = p_conversation_id;

  delete from public.saved_messages
  where channel_message_id in (
    select id from public.channel_messages where conversation_id = p_conversation_id
  );

  delete from public.message_reactions
  where channel_message_id in (
    select id from public.channel_messages where conversation_id = p_conversation_id
  );

  delete from public.channel_messages
  where conversation_id = p_conversation_id;

  delete from public.conversation_reads
  where conversation_id = p_conversation_id;

  delete from public.conversation_members
  where conversation_id = p_conversation_id;

  delete from public.conversations
  where id = p_conversation_id;
end;
$$;

-- 5. Explicit GRANTs for authenticated role
grant select, insert, update, delete on public.communities to authenticated;
grant select, insert, update, delete on public.community_members to authenticated;
grant select, insert, update, delete on public.conversations to authenticated;

grant execute on function public.is_community_admin(uuid, uuid) to authenticated;
grant execute on function public.is_conversation_admin(uuid, uuid) to authenticated;
grant execute on function public.delete_community(uuid) to authenticated;
grant execute on function public.delete_channel(uuid) to authenticated;
