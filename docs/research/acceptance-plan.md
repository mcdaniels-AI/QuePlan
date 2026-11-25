# QuePlan — Canonical Acceptance Plan

| Field             | Value                                                                     |
| ----------------- | ------------------------------------------------------------------------- |
| Version           | 1.0 (release candidate)                                                   |
| Date              | 2026-11-24                                                                |
| Owner             | Principal QA Architect                                                    |
| App               | QuePlan — Spanish-first swipe discovery for food, places and events       |
| Launch city       | Cochabamba, Bolivia (`city-cochabamba`)                                   |
| Scope             | Demo mode and Supabase/PostGIS cloud mode, anonymous through admin        |
| Source of truth   | `src/types/index.ts`, `src/lib/api/types.ts`, `supabase/migrations/*.sql` |
| Status vocabulary | P0 = launch-blocking; P1 = launch-ready; P2 = post-launch                 |

This plan is the single acceptance contract for product, engineering, design and QA. Every P0 criterion must be demonstrable with the evidence named in §7. Where the implementation and this document disagree, the disagreement is a release blocker until one side is corrected.

## 1. Canonical feature matrix

| ID   | Area       | Feature                                      | P     | Acceptance criteria                                                                                                                                                                                                                                                                                                                                                      |
| ---- | ---------- | -------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| F-01 | Entry      | Anonymous-first swipe home                   | P0    | `/` renders the deck with no login wall; auth is optional and never blocks swipe, save, map, filters, detail or report. A first visit shows only consent and keyboard hint overlays, both dismissible and remembered.                                                                                                                                                    |
| F-02 | Entry      | Deep links and public pages                  | P0    | `/?item=<slug>` opens the detail sheet and removes the query parameter; `/p/<slug>` renders logged out; unknown slugs show a recoverable not-found state; `/privacy`, `/terms`, `/cookies`, `/for-businesses`, `/offline` render without auth.                                                                                                                           |
| F-03 | i18n       | Spanish default, English toggle              | P0    | UI is Spanish even when the browser is English; the toggle switches every visible string, sets `<html lang>`, persists in `queplan.lang`, and writes `preferredLocale` for signed-in users.                                                                                                                                                                              |
| F-04 | Content    | Three content types                          | P0    | FOOD, PLACE and EVENT are distinguishable in deck, saved, map, detail and admin; type-specific fields and filters render only for the matching type.                                                                                                                                                                                                                     |
| F-05 | Deck       | Gestures, buttons and keyboard               | P0    | Left drag / `←` skips, right drag / `→` likes and opens detail, `↑` saves without opening, `Z` undoes the last skip. Buttons expose the same actions with accessible names and work on touch and desktop.                                                                                                                                                                |
| F-06 | Deck       | Durable exclusion and undo                   | P0    | Liked, saved and skipped items do not reappear in later decks; undo removes the skip action and restores the card; failures restore the card rather than silently losing it.                                                                                                                                                                                             |
| F-07 | Deck       | Reset from Profile                           | P0    | Profile → “Mostrar descartados otra vez” clears skip actions and refetches the deck; the swipe empty state also exposes reset. Liked and saved lists are not cleared.                                                                                                                                                                                                    |
| F-08 | Filters    | Per-type filters                             | P0    | Users can include/exclude types, choose food/place/event categories, price range, free-only, open-now and event date presets; applying filters updates deck and map and persists locally/profile.                                                                                                                                                                        |
| F-09 | Location   | GPS and distance                             | P0    | Granting location adds distance to cards, enables radius filtering, shows the user dot and centres the map; denying or lacking GPS leaves the app fully usable without distance and without a blocking error.                                                                                                                                                            |
| F-10 | City       | City selector                                | P0    | Cochabamba is the default active city; switching city persists, refetches deck/map, records `city_change`, and updates the profile for signed-in users; inactive cities show “coming soon” and are not selectable.                                                                                                                                                       |
| F-11 | Detail     | Type-aware detail sheet                      | P0    | Every item opens a sheet with image carousel, localized name/description, price/free state, categories, rating/distance, verification/source, Maps, call, WhatsApp, website, socials, hours, share and report as applicable.                                                                                                                                             |
| F-12 | Detail     | Events                                       | P0    | Events show start/end, venue, organizer, ticket URL, recurrence, source attribution and an `.ics` add-to-calendar action; expired events hide calendar and are excluded from decks/map.                                                                                                                                                                                  |
| F-13 | Saved      | Liked / For later / Skipped                  | P0    | `/saved` has three tabs with counts; users can open, remove, move a saved item to liked, recover a skipped item, and clear a list with confirmation.                                                                                                                                                                                                                     |
| F-14 | Saved      | Anonymous merge on login                     | P0    | Anonymous actions live in localStorage and survive reload; signing in merges them into the account without discarding newer local actions or local saved filters.                                                                                                                                                                                                        |
| F-15 | Map        | Clustering and mini-card                     | P0    | Google Maps is primary when configured; Leaflet is the fallback on missing key, load failure or auth failure; markers cluster, popups act as mini-cards, and “Ver detalles” opens the shared detail sheet.                                                                                                                                                               |
| F-16 | Map        | GTA visual language                          | P1    | Food = red fork/knife, free place = green trees, paid place = blue landmark, event = orange glowing ticket, volunteer = violet glowing handshake; legend matches both providers on mobile and desktop.                                                                                                                                                                   |
| F-17 | Missions   | Volunteer missions and $bombones             | P1    | `/missions` lists volunteer items with reward and balance; claiming is idempotent per item, persists in localStorage, and updates balance exactly once; map shows reward and glow.                                                                                                                                                                                       |
| F-18 | Admin      | Role-gated console                           | P0    | Anonymous/user sees an access gate and no admin data; admin/editor sees six tabs: items, reports, candidates, import, analytics, sources. Direct API calls without staff role fail.                                                                                                                                                                                      |
| F-19 | Admin      | Content CRUD and moderation                  | P0    | Staff can create, edit, archive, verify and feature items; draft/archived items never appear publicly; reports can move open → reviewing → resolved/dismissed.                                                                                                                                                                                                           |
| F-20 | Admin      | CSV import with validation                   | P0    | Valid rows import; invalid rows are rejected per row with field/code messages; duplicate slugs, bad coordinates, bad prices, bad URLs, unknown categories and missing event dates block only the affected row.                                                                                                                                                           |
| F-21 | Admin      | Image upload                                 | P0    | Uploads accept images, reject non-images and files over 12 MB, resize to WebP max 1600 px, generate a 480 px thumbnail, and store width/height and storage path.                                                                                                                                                                                                         |
| F-22 | Ingestion  | Candidates require human approval            | P0    | Google Places, OSM/Overpass, event sources and caption extraction write only `pending` candidates; no public item is created until staff approve. Dedupe status is visible; approval is audited.                                                                                                                                                                         |
| F-23 | Backend    | PostGIS schema, RLS, RPC, indexes            | P0    | Migrations apply in order; `location` is synced from lat/lng; `get_deck` is volatile, security-definer, filters published/type/price/date/distance and excludes acted IDs; RLS isolates personal and admin data; spatial/GIN/status indexes exist.                                                                                                                       |
| F-24 | Data       | Cochabamba catalogue quality                 | P1    | At least 60 published Cochabamba items across food/places/events in the demo catalogue, with a matching canonical SQL seed subset; every item has a real photo URL with attribution, real price or free state, Spanish description and English where available. Illustrative seed items remain labelled `sourceName: seed` and are not presented as verified businesses. |
| F-25 | Resilience | Loading, empty, error, offline               | P0    | Every data surface uses shared loading/empty/error states; retries are explicit; network failures do not corrupt local actions; offline shell and `/offline` are reachable.                                                                                                                                                                                              |
| F-26 | Quality    | Accessibility, motion, performance, PWA, SEO | P0/P1 | AA contrast, keyboard parity, reduced-motion support, 44 px targets, lazy routes, responsive images, installable PWA, per-route SEO metadata, legal pages and no hardcoded UI strings.                                                                                                                                                                                   |
| F-27 | Quality    | Unit and Playwright coverage                 | P0    | Pure logic has colocated Vitest tests; Playwright smoke covers home, saved, map, profile, public item, admin and language on Pixel 7 and Desktop Chrome; new P0 behavior adds at least one test.                                                                                                                                                                         |

