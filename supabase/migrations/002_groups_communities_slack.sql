-- 002_groups_communities_slack.sql
-- Additive migration for Groups, Communities/Channels, Slack Threads,
-- Pins, Edits, Custom Statuses, and Message Reactions.

-- 1. Extend public.profiles with Slack-style custom status
alter table public.profiles
  add column if not exists status_emoji text,
  add column if not exists status_text text;

-- 2. Communities (WhatsApp Communities / Slack Workspaces)
create table public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  icon text,
  owner_id uuid references public.profiles(id) on delete set null,
  invite_code text unique default substr(md5(random()::text), 1, 8),
  created_at timestamptz default now()
);

-- 3. Community Members
create table public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz default now(),
  primary key (community_id, user_id)
);

-- 4. Conversations (Standalone Groups & Community Channels)
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('group', 'channel')),
  community_id uuid references public.communities(id) on delete cascade,
  name text not null,
  description text,
  is_private boolean default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now()
);

-- 5. Conversation Members
create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz default now(),
  primary key (conversation_id, user_id)
);

-- 6. Channel Messages (Groups & Channels with Threads, Pins, Edits)
create table public.channel_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  parent_message_id uuid references public.channel_messages(id) on delete cascade,
  text text not null,
  is_pinned boolean default false,
  edited_at timestamptz,
  created_at timestamptz default now()
);

-- 7. Message Reactions (for both 1-on-1 DMs and Channel Messages)
create table public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  dm_message_id uuid references public.messages(id) on delete cascade,
  channel_message_id uuid references public.channel_messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz default now(),
  constraint message_reactions_single_target check (
    (dm_message_id is not null and channel_message_id is null)
    or (dm_message_id is null and channel_message_id is not null)
  )
);

create unique index message_reactions_dm_unique
  on public.message_reactions (dm_message_id, user_id, emoji)
  where dm_message_id is not null;

create unique index message_reactions_channel_unique
  on public.message_reactions (channel_message_id, user_id, emoji)
  where channel_message_id is not null;

-- 8. Helper functions (security definer)
create or replace function public.is_community_member(comm_id uuid, uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.community_members
    where community_id = comm_id
      and user_id = uid
  );
$$;

create or replace function public.is_conversation_member(conv_id uuid, uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.conversation_members
    where conversation_id = conv_id
      and user_id = uid
  );
$$;

-- 9. Row Level Security (RLS)
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.channel_messages enable row level security;
alter table public.message_reactions enable row level security;

-- Communities policies
create policy "Authenticated users can view communities"
  on public.communities
  for select
  to authenticated
  using (true);

create policy "Authenticated users can create communities"
  on public.communities
  for insert
  to authenticated
  with check (auth.uid() = owner_id);

create policy "Community owners can update their communities"
  on public.communities
  for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Community owners can delete their communities"
  on public.communities
  for delete
  to authenticated
  using (auth.uid() = owner_id);

-- Community members policies
create policy "Members can view community membership"
  on public.community_members
  for select
  to authenticated
  using (public.is_community_member(community_id, auth.uid()));

create policy "Users can join communities or be added by owner"
  on public.community_members
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    or exists (
      select 1 from public.communities c
      where c.id = community_id and c.owner_id = auth.uid()
    )
  );

create policy "Community owners can update member roles"
  on public.community_members
  for update
  to authenticated
  using (
    exists (
      select 1 from public.communities c
      where c.id = community_id and c.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.communities c
      where c.id = community_id and c.owner_id = auth.uid()
    )
  );

create policy "Users can leave or be removed by community owner"
  on public.community_members
  for delete
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.communities c
      where c.id = community_id and c.owner_id = auth.uid()
    )
  );

-- Conversations policies
create policy "Users can view conversations they belong to or public channels"
  on public.conversations
  for select
  to authenticated
  using (
    public.is_conversation_member(id, auth.uid())
    or created_by = auth.uid()
    or (
      community_id is not null
      and not is_private
      and public.is_community_member(community_id, auth.uid())
    )
  );

create policy "Authenticated users can create groups or community channels"
  on public.conversations
  for insert
  to authenticated
  with check (
    auth.uid() = created_by
    and (
      community_id is null
      or public.is_community_member(community_id, auth.uid())
    )
  );

create policy "Creators can update conversations"
  on public.conversations
  for update
  to authenticated
  using (auth.uid() = created_by)
  with check (auth.uid() = created_by);

create policy "Creators can delete conversations"
  on public.conversations
  for delete
  to authenticated
  using (auth.uid() = created_by);

