-- QuePlan — RPCs used by the web client and background jobs.
-- The shapes returned here are parsed by src/lib/api/remote.ts (camelCase).

-- ── Opening hours ────────────────────────────────────────────────────────────

create or replace function public.queplan_is_open(
  p_hours jsonb,
  p_timezone text,
  p_at timestamptz default now()
)
returns boolean
language plpgsql
stable
as $$
declare
  local_ts timestamp := p_at at time zone coalesce(p_timezone, 'UTC');
  day_names text[] := array['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  today_key text := day_names[extract(dow from local_ts)::int + 1];
  previous_key text := day_names[((extract(dow from local_ts)::int + 6) % 7) + 1];
  minutes integer := extract(hour from local_ts)::int * 60 + extract(minute from local_ts)::int;
  ranges jsonb;
  previous_ranges jsonb;
  entry jsonb;
  open_min integer;
  close_min integer;
begin
  if p_hours is null or p_hours = '{}'::jsonb then
    return true; -- unknown hours stay visible, matching the client's 'unknown' state
  end if;

  ranges := coalesce(p_hours -> today_key, '[]'::jsonb);
  previous_ranges := coalesce(p_hours -> previous_key, '[]'::jsonb);

  for entry in select value from jsonb_array_elements(ranges) loop
    open_min := split_part(entry ->> 'open', ':', 1)::int * 60
      + split_part(entry ->> 'open', ':', 2)::int;
    close_min := split_part(entry ->> 'close', ':', 1)::int * 60
      + split_part(entry ->> 'close', ':', 2)::int;
    if close_min > open_min and minutes >= open_min and minutes < close_min then
      return true;
    end if;
    if close_min <= open_min and minutes >= open_min then
      return true;
    end if;
  end loop;

  -- Overnight range opened the previous day (e.g. Fri 18:00 → 00:30).
  for entry in select value from jsonb_array_elements(previous_ranges) loop
    open_min := split_part(entry ->> 'open', ':', 1)::int * 60
      + split_part(entry ->> 'open', ':', 2)::int;
    close_min := split_part(entry ->> 'close', ':', 1)::int * 60
      + split_part(entry ->> 'close', ':', 2)::int;
    if close_min <= open_min and minutes < close_min then
      return true;
    end if;
  end loop;

  return false;
end;
$$;

-- Inclusive event date range for a filter preset, expressed in the city zone.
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

-- ── Deck ─────────────────────────────────────────────────────────────────────

create or replace function public.get_deck(
  p_city_id text,
  p_filters jsonb default '{}'::jsonb,
  p_lat double precision default null,
  p_lng double precision default null,
  p_limit integer default 60,
  p_exclude_ids uuid[] default '{}'
)
returns jsonb
language sql
volatile
security definer
set search_path = public
as $$
  with f as (
    select
      case
        when p_filters ? 'types' then (
          select coalesce(array_agg(value::public.item_type), '{}'::public.item_type[])
          from jsonb_array_elements_text(p_filters -> 'types') as t(value)
        )
        else array['food', 'place', 'event']::public.item_type[]
      end as types,
      coalesce((
        select array_agg(value)
        from jsonb_array_elements_text(coalesce(p_filters -> 'foodCategories', '[]'::jsonb)) as t(value)
      ), '{}') as food_categories,
      coalesce((
        select array_agg(value)
        from jsonb_array_elements_text(coalesce(p_filters -> 'placeCategories', '[]'::jsonb)) as t(value)
      ), '{}') as place_categories,
      coalesce((
        select array_agg(value)
        from jsonb_array_elements_text(coalesce(p_filters -> 'eventCategories', '[]'::jsonb)) as t(value)
      ), '{}') as event_categories,
      coalesce((p_filters ->> 'priceMin')::numeric, 0) as price_min,
      coalesce((p_filters ->> 'priceMax')::numeric, 1000000) as price_max,
      coalesce((p_filters ->> 'freeOnly')::boolean, false) as free_only,
      coalesce((p_filters ->> 'openNow')::boolean, false) as open_now,
      nullif(p_filters ->> 'radiusKm', '')::numeric as radius_km,
      coalesce(p_filters ->> 'eventDate', 'any') as event_date,
      nullif(p_filters ->> 'customDateFrom', '')::date as custom_from,
      nullif(p_filters ->> 'customDateTo', '')::date as custom_to
  ),
  base as (
    select
      i.*,
      c.slug as city_slug,
      queplan_event_range(f.event_date, f.custom_from, f.custom_to, c.timezone) as event_range,
      case
        when p_lat is not null and p_lng is not null then
          st_distance(
            i.location,
            st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography
          ) / 1000.0
        else null
      end as distance_km
    from public.items i
    join public.cities c on c.id = i.city_id
    cross join f
    where i.city_id = p_city_id
      and i.status = 'published'
      and i.type = any (f.types)
      and not (i.id = any (coalesce(p_exclude_ids, '{}'::uuid[])))
      and (
        (i.type = 'food' and (cardinality(f.food_categories) = 0 or i.category_ids && f.food_categories))
        or (i.type = 'place' and (cardinality(f.place_categories) = 0 or i.category_ids && f.place_categories))
        or (i.type = 'event' and (cardinality(f.event_categories) = 0 or i.category_ids && f.event_categories))
      )
      and (
        (i.price_min is null and i.price_max is null)
        or (
          coalesce(i.price_max, i.price_min) >= f.price_min
          and coalesce(i.price_min, i.price_max) <= f.price_max
        )
      )
      and (not f.free_only or i.is_free)
      and (not f.open_now or i.type = 'event' or public.queplan_is_open(i.opening_hours, c.timezone))
      and (
        i.type <> 'event'
        or not exists (
          select 1 from public.event_details ed
          where ed.item_id = i.id
            and coalesce(ed.ends_at, ed.starts_at) < now()
        )
      )
      and (
        f.radius_km is null
        or p_lat is null
        or p_lng is null
        or st_distance(
             i.location,
             st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography
           ) / 1000.0 <= f.radius_km
      )
  ),
  filtered as (
    select b.*
    from base b
    cross join f
    where (
      b.type <> 'event'
      or f.event_date = 'any'
      or b.event_range is null
      or exists (
        select 1 from public.event_details ed
        where ed.item_id = b.id
          and ed.starts_at < upper(b.event_range)
          and coalesce(ed.ends_at, ed.starts_at) >= lower(b.event_range)
      )
    )
  ),
  ordered as (
    select
      b.*,
      row_number() over (
        order by
          b.is_featured desc,
          b.rating desc nulls last,
          b.distance_km asc nulls last,
          random()
      ) as rn
    from filtered b
  )
  select coalesce(
    jsonb_agg(
      jsonb_strip_nulls(
        jsonb_build_object(
          'id', o.id,
          'type', o.type,
          'cityId', o.city_id,
          'citySlug', o.city_slug,
          'slug', o.slug,
          'name', o.name,
          'description', o.description,
          'categoryIds', coalesce(o.category_ids, '{}'),
          'tags', coalesce(o.tags, '{}'),
          'lat', o.lat,
          'lng', o.lng,
          'address', o.address,
          'phone', o.phone,
          'whatsapp', o.whatsapp,
          'website', o.website,
          'instagram', o.instagram,
          'facebook', o.facebook,
          'tiktok', o.tiktok,
          'priceMin', o.price_min,
          'priceMax', o.price_max,
          'priceLevel', o.price_level,
          'currencyCode', o.currency_code,
          'isFree', o.is_free,
          'openingHours', o.opening_hours,
          'status', o.status,
          'isFeatured', o.is_featured,
          'featuredUntil', o.featured_until,
          'isVolunteer', o.is_volunteer,
          'bombonesReward', o.bombones_reward,
          'sourceName', o.source_name,
          'sourceUrl', o.source_url,
          'verifiedAt', o.verified_at,
          'createdAt', o.created_at,
          'updatedAt', o.updated_at,
          'rating', o.rating,
          'distanceKm', round(o.distance_km::numeric, 3),
          'images', coalesce((
            select jsonb_agg(
              jsonb_strip_nulls(
                jsonb_build_object(
                  'id', img.id,
                  'url', img.url,
                  'alt', img.alt,
                  'storagePath', img.storage_path,
                  'sourceUrl', img.source_url,
                  'attribution', img.attribution,
                  'licenseNote', img.license_note,
                  'isCover', img.is_cover,
                  'sortOrder', img.sort_order,
                  'width', img.width,
                  'height', img.height
                )
              )
              order by img.sort_order, img.id
            )
            from public.item_images img
            where img.item_id = o.id
          ), '[]'::jsonb),
          'foodDetails', (
            select jsonb_strip_nulls(
              jsonb_build_object(
                'dishes', coalesce(fd.dishes, '[]'::jsonb),
                'dietaryTags', coalesce(fd.dietary_tags, '{}'),
                'delivery', fd.delivery,
                'takeaway', fd.takeaway,
                'dineIn', fd.dine_in
              )
            )
            from public.food_details fd
            where fd.item_id = o.id
          ),
          'placeDetails', (
            select jsonb_strip_nulls(
              jsonb_build_object(
                'isPaid', pd.is_paid,
                'entryPrice', pd.entry_price,
                'howToGetThere', pd.how_to_get_there,
                'transitLines', coalesce(pd.transit_lines, '[]'::jsonb),
                'tips', pd.tips,
                'visitDurationMin', pd.visit_duration_min,
                'accessibility', pd.accessibility
              )
            )
            from public.place_details pd
            where pd.item_id = o.id
          ),
          'eventDetails', (
            select jsonb_strip_nulls(
              jsonb_build_object(
                'venueName', ed.venue_name,
                'startsAt', ed.starts_at,
                'endsAt', ed.ends_at,
                'isRecurring', ed.is_recurring,
                'recurrenceRule', ed.recurrence_rule,
                'organizer', ed.organizer,
                'ticketUrl', ed.ticket_url
              )
            )
            from public.event_details ed
            where ed.item_id = o.id
          )
        )
      )
      order by o.rn
    ),
    '[]'::jsonb
  )
  from ordered o
  where o.rn <= greatest(1, least(coalesce(p_limit, 60), 200));
$$;

revoke all on function public.get_deck(text, jsonb, double precision, double precision, integer, uuid[]) from public;
grant execute on function public.get_deck(text, jsonb, double precision, double precision, integer, uuid[]) to anon, authenticated, service_role;

-- ── Admin analytics ──────────────────────────────────────────────────────────

create or replace function public.admin_analytics()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if not public.is_admin() then
    raise exception 'not authorized';
  end if;

  select jsonb_build_object(
    'topLiked', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'itemId', t.item_id,
          'name', i.name,
          'likes', t.likes
        )
        order by t.likes desc, i.name ->> 'es'
      )
      from (
        select item_id, count(*)::int as likes
        from public.user_item_actions
        where action = 'like'
        group by item_id
        order by count(*) desc
        limit 10
      ) t
      join public.items i on i.id = t.item_id
    ), '[]'::jsonb),
    'whatsappClicks', (
      select count(*)::int from public.analytics_events where event_name = 'whatsapp_click'
    ),
    'mapsClicks', (
      select count(*)::int from public.analytics_events where event_name = 'maps_click'
    ),
    'filterApplications', (
      select count(*)::int from public.analytics_events where event_name = 'filter_apply'
    ),
    'dailyActiveSessions', coalesce((
      select jsonb_agg(
        jsonb_build_object('date', d::text, 'sessions', sessions)
        order by d
      )
      from (
        select
          (created_at at time zone 'America/La_Paz')::date as d,
          count(distinct session_id)::int as sessions
        from public.analytics_events
        where created_at > now() - interval '30 days'
          and session_id is not null
        group by 1
      ) daily
    ), '[]'::jsonb),
    'totals', jsonb_build_object(
      'likes', (select count(*)::int from public.user_item_actions where action = 'like'),
      'skips', (select count(*)::int from public.user_item_actions where action = 'skip'),
      'saves', (select count(*)::int from public.user_item_actions where action = 'save'),
      'reports', (select count(*)::int from public.reports)
    )
  )
  into result;

  return result;
