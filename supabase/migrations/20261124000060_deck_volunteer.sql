-- Ensure remote get_deck exposes volunteering fields even when the original
-- rpc migration was applied before those fields were added.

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

