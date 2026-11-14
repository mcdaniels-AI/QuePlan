-- QuePlan — seed data for a fresh project.
-- 12 Cochabamba items (4 food, 4 places, 4 events) marked source_name = 'seed'.
-- Event dates are relative to the moment the seed runs so the deck is never empty.
-- Safe to re-run: only rows with source_name = 'seed' are replaced.

begin;

insert into public.countries (id, code, name)
values ('country-bo', 'BO', '{"es":"Bolivia","en":"Bolivia"}'::jsonb)
on conflict (id) do update set code = excluded.code, name = excluded.name;

insert into public.cities (id, country_id, slug, name, lat, lng, timezone, currency_code, is_active)
values
  (
    'city-cochabamba', 'country-bo', 'cochabamba',
    '{"es":"Cochabamba","en":"Cochabamba"}'::jsonb,
    -17.3895, -66.1568, 'America/La_Paz', 'BOB', true
  ),
  (
    'city-la-paz', 'country-bo', 'la-paz',
    '{"es":"La Paz","en":"La Paz"}'::jsonb,
    -16.4897, -68.1193, 'America/La_Paz', 'BOB', false
  ),
  (
    'city-santa-cruz', 'country-bo', 'santa-cruz',
    '{"es":"Santa Cruz de la Sierra","en":"Santa Cruz de la Sierra"}'::jsonb,
    -17.7833, -63.1821, 'America/La_Paz', 'BOB', false
  )
on conflict (id) do update set
  name = excluded.name,
  lat = excluded.lat,
  lng = excluded.lng,
  is_active = excluded.is_active;

insert into public.categories (id, type, slug, name, icon, sort_order)
values
  ('cat-food-meats', 'food', 'meats', '{"es":"Carnes","en":"Meats"}'::jsonb, 'Beef', 1),
  ('cat-food-traditional', 'food', 'traditional', '{"es":"Comida tradicional","en":"Traditional food"}'::jsonb, 'Soup', 2),
  ('cat-food-desserts', 'food', 'desserts', '{"es":"Postres","en":"Desserts"}'::jsonb, 'IceCreamBowl', 3),
  ('cat-food-international', 'food', 'international', '{"es":"Cocina internacional","en":"International cuisine"}'::jsonb, 'Globe2', 4),
  ('cat-food-vegetarian', 'food', 'vegetarian', '{"es":"Vegetariano / Vegano","en":"Vegetarian / Vegan"}'::jsonb, 'Leaf', 5),
  ('cat-place-nature', 'place', 'nature', '{"es":"Naturaleza","en":"Nature"}'::jsonb, 'Trees', 1),
  ('cat-place-museums', 'place', 'museums', '{"es":"Museos y cultura","en":"Museums and culture"}'::jsonb, 'Landmark', 2),
  ('cat-place-historical', 'place', 'historical', '{"es":"Histórico / Religioso","en":"Historical / Religious"}'::jsonb, 'Church', 3),
  ('cat-place-parks', 'place', 'parks', '{"es":"Parques y miradores","en":"Parks and viewpoints"}'::jsonb, 'Mountain', 4),
  ('cat-place-nightlife', 'place', 'nightlife', '{"es":"Vida nocturna","en":"Nightlife"}'::jsonb, 'Martini', 5),
  ('cat-place-adventure', 'place', 'adventure', '{"es":"Aventura","en":"Adventure"}'::jsonb, 'Compass', 6),
  ('cat-place-family', 'place', 'family', '{"es":"Familia","en":"Family"}'::jsonb, 'Users', 7),
  ('cat-event-music', 'event', 'music', '{"es":"Música","en":"Music"}'::jsonb, 'Music', 1),
  ('cat-event-culture', 'event', 'culture', '{"es":"Cultura y artes","en":"Culture and arts"}'::jsonb, 'Palette', 2),
  ('cat-event-gastronomy', 'event', 'gastronomy', '{"es":"Gastronomía","en":"Gastronomy"}'::jsonb, 'UtensilsCrossed', 3),
  ('cat-event-sports', 'event', 'sports', '{"es":"Deportes","en":"Sports"}'::jsonb, 'Trophy', 4),
  ('cat-event-religious', 'event', 'religious', '{"es":"Religioso / Tradicional","en":"Religious / Traditional"}'::jsonb, 'Church', 5),
  ('cat-event-fairs', 'event', 'fairs', '{"es":"Ferias","en":"Fairs"}'::jsonb, 'Store', 6),
  ('cat-event-free', 'event', 'free-events', '{"es":"Eventos gratis","en":"Free events"}'::jsonb, 'Ticket', 7)
