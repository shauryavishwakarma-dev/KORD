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
