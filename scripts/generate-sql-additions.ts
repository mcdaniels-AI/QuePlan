/* Generates SQL inserts for the sourced Cochabamba additions in the demo seed.
 * Run with: npx vite-node scripts/generate-sql-additions.ts > /tmp/additions.sql
 */
import { createHash } from 'node:crypto';
import { demoItems, seedMeta } from '@/lib/demo/seed';

const additions =
  process.env.QUEPLAN_FULL_SEED === '1'
    ? demoItems
    : demoItems.filter((item) =>
        process.env.QUEPLAN_SEED_GROUP === 'new-sources'
          ? /^(66666666|77777777)-/.test(item.id)
          : /^(55555555|66666666|77777777)-/.test(item.id),
      );
const reference = new Date(seedMeta.generatedAt).getTime();

function imageUuid(id: string): string {
  const hash = createHash('sha256').update(id).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

function text(value: string | null | undefined): string {
  return value == null ? 'null' : `'${value.replace(/'/g, "''")}'`;
}

function num(value: number | null | undefined): string {
  return value == null ? 'null' : String(value);
}

function bool(value: boolean | null | undefined): string {
  return value == null ? 'null' : value ? 'true' : 'false';
}

function json(value: unknown): string {
  if (value == null) return 'null';
  return `$j$${JSON.stringify(value)}$j$::jsonb`;
}

function textArray(values: string[] | undefined): string {
  if (!values || values.length === 0) return 'array[]::text[]';
  return `array[${values.map((value) => text(value)).join(', ')}]::text[]`;
}

function relative(iso: string | null | undefined): string {
  if (!iso) return 'null';
  const seconds = Math.round((new Date(iso).getTime() - reference) / 1000);
  return `now() + interval '${seconds} seconds'`;
}

const lines: string[] = [
  '-- Sourced Cochabamba additions generated from src/lib/demo/seed.ts.',
  '-- Idempotent: delete these ids before re-inserting.',
  `delete from public.items where id in (${additions.map((item) => text(item.id)).join(', ')});`,
  '',
  'insert into public.items (',
  '  id, type, city_id, slug, name, description, category_ids, tags,',
  '  lat, lng, address, phone, whatsapp, website, instagram, facebook, tiktok,',
  '  price_min, price_max, price_level, currency_code, is_free, is_volunteer, bombones_reward,',
  '  opening_hours, status, is_featured, featured_until, source_name, source_url,',
  '  verified_at, created_at, updated_at, rating',
  ')',
  'values',
];

for (const item of additions) {
  lines.push(
    '  (' +
      [
        text(item.id),
        text(item.type),
        text(item.cityId),
        text(item.slug),
        json(item.name),
        json(item.description),
        textArray(item.categoryIds),
        textArray(item.tags),
        num(item.lat),
        num(item.lng),
        text(item.address),
        text(item.phone),
        text(item.whatsapp),
        text(item.website),
        text(item.instagram),
        text(item.facebook),
        text(item.tiktok),
        num(item.priceMin ?? null),
        num(item.priceMax ?? null),
        num(item.priceLevel ?? null),
        text(item.currencyCode),
        bool(item.isFree),
        bool(item.isVolunteer ?? false),
        num(item.bombonesReward ?? null),
        json(item.openingHours ?? null),
        text(item.status),
        bool(item.isFeatured),
        item.featuredUntil ? relative(item.featuredUntil) : 'null',
        text(item.sourceName ?? 'seed'),
        text(item.sourceUrl ?? null),
        relative(item.verifiedAt),
        relative(item.createdAt),
        relative(item.updatedAt),
        num(item.rating ?? null),
      ].join(', ') +
      '),',
  );
}
lines[lines.length - 1] = lines[lines.length - 1]!.replace(/,$/, ';');

const images = additions.flatMap((item) =>
  item.images.map(
    (image) =>
      '(' +
      [
        text(imageUuid(image.id)),
        text(item.id),
        text(image.url),
        text(image.alt ?? null),
        text(image.sourceUrl ?? null),
        text(image.attribution ?? null),
        text(image.licenseNote ?? null),
        bool(image.isCover),
        num(image.sortOrder),
        num(image.width ?? null),
        num(image.height ?? null),
      ].join(', ') +
      ')',
  ),
);
if (images.length > 0) {
  lines.push(
    '',
    'insert into public.item_images (',
    '  id, item_id, url, alt, source_url, attribution, license_note, is_cover, sort_order, width, height',
    ') values',
    images.join(',\n') + ';',
  );
}

const foods = additions.filter((item) => item.foodDetails);
if (foods.length > 0) {
  lines.push(
    '',
    'insert into public.food_details (item_id, dishes, dietary_tags, delivery, takeaway, dine_in) values',
    foods
      .map(
        (item) =>
          '(' +
          [
            text(item.id),
            json(item.foodDetails!.dishes),
            textArray(item.foodDetails!.dietaryTags),
            bool(item.foodDetails!.delivery),
            bool(item.foodDetails!.takeaway),
            bool(item.foodDetails!.dineIn),
          ].join(', ') +
          ')',
      )
      .join(',\n') + ';',
  );
}

const places = additions.filter((item) => item.placeDetails);
if (places.length > 0) {
  lines.push(
    '',
    'insert into public.place_details (',
    '  item_id, is_paid, entry_price, how_to_get_there, transit_lines, tips, visit_duration_min, accessibility',
    ') values',
    places
      .map(
        (item) =>
          '(' +
          [
            text(item.id),
            bool(item.placeDetails!.isPaid),
            num(item.placeDetails!.entryPrice ?? null),
            json(item.placeDetails!.howToGetThere ?? null),
            json(item.placeDetails!.transitLines),
            json(item.placeDetails!.tips ?? null),
            num(item.placeDetails!.visitDurationMin ?? null),
            json(item.placeDetails!.accessibility ?? null),
          ].join(', ') +
          ')',
      )
      .join(',\n') + ';',
  );
}

const events = additions.filter((item) => item.eventDetails);
if (events.length > 0) {
  lines.push(
    '',
    'insert into public.event_details (',
    '  item_id, venue_name, starts_at, ends_at, is_recurring, recurrence_rule, organizer, ticket_url',
    ') values',
    events
      .map(
        (item) =>
          '(' +
          [
            text(item.id),
            text(item.eventDetails!.venueName ?? null),
            relative(item.eventDetails!.startsAt),
            relative(item.eventDetails!.endsAt ?? null),
            bool(item.eventDetails!.isRecurring),
            text(item.eventDetails!.recurrenceRule ?? null),
            text(item.eventDetails!.organizer ?? null),
            text(item.eventDetails!.ticketUrl ?? null),
          ].join(', ') +
          ')',
      )
      .join(',\n') + ';',
  );
}

process.stdout.write(lines.join('\n') + '\n');