on conflict (id) do update set
  name = excluded.name,
  icon = excluded.icon,
  sort_order = excluded.sort_order;

-- Reset only seed items (cascades to images/details).
delete from public.items where source_name = 'seed';

insert into public.items (
  id, type, city_id, slug, name, description, category_ids, tags,
  lat, lng, address, phone, whatsapp, website, instagram, facebook, tiktok,
  price_min, price_max, price_level, currency_code, is_free, opening_hours,
  status, is_featured, featured_until, source_name, source_url,
  verified_at, created_at, updated_at, rating
)
values
  -- ── FOOD ─────────────────────────────────────────────────────────────────
  (
    '11111111-1111-4111-8111-111111111101', 'food', 'city-cochabamba', 'rincon-del-pique',
    '{"es":"El Rincón del Pique","en":"The Pique Corner"}'::jsonb,
    '{"es":"Cocina cochabambina de siempre: pique macho generoso, silpancho crocante y chicha de maíz. Un clásico de barrio para ir con hambre y sin apuro.","en":"Classic Cochabamba cooking: a generous pique macho, crispy silpancho and corn chicha. A neighbourhood staple for big appetites."}'::jsonb,
    array['cat-food-traditional', 'cat-food-meats'], array['pique macho', 'silpancho', 'traditional', 'family'],
    -17.3899, -66.1571, 'Av. Ayacucho #123, entre Heroínas y Colombia, Cochabamba',
    '+591 4 452 1890', '+591 71234567', 'https://example.com/rincon-del-pique', '@rincondelpique', 'rincondelpiquecbba', null,
    25, 70, 2, 'BOB', false,
    $j${"mon":[],"tue":[{"open":"11:30","close":"22:30"}],"wed":[{"open":"11:30","close":"22:30"}],"thu":[{"open":"11:30","close":"22:30"}],"fri":[{"open":"11:30","close":"23:00"}],"sat":[{"open":"11:30","close":"23:00"}],"sun":[{"open":"11:30","close":"21:00"}]}$j$::jsonb,
    'published', false, null, 'seed', null,
    now() - interval '10 days', now() - interval '40 days', now() - interval '10 days', 4.6
  ),
  (
    '11111111-1111-4111-8111-111111111102', 'food', 'city-cochabamba', 'parrilla-los-amigos',
    '{"es":"Parrilla Los Amigos","en":"Los Amigos Grill"}'::jsonb,
    '{"es":"Parrillada al carbón con cortes nacionales, chorizo criollo y una terraza tranquila en el norte de la ciudad. Ideal para compartir.","en":"Charcoal grill with national cuts, local chorizo and a quiet terrace in the north of the city. Made for sharing."}'::jsonb,
    array['cat-food-meats', 'cat-food-international'], array['parrilla', 'meats', 'terrace', 'dinner'],
    -17.3762, -66.1689, 'Calle Beni #455, zona Cala Cala, Cochabamba',
    '+591 4 445 7720', '+591 79811223', null, '@parrillalosamigos', null, null,
    60, 160, 3, 'BOB', false,
    $j${"mon":[{"open":"18:00","close":"23:30"}],"tue":[],"wed":[{"open":"18:00","close":"23:30"}],"thu":[{"open":"18:00","close":"23:30"}],"fri":[{"open":"18:00","close":"00:30"}],"sat":[{"open":"12:00","close":"00:30"}],"sun":[{"open":"12:00","close":"22:00"}]}$j$::jsonb,
    'published', false, null, 'seed', null,
    now() - interval '26 days', now() - interval '30 days', now() - interval '26 days', 4.4
  ),
  (
    '11111111-1111-4111-8111-111111111103', 'food', 'city-cochabamba', 'dulzuras-cochabamba',
    '{"es":"Dulzuras Cochabamba","en":"Dulzuras Cochabamba"}'::jsonb,
    '{"es":"Pastelería artesanal con buñuelos, suspiros, tortas de quinoa y chocolate boliviano. Café de especialidad para acompañar.","en":"Artisan bakery with buñuelos, suspiros, quinoa cakes and Bolivian chocolate. Specialty coffee on the side."}'::jsonb,
    array['cat-food-desserts'], array['desserts', 'coffee', 'sweet', 'vegetarian'],
    -17.3931, -66.1552, 'Calle España #230, Centro, Cochabamba',
    '+591 4 411 3344', '+591 70099887', null, '@dulzuras.cocha', null, '@dulzurascocha',
    8, 40, 1, 'BOB', false,
    $j${"mon":[{"open":"08:00","close":"20:30"}],"tue":[{"open":"08:00","close":"20:30"}],"wed":[{"open":"08:00","close":"20:30"}],"thu":[{"open":"08:00","close":"20:30"}],"fri":[{"open":"08:00","close":"21:30"}],"sat":[{"open":"08:00","close":"21:30"}],"sun":[{"open":"09:00","close":"18:00"}]}$j$::jsonb,
    'published', false, null, 'seed', null,
    now() - interval '4 days', now() - interval '20 days', now() - interval '4 days', 4.8
  ),
  (
    '11111111-1111-4111-8111-111111111104', 'food', 'city-cochabamba', 'verde-vida-bowls',
    '{"es":"Verde Vida Bowls","en":"Verde Vida Bowls"}'::jsonb,
    '{"es":"Bowls frescos, jugos cold-pressed y opciones veganas con productos de mercados locales. Un respiro ligero en el centro.","en":"Fresh bowls, cold-pressed juices and vegan options sourced from local markets. A light break downtown."}'::jsonb,
    array['cat-food-vegetarian', 'cat-food-international'], array['vegan', 'healthy', 'bowls', 'vegetarian'],
    -17.3868, -66.1621, 'Av. América #160, Cochabamba',
    '+591 4 466 2211', '+591 76544332', 'https://example.com/verde-vida', '@verdevida.bo', null, null,
    25, 55, 2, 'BOB', false,
    $j${"mon":[{"open":"09:00","close":"21:00"}],"tue":[{"open":"09:00","close":"21:00"}],"wed":[{"open":"09:00","close":"21:00"}],"thu":[{"open":"09:00","close":"21:00"}],"fri":[{"open":"09:00","close":"21:00"}],"sat":[{"open":"10:00","close":"17:00"}],"sun":[]}$j$::jsonb,
    'published', false, null, 'seed', null,
    now() - interval '15 days', now() - interval '18 days', now() - interval '15 days', 4.7
  ),
  -- ── PLACES ───────────────────────────────────────────────────────────────
  (
    '22222222-2222-4222-8222-222222222201', 'place', 'city-cochabamba', 'cristo-de-la-concordia',
    '{"es":"Cristo de la Concordia","en":"Christ of the Concord"}'::jsonb,
    '{"es":"El mirador más icónico de Cochabamba. Sube al cerro San Pedro para ver la ciudad completa, especialmente al atardecer.","en":"Cochabamba''s most iconic viewpoint. Climb Cerro San Pedro for a full view of the city, especially at sunset."}'::jsonb,
    array['cat-place-parks', 'cat-place-historical', 'cat-place-family'], array['viewpoint', 'sunset', 'family', 'landmark'],
    -17.3841, -66.1346, 'Cerro San Pedro, Cochabamba',
    '+591 4 450 2020', '+591 70777888', 'https://example.com/cristo-concordia', '@cristodelaconcordia', null, null,
    0, 10, null, 'BOB', false,
    $j${"mon":[{"open":"08:00","close":"22:00"}],"tue":[{"open":"08:00","close":"22:00"}],"wed":[{"open":"08:00","close":"22:00"}],"thu":[{"open":"08:00","close":"22:00"}],"fri":[{"open":"08:00","close":"22:00"}],"sat":[{"open":"08:00","close":"22:00"}],"sun":[{"open":"08:00","close":"22:00"}]}$j$::jsonb,
    'published', true, now() + interval '14 days', 'seed', null,
    now() - interval '8 days', now() - interval '60 days', now() - interval '8 days', 4.7
  ),
  (
    '22222222-2222-4222-8222-222222222202', 'place', 'city-cochabamba', 'parque-nacional-tunari',
    '{"es":"Parque Nacional Tunari","en":"Tunari National Park"}'::jsonb,
    '{"es":"Reserva natural que abraza la ciudad: senderos, bosque andino y miradores. Perfecto para una caminata de medio día.","en":"A natural reserve embracing the city: trails, Andean forest and viewpoints. Perfect for a half-day hike."}'::jsonb,
    array['cat-place-nature', 'cat-place-adventure', 'cat-place-family'], array['hiking', 'nature', 'outdoors', 'family'],
    -17.3435, -66.2002, 'Camino a Tunari, Cochabamba',
    '+591 4 441 9090', null, null, null, null, null,
    0, 0, null, 'BOB', true,
    $j${"mon":[{"open":"06:00","close":"18:00"}],"tue":[{"open":"06:00","close":"18:00"}],"wed":[{"open":"06:00","close":"18:00"}],"thu":[{"open":"06:00","close":"18:00"}],"fri":[{"open":"06:00","close":"18:00"}],"sat":[{"open":"06:00","close":"18:00"}],"sun":[{"open":"06:00","close":"18:00"}]}$j$::jsonb,
    'published', false, null, 'seed', null,
    now() - interval '21 days', now() - interval '50 days', now() - interval '21 days', 4.6
  ),
  (
    '22222222-2222-4222-8222-222222222203', 'place', 'city-cochabamba', 'museo-arqueologico-umss',
    '{"es":"Museo Arqueológico UMSS","en":"UMSS Archaeological Museum"}'::jsonb,
    '{"es":"Colección de piezas prehispánicas de los valles cochabambinos, textiles e instrumentos. Visitas guiadas para grupos.","en":"A collection of pre-Hispanic pieces from the Cochabamba valleys, textiles and instruments. Guided visits for groups."}'::jsonb,
    array['cat-place-museums', 'cat-place-historical'], array['museum', 'culture', 'history', 'indoor'],
    -17.3935, -66.1468, 'Calle Jordán #234, Centro, Cochabamba',
    '+591 4 425 3322', '+591 71929292', 'https://example.com/museo-umss', null, null, null,
    0, 15, null, 'BOB', false,
    $j${"mon":[],"tue":[{"open":"09:00","close":"12:30"},{"open":"14:30","close":"18:00"}],"wed":[{"open":"09:00","close":"12:30"},{"open":"14:30","close":"18:00"}],"thu":[{"open":"09:00","close":"12:30"},{"open":"14:30","close":"18:00"}],"fri":[{"open":"09:00","close":"12:30"},{"open":"14:30","close":"18:00"}],"sat":[{"open":"09:00","close":"13:00"}],"sun":[]}$j$::jsonb,
    'published', false, null, 'seed', null,
    now() - interval '12 days', now() - interval '45 days', now() - interval '12 days', 4.3
  ),
  (
    '22222222-2222-4222-8222-222222222204', 'place', 'city-cochabamba', 'convento-santa-teresa',
    '{"es":"Convento Museo Santa Teresa","en":"Santa Teresa Convent Museum"}'::jsonb,
    '{"es":"Un convento colonial del siglo XVIII convertido en museo. Patios, arte religioso y una colección de trajes históricos.","en":"An 18th-century colonial convent turned museum. Courtyards, religious art and a collection of historic garments."}'::jsonb,
    array['cat-place-historical', 'cat-place-museums'], array['colonial', 'museum', 'architecture', 'history'],
    -17.3931, -66.1575, 'Calle Santa Teresa #50, Centro, Cochabamba',
    '+591 4 425 5151', null, null, null, null, null,
    0, 20, null, 'BOB', false,
    $j${"mon":[],"tue":[{"open":"09:00","close":"12:30"},{"open":"14:30","close":"18:00"}],"wed":[{"open":"09:00","close":"12:30"},{"open":"14:30","close":"18:00"}],"thu":[{"open":"09:00","close":"12:30"},{"open":"14:30","close":"18:00"}],"fri":[{"open":"09:00","close":"12:30"},{"open":"14:30","close":"18:00"}],"sat":[{"open":"09:00","close":"13:00"}],"sun":[]}$j$::jsonb,
    'published', false, null, 'seed', null,
    now() - interval '33 days', now() - interval '55 days', now() - interval '33 days', 4.5
  ),
  -- ── EVENTS ───────────────────────────────────────────────────────────────
  (
    '33333333-3333-4333-8333-333333333301', 'event', 'city-cochabamba', 'feria-de-la-saltena',
    '{"es":"Feria de la Salteña","en":"Salteña Fair"}'::jsonb,
    '{"es":"Una tarde de salteñas de todos los barrios, música en vivo y talleres de masa. Entrada libre hasta las 18:00.","en":"An afternoon of salteñas from every neighbourhood, live music and dough workshops. Free entry until 18:00."}'::jsonb,
    array['cat-event-gastronomy', 'cat-event-free', 'cat-event-culture'], array['salteñas', 'food', 'free', 'family'],
    -17.3935, -66.1564, 'Plaza 14 de Septiembre, Cochabamba',
    '+591 4 411 0000', '+591 70011122', null, '@feriadelasalttena', null, null,
    0, 0, null, 'BOB', true, null,
    'published', false, null, 'seed', 'https://example.com/agenda/feria-saltena',
    now() - interval '2 days', now() - interval '9 days', now() - interval '2 days', null
  ),
  (
    '33333333-3333-4333-8333-333333333302', 'event', 'city-cochabamba', 'noche-de-musica-boliviana',
    '{"es":"Noche de Música Boliviana","en":"Bolivian Music Night"}'::jsonb,
    '{"es":"Charangos, quenas y voces nuevas en un concierto íntimo. Repertorio de cuecas, boleros y huayños.","en":"Charangos, quenas and new voices in an intimate concert. Cuecas, boleros and huayños."}'::jsonb,
    array['cat-event-music', 'cat-event-culture'], array['concert', 'music', 'culture', 'night'],
    -17.3954, -66.1601, 'Teatro Achá, Calle 25 de Mayo, Cochabamba',
    '+591 4 422 5050', '+591 71122334', 'https://example.com/teatro-acha', '@teatroacha', null, null,
    40, 80, null, 'BOB', false, null,
    'published', false, null, 'seed', 'https://example.com/agenda/noche-musica',
    now() - interval '1 day', now() - interval '7 days', now() - interval '1 day', null
  ),
  (
    '33333333-3333-4333-8333-333333333303', 'event', 'city-cochabamba', 'carrera-10k-por-la-salud',
    '{"es":"Carrera 10K por la Salud","en":"10K Race for Health"}'::jsonb,
    '{"es":"Carrera abierta para todas las edades con circuitos de 3K, 5K y 10K. Kit de corredor, hidratación y premiación.","en":"Open race for all ages with 3K, 5K and 10K routes. Runner kit, hydration and awards."}'::jsonb,
    array['cat-event-sports'], array['running', 'sports', 'outdoors', 'family'],
    -17.3702, -66.1421, 'Parque de la Familia, Cochabamba',
    '+591 4 433 9090', '+591 72233445', null, '@carrera10kcocha', null, null,
    50, 50, null, 'BOB', false, null,
    'published', false, null, 'seed', 'https://example.com/agenda/carrera-10k',
    now() - interval '3 days', now() - interval '12 days', now() - interval '3 days', null
  ),
  (
    '33333333-3333-4333-8333-333333333304', 'event', 'city-cochabamba', 'festival-de-danzas-folkloricas',
    '{"es":"Festival de Danzas Folklóricas","en":"Folk Dance Festival"}'::jsonb,
    '{"es":"Más de veinte fraternidades presentan danzas tradicionales de los valles y el altiplano. Feria de artesanías y comida típica.","en":"Over twenty troupes perform traditional dances from the valleys and the highlands. Craft fair and local food."}'::jsonb,
    array['cat-event-culture', 'cat-event-music', 'cat-place-family'], array['dance', 'culture', 'family', 'tradition'],
    -17.3794, -66.1604, 'Estadio Félix Capriles, Cochabamba',
    '+591 4 452 8989', '+591 73344556', null, null, null, null,
    30, 50, null, 'BOB', false, null,
    'published', false, null, 'seed', 'https://example.com/agenda/festival-danzas',
    now() - interval '5 days', now() - interval '15 days', now() - interval '5 days', null
  );

