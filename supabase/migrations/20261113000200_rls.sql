-- QuePlan — row level security, helper functions and storage policies.

-- ── Helpers ──────────────────────────────────────────────────────────────────

-- Roles live in their own table. SECURITY DEFINER avoids recursive RLS when
-- policies on user_roles itself call this function.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid()
      and role in ('admin', 'editor')
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- ── Enable RLS everywhere ────────────────────────────────────────────────────

alter table public.countries enable row level security;
alter table public.cities enable row level security;
alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.item_images enable row level security;
alter table public.food_details enable row level security;
alter table public.place_details enable row level security;
alter table public.event_details enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_item_actions enable row level security;
alter table public.reports enable row level security;
alter table public.analytics_events enable row level security;
alter table public.feature_flags enable row level security;
alter table public.ingestion_runs enable row level security;
alter table public.ingestion_candidates enable row level security;
alter table public.event_sources enable row level security;
alter table public.business_leads enable row level security;

-- ── Public reference data ────────────────────────────────────────────────────

drop policy if exists countries_read on public.countries;
create policy countries_read on public.countries
  for select to anon, authenticated using (true);

drop policy if exists countries_admin_write on public.countries;
create policy countries_admin_write on public.countries
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists cities_read on public.cities;
create policy cities_read on public.cities
  for select to anon, authenticated using (true);

drop policy if exists cities_admin_write on public.cities;
create policy cities_admin_write on public.cities
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories
  for select to anon, authenticated using (true);

drop policy if exists categories_admin_write on public.categories;
create policy categories_admin_write on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ── Items & their children ───────────────────────────────────────────────────

drop policy if exists items_public_read on public.items;
create policy items_public_read on public.items
  for select to anon, authenticated using (status = 'published');

drop policy if exists items_admin_read on public.items;
create policy items_admin_read on public.items
  for select to authenticated using (public.is_admin());

drop policy if exists items_admin_write on public.items;
create policy items_admin_write on public.items
  for insert to authenticated with check (public.is_admin());

drop policy if exists items_admin_update on public.items;
create policy items_admin_update on public.items
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists items_admin_delete on public.items;
create policy items_admin_delete on public.items
  for delete to authenticated using (public.is_admin());

-- Children are readable when their parent item is published.
drop policy if exists item_images_public_read on public.item_images;
create policy item_images_public_read on public.item_images
  for select to anon, authenticated using (
    exists (
      select 1 from public.items i
      where i.id = item_images.item_id and i.status = 'published'
    )
  );

drop policy if exists item_images_admin_write on public.item_images;
create policy item_images_admin_write on public.item_images
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists food_details_public_read on public.food_details;
create policy food_details_public_read on public.food_details
  for select to anon, authenticated using (
    exists (
      select 1 from public.items i
      where i.id = food_details.item_id and i.status = 'published'
    )
  );

drop policy if exists food_details_admin_write on public.food_details;
create policy food_details_admin_write on public.food_details
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists place_details_public_read on public.place_details;
create policy place_details_public_read on public.place_details
  for select to anon, authenticated using (
    exists (
      select 1 from public.items i
      where i.id = place_details.item_id and i.status = 'published'
    )
  );

drop policy if exists place_details_admin_write on public.place_details;
create policy place_details_admin_write on public.place_details
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists event_details_public_read on public.event_details;
create policy event_details_public_read on public.event_details
  for select to anon, authenticated using (
    exists (
      select 1 from public.items i
      where i.id = event_details.item_id and i.status = 'published'
    )
  );

drop policy if exists event_details_admin_write on public.event_details;
create policy event_details_admin_write on public.event_details
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ── Profiles & roles ─────────────────────────────────────────────────────────

drop policy if exists profiles_self_read on public.profiles;
create policy profiles_self_read on public.profiles
  for select to authenticated using (auth.uid() = id or public.is_admin());

drop policy if exists profiles_self_insert on public.profiles;
create policy profiles_self_insert on public.profiles
  for insert to authenticated with check (auth.uid() = id or public.is_admin());

drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles
  for update to authenticated using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