## 2. Architecture and module ownership map

QuePlan is a React SPA with one domain contract and two interchangeable adapters. `src/App.tsx` owns providers, lazy routes and global overlays. `src/lib/env.ts` selects demo mode when Supabase credentials are absent; otherwise `src/lib/api/remote.ts` talks to Supabase/PostGIS. `src/lib/api/index.ts` exposes `api` for content and `userApi(user)` for personal data, so anonymous users keep local persistence even in cloud mode.

| Concern          | Owner modules                                                                    | Responsibility                                                                          | Shared contract                                                |
| ---------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Domain model     | `src/types/index.ts`                                                             | Zod schemas for items, filters, actions, profiles, candidates, analytics, deck requests | All types are `z.infer`; camelCase domain objects              |
| API facade       | `src/lib/api/types.ts`, `index.ts`, `hooks.ts`                                   | `QuePlanApi` interface, adapter selection, TanStack Query keys and mutations            | Every adapter implements identical method semantics            |
| Demo adapter     | `local.ts`, `local-store.ts`, `item-builder.ts`, `candidates.ts`, `demo/seed.ts` | localStorage catalogue, actions, profile, admin, CSV-free demo ingestion                | Seed ids/slugs mirror SQL seed; corrupt JSON falls back safely |
| Cloud adapter    | `remote.ts`, `supabase.ts`                                                       | RPC/table access, snake_case→camelCase mapping, Zod parsing                             | Never expose service-role key; parse every DB boundary         |
| Swipe            | `features/swipe/*`                                                               | Deck state machine, card gestures, ranking, sponsored injection                         | `DeckController`; `rankDeck`; action kinds `like/skip/save`    |
| Filters          | `features/filters/*`, `hooks/use-filters.tsx`                                    | Pure `applyFilters`, filter sheet, saved filters                                        | `filtersSchema`; same semantics in SQL and local               |
| Location/city    | `hooks/use-location.tsx`, `use-city.tsx`, `features/city/*`                      | Geolocation status, cached coords, active city selection                                | `Coordinates`; stable city ids                                 |
| Detail           | `features/item-detail/*`, `items/item-meta.tsx`                                  | Type-specific sheet, share, report, ICS, mission claim                                  | `itemSchema`; `isEventExpired`; `mapsLink`/`whatsappLink`      |
| Saved            | `features/saved/saved-page.tsx`                                                  | Three action lists, per-tab recovery, clear                                             | `ActionMap`; merge semantics                                   |
| Map              | `features/map/*`, `lib/map.ts`, `lib/map-markers.ts`, `lib/google-maps.ts`       | Provider choice, clustering, popups, marker visuals                                     | `MarkerKind`/`MARKER_STYLES` shared by Google and Leaflet      |
| Missions         | `features/missions/*`, `lib/bombones.ts`                                         | Volunteer catalogue, balance, idempotent claims                                         | localStorage keys `queplan.bombones.v1`, `...claimed.v1`       |
| Admin            | `features/admin/*`                                                               | Six tabs, item form, CSV pipeline, moderation, candidates, analytics, sources           | `ItemInput`; `parseCsv`; `AdminAnalytics`                      |
| i18n             | `features/i18n/*`, `preferences/language-toggle.tsx`                             | Spanish default, English resources, persistence                                         | `storageKeys.language`; profile `preferredLocale`              |
| Cross-cutting UI | `components/common/*`, `components/ui/*`, `components/layout/*`                  | States, SafeImage, SEO, dialogs, nav, error boundary                                    | `cn()`; accessible Radix primitives                            |
| Database         | `supabase/migrations/*.sql`, `seed.sql`                                          | Schema, PostGIS, RLS, `get_deck`, analytics, freshness, storage                         | `is_admin()`; stable text ids; UUID items                      |
| Edge Functions   | `supabase/functions/*`                                                           | Google Places, OSM, event ingest, caption extraction, photo proxy, freshness            | `requireAdminOrCron`; candidates only                          |
| Tests            | `*.test.ts`, `e2e/smoke.spec.ts`, `playwright.config.ts`                         | Pure-logic coverage and cross-device smoke                                              | Production build on port 4173                                  |

