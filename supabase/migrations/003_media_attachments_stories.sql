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
