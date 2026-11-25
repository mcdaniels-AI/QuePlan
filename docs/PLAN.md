# QuePlan — Canonical build and release plan

This document consolidates the four research streams into one contract. Detailed evidence lives in `docs/research/`; this file is the single source of truth for scope, ownership and the release gate.

## 1. Research sources

| Document                              | Purpose                                                                                                                                                                                         |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/research/competitive.md`        | Tinder, Yango Food, PedidosYa, Bumble BFF, Airbnb Experiences, Google Maps lists, TodoTix: flows, ranking, filters, maps, monetization, analytics, integrations, praise/complaints, edge cases. |
| `docs/research/current-audit.md`      | Line-by-line audit of the current implementation: defects, security, isolation, a11y, performance, map, data quality, tests, deployment.                                                        |
| `docs/research/cochabamba-sources.md` | 15-source registry, 48 restaurants, 24 places, 26 events, 10 volunteer opportunities, OSM-verified coordinates, 15-item ship-first shortlist.                                                   |
| `docs/research/acceptance-plan.md`    | Canonical feature matrix (F-01…F-27), 60+ Given/When/Then acceptance tests, role/device/input/failure matrix, SEC-01…20, release gate.                                                          |

## 2. Product decisions

1. **Anonymous-first.** Swipe, save, map, filters, reports and missions work with no login. Spanish is the default; English is opt-in and persisted locally and in the profile.
2. **Two modes, one contract.** Demo mode (local seed + localStorage) and Supabase mode (PostGIS + RLS) both implement `QuePlanApi`. Demo mode is the public deployment; cloud mode is the production path once environment variables and migrations are applied.
3. **Real, sourced catalogue.** Demo seed is canonical for the demo (85 Cochabamba items). Items carry `sourceName`, `sourceUrl` and `verifiedAt`; placeholder phone numbers and URLs are stripped. Coordinates are used only when OSM-verified or documented by a first-party source.
4. **Map contract.** Google Maps is primary; Leaflet + Esri dark tiles are the automatic fallback. Marker contract: food red, free place green, paid place blue, event orange + glow, volunteering violet + glow. Mini-card → shared detail sheet, directions deep link.
5. **Ingestion never publishes.** Google Places, OSM, events and caption extraction create pending candidates only; approval creates a **draft** for human review.
6. **Explainability over gamification.** The swipe card shows why it appeared (distance, price, rating, event date). Undo stays free. `$bombones` rewards are local and login-free.
7. **Honest limitations.** No invented phone numbers, no paywalled data presented as verified, no ingestion auto-publish, no client-side service-role key.

## 3. Module ownership

| Owner             | Files                                                                                      | Contract                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Deck & ranking    | `src/features/swipe/*`, `src/features/filters/filtering.ts`                                | `rankDeck`, `applyFilters`, keyboard/gesture parity                         |
| Detail & actions  | `src/features/item-detail/*`, `src/lib/api/local.ts`, `src/lib/api/remote.ts`              | `QuePlanApi` actions, reports, missions                                     |
| Map               | `src/features/map/*`, `src/lib/google-maps.ts`, `src/lib/map-markers.ts`, `src/lib/map.ts` | `GoogleMapCanvas` / `LeafletMapCanvas` props, `MARKER_STYLES`, `useMapData` |
| Data              | `src/lib/demo/seed.ts`, `supabase/seed.sql`, `supabase/migrations/*`                       | camelCase Zod items ↔ snake_case DB rows                                    |
| Admin & ingestion | `src/features/admin/*`, `src/lib/api/candidates.ts`, `supabase/functions/*`                | candidate → **draft**, CSV validation, WebP pipeline                        |
| i18n & a11y       | `src/features/i18n/*`, `src/components/ui/*`                                               | all copy in es.json/en.json, AA semantics                                   |
| Build & release   | `vite.config.ts`, `e2e/*`, `scripts/*`, `docs/*`                                           | entry chunk < 500 kB, green gates, documented sources                       |

## 4. Build phases and current status

### Phase 1 — Research (complete)

All four research documents are written and consolidated here.

### Phase 2 — Build (complete)

Completed this cycle:

- Google Maps primary map with dark style, typed SVG markers, clustering and Leaflet fallback.
- Shared map explorer: search, type chips with counts, legend, result list, recentre and location.
- Marker unit tests, swipe explainability chip, English localization on cards/detail.
- 85 sourced Cochabamba items (restaurants, places, events, volunteer missions), placeholder contacts removed; all 85 generated into `supabase/seed.sql`.
- P0 cloud fixes: `is_volunteer` in the base migration, security-definer report rate-limit trigger.
- Candidate approval now creates a draft; city is preserved on remote saves.
- Profile language sync on login; mission claim state now refreshes immediately; entry chunk reduced from 532 kB to 311 kB via new manual chunks.
- README and architecture docs updated.

Completed in later cycles:

- SQL seed parity: 85 rows in `supabase/seed.sql` and in the remote database, generated from the demo catalogue.
- Editor/admin least privilege applied in `20261124000000_least_privilege.sql`; the admin UI now hides candidate approvals and feature flags from editors, and a demo editor login is available for verification.
- Applied to remote: RLS hardening, least privilege, remote sync, deck volunteering and the full 85-item seed. Remote matches demo mode (85 items, 2 volunteer missions).
- `get_deck` exposes `isVolunteer`/`bombonesReward` after remote re-application.
- SQL/TypeScript date presets aligned; Esri tiles cached in the service worker; admin form validates `priceMin <= priceMax` and ISO event dates.
- Vercel SPA rewrite added so `/map`, `/saved`, `/admin`, `/p/:slug` and other deep links return 200 instead of 404.
- Edge Function event-extraction helpers covered by unit tests.

Completed in verification cycles:

- Edge Function tests cover event extraction, URL/SSRF guards and candidate dedupe.
- Behavioural anon/user/editor/admin RLS isolation checks and the anonymous report rate-limit test execute in rolled-back transactions against the remote project.

Open build items:

- ~~Deploy updated Edge Functions (`photo-proxy`, `event-ingest`, shared guards) once external deployment is authorised.~~ Deployed on 2026-11-24; photo proxy returns an allowlisted WebP, blocks private hosts with 422, and all protected functions return 401 without auth.

- Map fix: the Google Maps info window now pins an explicit high `zIndex` (1000) so the marker card renders on top of the map instead of falling behind it (Google orders info windows by latitude by default, which can place Cochabamba cards behind the tile layer).

### Phase 3 — Verify (continuous)

Green gates at last run: `typecheck`, `lint`, `format:check`, 64 unit tests, `build`, `check:secrets`, 80 demo-mode Playwright passes (26 skipped), 74 cloud-mode passes (32 demo/Leaflet-only skips), remote RLS structural, behavioural and rate-limit checks. The remote database was synced to the 85-item catalogue. Cloud-mode reports/analytics written with the `e2e-cloud-` session prefix were deleted; table counts returned to baseline (85 published items, 0 reports, 272 analytics events, 0 actions).

Required before release:

- Executed evidence for AT-33…37: production browser check confirmed the dark Google map with 85 markers on 2026-11-25; Playwright verifies the Leaflet fallback, marker legend, keyboard marker activation, mini-card → shared detail, type chips/count sync, recentre and geolocation coordinates.
- Keyboard/gesture/undo/reset, detail CTAs, reports, CSV, candidate approval, missions, offline and `/?item=` deep links covered; cloud-mode E2E verifies the anonymous remote deck, local action storage, remote analytics and anonymous report insertion (rows cleaned up afterwards).
- axe AA audit executed for six routes in light and dark themes (serious/critical violations resolved).
- RLS isolation for anonymous/user/editor/admin covered by structural and transactional behavioural checks, plus the anonymous report rate-limit test; popup escaping, URL schemes, forged localStorage, negative bombones and server-key leakage have unit/bundle checks.
- Core Web Vitals budgets (LCP < 2.5 s, CLS < 0.1, INP < 200 ms) verified on swipe and map.
- 24 px WCAG 2.2 AA touch targets verified on six mobile routes; layout verified at 360/390/768/1280/1440 px in both themes and locales with a 320 px detail-sheet check; offline app-shell/deep-link navigation verified on both devices.
- Lighthouse budgets enforced by `npm run lighthouse`; last run scored performance 79, accessibility 100, best practices 100, SEO 100 (LCP 4.1 s, CLS 0, TBT 120 ms) on the throttled mobile preview.

## 5. Release gate

See `docs/research/acceptance-plan.md` §7. No-ship conditions: any P0 failure, cross-user data exposure, anonymous admin action, ingestion auto-publish, client-side service-role/Places key, broken anonymous swipe/save, missing Spanish default, expired events visible, invalid CSV publishing rows, map without fallback, inaccessible primary flow, or failing static gates.