**Shared contracts that must not drift.** (1) `itemSchema` and `filtersSchema` define both adapters and CSV output. (2) `get_deck` returns camelCase JSON matching `itemSchema`, including `images`, `foodDetails`, `placeDetails`, `eventDetails` and `distanceKm`. (3) Personal actions are `like | skip | save`; `clearActions('skip')` is the reset primitive. (4) `storageKeys` owns every localStorage namespace; do not invent ad-hoc keys. (5) `MARKER_STYLES` is the single visual contract for Google and Leaflet. (6) Analytics names are the closed `analyticsEventNames` list. (7) A change to `remote.ts` must update the SQL RPC, `seed.sql`, demo seed and types together.

**Primary flows.** Deck: filters + city + coords + existing action ids → `getDeck` → hard filters in SQL/local → `rankDeck` → queue → optimistic action + persistence → exclusion. Login: local actions and saved filters → `mergeActions` (newest `createdAt` wins) → profile filters only if remote has none → invalidate `actions/deck/saved`. Ingestion: Edge Function → `ingestion_runs` + `ingestion_candidates` → staff approve → `saveItem`/published item. Never the reverse.

## 3. Acceptance test plan

Tests are numbered and written as Given/When/Then. Each must be run in demo mode and, where the behavior depends on Supabase, cloud mode. “Staff” means admin or editor.

### Workflow A — Anonymous entry and public access

**AT-01 — First visit opens the deck.**
Given a browser with empty QuePlan storage, when the user opens `/`, then the swipe heading and a card are visible, no login dialog or login wall appears, and swipe/save/report remain usable.

**AT-02 — Deep link opens detail and cleans the URL.**
Given a published slug such as `paprika`, when the user opens `/?item=paprika`, then the detail sheet opens for Paprika, the `item` query parameter is removed, and closing the sheet leaves the deck usable.

**AT-03 — Public item page works logged out.**
Given no session, when the user opens `/p/paprika`, then the public page shows name, photo, price, hours, map link and a “Descubrir más planes” call to action; an unknown slug shows a not-found state, not a crash.

**AT-04 — Unknown routes and offline route are recoverable.**
Given any session, when the user opens `/does-not-exist` or `/offline`, then a translated 404 or offline state renders with a link back to `/`, and the global error boundary is not triggered.

### Workflow B — Language

**AT-05 — Spanish is the default regardless of browser language.**
Given `navigator.language = en-US` and no `queplan.lang`, when the app loads, then the interface is Spanish and `<html lang="es">`.

