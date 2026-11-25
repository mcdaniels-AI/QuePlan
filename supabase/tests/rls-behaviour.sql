-- Behavioural RLS checks against the linked project. Everything runs inside a
-- single transaction that is rolled back, so no production data is changed.
--
--   supabase db query --remote --yes --file supabase/tests/rls-behaviour.sql
begin;

create or replace function pg_temp.assert(condition boolean, message text)
returns void
language plpgsql
as $$
begin
  if not coalesce(condition, false) then
    raise exception 'RLS FAIL: %', message;
  end if;
end $$;

-- Fixtures: two normal users, one editor, one full admin.
insert into auth.users (id)
values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-8000-000000000004');

insert into public.user_roles (user_id, role)
values
  ('00000000-0000-4000-8000-000000000001', 'user'),
  ('00000000-0000-4000-8000-000000000002', 'user'),
  ('00000000-0000-4000-8000-000000000003', 'editor'),
  ('00000000-0000-4000-8000-000000000004', 'admin');

-- Make one published item a draft, and add one pending candidate, both rolled back.
update public.items
set status = 'draft'
where id = (select id from public.items where status = 'published' limit 1);

insert into public.ingestion_candidates (source, source_ref, data)
values ('manual', 'rls-test', '{"name":"RLS test","type":"food"}'::jsonb);

-- ── Anonymous ────────────────────────────────────────────────────────────────
set local role anon;
select pg_temp.assert(
  (select count(*) from public.items where status = 'published') = 84,
  'anon sees exactly the published items'
);
select pg_temp.assert(
  not exists (select 1 from public.user_item_actions),
  'anon cannot read personal actions'
);
select pg_temp.assert(
  not exists (select 1 from public.user_roles),
  'anon cannot read roles'
);
select pg_temp.assert(
  exists (select 1 from public.feature_flags),
  'anon can read public flags'
);

-- ── Normal user A ────────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
select pg_temp.assert(not public.is_admin(), 'normal user is not staff');
select pg_temp.assert(not public.is_full_admin(), 'normal user is not an owner');

insert into public.user_item_actions (user_id, item_id, action)
select '00000000-0000-4000-8000-000000000001', id, 'like'
from public.items
where status = 'published'
limit 1;
select pg_temp.assert(
  (select count(*) from public.user_item_actions
   where user_id = '00000000-0000-4000-8000-000000000001') = 1,
  'user can create their own action'
);

-- ── Normal user B: no cross-user leakage ─────────────────────────────────────
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
select pg_temp.assert(
  not exists (
    select 1 from public.user_item_actions
    where user_id = '00000000-0000-4000-8000-000000000001'
  ),
  'user B cannot see user A actions'
);
select pg_temp.assert(
  not exists (
    select 1 from public.user_roles
    where user_id = '00000000-0000-4000-8000-000000000001'
  ),
  'user B cannot see user A roles'
);

-- ── Restricted editor: content rights, no owner controls ─────────────────────
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';
select pg_temp.assert(public.is_admin(), 'editor is staff');
select pg_temp.assert(not public.is_full_admin(), 'editor is not an owner');
select pg_temp.assert(
  exists (select 1 from public.items where status = 'draft'),
  'editor can see drafts'
);
select pg_temp.assert(
  exists (select 1 from public.ingestion_candidates where status = 'pending'),
  'editor can read candidates'
);
do $$
declare
  affected integer;
begin
  update public.feature_flags
  set enabled = enabled
  where key = 'sponsored_enabled';
  get diagnostics affected = row_count;
  perform pg_temp.assert(affected = 0, 'editor cannot change feature flags');

  update public.ingestion_candidates
  set status = 'rejected'
  where status = 'pending';
  get diagnostics affected = row_count;
  perform pg_temp.assert(affected = 0, 'editor cannot review candidates');

  update public.user_roles
  set role = 'admin'
  where user_id = '00000000-0000-4000-8000-000000000003';
  get diagnostics affected = row_count;
  perform pg_temp.assert(affected = 0, 'editor cannot change roles');
end $$;

-- ── Full admin: owner controls work ──────────────────────────────────────────
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000004';
select pg_temp.assert(public.is_full_admin(), 'admin is an owner');
do $$
declare
  affected integer;
begin
  update public.feature_flags
  set enabled = enabled
  where key = 'sponsored_enabled';
  get diagnostics affected = row_count;
  perform pg_temp.assert(affected = 1, 'admin can change feature flags');

  update public.ingestion_candidates
  set status = 'rejected'
  where status = 'pending';
  get diagnostics affected = row_count;
  perform pg_temp.assert(affected >= 1, 'admin can review candidates');
end $$;

select 'RLS behavioural checks passed' as result;

rollback;