-- ── Images (Unsplash hotlinks, attribution kept for licensing) ───────────────

with data (slug, photo, alt, sort_order) as (
  values
    ('rincon-del-pique', 'photo-1544025162-d76694265947', 'Pique macho servido en mesa', 0),
    ('rincon-del-pique', 'photo-1517248135467-4c7edcad34c4', 'Interior cálido del restaurante', 1),
    ('rincon-del-pique', 'photo-1555939594-58d7cb561ad1', 'Carne a la parrilla', 2),
    ('parrilla-los-amigos', 'photo-1555939594-58d7cb561ad1', 'Parrillada con cortes de carne', 0),
    ('parrilla-los-amigos', 'photo-1544025162-d76694265947', 'Carne a la parrilla con guarnición', 1),
    ('parrilla-los-amigos', 'photo-1529193591184-b1d58069ecdd', 'Mesa preparada para cenar', 2),
    ('dulzuras-cochabamba', 'photo-1551024506-0bccd828d307', 'Postre de chocolate y crema', 0),
    ('dulzuras-cochabamba', 'photo-1578985545062-69928b1d9587', 'Torta artesanal de chocolate', 1),
    ('dulzuras-cochabamba', 'photo-1509440159596-0249088772ff', 'Panadería y bollería artesanal', 2),
    ('verde-vida-bowls', 'photo-1512621776951-a57141f2eefd', 'Bowl vegetariano con verduras frescas', 0),
    ('verde-vida-bowls', 'photo-1540189549336-e6e99c3679fe', 'Ensalada fresca de temporada', 1),
    ('verde-vida-bowls', 'photo-1490474418585-ba9bad8fd0ea', 'Jugo natural y bowl saludable', 2),
    ('cristo-de-la-concordia', 'photo-1518105779142-d975f22f1b0a', 'Vista panorámica de la ciudad desde el mirador', 0),
    ('cristo-de-la-concordia', 'photo-1519501025264-65ba15a82390', 'Ciudad iluminada al atardecer', 1),
    ('cristo-de-la-concordia', 'photo-1464822759023-fed622ff2c3b', 'Cerros y paisaje andino', 2),
    ('parque-nacional-tunari', 'photo-1441974231531-c6227db76b6e', 'Bosque de montaña y sendero', 0),
    ('parque-nacional-tunari', 'photo-1464822759023-fed622ff2c3b', 'Cumbre y paisaje de montaña', 1),
    ('parque-nacional-tunari', 'photo-1551632811-561732d1e306', 'Personas caminando en un sendero', 2),
    ('museo-arqueologico-umss', 'photo-1564399579883-451a5d44ec08', 'Sala de museo con vitrinas', 0),
    ('museo-arqueologico-umss', 'photo-1518998053901-5348d3961a04', 'Piezas arqueológicas en exhibición', 1),
    ('convento-santa-teresa', 'photo-1548625149-fc4a29cf7092', 'Patio interior de un convento colonial', 0),
    ('convento-santa-teresa', 'photo-1520637836862-4d197d17c13a', 'Arquitectura religiosa histórica', 1),
    ('feria-de-la-saltena', 'photo-1488459716781-31db52582fe9', 'Puestos de comida en una feria', 0),
    ('feria-de-la-saltena', 'photo-1533174072545-7a4b6ad7a6c3', 'Público disfrutando de un evento al aire libre', 1),
    ('noche-de-musica-boliviana', 'photo-1470229722913-7c0e2dbbafd3', 'Concierto con luces de escenario', 0),
    ('noche-de-musica-boliviana', 'photo-1501386761578-eac5c94b800a', 'Público en un concierto íntimo', 1),
    ('carrera-10k-por-la-salud', 'photo-1552674605-db6ffd4facb5', 'Corredores en una carrera urbana', 0),
    ('carrera-10k-por-la-salud', 'photo-1476480862126-209bfaa8edc8', 'Persona corriendo al aire libre', 1),
    ('festival-de-danzas-folkloricas', 'photo-1533174072545-7a4b6ad7a6c3', 'Público y luces en un festival', 0),
    ('festival-de-danzas-folkloricas', 'photo-1508700115892-45ecd05ae2ad', 'Presentación de danza en escenario', 1)
)
insert into public.item_images (
  item_id, url, alt, source_url, attribution, license_note, is_cover, sort_order
)
select
  i.id,
  'https://images.unsplash.com/' || d.photo || '?auto=format&fit=crop&w=1200&q=70',
  d.alt,
  'https://unsplash.com',
  'Foto de Unsplash',
  'Unsplash License — uso gratuito, atribución recomendada',
  d.sort_order = 0,
  d.sort_order