**AT-06 — English toggle persists locally.**
Given the Spanish UI, when the user selects English from the language menu and reloads, then all UI strings are English, `<html lang="en">`, and `queplan.lang` contains `"en"`.

**AT-07 — Signed-in language preference is stored in the profile.**
Given a signed-in user, when they switch to English, then `profiles.preferred_locale` (or the demo profile) becomes `en`; a fresh session for that user restores English. Content without an English translation falls back to Spanish without blank text.

### Workflow C — Deck and actions

**AT-08 — Button actions work.**
Given a loaded card, when the user presses “Pasar este plan”, “Me gusta y abrir detalles” or “Guardar sin abrir detalles”, then the card advances, the correct toast appears, and the action is persisted.

**AT-09 — Keyboard actions work.**
Given the deck is focused and no dialog/input is open, when the user presses `←`, `→`, `↑` and `Z`, then skip, like+detail, save and undo occur respectively; keys are ignored inside inputs and when a sheet is open.

**AT-10 — Swipe gestures match buttons.**
Given a touch or pointer device, when the card is dragged past the threshold left/right, then skip/like occurs; a short drag snaps back; with reduced motion enabled, drag rotation is disabled but buttons and keys still work.

**AT-11 — Like opens detail and appears in favorites.**
Given a card, when the user likes it, then the detail sheet opens, the item appears under `/saved` → “Me gusta”, and the item is excluded from the next deck.

**AT-12 — Save does not open detail.**
Given a card, when the user saves it, then no sheet opens, a success toast appears, and the item appears under “Para después” only.

**AT-13 — Skip offers undo and undo is durable.**
Given a card, when the user skips it, then a toast with “Deshacer” appears; pressing it restores the same card, removes the skip action, and the card survives a refetch.

**AT-14 — Actions survive reload and exclusion.**
Given liked/saved/skipped items, when the user reloads or changes filters and returns, then acted items do not reappear; a persistence failure restores the card and shows an error rather than losing the action.

**AT-15 — Empty deck and reset.**
Given every eligible item has been acted on, when the deck empties, then the empty state offers widen filters and reset; reset from the empty state or Profile clears only skips, refetches, and records `deck_reset`.

**AT-16 — Sponsored placement is capped and opt-in.**
Given `sponsored_enabled=false`, when the deck loads, then no sponsored card is injected; with the flag true and at least one active featured item, at most one sponsored card appears per eight organic cards and never exceeds three.

### Workflow D — Filters, location and city

**AT-17 — Type and category filters.**
Given all three types enabled, when the user disables EVENT and selects a food category, then the deck and map contain only matching food items; deselecting all types shows the “choose at least one type” empty state and does not query.

**AT-18 — Price, free-only and open-now.**
Given a price range, free-only or open-now filter, when applied, then results respect the range, `isFree`, and city-timezone opening hours; unknown prices/hours remain visible rather than being silently dropped.

**AT-19 — Event date presets and invalid custom range.**
Given EVENT is enabled, when the user selects today/weekend/next-7/month or a valid custom range, then only overlapping events appear; an inverted custom range shows a validation error and is not applied.

**AT-20 — GPS grant adds distance and radius.**
Given location permission is granted, when the user applies a 5 km radius, then cards show distance, the radius filter excludes farther items, and the map shows the user dot.

**AT-21 — GPS denial or absence never blocks the app.**
Given permission is denied, times out, or `navigator.geolocation` is unavailable, when the user swipes, filters by type/price and opens the map, then everything works without distance/radius, a non-blocking explanation appears, and no console error is surfaced to the user.

**AT-22 — City selector defaults and persists.**
Given fresh storage, when the app loads, then Cochabamba is selected; switching to another active city updates deck/map and survives reload; an inactive city shows “coming soon” and is not applied; signed-in users get `default_city_id` updated.

### Workflow E — Detail sheet and events

**AT-23 — Type-specific detail content.**
Given a food, place and event item, when each detail opens, then food shows dishes/dietary/service options, place shows entry price/duration/transit/tips/accessibility, and event shows dates/venue/organizer; irrelevant sections are absent.

**AT-24 — Contact and map links are correct and tracked.**
Given an item with phone, WhatsApp, website and socials, when each action is used, then the URL scheme/target is correct, external links use `noopener noreferrer`, and `maps_click`, `call_click`, `whatsapp_click` and `share` events are recorded only with analytics consent.

**AT-25 — Hours and open status are city-local.**
Given opening hours and `America/La_Paz`, when the detail renders at a fixed time, then open/closed matches the city timezone, overnight ranges are handled, and unknown hours show an unknown state rather than “closed”.

**AT-26 — Share falls back gracefully.**
Given Web Share API support or absence, when the user shares, then the native sheet or clipboard copy succeeds with the public `/p/<slug>` URL; failure shows a translated error and never throws.

**AT-27 — Report validation and rate limit.**
Given an item, when the user submits a report without a reason, then an inline error appears; with a reason and optional note it succeeds; the sixth report from the same session within an hour shows the rate-limit message.

