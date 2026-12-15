-- ============================================================================
-- Consolidated Idempotent Schema (Migrations 001 through 017)
-- Run this single file in the Supabase SQL Editor for a fresh deployment.
-- ============================================================================

-- >>> migrations/001_init_chat_schema.sql
-- 001_init_chat_schema.sql
-- Initial schema, triggers, RLS policies, and Realtime configuration
-- for the real-time web chat application.

-- 1. Profiles table
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  email text unique not null,
  avatar text,
  created_at timestamptz default now()
);

-- 2. Auth trigger to auto-create profile on user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 3. Friend requests table
create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz default now(),
  constraint friend_requests_no_self check (sender_id <> receiver_id)
);

-- 4. Helper function to check friendship in either direction
create or replace function public.are_friends(user1 uuid, user2 uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.friend_requests
    where status = 'accepted'
      and (
        (sender_id = user1 and receiver_id = user2)
        or (sender_id = user2 and receiver_id = user1)
      )
  );
$$;

-- 5. Messages table
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  text text not null,
  status text not null default 'sent' check (status in ('sent', 'delivered', 'read')),
  created_at timestamptz default now()
);

-- 6. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.friend_requests enable row level security;
alter table public.messages enable row level security;

-- Profiles policies
create policy "Profiles are viewable by authenticated users"
  on public.profiles
  for select
  to authenticated
  using (true);

create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Friend requests policies
create policy "Users can view their own friend requests"
  on public.friend_requests
  for select
  to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

create policy "Users can send friend requests"
  on public.friend_requests
  for insert
  to authenticated
  with check (auth.uid() = sender_id and sender_id <> receiver_id);

create policy "Receivers can update friend request status"
  on public.friend_requests
  for update
  to authenticated
  using (auth.uid() = receiver_id)
  with check (auth.uid() = receiver_id);

-- Messages policies
create policy "Users can view their own messages"
  on public.messages
  for select
  to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

create policy "Users can send messages to friends"
  on public.messages
  for insert
  to authenticated
  with check (auth.uid() = sender_id and public.are_friends(sender_id, receiver_id));

create policy "Receivers can update message status"
  on public.messages
  for update
  to authenticated
  using (auth.uid() = receiver_id)
  with check (auth.uid() = receiver_id);

-- 7. Supabase Realtime publication
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.friend_requests;

-- >>> migrations/002_groups_communities_slack.sql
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

-- >>> migrations/003_media_attachments_stories.sql
-- 003_media_attachments_stories.sql
-- Additive migration for File/Document Attachments, Voice Notes,
-- 24-Hour Stories, Story Views, and Supabase Storage buckets/policies.

-- 1. Add attachment support to public.messages
alter table public.messages
  alter column text drop not null,
  alter column text set default '',
  add column if not exists attachment_url text,
  add column if not exists attachment_name text,
  add column if not exists attachment_type text check (attachment_type in ('image', 'audio', 'document')),
  add column if not exists attachment_size bigint;

-- 2. Add attachment support to public.channel_messages
alter table public.channel_messages
  alter column text drop not null,
  alter column text set default '',
  add column if not exists attachment_url text,
  add column if not exists attachment_name text,
  add column if not exists attachment_type text check (attachment_type in ('image', 'audio', 'document')),
  add column if not exists attachment_size bigint;

-- 3. Stories table (24-hour ephemeral stories)
create table public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_url text,
  media_type text not null default 'text' check (media_type in ('image', 'video', 'text')),
  caption text,
  bg_color text default '#18181b',
  created_at timestamptz default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

-- 4. Story views table
create table public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz default now(),
  primary key (story_id, viewer_id)
);

-- 5. Row Level Security (RLS)
alter table public.stories enable row level security;
alter table public.story_views enable row level security;

-- Stories policies
create policy "Users can view active stories from themselves or friends"
  on public.stories
  for select
  to authenticated
  using (
    expires_at > now()
    and (user_id = auth.uid() or public.are_friends(auth.uid(), user_id))
  );

