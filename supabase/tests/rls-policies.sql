-- Structural RLS/least-privilege checks. Run against a linked project with:
--   supabase db query --remote --yes --file supabase/tests/rls-policies.sql

do $$
declare
  missing text[];
begin
  select array_agg(tablename)
  into missing
  from (
    values ('countries'), ('cities'), ('categories'), ('items'), ('item_images'),
           ('food_details'), ('place_details'), ('event_details'), ('profiles'),
           ('user_roles'), ('user_item_actions'), ('reports'), ('analytics_events'),
           ('feature_flags'), ('ingestion_runs'), ('ingestion_candidates'),
           ('event_sources'), ('business_leads')
  ) as expected(tablename)
  where not exists (
    select 1 from pg_tables p
    where p.schemaname = 'public'
      and p.tablename = expected.tablename
      and p.rowsecurity
  );

  if coalesce(array_length(missing, 1), 0) > 0 then
    raise exception 'RLS disabled on: %', array_to_string(missing, ', ');
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_proc
    where proname = 'is_full_admin'
      and pronamespace = 'public'::regnamespace
      and prosecdef
  ) then
    raise exception 'is_full_admin() must exist as security definer';
  end if;

  if not exists (
    select 1 from pg_policy
    where polrelid = 'public.user_roles'::regclass
      and polname = 'user_roles_admin_write'
      and pg_get_expr(polqual, polrelid) like '%is_full_admin%'
  ) then
    raise exception 'user_roles writes must be owner-only';
  end if;

  if not exists (
    select 1 from pg_policy
    where polrelid = 'public.feature_flags'::regclass
      and polname = 'flags_admin_write'
      and pg_get_expr(polqual, polrelid) like '%is_full_admin%'
  ) then
    raise exception 'feature flag writes must be owner-only';
  end if;

  if not exists (
    select 1 from pg_policy
    where polrelid = 'public.ingestion_candidates'::regclass
      and polname = 'ingestion_candidates_staff_read'
  ) or not exists (
    select 1 from pg_policy
    where polrelid = 'public.ingestion_candidates'::regclass
      and polname = 'ingestion_candidates_owner_write'
  ) then
    raise exception 'candidate read/write policies must be split';
  end if;

  if not exists (
    select 1 from pg_proc
    where proname = 'enforce_report_rate_limit'
      and pronamespace = 'public'::regnamespace
      and prosecdef
  ) then
    raise exception 'report rate limit must run as security definer';
  end if;
end $$;

select
  case when count(*) = 61 then 'PASS' else 'FAIL' end as seed_parity,
  count(*) as items
from public.items;

select
  case when count(*) = 2 then 'PASS' else 'FAIL' end as volunteer_parity,
  count(*) as missions
from public.items where is_volunteer;

select 'RLS structural checks passed' as result;