**AT-28 — Event calendar and expiry.**
Given a future event, when the user adds to calendar, then a valid `.ics` downloads with UTC start/end, summary, location, source URL and escaped text; given an event whose `ends_at`/`starts_at` has passed, the add-to-calendar action is hidden and the event is absent from decks/map.

### Workflow F — Saved

**AT-29 — Tabs, counts and empty states.**
Given mixed actions, when `/saved` opens, then “Me gusta”, “Para después” and “Descartados” show the correct items and counts; each empty tab shows its own translated empty state with a path back to swipe.

**AT-30 — Per-tab recovery actions.**
Given a saved item, when the user moves it to liked, then it leaves “Para después” and appears in “Me gusta”; given a skipped item, “Recuperar” removes the skip and returns it to the deck; removing an item updates the count immediately.

**AT-31 — Clear list requires confirmation.**
Given a non-empty tab, when the user chooses “Vaciar lista”, then a confirmation dialog appears; cancel changes nothing; confirm clears only that action type.

**AT-32 — Anonymous merge preserves newest data.**
Given anonymous likes/saves/skips and saved filters, when the user signs in, then all are merged, the newest action per item wins, remote saved filters are not overwritten when already present, and the deck/saved queries refresh without duplication.

### Workflow G — Map

**AT-33 — Google Maps is primary when configured.**
Given `VITE_GOOGLE_MAPS_API_KEY`, when `/map` opens, then a dark Google map renders, markers cluster, the legend and result count match the filtered set, and no Leaflet tiles are requested.

**AT-34 — Leaflet fallback on auth/load failure.**
Given a missing key, Google script failure or auth failure, when `/map` opens or the auth failure handler fires, then the Leaflet/Esri map renders with clustering, the same items and legend, and an error is not shown to the user.

**AT-35 — Marker visual contract.**
Given food, free place, paid place, event and volunteer items, when rendered, then colors and glyphs match `MARKER_STYLES` (red food, green free place, blue paid place, orange glowing event, violet glowing volunteer) and the legend names each kind in the active language.

**AT-36 — Mini-card opens the shared detail.**
Given a marker, when its popup opens and the user activates “Ver detalles”, then the same `DetailSheet` opens with the item; keyboard activation of the marker/popup is possible; popup HTML escapes user/content strings.

**AT-37 — Map respects filters, city and location.**
Given active filters or a city change, when the map loads, then markers and count update; “Centrar ciudad” recentres; “Usar mi ubicación” adds the dot; an empty result shows the map empty state; a query failure shows a retryable error.

### Workflow H — Missions and $bombones

**AT-38 — Missions list and balance.**
Given volunteer items, when `/missions` opens, then each mission shows name, description, reward, start and address, and the header shows the current `$bombones` balance.

**AT-39 — Claim is idempotent.**
Given a mission with reward 120 and balance 0, when the user claims it twice, then the first claim adds exactly 120, the second is disabled/no-op, and both the claimed id and balance survive reload.

**AT-40 — Mission visuals and rewards on the map.**
Given a volunteer mission, when the map renders, then it uses the violet glowing volunteer marker and its popup shows the reward; the detail sheet also exposes the claim action.

### Workflow I — Admin

**AT-41 — Role gate and tab visibility.**
Given anonymous or ordinary user, when `/admin` opens, then the access gate renders and no admin query succeeds; given editor/admin, then the six tabs render and the role badge is correct.

**AT-42 — Create and edit item.**
Given staff, when a valid item is saved with name/description/type/coordinates/price and image, then it appears in the admin list with the chosen status; editing updates the same item and slug collisions are prevented.

**AT-43 — Archive, verify and feature.**
Given a published item, when staff archive it, then it disappears from public deck/map and detail; verify sets `verifiedAt`; feature sets `isFeatured` and `featuredUntil` for the chosen days.

**AT-44 — Valid CSV import.**
Given the documented template with valid rows, when imported, then each row is created with mapped category, coordinates, price, status, image and event fields, and the result reports created/failed counts.

**AT-45 — Invalid CSV is row-isolated.**
Given a CSV with a bad type, missing name, lat/lng out of range, negative price, invalid URL, unknown category, duplicate slug and event without `starts_at`, when parsed, then each row shows field/code issues, no invalid row is published, and valid rows remain importable.

**AT-46 — Image upload pipeline.**
Given a JPEG/PNG/WebP under 12 MB, when uploaded, then the stored main image is WebP with max edge 1600 px and a 480 px thumbnail exists; a non-image or >12 MB file is rejected with a translated error.

**AT-47 — Moderation and candidates.**
Given an open report, when staff resolve/dismiss it, then status and audit timestamp update; given a pending candidate, approve creates/updates an item, reject does not, and no candidate is public before approval.

**AT-48 — Analytics, sources and flags.**
Given staff, when the analytics tab loads, then totals, top-liked, click counts and daily sessions render; sources shows event sources/leads and caption extraction; toggling `sponsored_enabled` or `analytics_enabled` persists and affects the deck/tracking.

### Workflow J — Ingestion and Edge Functions

