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
