-- QuePlan — initial schema
-- Postgres / Supabase. Requires PostGIS (enabled below).
-- All public content is keyed by stable text ids for cities/categories so
-- seed data and the demo adapter can share the same identifiers.

create extension if not exists "pgcrypto";
create extension if not exists postgis;

-- ── Enums ────────────────────────────────────────────────────────────────────

do $$
begin
  if not exists (select 1 from pg_type where typname = 'item_type') then
    create type public.item_type as enum ('food', 'place', 'event');
  end if;
  if not exists (select 1 from pg_type where typname = 'item_status') then
    create type public.item_status as enum ('draft', 'published', 'archived');
  end if;
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('user', 'admin', 'editor');
  end if;
  if not exists (select 1 from pg_type where typname = 'report_status') then
    create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');
  end if;
  if not exists (select 1 from pg_type where typname = 'candidate_status') then
    create type public.candidate_status as enum ('pending', 'approved', 'rejected');
  end if;
  if not exists (select 1 from pg_type where typname = 'dedupe_status') then
    create type public.dedupe_status as enum ('new', 'duplicate', 'possible_duplicate');
  end if;
end $$;

-- ── Geography & taxonomy ─────────────────────────────────────────────────────

create table if not exists public.countries (
  id text primary key,
  code text not null unique,
  name jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cities (
  id text primary key,
  country_id text not null references public.countries (id) on delete cascade,
  slug text not null unique,
  name jsonb not null,
  lat double precision not null,
  lng double precision not null,
  timezone text not null default 'America/La_Paz',
  currency_code text not null default 'BOB',
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id text primary key,
  type public.item_type not null,
  slug text not null,
  name jsonb not null,
  icon text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (type, slug)
);

-- ── Items ────────────────────────────────────────────────────────────────────

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  type public.item_type not null,
  city_id text not null references public.cities (id) on delete restrict,
  slug text not null unique,
  name jsonb not null,
  description jsonb not null,
  category_ids text[] not null default '{}',
  tags text[] not null default '{}',
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  location geography(Point, 4326),
  address text,
  phone text,
  whatsapp text,
  website text,
  instagram text,
  facebook text,
  tiktok text,
  price_min numeric(10, 2) check (price_min is null or price_min >= 0),
  price_max numeric(10, 2) check (price_max is null or price_max >= 0),
  price_level integer check (price_level is null or price_level between 1 and 4),
  currency_code text not null default 'BOB',
  is_free boolean not null default false,
  is_volunteer boolean not null default false,
  bombones_reward integer check (bombones_reward is null or bombones_reward >= 0),
  opening_hours jsonb,
  status public.item_status not null default 'draft',
  is_featured boolean not null default false,
  featured_until timestamptz,
  source_name text,
  source_url text,
  verified_at timestamptz,
  rating numeric(2, 1) check (rating is null or rating between 0 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint items_price_range check (
    price_min is null or price_max is null or price_min <= price_max
  )
);

create index if not exists items_city_status_idx on public.items (city_id, status);
create index if not exists items_type_status_idx on public.items (type, status);
create index if not exists items_featured_idx on public.items (is_featured, featured_until)
  where is_featured = true;
create index if not exists items_categories_gin_idx on public.items using gin (category_ids);
create index if not exists items_tags_gin_idx on public.items using gin (tags);
create index if not exists items_location_gist_idx on public.items using gist (location);
create index if not exists items_verified_idx on public.items (verified_at nulls first);

create table if not exists public.item_images (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  url text not null,
  alt text,
  storage_path text,
  source_url text,
  attribution text,
  license_note text,
  is_cover boolean not null default false,
  sort_order integer not null default 0,
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  created_at timestamptz not null default now()
);

create index if not exists item_images_item_idx on public.item_images (item_id, sort_order);

create table if not exists public.food_details (
  item_id uuid primary key references public.items (id) on delete cascade,
  dishes jsonb not null default '[]'::jsonb,
  dietary_tags text[] not null default '{}',
  delivery boolean not null default false,
  takeaway boolean not null default false,
  dine_in boolean not null default true
);

create table if not exists public.place_details (
  item_id uuid primary key references public.items (id) on delete cascade,
  is_paid boolean not null default false,
  entry_price numeric(10, 2) check (entry_price is null or entry_price >= 0),
  how_to_get_there jsonb,
  transit_lines jsonb not null default '[]'::jsonb,
  tips jsonb,
  visit_duration_min integer check (visit_duration_min is null or visit_duration_min > 0),
  accessibility jsonb
);

create table if not exists public.event_details (
  item_id uuid primary key references public.items (id) on delete cascade,
  venue_name text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  is_recurring boolean not null default false,
  recurrence_rule text,
  organizer text,
  ticket_url text,
  constraint event_time_order check (ends_at is null or ends_at >= starts_at)
);

create index if not exists event_details_starts_idx on public.event_details (starts_at);

-- ── Accounts & roles ─────────────────────────────────────────────────────────

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  preferred_locale text not null default 'es' check (preferred_locale in ('es', 'en')),
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  taste_preferences jsonb not null default '{}'::jsonb,
  default_city_id text references public.cities (id) on delete set null,
  saved_filters jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null default 'user',
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create index if not exists user_roles_role_idx on public.user_roles (role);

create table if not exists public.user_item_actions (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  action text not null check (action in ('like', 'skip', 'save')),
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create index if not exists user_item_actions_user_action_idx
  on public.user_item_actions (user_id, action);

-- ── Moderation & analytics ───────────────────────────────────────────────────

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  reason text not null check (
    reason in ('closed_permanently', 'wrong_price', 'wrong_phone', 'wrong_photo', 'other')
  ),
  note text check (note is null or char_length(note) <= 1000),
  status public.report_status not null default 'open',
  session_id text,
  user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists reports_status_created_idx on public.reports (status, created_at desc);
create index if not exists reports_session_idx on public.reports (session_id, created_at desc);

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  session_id text,
  user_id uuid references auth.users (id) on delete set null,
  event_name text not null check (
    event_name in (
      'swipe_like', 'swipe_skip', 'detail_open', 'whatsapp_click', 'maps_click',
      'call_click', 'share', 'filter_apply', 'report_submit', 'save', 'deck_reset',
      'city_change', 'language_change', 'install_prompt'
    )
  ),
  item_id uuid references public.items (id) on delete set null,
  city_id text references public.cities (id) on delete set null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists analytics_events_name_created_idx
  on public.analytics_events (event_name, created_at desc);
create index if not exists analytics_events_session_idx
  on public.analytics_events (session_id, created_at);
create index if not exists analytics_events_item_idx on public.analytics_events (item_id);

create table if not exists public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  description text,
  updated_at timestamptz not null default now()
);

-- ── Ingestion ────────────────────────────────────────────────────────────────

create table if not exists public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  source text not null check (
    source in ('google_places', 'osm', 'event_source', 'instagram', 'manual')
  ),
  city_id text references public.cities (id) on delete set null,
  status text not null default 'running' check (status in ('running', 'completed', 'failed')),
  found integer not null default 0,
  created integer not null default 0,
  updated integer not null default 0,
  errors text[] not null default '{}',
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists ingestion_runs_started_idx on public.ingestion_runs (started_at desc);

create table if not exists public.ingestion_candidates (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.ingestion_runs (id) on delete set null,
  source text not null check (
    source in ('google_places', 'osm', 'event_source', 'instagram', 'manual')
  ),
  source_ref text,
  data jsonb not null,
  status public.candidate_status not null default 'pending',
  dedupe_status public.dedupe_status not null default 'new',
  matched_item_id uuid references public.items (id) on delete set null,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists ingestion_candidates_status_idx
  on public.ingestion_candidates (status, created_at desc);
create unique index if not exists ingestion_candidates_source_ref_idx
  on public.ingestion_candidates (source, source_ref)
  where source_ref is not null;

create table if not exists public.event_sources (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  name text not null,
  type text not null check (type in ('website', 'instagram')),
  city_id text references public.cities (id) on delete cascade,
  parser text not null default 'generic' check (parser in ('generic', 'manual')),
  is_active boolean not null default true,
  last_run_at timestamptz,
  created_at timestamptz not null default now(),
  unique (url, city_id)
);

create table if not exists public.business_leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  whatsapp text not null,
  city_id text references public.cities (id) on delete set null,
  social_url text not null,
  status text not null default 'new' check (status in ('new', 'contacted', 'listed')),
  created_at timestamptz not null default now()
);

create index if not exists business_leads_status_idx on public.business_leads (status, created_at desc);

-- ── Triggers ─────────────────────────────────────────────────────────────────

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_updated_at_countries on public.countries;
create trigger set_updated_at_countries
  before update on public.countries
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_cities on public.cities;
create trigger set_updated_at_cities
  before update on public.cities
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_categories on public.categories;
create trigger set_updated_at_categories
  before update on public.categories
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_items on public.items;
create trigger set_updated_at_items
  before update on public.items
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_profiles on public.profiles;
create trigger set_updated_at_profiles
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_feature_flags on public.feature_flags;
create trigger set_updated_at_feature_flags
  before update on public.feature_flags
  for each row execute function public.set_updated_at();

-- Keep the PostGIS geography column in sync with lat/lng.
create or replace function public.sync_item_location()
returns trigger
language plpgsql
as $$
begin
  new.location = st_setsrid(st_makepoint(new.lng, new.lat), 4326)::geography;
  return new;
end;
$$;

drop trigger if exists sync_item_location on public.items;
create trigger sync_item_location
  before insert or update of lat, lng on public.items
  for each row execute function public.sync_item_location();

-- Create a profile row for every new auth user (email kept in sync on update).
create or replace function public.handle_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update of email on auth.users
  for each row execute function public.handle_auth_user();

-- Anonymous report abuse guard: max 5 reports per session per hour.
create or replace function public.enforce_report_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  recent integer;
begin
  if new.session_id is null then
    return new;
  end if;
  select count(*) into recent
  from public.reports
  where session_id = new.session_id
    and created_at > now() - interval '1 hour';
  if recent >= 5 then
    raise exception 'rate limit exceeded for reports';
  end if;
  return new;
end;
$$;

drop trigger if exists report_rate_limit on public.reports;
create trigger report_rate_limit
  before insert on public.reports
  for each row execute function public.enforce_report_rate_limit();