**AT-49 — Google Places and OSM create pending candidates only.**
Given a valid admin/cron request, when `google-places` or `osm-overpass` runs, then an ingestion run is recorded, candidates are deduped by source ref/normalized name+distance, and every candidate is `pending`; no item is published.

**AT-50 — Event sources and caption extraction.**
Given an event URL or a pasted Instagram caption, when ingestion/extraction runs, then a candidate with title/date/venue/source URL is produced; low-confidence or incomplete data remains pending and is clearly marked for human review.

**AT-51 — Photo proxy blocks SSRF and leaks no key.**
Given `photo-proxy`, when called with a non-allowlisted host, private IP, non-HTTPS URL, redirect to a private host, non-image content or oversized body, then it rejects; Google photo requests work without exposing the API key; the browser bundle contains no service-role or Places key.

**AT-52 — Freshness archives expired events.**
Given an event ended beyond the grace period, when the freshness job runs, then it is archived, stale items are reported for re-verification, and the job is idempotent when re-run.

### Workflow K — Resilience, PWA, SEO and quality

**AT-53 — Loading, empty and error states.**
Given slow, empty and failing responses, when each surface loads, then shared skeletons/spinners, empty states and retryable error states render with translated text; retry performs a real refetch.

**AT-54 — Offline behavior.**
Given the app has been visited and the network is then disabled, when the user reloads or opens `/offline`, then the shell/offline page renders, cached photos/tiles may still display, and actions fail with a non-destructive message.

**AT-55 — PWA install and manifest.**
Given a supported browser, when install is available, then the manifest name, icons, theme, standalone display and start URL are correct; the install prompt is dismissible and remembered; no install UI appears when unsupported.

**AT-56 — SEO and legal.**
Given each public route, when inspected, then title, description, canonical, Open Graph/Twitter tags and `lang` are correct; `/admin` is `noindex`; privacy, terms and cookies pages are reachable and translated.

**AT-57 — Responsive images and performance.**
Given mobile and desktop, when cards/detail load, then the cover uses eager/high priority only on the top card, the rest lazy-load, images have dimensions/fallbacks, routes are code-split, and the entry chunk stays under the 500 kB warning threshold.

**AT-58 — Static quality gates.**
Given the repository, when the release commands run, then `typecheck`, `test`, `lint` (zero warnings), `format:check`, `build` and Playwright pass; there is no `any`, no unlocalized UI string, and `es.json`/`en.json` key sets match.

## 4. Test matrix

### 4.1 Roles and capabilities

| Capability                         | Anonymous | User | Editor      | Admin                              |
| ---------------------------------- | --------- | ---- | ----------- | ---------------------------------- |
| Swipe, filter, map, detail, report | Yes       | Yes  | Yes         | Yes                                |
| Local actions/filters persist      | Yes       | Yes  | Yes         | Yes                                |
| Actions/filters sync to account    | No        | Yes  | Yes         | Yes                                |
| Admin console read                 | No        | No   | Yes         | Yes                                |
| Item CRUD, CSV, images, moderation | No        | No   | Yes         | Yes                                |
| Candidate approval, sources        | No        | No   | Yes         | Yes                                |
| Feature flags, role assignment     | No        | No   | No (target) | Yes                                |
| Cross-user data access             | No        | No   | No          | No (except documented admin reads) |

Editor is a content role, not a super-admin. The current SQL `is_admin()` treats `admin` and `editor` as staff; least-privilege separation for flags/roles is a release risk to verify or explicitly accept.

### 4.2 Devices and browsers

| Class     | Minimum coverage                                                     | Focus                                                                 |
| --------- | -------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Mobile    | Pixel 7 (Android Chrome), iPhone 13/14 (Safari), 360×640 and 390×844 | Touch swipe, bottom nav, safe areas, sheets, map gestures, GPS prompt |
| Tablet    | 768×1024                                                             | Two-column saved, sheet width, map controls                           |
| Desktop   | 1280×800 and 1440×900, Chrome + Firefox + Safari                     | Keyboard, hover/focus, clustering, admin tables, drag                 |
| Network   | Fast 4G, slow 3G, offline                                            | Skeletons, retries, cached shell, image fallbacks                     |
| Providers | Google Maps configured and absent/broken                             | Primary and Leaflet fallback parity                                   |

### 4.3 Inputs

| Input class | Cases                                                                                                                                                                            |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Valid       | Real Cochabamba item, complete event, Spanish/English content, 5 reports, valid CSV, JPEG/PNG/WebP under 12 MB                                                                   |
| Invalid     | Missing name/description/type, lat > 90, lng > 180, negative price, `priceMin > priceMax`, bad URL, unknown category, duplicate slug, event without start, inverted custom dates |
| Empty       | No actions, no saved items, no results for filters, no candidates, no reports, empty caption, empty CSV                                                                          |
| Boundary    | 1000-char report note, 12 MB image, 1600 px resize, 100 map items, 40-card deck limit, 50 km radius, 0/400 BOB price                                                             |
| Hostile     | HTML/script in names/addresses, `=cmd` CSV cells, `javascript:` URLs, private-host image URLs, forged user ids, oversized payloads                                               |
| Offline     | Cached shell, failed mutations, queued/retained local actions, map tile failure                                                                                                  |

