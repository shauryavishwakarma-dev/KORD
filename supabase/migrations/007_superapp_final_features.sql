-- 007_superapp_final_features.sql
-- Additive migration for Presence States, Quoted Replies, Forwarding,
-- Disappearing Messages, Slowmode, Starred/Saved Messages, Polls,
-- Channel Bookmarks, and Custom Server Roles.

-- 1. Presence States on public.profiles
alter table public.profiles
  add column if not exists presence_status text not null default 'online'
    check (presence_status in ('online', 'idle', 'dnd', 'invisible'));

-- 2. Quoted Replies, Forwarding & Disappearing Messages on public.messages
alter table public.messages
  add column if not exists reply_to_id uuid references public.messages(id) on delete set null,
  add column if not exists is_forwarded boolean not null default false,
  add column if not exists expires_at timestamptz;

-- 3. Quoted Replies, Forwarding & Disappearing Messages on public.channel_messages
alter table public.channel_messages
  add column if not exists reply_to_id uuid references public.channel_messages(id) on delete set null,
  add column if not exists is_forwarded boolean not null default false,
  add column if not exists expires_at timestamptz;

-- 4. Slowmode & Disappearing Timer on public.conversations
alter table public.conversations
  add column if not exists slowmode_seconds integer not null default 0,
  add column if not exists disappearing_seconds integer not null default 0;

-- 5. Starred / Saved Messages
create table public.saved_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  dm_message_id uuid references public.messages(id) on delete cascade,
  channel_message_id uuid references public.channel_messages(id) on delete cascade,
  created_at timestamptz default now(),
  constraint saved_messages_single_target check (
    (dm_message_id is not null and channel_message_id is null)
    or (dm_message_id is null and channel_message_id is not null)
  )
);

create unique index saved_messages_dm_unique
  on public.saved_messages (user_id, dm_message_id)
  where dm_message_id is not null;

create unique index saved_messages_channel_unique
  on public.saved_messages (user_id, channel_message_id)
  where channel_message_id is not null;

-- 6. Polls & Poll Votes
create table public.polls (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.conversations(id) on delete cascade,
  dm_peer_id uuid references public.profiles(id) on delete cascade,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  question text not null,
  options jsonb not null,
  allow_multiple boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz default now()
);

create table public.poll_votes (
  poll_id uuid not null references public.polls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  option_id text not null,
  created_at timestamptz default now(),
  primary key (poll_id, user_id, option_id)
);

-- 7. Slack Channel Bookmarks
create table public.channel_bookmarks (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  title text not null,
  url text not null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now()
);

-- 8. Discord Custom Server Roles
create table public.server_roles (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  name text not null,
  color text not null default '#a1a1aa',
  can_manage_channels boolean not null default false,
  can_kick boolean not null default false,
  created_at timestamptz default now()
);

alter table public.community_members
  add column if not exists custom_role_id uuid references public.server_roles(id) on delete set null;

-- 9. Row Level Security (RLS)
alter table public.saved_messages enable row level security;
alter table public.polls enable row level security;
alter table public.poll_votes enable row level security;
alter table public.channel_bookmarks enable row level security;
alter table public.server_roles enable row level security;

-- Saved Messages policies
create policy "Users can view their own saved messages"
  on public.saved_messages
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can save messages for themselves"
  on public.saved_messages
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can remove their own saved messages"
  on public.saved_messages
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Polls policies
create policy "Users can view polls in their conversations or DMs"
  on public.polls
  for select
  to authenticated
  using (
    (conversation_id is not null and public.is_conversation_member(conversation_id, auth.uid()))
    or (dm_peer_id is not null and (auth.uid() = creator_id or auth.uid() = dm_peer_id))
  );

create policy "Users can create polls in their conversations or DMs"
  on public.polls
  for insert
  to authenticated
  with check (
    auth.uid() = creator_id
    and (
      (conversation_id is not null and public.is_conversation_member(conversation_id, auth.uid()))
      or (dm_peer_id is not null)
    )
  );

create policy "Poll creators can delete their polls"
  on public.polls
  for delete
  to authenticated
  using (auth.uid() = creator_id);

-- Poll Votes policies
create policy "Users can view votes on accessible polls"
  on public.poll_votes
  for select
  to authenticated
  using (
    exists (
      select 1 from public.polls p
      where p.id = poll_id
        and (
          (p.conversation_id is not null and public.is_conversation_member(p.conversation_id, auth.uid()))
          or (p.dm_peer_id is not null and (auth.uid() = p.creator_id or auth.uid() = p.dm_peer_id))
        )
    )
  );

create policy "Users can vote on accessible polls"
  on public.poll_votes
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.polls p
      where p.id = poll_id
        and (
          (p.conversation_id is not null and public.is_conversation_member(p.conversation_id, auth.uid()))
          or (p.dm_peer_id is not null and (auth.uid() = p.creator_id or auth.uid() = p.dm_peer_id))
        )
    )
  );

create policy "Users can remove their own poll votes"
  on public.poll_votes
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Channel Bookmarks policies
create policy "Conversation members can view channel bookmarks"
  on public.channel_bookmarks
  for select
  to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));

create policy "Conversation members can add channel bookmarks"
  on public.channel_bookmarks
  for insert
  to authenticated
  with check (
    auth.uid() = created_by
    and public.is_conversation_member(conversation_id, auth.uid())
  );

create policy "Conversation members can delete channel bookmarks"
  on public.channel_bookmarks
  for delete
  to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));

-- Server Roles policies
create policy "Community members can view server roles"
  on public.server_roles
  for select
  to authenticated
  using (public.is_community_member(community_id, auth.uid()));

create policy "Community owners and admins can create server roles"
  on public.server_roles
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.communities c
      where c.id = community_id and c.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.community_members cm
      where cm.community_id = server_roles.community_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'admin')
    )
  );

create policy "Community owners and admins can update server roles"
  on public.server_roles
  for update
  to authenticated
  using (
    exists (
      select 1 from public.communities c
      where c.id = community_id and c.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.community_members cm
      where cm.community_id = server_roles.community_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'admin')
    )
  )
  with check (
    exists (
      select 1 from public.communities c
      where c.id = community_id and c.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.community_members cm
      where cm.community_id = server_roles.community_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'admin')
    )
  );

create policy "Community owners and admins can delete server roles"
  on public.server_roles
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.communities c
      where c.id = community_id and c.owner_id = auth.uid()
    )
    or exists (
      select 1 from public.community_members cm
      where cm.community_id = server_roles.community_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'admin')
    )
  );

-- 10. Explicit GRANTs for authenticated role
grant select, insert, update, delete on public.saved_messages to authenticated;
grant select, insert, update, delete on public.polls to authenticated;
grant select, insert, update, delete on public.poll_votes to authenticated;
grant select, insert, update, delete on public.channel_bookmarks to authenticated;
grant select, insert, update, delete on public.server_roles to authenticated;

-- 11. Supabase Realtime publication
alter publication supabase_realtime add table public.polls;
alter publication supabase_realtime add table public.poll_votes;
alter publication supabase_realtime add table public.channel_bookmarks;
alter publication supabase_realtime add table public.server_roles;