create policy "Users can create their own stories"
  on public.stories
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can delete their own stories"
  on public.stories
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Story views policies
create policy "Users can view their own story views or views on their stories"
  on public.story_views
  for select
  to authenticated
  using (
    viewer_id = auth.uid()
    or exists (
      select 1 from public.stories s
      where s.id = story_id and s.user_id = auth.uid()
    )
  );

create policy "Users can record their own story views"
  on public.story_views
  for insert
  to authenticated
  with check (viewer_id = auth.uid());

-- 6. Explicit GRANTs for authenticated role
grant select, insert, update, delete on public.stories to authenticated;
grant select, insert on public.story_views to authenticated;

-- 7. Supabase Storage Buckets & Policies
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('chat-attachments', 'chat-attachments', true, 26214400),
  ('stories-media', 'stories-media', true, 26214400)
on conflict (id) do nothing;

create policy "Authenticated users can read chat attachments and stories media"
  on storage.objects
  for select
  to authenticated
  using (bucket_id in ('chat-attachments', 'stories-media'));

create policy "Authenticated users can upload to their own folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id in ('chat-attachments', 'stories-media')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Authenticated users can delete from their own folder"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id in ('chat-attachments', 'stories-media')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 8. Supabase Realtime publication
alter publication supabase_realtime add table public.stories;
alter publication supabase_realtime add table public.story_views;

-- >>> migrations/004_calls_and_huddles.sql
-- 004_calls_and_huddles.sql
-- Additive migration for 1-on-1 Call History Logs and Active Channel Huddles.

-- 1. Call Logs table (1-on-1 voice/video call history)
create table public.call_logs (
  id uuid primary key default gen_random_uuid(),
  caller_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  call_type text not null check (call_type in ('voice', 'video')),
  status text not null default 'ringing' check (status in ('ringing', 'answered', 'missed', 'declined', 'ended')),
  started_at timestamptz default now(),
  ended_at timestamptz,
  duration_seconds integer default 0
);

-- 2. Huddles table (active Slack-style audio/screen-share huddles in Groups & Channels)
create table public.huddles (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null unique references public.conversations(id) on delete cascade,
  started_by uuid not null references public.profiles(id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz default now()
);

-- 3. Row Level Security (RLS)
alter table public.call_logs enable row level security;
alter table public.huddles enable row level security;

-- Call Logs policies
create policy "Users can view their own call logs"
  on public.call_logs
  for select
  to authenticated
  using (auth.uid() = caller_id or auth.uid() = receiver_id);

create policy "Users can create call logs for calls to friends"
  on public.call_logs
  for insert
  to authenticated
  with check (auth.uid() = caller_id and public.are_friends(caller_id, receiver_id));

create policy "Call participants can update call logs"
  on public.call_logs
  for update
  to authenticated
  using (auth.uid() = caller_id or auth.uid() = receiver_id)
  with check (auth.uid() = caller_id or auth.uid() = receiver_id);

-- Huddles policies
create policy "Conversation members can view huddles"
  on public.huddles
  for select
  to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));

create policy "Conversation members can start huddles"
  on public.huddles
  for insert
  to authenticated
  with check (
    auth.uid() = started_by
    and public.is_conversation_member(conversation_id, auth.uid())
  );

create policy "Conversation members can update huddles"
  on public.huddles
  for update
  to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()))
  with check (public.is_conversation_member(conversation_id, auth.uid()));

create policy "Conversation members can end huddles"
  on public.huddles
  for delete
  to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));

-- 4. Explicit GRANTs for authenticated role
grant select, insert, update, delete on public.call_logs to authenticated;
grant select, insert, update, delete on public.huddles to authenticated;

-- 5. Supabase Realtime publication
alter publication supabase_realtime add table public.call_logs;
alter publication supabase_realtime add table public.huddles;