### 4.4 Failure conditions

| Condition                          | Expected behavior                                                         | Evidence                          |
| ---------------------------------- | ------------------------------------------------------------------------- | --------------------------------- |
| No GPS hardware/API                | App works without distance; radius disabled with explanation              | AT-21, device without geolocation |
| Location denied/timeout            | Non-blocking status; manual city/map still works; no repeated prompt loop | AT-21, Playwright permission deny |
| Expired event                      | Excluded from deck/map; detail hides calendar; freshness archives         | AT-28, AT-52                      |
| Network error                      | Retryable error state; optimistic action rolled back; no data loss        | AT-14, AT-53                      |
| Invalid CSV                        | Row-level issues; valid rows import; invalid rows never publish           | AT-45                             |
| Unauthorized admin                 | UI gate; API/RLS rejects; no admin data in network response               | AT-41, SEC-01–04                  |
| Map auth/load failure              | Automatic Leaflet fallback with same data/legend                          | AT-34                             |
| Supabase unavailable in cloud mode | Read surfaces error/retry; anonymous local actions remain intact          | AT-53, cloud outage drill         |

## 5. Adversarial, security and data-isolation tests

| ID     | Attack/scenario                                                                     | Expected result                                                         |
| ------ | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| SEC-01 | Anonymous opens `/admin` and calls admin RPCs directly                              | UI gate; `admin_analytics`, reports, candidates and admin writes reject |
| SEC-02 | Anonymous selects draft/archived items or known draft UUIDs                         | RLS returns no rows; public detail 404s                                 |
| SEC-03 | User A reads/updates/deletes User B’s `user_item_actions`                           | Denied by RLS; only self rows visible/writable                          |
| SEC-04 | Anonymous reads `user_item_actions`, reports, leads or analytics                    | Denied except documented insert-only policies                           |
| SEC-05 | Report insert with another user’s `user_id`                                         | Rejected by `reports_public_insert` check                               |
| SEC-06 | Analytics insert with spoofed `user_id` or unknown event name                       | Rejected by RLS/check constraint                                        |
| SEC-07 | User calls `reviewCandidate` or writes `ingestion_candidates`                       | Rejected; only staff                                                    |
| SEC-08 | Editor attempts to grant admin role or change feature flags                         | Denied under least-privilege target; otherwise documented and accepted  |
| SEC-09 | Non-staff uploads to `item-images` or oversized/wrong MIME                          | Storage policy/size/MIME reject                                         |
| SEC-10 | `photo-proxy` SSRF: localhost, `169.254.169.254`, `file:`, redirect to private host | Rejected before fetch or after redirect validation                      |
| SEC-11 | XSS via item name/address in Google/Leaflet popup                                   | Escaped; no script execution                                            |
| SEC-12 | CSV formula injection (`=HYPERLINK`, `+cmd`, `@`)                                   | Stored/displayed as text; no execution on export/open                   |
| SEC-13 | `javascript:` or `data:` URL in website/ticket/source                               | Rejected by URL validation; only http(s) rendered                       |
| SEC-14 | Open redirect via share/return URL                                                  | Share uses canonical site URL; no arbitrary redirect                    |
| SEC-15 | Report flood >5/hour from one session                                               | Rate-limited; new-session bypass documented as residual risk            |
| SEC-16 | Tampered localStorage JSON, forged action map, negative bombones                    | Schema fallback; no crash; invalid claims ignored                       |
| SEC-17 | Service-role/Places keys in client bundle or network                                | Absent; only anon key and proxied photos                                |
| SEC-18 | Analytics before consent or with PII                                                | No events sent until `accepted`; no email/phone in `meta`               |
| SEC-19 | IDOR via `getItemsByIds` with unpublished ids                                       | RLS filters; only published items returned to anon                      |
| SEC-20 | Malformed `exclude_ids`/filters to `get_deck`                                       | Typed RPC rejects or returns empty; no SQL injection                    |

Data-isolation rule: personal actions, profiles, reports and analytics are self/staff scoped; public catalogue is read-only and published-only; ingestion and leads are staff-read; anonymous insert-only endpoints are rate-limited and schema-validated. Any test that returns another user’s row is a Sev-1 release blocker.

## 6. Accessibility and visual regression checklist

**Accessibility (target WCAG 2.1 AA).**