end;
$$;

revoke all on function public.admin_analytics() from public;
grant execute on function public.admin_analytics() to authenticated, service_role;

-- ── Background jobs (service role only) ──────────────────────────────────────

create or replace function public.admin_stale_items(p_days integer default 90)
returns table (
  item_id uuid,
  slug text,
  name jsonb,
  type public.item_type,
  verified_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select i.id, i.slug, i.name, i.type, i.verified_at
  from public.items i
  where i.status = 'published'
    and (
      i.verified_at is null
      or i.verified_at < now() - make_interval(days => greatest(coalesce(p_days, 90), 1))
    )
  order by i.verified_at asc nulls first
  limit 500;
$$;

revoke all on function public.admin_stale_items(integer) from public;
grant execute on function public.admin_stale_items(integer) to service_role;

create or replace function public.admin_archive_past_events(p_grace_days integer default 30)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  archived integer;
begin
  with expired as (
    update public.items i
    set status = 'archived', updated_at = now()
    where i.type = 'event'
      and i.status = 'published'
      and exists (
        select 1
        from public.event_details ed
        where ed.item_id = i.id
          and coalesce(ed.ends_at, ed.starts_at)
            < now() - make_interval(days => greatest(coalesce(p_grace_days, 30), 0))
      )
    returning 1
  )
  select count(*)::int into archived from expired;

  return archived;
end;
$$;

revoke all on function public.admin_archive_past_events(integer) from public;
grant execute on function public.admin_archive_past_events(integer) to service_role;

-- Optional: schedule the freshness job with pg_cron when the extension is
-- available. The Edge Function `freshness` performs the same work and is the
-- portable default used by the deployment docs.
comment on function public.admin_stale_items(integer) is
  'Returns published items that need re-verification (used by the freshness Edge Function).';
comment on function public.admin_archive_past_events(integer) is
  'Archives events that ended more than p_grace_days ago (used by the freshness job).';
