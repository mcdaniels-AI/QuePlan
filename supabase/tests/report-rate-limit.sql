-- Anonymous report rate limit: 5 per session per hour. Runs in a transaction
-- that is rolled back, so no reports are persisted.
--
--   supabase db query --remote --yes --file supabase/tests/report-rate-limit.sql
begin;

create or replace function pg_temp.assert(condition boolean, message text)
returns void
language plpgsql
as $$
begin
  if not coalesce(condition, false) then
    raise exception 'RATE LIMIT FAIL: %', message;
  end if;
end $$;

set local role anon;

do $$
declare
  item uuid;
  index integer;
  rejected boolean := false;
begin
  select id into item from public.items where status = 'published' limit 1;
  if item is null then
    raise exception 'no published item available for the rate-limit test';
  end if;

  for index in 1..5 loop
    insert into public.reports (item_id, reason, session_id)
    values (item, 'other', 'rls-test-session');
  end loop;

  set local role postgres;
  perform pg_temp.assert(
    (select count(*) from public.reports where session_id = 'rls-test-session') >= 5,
    'first five anonymous reports are stored'
  );
  set local role anon;

  begin
    insert into public.reports (item_id, reason, session_id)
    values (item, 'other', 'rls-test-session');
  exception when others then
    rejected := sqlerrm like '%rate limit exceeded%';
  end;

  perform pg_temp.assert(rejected, 'sixth report in the same hour is rejected');
end $$;

select 'Report rate limit checks passed' as result;

rollback;