-- >>> migrations/005_performance_ux_polish.sql
-- 005_performance_ux_polish.sql
-- Additive migration for Last Seen, Avatar Storage, Group/Channel Unread Tracking,
-- Performance Indexes, Realtime REPLICA IDENTITY FULL, and Global Message Search RPC.

-- 1. Last Seen & Avatar Storage
alter table public.profiles
  add column if not exists last_seen_at timestamptz default now();

insert into storage.buckets (id, name, public, file_size_limit)
values ('avatars', 'avatars', true, 5242880)
on conflict (id) do nothing;

create policy "Authenticated users can view avatars"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'avatars');

create policy "Authenticated users can upload their own avatar"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Authenticated users can update their own avatar"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Authenticated users can delete their own avatar"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 2. Group & Channel Unread Tracking
create table public.conversation_reads (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

alter table public.conversation_reads enable row level security;

create policy "Users can view their own conversation read markers"
  on public.conversation_reads
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own conversation read markers"
  on public.conversation_reads
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can update their own conversation read markers"
  on public.conversation_reads
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.conversation_reads to authenticated;

-- 3. Database Performance Indexes
create index if not exists idx_messages_sender_receiver_created
  on public.messages (sender_id, receiver_id, created_at desc);

create index if not exists idx_messages_receiver_status
  on public.messages (receiver_id, status);

create index if not exists idx_channel_messages_conv_parent_created
  on public.channel_messages (conversation_id, parent_message_id, created_at desc);

create index if not exists idx_channel_messages_pinned
  on public.channel_messages (conversation_id)
  where is_pinned = true;

create index if not exists idx_friend_requests_receiver_status
  on public.friend_requests (receiver_id, status);

create index if not exists idx_friend_requests_sender_status
  on public.friend_requests (sender_id, status);

create index if not exists idx_message_reactions_dm
  on public.message_reactions (dm_message_id);

create index if not exists idx_message_reactions_channel
  on public.message_reactions (channel_message_id);

create index if not exists idx_stories_expires_user
  on public.stories (expires_at desc, user_id);

create index if not exists idx_call_logs_caller_started
  on public.call_logs (caller_id, started_at desc);

create index if not exists idx_call_logs_receiver_started
  on public.call_logs (receiver_id, started_at desc);

-- 4. Realtime Payload Reliability
alter table public.messages replica identity full;
alter table public.channel_messages replica identity full;
alter table public.message_reactions replica identity full;
alter table public.friend_requests replica identity full;

-- 5. Fast Global Search RPC (RLS-enforced via security invoker)
create or replace function public.search_user_messages(search_query text)
returns table (
  source text,
  id uuid,
  conversation_id uuid,
  sender_id uuid,
  receiver_id uuid,
  text text,
  created_at timestamptz
)
language sql
security invoker
set search_path = public
stable
as $$
  select *
  from (
    select
      'dm'::text as source,
      m.id,
      null::uuid as conversation_id,
      m.sender_id,
      m.receiver_id,
      m.text,
      m.created_at
    from public.messages m
    where nullif(trim(search_query), '') is not null
      and m.text ilike '%' || trim(search_query) || '%'

    union all

    select
      'channel'::text as source,
      cm.id,
      cm.conversation_id,
      cm.sender_id,
      null::uuid as receiver_id,
      cm.text,
      cm.created_at
    from public.channel_messages cm
    where nullif(trim(search_query), '') is not null
      and cm.text ilike '%' || trim(search_query) || '%'
  ) results
  order by results.created_at desc
  limit 25;
$$;

grant execute on function public.search_user_messages(text) to authenticated;

-- >>> migrations/006_discord_features.sql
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

-- >>> migrations/007_superapp_final_features.sql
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

-- >>> migrations/008_server_delete_and_management.sql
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

-- >>> migrations/010_profiles_privacy_and_dm_parity.sql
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

-- >>> migrations/011_lock_public_profiles_anon.sql
-- 011_lock_public_profiles_anon.sql
-- Revoke unauthenticated (anon) SELECT access on public.public_profiles

revoke select on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;

-- >>> migrations/012_oauth_handle_new_user.sql
-- 012_oauth_handle_new_user.sql
-- Make handle_new_user() resilient for GitHub/OAuth sign-ins (user_name, avatar_url,
-- duplicate username suffixing, and private/null email fallback).

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base_username text;
  v_final_username text;
  v_email text;
  v_avatar text;
begin
  v_base_username := coalesce(
    nullif(trim(new.raw_user_meta_data->>'username'), ''),
    nullif(trim(new.raw_user_meta_data->>'user_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'preferred_username'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'user'
  );

  if exists (select 1 from public.profiles where username = v_base_username and id <> new.id) then
    v_final_username := v_base_username || '_' || substr(replace(new.id::text, '-', ''), 1, 4);
  else
    v_final_username := v_base_username;
  end if;

  v_email := coalesce(
    nullif(trim(new.email), ''),
    new.id::text || '@users.noreply.kord'
  );

  v_avatar := coalesce(
    nullif(trim(new.raw_user_meta_data->>'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data->>'picture'), '')
  );

  insert into public.profiles (id, username, email, avatar)
  values (new.id, v_final_username, v_email, v_avatar)
  on conflict (id) do update
    set avatar = coalesce(public.profiles.avatar, excluded.avatar);

  return new;
end;
$$;

-- >>> migrations/012_quests_and_cosmetics.sql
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

-- >>> migrations/013_add_quests_and_profiles.sql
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

-- >>> migrations/014_add_orbs_daily_quests_shop.sql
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

-- >>> migrations/015_add_billing_and_admin.sql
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

-- >>> migrations/016_pro_features_and_stipend.sql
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

-- >>> migrations/017_add_profile_frames_and_bundles.sql
-- 017: Illustrated Avatar Decorations, Animated Profile Frames, and Discounted Shop Bundles
-- Idempotent migration

-- 1. Extend profiles & public_profiles with profile_frame
alter table public.profiles
  add column if not exists profile_frame text;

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
  plan_tier,
  profile_frame
from public.profiles;

revoke select on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;

-- 2. Extend shop_items category check + add overlay_url & anim_preset
alter table public.shop_items
  add column if not exists overlay_url text,
  add column if not exists anim_preset text;

do $$
begin
  if exists (
    select 1 from pg_constraint where conname = 'shop_items_category_check'
  ) then
    alter table public.shop_items drop constraint shop_items_category_check;
  end if;
  alter table public.shop_items
    add constraint shop_items_category_check
    check (category in ('avatar_decoration', 'profile_effect', 'profile_frame', 'nameplate', 'badge'));
end $$;

-- 3. Create shop_bundles table
create table if not exists public.shop_bundles (
  id text primary key,
  name text not null,
  description text,
  piece_count int not null,
  item_ids text[] not null,
  original_orbs int not null check (original_orbs > 0),
  bundle_orbs int not null check (bundle_orbs > 0),
  discount_percent int not null default 20,
  banner_accent text,
  is_active boolean not null default true
);

alter table public.shop_bundles enable row level security;

drop policy if exists "Bundles readable by authenticated" on public.shop_bundles;
create policy "Bundles readable by authenticated"
  on public.shop_bundles for select
  to authenticated
  using (is_active = true);

drop policy if exists "Admins manage shop_bundles" on public.shop_bundles;
create policy "Admins manage shop_bundles"
  on public.shop_bundles for all
  to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

grant select on public.shop_bundles to authenticated;

-- 4. Atomic Bundle Purchase RPC (prorates Orb cost for already-owned items)
create or replace function public.purchase_shop_bundle(p_bundle_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  bnd record;
  missing_ids text[];
  missing_sum int := 0;
  total_items_sum int := 0;
  final_price int := 0;
  cur_balance int := 0;
  new_balance int := 0;
  mid text;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select * into bnd
  from public.shop_bundles
  where id = p_bundle_id and is_active = true;

  if not found then
    raise exception 'Bundle not found';
  end if;

  -- Determine which items in the bundle the user does not yet own
  select coalesce(array_agg(item_id), '{}')
  into missing_ids
  from unnest(bnd.item_ids) as item_id
  where not exists (
    select 1 from public.user_cosmetics uc
    where uc.user_id = uid and uc.item_id = item_id
  );

  if coalesce(array_length(missing_ids, 1), 0) = 0 then
    raise exception 'You already own every item in this bundle';
  end if;

  -- Prorate bundle price proportionally when some pieces are already owned
  if array_length(missing_ids, 1) = array_length(bnd.item_ids, 1) then
    final_price := bnd.bundle_orbs;
  else
    select coalesce(sum(orb_price), 0) into total_items_sum
    from public.shop_items
    where id = any(bnd.item_ids);

    select coalesce(sum(orb_price), 0) into missing_sum
    from public.shop_items
    where id = any(missing_ids);

    if total_items_sum > 0 then
      final_price := greatest(1, round((bnd.bundle_orbs::numeric * missing_sum::numeric) / total_items_sum::numeric)::int);
    else
      final_price := bnd.bundle_orbs;
    end if;
  end if;

  select orbs_balance into cur_balance
  from public.profiles
  where id = uid
  for update;

  if coalesce(cur_balance, 0) < final_price then
    raise exception 'Insufficient Orbs';
  end if;

  update public.profiles
  set orbs_balance = orbs_balance - final_price
  where id = uid
  returning orbs_balance into new_balance;

  foreach mid in array missing_ids loop
    insert into public.user_cosmetics (user_id, item_id)
    values (uid, mid)
    on conflict (user_id, item_id) do nothing;
  end loop;

  insert into public.orb_transactions (user_id, amount, reason, ref_id)
  values (uid, -final_price, 'Bundle: ' || bnd.name, bnd.id);

  return jsonb_build_object(
    'new_balance', new_balance,
    'unlocked_item_ids', missing_ids,
    'final_price', final_price
  );
end;
$$;

grant execute on function public.purchase_shop_bundle(text) to authenticated;

-- 5. Seed 8 Illustrated Avatar Decorations
insert into public.shop_items (id, name, description, category, rarity, orb_price, css_class, overlay_url, anim_preset) values
  ('fallen-wings', 'Fallen Wings', 'Obsidian feathered wings with drifting violet embers.', 'avatar_decoration', 'epic', 900, 'kord-dec-fallen-wings', '/decorations/fallen-wings.webp', 'wings-float'),
  ('celestial-halo', 'Celestial Halo', 'Levitating golden halo with twinkling star motes.', 'avatar_decoration', 'legendary', 900, 'kord-dec-celestial-halo', '/decorations/celestial-halo.webp', 'halo-levitate'),
  ('noir-cat-ears', 'Noir Cat Ears', 'Playful obsidian cat ears with soft blush accents.', 'avatar_decoration', 'rare', 400, 'kord-dec-noir-cat-ears', '/decorations/noir-cat-ears.webp', 'ears-bounce'),
  ('eclipse-waltz', 'Eclipse Waltz', 'Orbiting pale-violet butterflies around an eclipse ring.', 'avatar_decoration', 'mythic', 1400, 'kord-dec-eclipse-waltz', '/decorations/eclipse-waltz.webp', 'eclipse-sway'),
  ('spirit-kitsune', 'Spirit Kitsune', 'Ethereal cyan foxfire wisps and spirit mask ears.', 'avatar_decoration', 'epic', 700, 'kord-dec-spirit-kitsune', '/decorations/spirit-kitsune.webp', 'kitsune-pulse'),
  ('snow-flurries', 'Snow Flurries', 'Frosted crystalline halo with drifting winter snow.', 'avatar_decoration', 'rare', 450, 'kord-dec-snow-flurries', '/decorations/snow-flurries.webp', 'snow-drift'),
  ('rose-filigree', 'Rose Filigree', 'Silver gothic rose filigree with a sweeping metallic sheen.', 'avatar_decoration', 'epic', 650, 'kord-dec-rose-filigree', '/decorations/rose-filigree.webp', 'filigree-sheen'),
  ('anime-spark', 'Anime Spark', 'Energetic kinetic comic sparks with crimson pulse.', 'avatar_decoration', 'rare', 450, 'kord-dec-anime-spark', '/decorations/anime-spark.webp', 'spark-jolt')
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  category = excluded.category,
  rarity = excluded.rarity,
  orb_price = excluded.orb_price,
  css_class = excluded.css_class,
  overlay_url = excluded.overlay_url,
  anim_preset = excluded.anim_preset;

-- 6. Seed 6 Animated Profile Frames
insert into public.shop_items (id, name, description, category, rarity, orb_price, css_class) values
  ('frame-violet-rift', 'Violet Rift Frame', 'Rotating dark-violet plasma edge beam around your profile card.', 'profile_frame', 'epic', 600, 'kord-frame-violet-rift'),
  ('frame-celestial-arch', 'Celestial Arch Frame', 'Animated golden halo sheen with corner starlight glints.', 'profile_frame', 'legendary', 850, 'kord-frame-celestial-arch'),
  ('frame-eclipse-frost', 'Eclipse Frost Frame', 'Icy cyan crystalline light sweep along the card border.', 'profile_frame', 'rare', 450, 'kord-frame-eclipse-frost'),
  ('frame-noir-rose', 'Noir Rose Frame', 'Monochrome silver gothic shimmer border.', 'profile_frame', 'epic', 600, 'kord-frame-noir-rose'),
  ('frame-kitsune-flame', 'Kitsune Flame Frame', 'Flowing cyan-indigo spirit fire edge.', 'profile_frame', 'legendary', 800, 'kord-frame-kitsune-flame'),
  ('frame-obsidian-sovereign', 'Obsidian Sovereign Frame', 'Animated liquid-gold and onyx filigree border.', 'profile_frame', 'mythic', 1200, 'kord-frame-obsidian-sovereign')
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  category = excluded.category,
  rarity = excluded.rarity,
  orb_price = excluded.orb_price,
  css_class = excluded.css_class;

-- 7. Seed 4 Discounted Bundles
insert into public.shop_bundles (id, name, description, piece_count, item_ids, original_orbs, bundle_orbs, discount_percent, banner_accent) values
  ('bundle-fallen-eclipse', '3pc Fallen Eclipse Bundle', 'Fallen Wings decoration, Violet Rift frame, and Plasma Storm effect.', 3, array['fallen-wings', 'frame-violet-rift', 'fx-plasma-storm'], 3000, 2400, 20, '#6366f1'),
  ('bundle-winter-frost', '3pc Winter Frost Bundle', 'Snow Flurries decoration, Eclipse Frost frame, and Aurora Glow effect.', 3, array['snow-flurries', 'frame-eclipse-frost', 'fx-aurora-glow'], 1250, 1000, 20, '#38bdf8'),
  ('bundle-noir-gothic', '3pc Noir Gothic Bundle', 'Rose Filigree decoration, Noir Rose frame, and Starfield Warp effect.', 3, array['rose-filigree', 'frame-noir-rose', 'fx-starfield-warp'], 1650, 1320, 20, '#94a3b8'),
  ('bundle-celestial-sovereign', '4pc Celestial Sovereign Bundle', 'Celestial Halo, Celestial Arch frame, Holo Shimmer effect, and Royal Gold nameplate.', 4, array['celestial-halo', 'frame-celestial-arch', 'fx-holo-shimmer', 'np-royal-gold'], 3550, 2660, 25, '#f59e0b')
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  piece_count = excluded.piece_count,
  item_ids = excluded.item_ids,
  original_orbs = excluded.original_orbs,
  bundle_orbs = excluded.bundle_orbs,
  discount_percent = excluded.discount_percent,
  banner_accent = excluded.banner_accent;