from data d
join public.items i on i.slug = d.slug;

-- ── Food details ─────────────────────────────────────────────────────────────

with data (slug, dishes, dietary_tags, delivery, takeaway, dine_in) as (
  values
    (
      'rincon-del-pique',
      $j$[
        {"name":{"es":"Pique macho","en":"Pique macho"},"description":{"es":"Carne, salchicha, papas, huevo y ají.","en":"Beef, sausage, potatoes, egg and chilli."},"price":55},
        {"name":{"es":"Silpancho","en":"Silpancho"},"description":{"es":"Arroz, papa, carne aplastada y huevo.","en":"Rice, potato, flattened beef and egg."},"price":38},
        {"name":{"es":"Chicha de maíz","en":"Corn chicha"},"price":8}
      ]$j$::jsonb,
      array[]::text[], true, true, true
    ),
    (
      'parrilla-los-amigos',
      $j$[
        {"name":{"es":"Parrillada para 2","en":"Grill for two"},"description":{"es":"Res, cerdo, chorizo y guarniciones.","en":"Beef, pork, chorizo and sides."},"price":150},
        {"name":{"es":"Chorizo criollo","en":"Criollo chorizo"},"price":25},
        {"name":{"es":"Ensalada de la casa","en":"House salad"},"price":20}
      ]$j$::jsonb,
      array['gluten-free'], false, true, true
    ),
    (
      'dulzuras-cochabamba',
      $j$[
        {"name":{"es":"Buñuelo con miel","en":"Buñuelo with honey"},"price":12},
        {"name":{"es":"Torta de quinoa y chocolate","en":"Quinoa chocolate cake"},"price":22},
        {"name":{"es":"Café de especialidad","en":"Specialty coffee"},"price":15}
      ]$j$::jsonb,
      array['vegetarian'], true, true, true
    ),
    (
      'verde-vida-bowls',
      $j$[
        {"name":{"es":"Bowl andino","en":"Andean bowl"},"description":{"es":"Quinoa, camote, palta y verduras.","en":"Quinoa, sweet potato, avocado and greens."},"price":38},
        {"name":{"es":"Wrap de falafel","en":"Falafel wrap"},"price":30},
        {"name":{"es":"Jugo verde","en":"Green juice"},"price":18}
      ]$j$::jsonb,
      array['vegetarian', 'vegan', 'gluten-free'], true, true, true
    )
)
insert into public.food_details (item_id, dishes, dietary_tags, delivery, takeaway, dine_in)
select i.id, d.dishes, d.dietary_tags, d.delivery, d.takeaway, d.dine_in
from data d
join public.items i on i.slug = d.slug;