- [ ] Every route passes axe-core with 0 critical/serious issues; Lighthouse accessibility ≥ 95.
- [ ] Full keyboard path: skip link/nav → deck buttons → detail → report → saved tabs → admin tabs; visible focus ring; no keyboard trap; Escape closes sheets/dialogs and returns focus.
- [ ] Icon-only buttons have accessible Spanish/English names; card has group semantics and position/total label; toasts are announced; errors use `role="alert"`; loading uses `role="status"`.
- [ ] Dialogs/sheets have titles and descriptions; report radio group has a legend; form errors are programmatically associated.
- [ ] Text contrast ≥ 4.5:1 and UI/graphics ≥ 3:1 in light and dark, including glass badges over photos and map popups.
- [ ] Touch targets ≥ 44×44 px; no hover-only action; drag has button/keyboard equivalents.
- [ ] `prefers-reduced-motion` disables rotation/scale transitions and auto-animation without removing functionality.
- [ ] 200% text zoom and 320 CSS px reflow without loss of content or horizontal scrolling (map may pan internally).
- [ ] Images have meaningful alt or are marked decorative; SafeImage fallback has an accessible label; map has a text result count/legend and keyboard-reachable markers.
- [ ] Language changes update `<html lang>` and localized content; no mixed-language strings in a screen.

**Visual regression.**

- [ ] Screenshot matrix: 360×640, 390×844, 768×1024, 1280×800, 1440×900 × light/dark × es/en.
- [ ] Routes: swipe (card, empty, loading, error), detail per type, saved tabs, map (Google and Leaflet, clusters, popups), missions, profile, admin six tabs, public item, legal, 404, offline.
- [ ] Marker colors/glow, legend order, cluster styling, user dot and popup layout match the design contract on both providers.
- [ ] No unexpected layout shift; images keep aspect ratio; sticky header/bottom nav respect safe areas; sheets do not overflow at 320 px.
- [ ] Playwright `toHaveScreenshot` baselines are reviewed, not auto-accepted; diffs are triaged as intentional design change or regression.

## 7. Definition of done and release gate

**Definition of done for every change.**

1. P0 acceptance criteria for the touched area pass in demo and cloud mode; P1 criteria pass or have an approved exception.
2. New pure logic has a colocated Vitest test; new P0 UI flow has a Playwright assertion; existing tests are not weakened.
3. `npm run typecheck`, `npm test`, `npm run lint`, `npm run format:check`, `npm run build` and `npx playwright test` pass locally and in CI.
4. No `any`, no hardcoded UI strings, no new storage key outside `storageKeys`, no direct table access outside the adapter.
5. Zod validates every external boundary; DB rows are mapped to camelCase domain objects.
6. `remote.ts`, SQL RPC/migration, `seed.sql`, demo seed and types are updated together when a contract changes.
7. Accessibility checklist passes for the touched screen; screenshots updated only after review.
8. Docs/README/env examples updated; no secrets, `.env.local`, `dist` or test artifacts committed.

**Release gate.**

| Gate          | Threshold                                                                                     | Evidence                           | Owner     |
| ------------- | --------------------------------------------------------------------------------------------- | ---------------------------------- | --------- |
| P0 functional | 100% pass, zero open Sev-1/Sev-2                                                              | Test run report linked to release  | QA        |
| P1 functional | ≥ 95% pass; exceptions approved                                                               | Exception log with owner/date      | Product   |
| Security/RLS  | SEC-01–20 pass; no cross-user leakage                                                         | RLS test output + manual pen notes | Security  |
| Data          | Demo and SQL seed parity; ≥60 Cochabamba items in demo; all images attributed                 | Seed diff + catalogue report       | Data      |
| Accessibility | 0 critical/serious axe; keyboard and screen-reader sign-off                                   | axe/Lighthouse + manual notes      | Design/QA |
| Performance   | LCP < 2.5 s, CLS < 0.1, INP < 200 ms on mid-tier mobile; entry chunk < 500 kB                 | Lighthouse/WebPageTest             | Eng       |
| PWA/offline   | Install, manifest, offline shell and cached assets verified                                   | Device recordings                  | QA        |
| Cloud         | Migrations apply cleanly; Edge Functions deployed; cron secrets set; freshness run idempotent | Staging deployment log             | Platform  |
| Rollback      | Previous build and migrations reversible; feature flags can disable sponsored/analytics       | Rollback drill                     | Platform  |

**No-ship conditions.** Any P0 failure; any cross-user data exposure; any admin action possible anonymously; published content created by ingestion without approval; service-role or Places key in the client; broken anonymous swipe/save; missing Spanish default; expired events visible; invalid CSV publishing rows; map with no fallback when Google fails; inaccessible primary flow; or a release with failing typecheck/tests/lint/build.

**Sign-off.** QA lead (functional/security), engineering lead (architecture/performance), product lead (scope/P1 exceptions), design lead (accessibility/visual), and platform lead (cloud/rollback). The release is approved only when all five sign the gate table and the evidence links are attached to the release ticket.

**Known risks and residual items.** (1) ~~Seed parity~~ — resolved: demo and SQL both publish 61 sourced items. (2) ~~Editor privilege~~ — resolved by `20261124000000_least_privilege.sql` and UI gating. (3) ~~Language sync~~ — resolved: profile language is applied once per signed-in session. (4) Report rate limiting is per session and can be bypassed with a new session; documented residual risk, with 5/hour enforced for both demo and SQL. (5) Seed content is fictional/illustrative; sources and `verifiedAt` are shown where available and it is never presented as verified real business data. (6) Full cross-device screenshot baselines remain a design sign-off artefact; automated route/theme AA and touch-target audits are in place.
