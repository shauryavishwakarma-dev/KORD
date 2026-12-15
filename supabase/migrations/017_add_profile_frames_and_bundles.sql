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