drop policy if exists user_roles_self_read on public.user_roles;
create policy user_roles_self_read on public.user_roles
  for select to authenticated using (auth.uid() = user_id or public.is_admin());

drop policy if exists user_roles_admin_write on public.user_roles;
create policy user_roles_admin_write on public.user_roles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ── Personal actions ─────────────────────────────────────────────────────────

drop policy if exists actions_self_read on public.user_item_actions;
create policy actions_self_read on public.user_item_actions
  for select to authenticated using (auth.uid() = user_id or public.is_admin());

drop policy if exists actions_self_write on public.user_item_actions;
create policy actions_self_write on public.user_item_actions
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists actions_self_update on public.user_item_actions;
create policy actions_self_update on public.user_item_actions
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists actions_self_delete on public.user_item_actions;
create policy actions_self_delete on public.user_item_actions
  for delete to authenticated using (auth.uid() = user_id);

-- ── Reports (anonymous submission allowed) ───────────────────────────────────

drop policy if exists reports_public_insert on public.reports;
create policy reports_public_insert on public.reports
  for insert to anon, authenticated with check (
    user_id is null or user_id = auth.uid()
  );

drop policy if exists reports_admin_read on public.reports;
create policy reports_admin_read on public.reports
  for select to authenticated using (public.is_admin());

drop policy if exists reports_admin_update on public.reports;
create policy reports_admin_update on public.reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ── Analytics (write-only for clients) ───────────────────────────────────────

drop policy if exists analytics_public_insert on public.analytics_events;
create policy analytics_public_insert on public.analytics_events
  for insert to anon, authenticated with check (
    user_id is null or user_id = auth.uid()
  );

drop policy if exists analytics_admin_read on public.analytics_events;
create policy analytics_admin_read on public.analytics_events
  for select to authenticated using (public.is_admin());

-- ── Feature flags ────────────────────────────────────────────────────────────

drop policy if exists flags_public_read on public.feature_flags;
create policy flags_public_read on public.feature_flags
  for select to anon, authenticated using (true);

drop policy if exists flags_admin_write on public.feature_flags;
create policy flags_admin_write on public.feature_flags
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ── Ingestion administration ─────────────────────────────────────────────────

drop policy if exists ingestion_runs_admin_all on public.ingestion_runs;
create policy ingestion_runs_admin_all on public.ingestion_runs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists ingestion_candidates_admin_all on public.ingestion_candidates;
create policy ingestion_candidates_admin_all on public.ingestion_candidates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists event_sources_admin_all on public.event_sources;
create policy event_sources_admin_all on public.event_sources
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- The sources tab reads event sources; editors are covered by is_admin().

-- ── Business leads (anonymous submission) ────────────────────────────────────

drop policy if exists leads_public_insert on public.business_leads;
create policy leads_public_insert on public.business_leads
  for insert to anon, authenticated with check (true);

drop policy if exists leads_admin_read on public.business_leads;
create policy leads_admin_read on public.business_leads
  for select to authenticated using (public.is_admin());

drop policy if exists leads_admin_update on public.business_leads;
create policy leads_admin_update on public.business_leads
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ── Storage: item photos ─────────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'item-images',
  'item-images',
  true,
  10485760,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists item_images_storage_public_read on storage.objects;
create policy item_images_storage_public_read on storage.objects
  for select to anon, authenticated using (bucket_id = 'item-images');

drop policy if exists item_images_storage_admin_insert on storage.objects;
create policy item_images_storage_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'item-images' and public.is_admin());

drop policy if exists item_images_storage_admin_update on storage.objects;
create policy item_images_storage_admin_update on storage.objects
  for update to authenticated using (bucket_id = 'item-images' and public.is_admin())
  with check (bucket_id = 'item-images' and public.is_admin());

drop policy if exists item_images_storage_admin_delete on storage.objects;
create policy item_images_storage_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'item-images' and public.is_admin());

-- ── Grants ───────────────────────────────────────────────────────────────────
-- Supabase applies similar defaults automatically; explicit grants keep local
-- `supabase db reset` behaviour identical.

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all routines in schema public to anon, authenticated, service_role;
