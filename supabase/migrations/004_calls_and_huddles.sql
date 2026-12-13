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