-- ── Place details ────────────────────────────────────────────────────────────

with data (
  slug, is_paid, entry_price, how_to_get_there, transit_lines, tips, visit_duration_min, accessibility
) as (
  values
    (
      'cristo-de-la-concordia', true, 10,
      '{"es":"Desde el centro toma un trufi a la zona de San Pedro; el ascenso final se hace caminando o en teleférico.","en":"From downtown take a trufi toward San Pedro; the final climb is on foot or by cable car."}'::jsonb,
      $j$[
        {"label":"Trufi 1","detail":{"es":"Plaza 14 de Septiembre → Cerro San Pedro (25 min)","en":"Plaza 14 de Septiembre → Cerro San Pedro (25 min)"}},
        {"label":"Teleférico","detail":{"es":"Estación San Pedro, recorrido de 8 minutos","en":"San Pedro station, an 8-minute ride"}}
      ]$j$::jsonb,
      $j${
        "bestTime":{"es":"Atardecer, de 17:30 a 19:00.","en":"Sunset, from 17:30 to 19:00."},
        "bring":{"es":"Agua, bloqueador solar y una chaqueta ligera.","en":"Water, sunscreen and a light jacket."},
        "safety":{"es":"Ilumina bien; baja acompañado después de las 20:00.","en":"Well lit; go down with company after 20:00."}
      }$j$::jsonb,
      90,
      '{"es":"Acceso parcial con rampa; el mirador superior tiene escaleras.","en":"Partial ramp access; the upper viewpoint has stairs."}'::jsonb
    ),
    (
      'parque-nacional-tunari', false, 0,
      '{"es":"Toma un trufi hacia el Sind. Agrario y camina hasta el control de guardaparques. También puedes ir en bicicleta.","en":"Take a trufi toward Sind. Agrario and walk to the ranger checkpoint. You can also cycle there."}'::jsonb,
      $j$[
        {"label":"Trufi 10","detail":{"es":"Centro → Sind. Agrario (35 min)","en":"Downtown → Sind. Agrario (35 min)"}}
      ]$j$::jsonb,
      $j${
        "bestTime":{"es":"Temprano, de 07:00 a 11:00, para evitar el calor.","en":"Early, 07:00 to 11:00, to avoid the heat."},
        "bring":{"es":"Zapatillas, agua, gorra y protector solar.","en":"Sneakers, water, cap and sunscreen."},
        "safety":{"es":"Avisa tu ruta y no salgas de los senderos marcados.","en":"Tell someone your route and stay on marked trails."}
      }$j$::jsonb,
      240,
      '{"es":"Senderos de tierra con pendiente; no apto para sillas de ruedas.","en":"Sloped dirt trails; not wheelchair accessible."}'::jsonb
    ),
    (
      'museo-arqueologico-umss', true, 15,
      '{"es":"En pleno centro, a dos cuadras de la Plaza 14 de Septiembre. Se puede llegar caminando.","en":"Right downtown, two blocks from Plaza 14 de Septiembre. Walkable."}'::jsonb,
      '[]'::jsonb,
      $j${
        "bestTime":{"es":"Entre semana por la mañana hay menos gente.","en":"Weekday mornings are quieter."},
        "bring":{"es":"Carnet de estudiante para descuento.","en":"Student ID for a discount."},
        "safety":{"es":"No se permite tocar las piezas.","en":"Do not touch the pieces."}
      }$j$::jsonb,
      60,
      '{"es":"Primer piso accesible; el segundo piso solo por escaleras.","en":"Ground floor accessible; upper floor by stairs only."}'::jsonb
    ),
    (
      'convento-santa-teresa', true, 20,
      '{"es":"A una cuadra de la Plaza 14 de Septiembre, junto a la iglesia de Santa Teresa.","en":"One block from Plaza 14 de Septiembre, next to Santa Teresa church."}'::jsonb,
      '[]'::jsonb,
      $j${
        "bestTime":{"es":"Abre a las 09:00; las visitas guiadas salen cada hora.","en":"Opens at 09:00; guided tours leave hourly."},
        "bring":{"es":"Efectivo para la entrada.","en":"Cash for the entrance fee."},
        "safety":{"es":"Fotografías solo en los patios.","en":"Photos only in the courtyards."}
      }$j$::jsonb,
      75,
      '{"es":"Patios empedrados y escaleras; acceso limitado.","en":"Cobbled courtyards and stairs; limited access."}'::jsonb
    )
)
insert into public.place_details (
  item_id, is_paid, entry_price, how_to_get_there, transit_lines, tips, visit_duration_min, accessibility
)
select
  i.id, d.is_paid, d.entry_price, d.how_to_get_there, d.transit_lines, d.tips,
  d.visit_duration_min, d.accessibility
