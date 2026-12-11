# QuePlan

**¿Qué plan?** Swipe-based discovery for food, places and events. Built for Cochabamba, Bolivia — architected for many cities and countries from day one.

**Demo:** [queplan-ten.vercel.app](https://queplan-ten.vercel.app)

QuePlan opens straight into a swipe deck. No sign-up required: anonymous visitors get the full experience (swipe, save, map, filters, reports) backed by local storage. Signing in merges those choices into the account.

- **Swipe or use buttons/keyboard** — `←` skip, `→` like, `↑` save, `Z` undo.
- **Spanish by default, English toggle** — persisted locally and in the profile.
- **Food, places and events** — type-specific filters, GPS distance, city selector (Cochabamba default).
- **Saved screen** — Liked / For later / Skipped tabs, merged on login.
- **Map** — Google Maps primary with a dark GTA-style theme, clustered typed markers, search/filters, mini-card → detail and directions; automatic Leaflet + Esri dark fallback when Google is unavailable.
- **Detail sheets** — Maps, WhatsApp, call, website, socials, hours, share, report; events add-to-calendar with source attribution.
- **Admin panel** — CRUD, CSV import with row validation, WebP image upload + thumbnail, moderation, ingestion candidates, analytics, sources, feature flags.
- **Ingestion** — Google Places, OSM/Overpass, event websites and manual caption extraction; nothing publishes without human approval.
- **PWA** — installable, offline shell, cached photos and map tiles.
- **Accessible** — keyboard-first controls, AA contrast, focus rings, reduced-motion support, translated UI strings.

> **Demo mode is the default.** With no Supabase credentials the app runs on local seed data and `localStorage`, including a fully working demo admin. Connect Supabase to switch every adapter to Postgres, RLS and Edge Functions — no code changes.

---

## Quick start

Requirements: **Node.js 20+** and npm.

```bash
npm install
npm run dev
# http://localhost:5173
```

That's it. The app opens on the swipe deck with 85 Cochabamba items (sourced restaurants, places, events and volunteer missions; see `docs/research/cochabamba-sources.md`).

To explore the admin panel in demo mode: **Perfil → Entrar como admin demo**, then `/admin`.

### Scripts

| Command                       | What it does                                                                            |
| ----------------------------- | --------------------------------------------------------------------------------------- |
| `npm run dev`                 | Vite dev server on port 5173                                                            |
| `npm run build`               | Type-check and produce a production build in `dist`                                     |
| `npm run preview`             | Serve the production build on port 4173                                                 |
| `npm run typecheck`           | Strict TypeScript, no emit                                                              |
| `npm test`                    | Vitest unit tests                                                                       |
| `npm run test:watch`          | Vitest in watch mode                                                                    |
| `npm run e2e`                 | Playwright smoke tests (mobile + desktop Chrome)                                        |
| `npm run lighthouse`          | Lighthouse budgets against a running preview on :4173 (uses Playwright Chromium)        |
| `npm run lint`                | ESLint, zero warnings allowed                                                           |
| `npm run format`              | Prettier write                                                                          |
| `npm run format:check`        | Prettier check                                                                          |
| `npm run check:secrets`       | Fail if server credentials appear in `dist/`                                            |
| `npm run test:rls`            | Structural RLS checks on the linked Supabase project (requires `SUPABASE_ACCESS_TOKEN`) |
| `npm run test:rls:behaviour`  | Transactional anon/user/editor/admin RLS isolation checks (rolled back)                 |
| `npm run test:rls:rate-limit` | Transactional anonymous report rate-limit check (rolled back)                           |
| `npm run icons`               | Regenerate PWA icons from the brand mark                                                |

`npm run e2e` builds and previews automatically. Install browsers once with `npx playwright install chromium`.

---

## Demo mode vs. Supabase mode

The switch is purely environmental (`src/lib/env.ts`):

```ts
isSupabaseConfigured = Boolean(VITE_SUPABASE_URL && VITE_SUPABASE_ANON_KEY);
```

| Concern       | Demo mode                         | Supabase mode                                        |
| ------------- | --------------------------------- | ---------------------------------------------------- |
| Data          | `src/lib/demo/seed.ts`            | Postgres tables + `get_deck` RPC                     |
| Actions/saves | `localStorage`                    | `user_item_actions` (anonymous data merged on login) |
| Auth          | Local demo user/admin             | Supabase Auth email + magic link                     |
| Images        | Stored locally or URL             | Storage bucket `item-images`                         |
| Admin         | All tabs, edits persisted locally | Role-gated (`admin` / `editor`) with RLS             |
| Candidates    | Local queue                       | `ingestion_candidates`, human approval required      |
| Analytics     | Local counters                    | `analytics_events` + `admin_analytics()`             |

Both adapters implement the same `QuePlanApi` contract (`src/lib/api/types.ts`), and domain objects are validated with Zod when they leave the database.

---

## Architecture

```
src/
├── components/
│   ├── common/          SafeImage, SEO, states, carousels, error boundary
│   ├── layout/          Header, bottom nav, app/public shells
│   └── ui/              Hand-written shadcn-style Radix primitives
├── features/
│   ├── admin/           Six tabs, CSV importer, item form, analytics
│   ├── auth/            Session provider, login dialog
│   ├── city/            City selector
│   ├── filters/         Pure filter pipeline + sheet
│   ├── item-detail/     Type-specific detail sheet
│   ├── items/           Shared item meta
│   ├── map/             Google Maps + Leaflet fallback, clustering, search, mini-card
│   ├── profile/         Preferences, data reset, account
│   ├── public/          Legal, business, public item, offline, 404
│   ├── pwa/             Install prompt, connectivity, consent
│   ├── saved/           Liked / later / skipped
│   └── swipe/           Deck controller, card, ranking
├── hooks/               City, filters, theme, location
├── lib/
│   ├── api/             API interface, local adapter, Supabase adapter, hooks
│   ├── demo/            Seed data
│   ├── calendar.ts      ICS generation and download
│   ├── instagram-extract.ts  Client-side caption heuristic
│   └── map.ts / google-maps.ts / map-markers.ts   Map constants, loader and marker contract
├── types/               Zod schemas + domain types
└── i18n locales         es.json / en.json (all UI strings)
supabase/
├── migrations/          Schema, RLS, RPCs, storage policies
├── seed.sql             85 Cochabamba items generated from the demo catalogue + taxonomy + flags
└── functions/           Google Places, OSM, events, extraction, proxy, freshness
```

### Key decisions

- **Anonymous-first.** Actions are keyed by a local session id. On sign-in, demo/cloud providers merge local actions and filters into the profile.
- **Deck ranking lives client-side** (`rankDeck`) after the server applies hard filters, so sponsored injection and taste preferences behave identically in both modes. `get_deck` excludes already-swiped items and applies city/type/price/distance/date filters in SQL.
- **Sponsored placement is opt-in** (`feature_flags.sponsored_enabled=false` by default) and capped at one card per eight organic cards.
- **Cards persist as swiped.** Liked, saved and skipped items are excluded from subsequent decks; Profile → reset deck clears the local stack.
- **Public item pages** deep-link to `/?item=<slug>`, which opens the detail sheet and clears the query param.

---

## Connecting Supabase

### 1. Create the project

```bash
npm install -g supabase
supabase login
supabase link --project-ref <your-project-ref>
```

### 2. Apply schema, RLS and RPCs

```bash
supabase db push          # runs supabase/migrations/*.sql
supabase db reset         # local only: re-applies migrations and seed.sql
```

The migrations enable PostGIS, create enums, tables, indexes and triggers, enforce RLS, provision the public `item-images` bucket, and define:

| Function                           | Purpose                                             |
| ---------------------------------- | --------------------------------------------------- |
| `get_deck(...)`                    | Filtered, distance-aware deck (excludes swiped ids) |
| `admin_analytics()`                | Top likes, CTA clicks, daily sessions, totals       |
| `admin_stale_items(days)`          | Published items needing re-verification             |
| `admin_archive_past_events(days)`  | Archives events that ended more than `days` ago     |
| `queplan_is_open(hours, tz)`       | SQL mirror of the opening-hours logic               |
| `queplan_event_range(preset, ...)` | Event date preset ranges in the city timezone       |

The SQL responses are camelCase JSON that matches the Zod domain schemas — change both sides together.

### 3. Seed

`supabase/seed.sql` is idempotent for generated rows (`source_name = 'seed'` plus explicit sourced ids) and inserts:

- Bolivia + Cochabamba / La Paz / Santa Cruz
- 19 categories across food/place/event
- 85 published Cochabamba items with images and type details, generated from `src/lib/demo/seed.ts` (`QUEPLAN_FULL_SEED=1 npx vite-node scripts/generate-sql-additions.ts`)
- Feature flags (sponsored off, analytics on)
- Two example event sources

Event dates are computed relative to the moment the seed runs, so the deck never starts empty.

### 4. Create the first admin

Sign up in the app, then:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'you@example.com'
on conflict do nothing;
```

Add `('editor')` rows for content editors. Editors can moderate and edit content; the admin panel uses the same `is_admin()` helper for both.

### 5. Client environment

Copy `.env.example` to `.env.local`:

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-key>
```

Restart the dev server. The Supabase adapter is selected automatically.

---

## Edge Functions

All functions live in `supabase/functions/`. They use the service-role key server-side and require either a signed-in **admin/editor JWT** or the `x-cron-secret` header. Ingestion writes **only** to `ingestion_candidates`; a human approves candidates in `/admin`.

| Function        | Endpoint              | Input                                                              |
| --------------- | --------------------- | ------------------------------------------------------------------ |
| `google-places` | `POST /google-places` | `{ cityId?, query?, type?: "food"\|"place", limit? }`              |
| `osm-overpass`  | `POST /osm-overpass`  | `{ cityId?, radiusKm?, limit? }`                                   |
| `event-ingest`  | `POST /event-ingest`  | `{ cityId?, sourceId?, limit? }`                                   |
| `extract-event` | `POST /extract-event` | `{ caption, sourceUrl?, cityId?, source?: "instagram"\|"manual" }` |
| `photo-proxy`   | `GET /photo-proxy`    | `?google=<photoName>&w=1200` or `?url=<https image>&w=1200`        |
| `freshness`     | `POST /freshness`     | `{ graceDays?, staleDays?, archive? }`                             |

```bash
supabase functions deploy google-places
supabase functions deploy osm-overpass
supabase functions deploy event-ingest
supabase functions deploy extract-event
supabase functions deploy photo-proxy
supabase functions deploy freshness --no-verify-jwt   # optional for cron-only use

supabase secrets set \
  GOOGLE_PLACES_API_KEY=... \
  AI_API_KEY=... \
  AI_MODEL=gpt-4o-mini \
  CRON_SECRET=$(openssl rand -hex 32) \
  CORS_ALLOW_ORIGIN=https://queplan.app \
  PHOTO_PROXY_HOSTS=images.unsplash.com,upload.wikimedia.org
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically by the platform.

### Ingestion behavior

- **Google Places (New)** — Text Search biased to the city centre; photos are rewritten to `photo-proxy?google=...` so the API key never reaches the browser.
- **OSM/Overpass** — Food and tourism tags within a radius; candidates keep ODbL attribution in `data.raw`.
- **Event websites** — schema.org JSON-LD events are normalized (date, venue, image, price, organizer). Instagram sources are skipped because scraping is not supported; use manual captions instead.
- **Caption extraction** — LLM when `AI_API_KEY` is set, deterministic Spanish heuristic otherwise (dates, price, venue, category). Always a pending candidate.
- **De-duplication** — name similarity (bigram Dice) + distance: exact duplicate under 60 m and 0.82 score, possible duplicate under 250 m and 0.55.
- **Freshness** — archive finished events, list stale published items, summarize recent runs. Example daily cron:

```bash
curl -fsS -X POST "$SUPABASE_URL/functions/v1/freshness" \
  -H "x-cron-secret: $CRON_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"graceDays":30,"staleDays":90}'
```

The `photo-proxy` allowlists hosts, requires HTTPS, blocks private hosts and re-validates redirects to prevent SSRF.

---

## Admin panel

Open `/admin`. In demo mode use the demo admin button; in cloud mode sign in with an account that has an `admin` or `editor` role.

| Tab        | Capabilities                                                                  |
| ---------- | ----------------------------------------------------------------------------- |
| Items      | Search/filter, create/edit all fields per type, archive, verify, feature      |
| Reports    | Review anonymous reports, change status                                       |
| Candidates | Inspect source data + dedupe result, approve (creates draft item) or reject   |
| Import CSV | Upload/parse, validate every row, preview issues, then create items           |
| Analytics  | Likes, CTA clicks, filter usage, 30-day active sessions                       |
| Sources    | Event sources, run status, caption → candidate, business leads, feature flags |

### CSV import

Accepted columns: `type, name_es, name_en, description_es, description_en, category_slug, address, lat, lng, phone, whatsapp, website, instagram, price_min, price_max, is_free, status, source_url, starts_at, ends_at, venue_name`.

- `type` must be `food`, `place` or `event`.
- `category_slug` must exist for that type.
- `lat`/`lng` are required numbers.
- Events require an ISO `starts_at`.
- Every row is validated before anything is written; the UI lists row-level errors.

### Images

Uploads are resized to **WebP, max 1600 px**, with a **480 px thumbnail**, and stored in `item-images`. Existing URLs can be added directly. Remote images fall back gracefully when they fail.

---

## Localization and accessibility

- Spanish is the default; English can be toggled in the header or Profile. All copy lives in `src/features/i18n/locales/{es,en}.json` — no hardcoded UI strings.
- Content (`name`/`description`) is localized in the database as `{ "es": "...", "en": "..." }`; missing translations fall back to Spanish.
- The app targets WCAG AA: semantic landmarks, visible focus, labelled icon buttons, 44 px touch targets, keyboard alternatives to every gesture, `prefers-reduced-motion` support.
- Loading, empty and error states exist for every data screen.

## SEO, PWA and legal

- `Seo` sets per-route title/description/canonical/OG tags; `/p/:slug` is crawlable and links back into discovery.
- `robots.txt`, `sitemap.xml`, default OG image and PWA icons are in `public/`.
- Legal pages: `/privacy`, `/cookies`, `/terms`. Reports and business leads are available anonymously.

---

## Testing

```bash
npm run typecheck   # strict TS, no any
npm test            # 64 unit tests: filters, ranking, CSV, calendar, captions, utils, markers, edge guards, dedupe, tampered storage
npm run lint
npm run format:check
npm run check:secrets
npx playwright test # 80 passed, 26 skipped across Pixel 7 + Desktop Chrome
```

Playwright covers: deck + skip, saved/map/profile routes, map mini-card → detail and filter/recentre sync, public item page and `/?item=` deep links, demo admin/editor roles, language toggle, plus axe AA audits of six routes in light and dark themes, 24 px mobile touch-target checks, viewport/theme/locale layout invariants (360–1440 px plus a 320 px detail sheet), offline/service-worker navigation, and Core Web Vitals budgets on swipe and map.

To exercise the Supabase adapter instead, build with `.env.local` present and run `PLAYWRIGHT_CLOUD=1 npx playwright test`. That run passed 74 checks and skipped 32 demo-only/Leaflet-only expectations. Anonymous actions remain in `localStorage`; the two cloud checks deliberately write reports and analytics using an `e2e-cloud-` session prefix. Remove those rows afterwards:

```bash
SUPABASE_ACCESS_TOKEN=... supabase db query --remote --yes \
  "delete from public.reports where session_id like 'e2e-cloud-%'; \
   delete from public.analytics_events where session_id like 'e2e-cloud-%';"
```

Adversarial coverage includes HTML/attribute escaping for map popups, http(s)-only link checks, Zod rejection of forged action maps and out-of-range saved filters, non-negative local bombones, SSRF guards, CSV validation and a bundle scan that fails on any server credential. RLS and rate-limit checks run transactionally against the live project and roll back.

---

## Deployment

Any static host works. Build with `npm run build` and serve `dist/` with an SPA fallback:

**Vercel** — framework preset Vite; add `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` to project env. Add a rewrite of all paths to `/index.html`.

**Netlify** — build `npm run build`, publish `dist`, and:

```toml
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

Set the same variables in the host dashboard. Update `SITE_URL` and regenerate the sitemap for the production domain.

### Production checklist

- [ ] Supabase project created, migrations applied, seed verified
- [ ] First `admin` role assigned; RLS spot-checked with an anonymous key
- [ ] `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set on the host
- [ ] Edge Functions deployed; `GOOGLE_PLACES_API_KEY`, `AI_API_KEY`, `CRON_SECRET` set
- [ ] `CORS_ALLOW_ORIGIN` restricted to the production origin
- [ ] Daily `freshness` cron configured
- [ ] `npm run e2e`, `npm run lint`, `npm test` green
- [ ] Legal pages reviewed for your jurisdiction; support email updated
- [ ] Photo licenses/attributions reviewed for items you publish

---

## Adding a city or country

1. Insert a `countries` row and a `cities` row (stable text ids, e.g. `country-pe`, `city-lima`), set `is_active = true`.
2. Seed categories once per type (they are global).
3. Add items with `city_id`, `lat`, `lng` and `currency_code`.
4. Optionally add `event_sources` for local agendas.
5. Run ingestion with `{ "cityId": "city-lima" }` and approve candidates.

The city selector, deck RPC, map, filters and timezone-aware opening hours all read from the `cities` table.

---

## Assumptions and licensing

This repository is a **production-shaped starting point**, not a fully audited product:

- **Seed content** mixes public-source data with illustrative examples. Phone numbers are omitted unless published by the source; every item carries `sourceName`/`sourceUrl` and `verifiedAt`. Review provenance before launch.
- **Photos** are hotlinked Unsplash images with attribution/license fields (`source_url`, `attribution`, `license_note`) and a graceful fallback. Review the [Unsplash License](https://unsplash.com/license) and replace with owned/licensed photography for production.
- **Map data** © Google and © Esri / OpenStreetMap contributors. Keep the provider attribution visible; the Google key must be HTTP-referrer restricted.
- **Google Places** results remain subject to Google's Maps Platform terms, including caching/display restrictions. Candidates require manual review before publishing.
- **OSM/Overpass** candidates retain ODbL attribution in `data.raw`.
- **Instagram** is not scraped. The supported flow is manually pasted captions plus optional AI extraction.
- **Analytics** are anonymous and consent-gated. Review GDPR/local privacy obligations before enabling in production.
- **Legal pages** are templates, not legal advice.

No license file is included yet; add one (e.g. MIT for code) after deciding how you want to share the project. Third-party assets keep their own licenses.

---

## Troubleshooting

| Symptom                              | Fix                                                                 |
| ------------------------------------ | ------------------------------------------------------------------- |
| App shows demo data after adding env | Restart Vite; variables are read at build/dev start                 |
| Admin tabs empty in cloud mode       | Add an `admin` or `editor` row to `user_roles` for your user        |
| `get_deck` returns nothing           | Check city id, `status = 'published'`, and that events are not past |
| Images fail in the admin             | Verify the `item-images` bucket and storage policies                |
| Event ingestion finds nothing        | Source page needs schema.org Event JSON-LD; check `last_run_at`     |
| Photo proxy returns 403              | Add the upstream host to `PHOTO_PROXY_HOSTS`                        |
| Playwright cannot start              | `npx playwright install chromium` and ensure port 4173 is free      |

---

Built with React 18, TypeScript, Vite, Tailwind, Radix, TanStack Query, Zod, Google Maps, Leaflet and Supabase.
