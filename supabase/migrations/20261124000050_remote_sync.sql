-- Idempotent sync for projects that already applied earlier migrations before
-- these corrections were made to their original files.

-- Volunteering columns (also created by 20261121000000_volunteer.sql).
alter table public.items
  add column if not exists is_volunteer boolean not null default false,
  add column if not exists bombones_reward integer;

-- Report throttling must read reports regardless of the caller's RLS.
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

-- Event date presets aligned with the TypeScript filter pipeline.
create or replace function public.queplan_event_range(
  p_preset text,
  p_from date,
  p_to date,
  p_timezone text
)
returns tstzrange
language plpgsql
stable
as $$
declare
  today date := (now() at time zone coalesce(p_timezone, 'UTC'))::date;
  start_date date;
  end_date date;
begin
  case coalesce(p_preset, 'any')
    when 'today' then
      start_date := today;
      end_date := today + 1;
    when 'weekend' then
      start_date := date_trunc('week', today::timestamp)::date + 5; -- Saturday
      if today > start_date + 1 then
        start_date := start_date + 7;
      end if;
      end_date := start_date + 2; -- Sunday (exclusive end)
    when 'next7' then
      start_date := today;
      end_date := today + 8;
    when 'month' then
      start_date := date_trunc('month', today::timestamp)::date;
      end_date := (date_trunc('month', today::timestamp) + interval '1 month')::date;
    when 'custom' then
      start_date := coalesce(p_from, today);
      end_date := coalesce(p_to, start_date + 30) + 1;
    else
      return null;
  end case;

  if end_date <= start_date then
    end_date := start_date + 1;
  end if;

  return tstzrange(
    start_date::timestamp at time zone coalesce(p_timezone, 'UTC'),
    end_date::timestamp at time zone coalesce(p_timezone, 'UTC'),
    '[)'
  );
end;
$$;
