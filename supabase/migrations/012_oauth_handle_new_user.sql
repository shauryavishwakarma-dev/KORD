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
