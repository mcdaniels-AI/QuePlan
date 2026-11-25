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
3. **Real, sourced catalogue.** Demo seed is canonical for the demo (61 Cochabamba items). Items carry `sourceName`, `sourceUrl` and `verifiedAt`; placeholder phone numbers and URLs are stripped. Coordinates are used only when OSM-verified or documented by a first-party source.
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

### Phase 2 — Build (in progress)

Completed this cycle:

- Google Maps primary map with dark style, typed SVG markers, clustering and Leaflet fallback.
- Shared map explorer: search, type chips with counts, legend, result list, recentre and location.
- Marker unit tests, swipe explainability chip, English localization on cards/detail.
- 61 sourced Cochabamba items (restaurants, places, events, volunteer missions), placeholder contacts removed; 13 of them also generated into `supabase/seed.sql`.
- P0 cloud fixes: `is_volunteer` in the base migration, security-definer report rate-limit trigger.
- Candidate approval now creates a draft; city is preserved on remote saves.
- Profile language sync on login; mission claim state now refreshes immediately; entry chunk reduced from 532 kB to 311 kB via new manual chunks.
- README and architecture docs updated.

Open build items:

- SQL seed parity: 25 SQL rows vs 61 demo items — generator (`scripts/generate-sql-additions.ts`) exists; full catalogue generation and applying it to the remote DB are open.
- Editor/admin least privilege applied in `20261124000000_least_privilege.sql`; automated RLS tests (SEC-01…20) still to be written.
- Applied to remote: RLS hardening, least privilege, remote sync, deck volunteering and 13 sourced seed items. Remote now has 25 items (1 volunteer).
- Add Edge Function unit tests (SSRF guards, event parsing, candidate dedupe).
- Fix weekend/next7/custom date-range divergence between SQL and TypeScript.
- Cache Esri tiles in the service worker; remove stale OSM cache entries.
- Validate `priceMin <= priceMax` and ISO event dates in the admin form.

### Phase 3 — Verify (continuous)

Green gates at last run: `typecheck`, `lint`, `format:check`, 40 unit tests, `build`, 16 Playwright runs (8 scenarios × 2 devices).

Required before release:

- Executed evidence for AT-33…37 (map providers, markers, popup→detail, fallback, location).
- Keyboard/gesture/undo/reset, detail CTAs, reports, CSV, candidate approval, missions, offline and cloud-mode E2E.
- axe/Lighthouse run for AA contrast, focus and 44 px targets.
- RLS isolation tests for anonymous/user/editor/admin.
- Performance check: LCP < 2.5 s, CLS < 0.1, INP < 200 ms on mid-tier mobile.

## 5. Release gate

See `docs/research/acceptance-plan.md` §7. No-ship conditions: any P0 failure, cross-user data exposure, anonymous admin action, ingestion auto-publish, client-side service-role/Places key, broken anonymous swipe/save, missing Spanish default, expired events visible, invalid CSV publishing rows, map without fallback, inaccessible primary flow, or failing static gates.