from data d
join public.items i on i.slug = d.slug;

-- ── Event details (relative dates) ───────────────────────────────────────────

insert into public.event_details (
  item_id, venue_name, starts_at, ends_at, is_recurring, recurrence_rule, organizer, ticket_url
)
select i.id, d.venue_name, d.starts_at, d.ends_at, d.is_recurring, d.recurrence_rule, d.organizer,
  d.ticket_url
from (
  values
    (
      'feria-de-la-saltena', 'Plaza 14 de Septiembre',
      now() + interval '4 hours', now() + interval '9 hours',
      false, null, 'Alcaldía de Cochabamba', null::text
    ),
    (
      'noche-de-musica-boliviana', 'Teatro Achá',
      ((current_date + 3) + time '19:30') at time zone 'America/La_Paz',
      ((current_date + 3) + time '22:00') at time zone 'America/La_Paz',
      false, null, 'Fundación Cultural Achá', 'https://example.com/tickets/noche-musica'
    ),
    (
      'carrera-10k-por-la-salud', 'Parque de la Familia',
      ((current_date + 6) + time '07:00') at time zone 'America/La_Paz',
      ((current_date + 6) + time '11:00') at time zone 'America/La_Paz',
      false, null, 'Gobierno Autónomo Municipal de Cochabamba', 'https://example.com/tickets/10k'
    ),
    (
      'festival-de-danzas-folkloricas', 'Estadio Félix Capriles',
      ((current_date + 10) + time '16:00') at time zone 'America/La_Paz',
      ((current_date + 10) + time '22:00') at time zone 'America/La_Paz',
      true, 'FREQ=YEARLY', 'Asociación de Fraternidades Folklóricas', null::text
    )
) as d (slug, venue_name, starts_at, ends_at, is_recurring, recurrence_rule, organizer, ticket_url)
join public.items i on i.slug = d.slug;

-- ── Configuration ────────────────────────────────────────────────────────────

insert into public.feature_flags (key, enabled, description)
values
  ('sponsored_enabled', false, 'Inject at most one featured card per 8 organic cards.'),
  ('analytics_enabled', true, 'Collect anonymous product analytics.')
on conflict (key) do update set description = excluded.description;

insert into public.event_sources (url, name, type, city_id, parser, is_active)
values
  (
    'https://example.com/agenda',
    'Agenda cultural Cochabamba',
    'website',
    'city-cochabamba',
    'generic',
    true
  ),
  (
    'https://instagram.com/cochabambaeventos',
    'Instagram Cochabamba Eventos',
    'instagram',
    'city-cochabamba',
    'manual',
    true
  )
on conflict (url, city_id) do nothing;

commit;

-- Promote your first admin after signing up:
--   insert into public.user_roles (user_id, role)
--   select id, 'admin' from auth.users where email = 'you@example.com'
--   on conflict do nothing;
