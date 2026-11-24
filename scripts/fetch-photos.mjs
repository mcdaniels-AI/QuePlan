// scripts/fetch-photos.mjs
// Downloads real cover photos for seeded items from Google Places API (New).
// Output: public/images/items/<slug>-1.jpg (cover) and -2.jpg when available.
// Usage: GOOGLE_PLACES_API_KEY=... node scripts/fetch-photos.mjs
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';

const KEY = process.env.GOOGLE_PLACES_API_KEY;
if (!KEY) {
  console.error('Set GOOGLE_PLACES_API_KEY');
  process.exit(1);
}

const CENTER = { latitude: -17.3895, longitude: -66.1568 };

const targets = [
  { slug: 'paprika', query: 'Paprika Restaurante Cochabamba' },
  { slug: 'la-cantonata', query: 'La Cantonata Cochabamba' },
  { slug: 'cayenna', query: 'Cayenna Bistro Cafe Cochabamba' },
  { slug: 'casa-de-campo', query: 'Casa de Campo Cochabamba' },
  { slug: 'la-estancia', query: 'La Estancia Cochabamba' },
  { slug: 'dkfe', query: "De K'ffe Cochabamba" },
  { slug: 'la-casa-del-picante', query: 'La Casa del Picante Cochabamba' },
  { slug: 'carbonell', query: 'Carbonell Cochabamba' },
  { slug: 'wistupiku', query: 'Wistupiku Cochabamba' },
  { slug: 'bulla', query: 'Bulla restaurante Cochabamba' },
  { slug: 'sbarro', query: 'Sbarro Cochabamba' },
  { slug: 'burger-king-prado', query: 'Burger King Prado Cochabamba' },
  { slug: 'pollos-panchita', query: 'Pollos Panchita Cochabamba' },
  { slug: 'la-gruta', query: 'La Gruta Restaurante Buffet Cochabamba' },
  { slug: 'tuesday', query: 'Tuesday Av America Cochabamba' },
  { slug: 'burger-factory', query: 'Burger Factory Cochabamba' },
  { slug: 'pollos-vizzios', query: "Pollos Vizzio's Cochabamba" },
  { slug: 'saltenas-tiki', query: 'Salteñas Tiki Cochabamba' },
  { slug: 'dumplings-cochabamba', query: 'Dumplings Cochabamba' },
  { slug: 'rfc-roast-fried-chicken', query: 'RFC Roast Fried Chicken Cochabamba' },
  { slug: 'los-castores', query: 'Los Castores Cochabamba' },
  { slug: 'la-casa-del-gordo', query: 'La Casa del Gordo Cochabamba' },
  { slug: 'quinta-miraflores', query: 'Quinta Miraflores Cochabamba' },
  { slug: 'el-palacio-del-silpancho', query: 'El Palacio del Silpancho Cochabamba' },
  { slug: 'pepones-burger-shop', query: 'Pepones Burger Shop Cochabamba' },
  { slug: 'planchitas-originales', query: 'Las Planchitas Originales Cochabamba' },
  { slug: 'sillpancheria-la-sorpresa', query: 'Sillpancheria La Sorpresa Cochabamba' },
  { slug: 'cristo-de-la-concordia', query: 'Cristo de la Concordia Cochabamba' },
  { slug: 'parque-nacional-tunari', query: 'Parque Nacional Tunari Cochabamba' },
  { slug: 'museo-arqueologico-umss', query: 'Museo Arqueologico UMSS Cochabamba' },
  { slug: 'palacio-portales', query: 'Palacio Portales Cochabamba' },
  { slug: 'playa-turquesa', query: 'Playa Turquesa Coña Coña Cochabamba' },
  { slug: 'parque-de-la-familia', query: 'Parque de la Familia Cochabamba' },
  { slug: 'la-cancha', query: 'La Cancha Cochabamba' },
];

const outDir = path.join(process.cwd(), 'public', 'images', 'items');
await mkdir(outDir, { recursive: true });

const report = {};

async function search(query) {
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': KEY,
      'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.photos,places.rating',
    },
    body: JSON.stringify({
      textQuery: query,
      maxResultCount: 3,
      languageCode: 'es',
      locationBias: { circle: { center: CENTER, radius: 25000 } },
    }),
  });
  if (!res.ok) throw new Error(`search ${res.status}: ${await res.text()}`);
  return res.json();
}

async function download(photoName, file) {
  const url = `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=1400&key=${KEY}`;
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`photo ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  await writeFile(file, buffer);
  return buffer.length;
}

for (const target of targets) {
  try {
    const data = await search(target.query);
    const place = data.places?.[0];
    if (!place?.photos?.length) {
      console.log(`SKIP ${target.slug}: no photos`);
      continue;
    }
    const count = Math.min(2, place.photos.length);
    for (let i = 0; i < count; i += 1) {
      const file = path.join(outDir, `${target.slug}-${i + 1}.jpg`);
      const size = await download(place.photos[i].name, file);
      report[`${target.slug}-${i + 1}`] = {
        bytes: size,
        place: place.displayName?.text,
        address: place.formattedAddress,
        rating: place.rating,
      };
      console.log(
        `OK ${target.slug}-${i + 1} (${Math.round(size / 1024)} KB) — ${place.displayName?.text}`,
      );
    }
  } catch (error) {
    console.log(`FAIL ${target.slug}: ${error.message}`);
  }
}

await writeFile(
  path.join(process.cwd(), 'scripts', 'photos-report.json'),
  JSON.stringify(report, null, 2),
);
console.log(`\nDone. ${Object.keys(report).length} photos.`);
