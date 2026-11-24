// scripts/approve-candidates.mjs
// Approves all pending ingestion candidates in your Supabase project.
// Usage: node scripts/approve-candidates.mjs
// Requires: npm install @supabase/supabase-js (already in the project)

import { createClient } from '@supabase/supabase-js';
import readline from 'node:readline';

const SUPABASE_URL = 'https://irdhwxrxzqsaxncbatcm.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_x7TSkHmIMQ1AfpxFkmS5OA_FCy74xgf';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

const email = await ask('Admin email: ');
const password = await ask('Admin password: ');
rl.close();

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const { data: auth, error: authError } = await supabase.auth.signInWithPassword({
  email,
  password,
});
if (authError || !auth.user) {
  console.error('Login failed:', authError?.message);
  process.exit(1);
}
console.log('Logged in as', auth.user.email);

// Fetch pending candidates
const { data: candidates, error: candError } = await supabase
  .from('ingestion_candidates')
  .select('*')
  .eq('status', 'pending');
if (candError) {
  console.error('Failed to fetch candidates:', candError.message);
  process.exit(1);
}
console.log(`Found ${candidates.length} pending candidates.`);

// Fetch categories and cities for mapping
const { data: categories } = await supabase.from('categories').select('*');
const { data: cities } = await supabase.from('cities').select('*').eq('is_active', true);
const city = cities?.[0];
if (!city) {
  console.error('No active city found.');
  process.exit(1);
}

function candidateToItemInput(candidate, categories, fallback) {
  const matching = categories.filter(
    (c) =>
      c.type === candidate.data.type &&
      (!candidate.data.categorySlug || c.slug === candidate.data.categorySlug),
  );
  const categoryIds =
    matching.length > 0
      ? [matching[0].id]
      : categories
          .filter((c) => c.type === candidate.data.type)
          .slice(0, 1)
          .map((c) => c.id);
  const priceMatch = candidate.data.priceText?.match(/Bs[.\s]*(\d+)/i);
  const isFree = Boolean(
    candidate.data.priceText && /(libre|gratis|free)/i.test(candidate.data.priceText),
  );
  return {
    type: candidate.data.type,
    nameEs: candidate.data.name,
    descriptionEs: candidate.data.description ?? candidate.data.name,
    categoryIds,
    address: candidate.data.address,
    lat: candidate.data.lat ?? fallback.lat,
    lng: candidate.data.lng ?? fallback.lng,
    phone: candidate.data.phone,
    website: candidate.data.website,
    priceMin: isFree ? 0 : priceMatch ? Number(priceMatch[1]) : null,
    priceMax: isFree ? 0 : priceMatch ? Number(priceMatch[1]) : null,
    isFree,
    status: 'published',
    sourceName: candidate.source,
    sourceUrl: candidate.data.sourceUrl,
    images: candidate.data.imageUrl
      ? [{ url: candidate.data.imageUrl, alt: candidate.data.name, attribution: candidate.source }]
      : [],
    startsAt: candidate.data.startsAt,
    endsAt: candidate.data.endsAt,
    venueName: candidate.data.address,
  };
}

let approved = 0;
for (const row of candidates) {
  const parsed = row.data;
  const candidate = {
    id: row.id,
    source: row.source,
    data: parsed,
    status: row.status,
    dedupeStatus: row.dedupe_status,
    matchedItemId: row.matched_item_id,
    createdAt: row.created_at,
    runId: row.run_id,
    sourceRef: row.source_ref,
  };
  const input = candidateToItemInput(candidate, categories, { lat: city.lat, lng: city.lng });

  // Insert item
  const itemRow = {
    type: input.type,
    city_id: city.id,
    slug: input.slug?.trim()
      ? input.slug
      : input.nameEs
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
    name: input.nameEn?.trim() ? { es: input.nameEs, en: input.nameEn } : { es: input.nameEs },
    description: input.descriptionEn?.trim()
      ? { es: input.descriptionEs, en: input.descriptionEn }
      : { es: input.descriptionEs },
    category_ids: input.categoryIds,
    tags: [],
    lat: input.lat,
    lng: input.lng,
    address: input.address ?? null,
    phone: input.phone ?? null,
    whatsapp: input.whatsapp ?? null,
    website: input.website ?? null,
    instagram: input.instagram ?? null,
    facebook: input.facebook ?? null,
    tiktok: input.tiktok ?? null,
    price_min: input.priceMin ?? null,
    price_max: input.priceMax ?? null,
    price_level: null,
    currency_code: 'BOB',
    is_free: input.isFree,
    opening_hours: input.openingHours ?? null,
    status: input.status,
    is_featured: false,
    source_name: input.sourceName ?? null,
    source_url: input.sourceUrl ?? null,
    verified_at: new Date().toISOString(),
    rating: null,
  };

  const { data: insertedItem, error: itemError } = await supabase
    .from('items')
    .insert(itemRow)
    .select('id')
    .single();
  if (itemError) {
    console.error(`Failed to insert item for ${candidate.data.name}:`, itemError.message);
    continue;
  }

  // Insert images
  if (input.images?.length) {
    const imageRows = input.images.map((img, idx) => ({
      item_id: insertedItem.id,
      url: img.url,
      alt: img.alt ?? input.nameEs,
      attribution: img.attribution ?? candidate.source,
      is_cover: idx === 0,
      sort_order: idx,
    }));
    await supabase.from('item_images').insert(imageRows);
  }

  // Insert food details
  if (input.type === 'food') {
    await supabase.from('food_details').insert({
      item_id: insertedItem.id,
      dishes: [],
      dietary_tags: [],
      delivery: false,
      takeaway: true,
      dine_in: true,
    });
  }

  // Insert place details
  if (input.type === 'place') {
    await supabase.from('place_details').insert({
      item_id: insertedItem.id,
      is_paid: false,
      entry_price: input.priceMin ?? 0,
      transit_lines: [],
    });
  }

  // Insert event details
  if (input.type === 'event' && input.startsAt) {
    await supabase.from('event_details').insert({
      item_id: insertedItem.id,
      venue_name: input.venueName ?? input.address,
      starts_at: input.startsAt,
      ends_at: input.endsAt ?? null,
      is_recurring: false,
      organizer: null,
      ticket_url: null,
    });
  }

  // Mark candidate as approved
  await supabase.from('ingestion_candidates').update({ status: 'approved' }).eq('id', candidate.id);
  approved++;
  console.log(`Approved: ${candidate.data.name} (${candidate.data.type})`);
}

console.log(`\nDone. Approved ${approved}/${candidates.length} candidates.`);