-- Conversation members policies
create policy "Members can view conversation membership"
  on public.conversation_members
  for select
  to authenticated
  using (
    public.is_conversation_member(conversation_id, auth.uid())
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and c.community_id is not null
        and not c.is_private
        and public.is_community_member(c.community_id, auth.uid())
    )
  );

create policy "Users can join public channels or be added by creator"
  on public.conversation_members
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.created_by = auth.uid()
    )
  );

create policy "Conversation creators can update member roles"
  on public.conversation_members
  for update
  to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.created_by = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.created_by = auth.uid()
    )
  );

create policy "Users can leave or be removed by conversation creator"
  on public.conversation_members
  for delete
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.created_by = auth.uid()
    )
  );

-- Channel messages policies
create policy "Members can view channel messages"
  on public.channel_messages
  for select
  to authenticated
  using (
    public.is_conversation_member(conversation_id, auth.uid())
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and c.community_id is not null
        and not c.is_private
        and public.is_community_member(c.community_id, auth.uid())
    )
  );

create policy "Members can send channel messages"
  on public.channel_messages
  for insert
  to authenticated
  with check (
    auth.uid() = sender_id
    and (
      public.is_conversation_member(conversation_id, auth.uid())
      or exists (
        select 1 from public.conversations c
        where c.id = conversation_id
          and c.community_id is not null
          and not c.is_private
          and public.is_community_member(c.community_id, auth.uid())
      )
    )
  );

create policy "Authors can edit and members can pin channel messages"
  on public.channel_messages
  for update
  to authenticated
  using (
    auth.uid() = sender_id
    or public.is_conversation_member(conversation_id, auth.uid())
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and c.community_id is not null
        and not c.is_private
        and public.is_community_member(c.community_id, auth.uid())
    )
  )
  with check (
    auth.uid() = sender_id
    or public.is_conversation_member(conversation_id, auth.uid())
    or exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and c.community_id is not null
        and not c.is_private
        and public.is_community_member(c.community_id, auth.uid())
    )
  );

create policy "Authors can delete their own channel messages"
  on public.channel_messages
  for delete
  to authenticated
  using (auth.uid() = sender_id);

-- Message reactions policies
create policy "Users can view reactions on accessible messages"
  on public.message_reactions
  for select
  to authenticated
  using (
    (
      dm_message_id is not null
      and exists (
        select 1 from public.messages m
        where m.id = dm_message_id
          and (m.sender_id = auth.uid() or m.receiver_id = auth.uid())
      )
    )
    or (
      channel_message_id is not null
      and exists (
        select 1 from public.channel_messages cm
        where cm.id = channel_message_id
          and (
            public.is_conversation_member(cm.conversation_id, auth.uid())
            or exists (
              select 1 from public.conversations c
              where c.id = cm.conversation_id
                and c.community_id is not null
                and not c.is_private
                and public.is_community_member(c.community_id, auth.uid())
            )
          )
      )
    )
  );

create policy "Users can add reactions on accessible messages"
  on public.message_reactions
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and (
      (
        dm_message_id is not null
        and exists (
          select 1 from public.messages m
          where m.id = dm_message_id
            and (m.sender_id = auth.uid() or m.receiver_id = auth.uid())
        )
      )
      or (
        channel_message_id is not null
        and exists (
          select 1 from public.channel_messages cm
          where cm.id = channel_message_id
            and (
              public.is_conversation_member(cm.conversation_id, auth.uid())
              or exists (
                select 1 from public.conversations c
                where c.id = cm.conversation_id
                  and c.community_id is not null
                  and not c.is_private
                  and public.is_community_member(c.community_id, auth.uid())
              )
            )
        )
      )
    )
  );

create policy "Users can remove their own reactions"
  on public.message_reactions
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 10. Explicit GRANTs for authenticated role
grant select, insert, update, delete on public.communities to authenticated;
grant select, insert, update, delete on public.community_members to authenticated;
grant select, insert, update, delete on public.conversations to authenticated;
grant select, insert, update, delete on public.conversation_members to authenticated;
grant select, insert, update, delete on public.channel_messages to authenticated;
grant select, insert, update, delete on public.message_reactions to authenticated;

grant execute on function public.is_community_member(uuid, uuid) to authenticated;
grant execute on function public.is_conversation_member(uuid, uuid) to authenticated;

-- 11. Supabase Realtime publication
alter publication supabase_realtime add table public.communities;
alter publication supabase_realtime add table public.community_members;
alter publication supabase_realtime add table public.conversations;
alter publication supabase_realtime add table public.conversation_members;
alter publication supabase_realtime add table public.channel_messages;
alter publication supabase_realtime add table public.message_reactions;
