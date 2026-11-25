# CLAUDE.md

Guidance for AI coding agents working in this repository. Read this before making changes.

## Project

QuePlan is a Spanish-first swipe discovery app for **food, places and events**, launched in Cochabamba, Bolivia, with multi-city/multi-country data from day one. React 18 + TypeScript + Vite + Tailwind + Radix + TanStack Query + Zod, with a Supabase/PostGIS backend.

The app must remain **fully usable anonymously**. There is no mandatory login and no login wall on the swipe screen.

## Commands

```bash
npm run dev          # Vite on :5173
npm run build        # tsc --noEmit + vite build
npm run typecheck    # strict TS
npm test             # Vitest (32 tests)
npm run lint         # ESLint, 0 warnings allowed
npm run format       # Prettier write
npm run format:check
npx playwright test  # 10 smoke tests, both mobile + desktop Chromium
```

Before finishing any task, run `npm run typecheck`, `npm test`, `npm run lint`, `npm run format:check`, and `npx playwright test` when UI behavior changed.

## Modes

One switch controls the backend (`src/lib/env.ts`):

```ts
env.isSupabaseConfigured; // both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY set
```

- **Demo mode (default):** `src/lib/demo/seed.ts` plus `localStorage` via `src/lib/api/local.ts`. Includes demo auth (user and admin) and a fully functional local admin panel.
- **Cloud mode:** `src/lib/api/remote.ts` against Supabase tables/RPCs, with RLS and real roles.

**Any new feature must work in both adapters** and implement the same `QuePlanApi` contract in `src/lib/api/types.ts`. Keep demo data and `supabase/seed.sql` in sync.

## Conventions

- **Strict TypeScript. No `any`.** Prefer `unknown` + Zod parsing at boundaries.
- **No hardcoded UI strings.** Add keys to both `src/features/i18n/locales/es.json` and `en.json`. Content strings are localized objects `{ es: string; en?: string }`.
- **Domain objects are camelCase + Zod** (`src/types/index.ts`). DB rows are snake_case and mapped/validated in `remote.ts`.
- **Zod schemas are the source of truth** for types, API payloads, CSV validation and Edge Function output.
- Tailwind utility classes; use the existing `cn()` helper. Components follow the hand-written shadcn/Radix style in `src/components/ui`.
- Use the existing state components (`LoadingState`, `EmptyState`, `ErrorState`) rather than inventing new patterns.
- All interactive elements need accessible names; preserve keyboard equivalents for gestures and `prefers-reduced-motion`.
- Path alias `@/` → `src/`.

## Architecture map

| Area              | Files                                                                                                                         |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Routing/providers | `src/App.tsx`, `src/main.tsx`                                                                                                 |
| Swipe/deck        | `src/features/swipe/*`, `src/features/swipe/use-deck.ts`                                                                      |
| Ranking           | `src/features/swipe/ranking.ts`                                                                                               |
| Filters           | `src/features/filters/filtering.ts`, `filters-sheet.tsx`, `src/hooks/use-filters.tsx`                                         |
| Detail sheet      | `src/features/item-detail/*`                                                                                                  |
| Saved             | `src/features/saved/saved-page.tsx`                                                                                           |
| Map               | `src/features/map/*`, `src/lib/google-maps.ts`, `src/lib/map-markers.ts`, `src/lib/map.ts` (Google primary, Leaflet fallback) |
| Auth/session      | `src/features/auth/*`, `src/lib/session.ts`                                                                                   |
| API               | `src/lib/api/{types,local,remote,hooks,item-builder,candidates}.ts`                                                           |
| Admin             | `src/features/admin/*` (six tabs)                                                                                             |
| CSV import        | `src/features/admin/csv.ts` (pure, unit-tested)                                                                               |
| i18n              | `src/features/i18n/*`                                                                                                         |
| Database          | `supabase/migrations/*.sql`, `supabase/seed.sql`                                                                              |
| Edge Functions    | `supabase/functions/*`                                                                                                        |

## Invariants

1. **Anonymous-first.** Local actions are keyed by a session id (`queplan.session.v1`). Sign-in merges local actions/filters into the account; don't discard them.
2. **Ingestion never publishes.** Google Places, OSM, event sources and caption extraction write only to `ingestion_candidates`. Approval is a human action in `/admin`.
3. **Deck exclusion is durable.** Liked/saved/skipped items are recorded and excluded from later decks. Profile reset clears the stack. Keep `get_deck` and the local adapter in agreement.
4. **Ranking is client-side after hard filters.** `get_deck` filters in SQL; `rankDeck` handles distance/rating/taste/sponsored placement. Sponsored max 1 per 8, and only when `sponsored_enabled` is true (default false).
5. **API key never reaches the browser.** Google Places photos are proxied through the `photo-proxy` Edge Function.
6. **Remote contracts are coupled.** `remote.ts` ↔ SQL RPCs (`get_deck`, `admin_analytics`, `admin_stale_items`, `admin_archive_past_events`) ↔ `seed.sql` ↔ demo seed. Change all affected sides together.
7. **Events expire.** Published events whose `ends_at`/`starts_at` has passed are filtered out of decks and archived by the freshness job. Seed dates are runtime-relative.
8. **Public items deep-link** as `/?item=<slug>`; do not break the query-param handling in `swipe-page.tsx`.
9. **Reports are rate-limited** (5 per session per hour in demo and SQL trigger).
10. **PWA/service worker** is generated by VitePWA; keep `navigateFallback` and runtime caching for Unsplash/OSM.

## Database notes

- Migrations run in filename order: `init` (schema/triggers) → `rls` (policies/storage/grants) → `rpc`.
- Cities/countries/categories use **stable text ids** (`city-cochabamba`, `cat-food-traditional`, `country-bo`); items/users use UUIDs. `items.slug` is globally unique.
- `items.lat/lng` are the client columns; a trigger syncs `location geography(Point,4326)`.
- `get_deck` is `security definer`, `volatile` (uses `random()`), returns `jsonb_strip_nulls` camelCase objects matching `itemSchema`. Declare it volatile or Postgres may cache results.
- Roles are in `user_roles`; `is_admin()` is `security definer` to avoid recursive RLS and treats `admin` + `editor` as staff.
- RLS: published items/children are public; personal actions are self-only; reports/leads accept anonymous inserts; analytics is insert-only for clients; ingestion tables are admin-only.
- Storage bucket `item-images` is public-read, admin-write, 10 MB, WebP/JPEG/PNG.

## Edge Function notes

- Deno runtime; typechecking for `supabase/functions` is intentionally excluded from the client `tsconfig`.
- Shared modules live in `_shared/`: `http.ts`, `supabase.ts`, `candidates.ts`, `events.ts`, `caption.ts`.
- Auth: admin/editor bearer JWT **or** `x-cron-secret` header (see `requireAdminOrCron`).
- Candidates are deduped by normalized-name similarity + distance before insert. Unique `(source, source_ref)` prevents repeat ingestion.
- External fetches need timeouts, size caps and URL validation. The photo proxy has an explicit host allowlist and SSRF guards — do not weaken them.
- Instagram cannot be scraped; use `extract-event` with pasted captions.

## Testing

- Unit tests colocate as `*.test.ts` near pure logic. Keep CSV import, filtering, ranking, calendar generation and caption extraction covered.
- Playwright config runs against a production build (`npm run build && npm run preview`) on Pixel 7 + Desktop Chrome.
- Smoke tests pre-seed `localStorage` (`consent`, `hint-seen`, `lang`) so overlays don't intercept clicks. If adding first-visit UI, update or account for this.
- Prefer role/label selectors over CSS; keep accessible names stable.

## Gotchas

- `npx playwright test` needs `npx playwright install chromium` once and port 4173 free.
- Vite env vars are compiled at build/dev start; restart after editing `.env.local`.
- `vite.config.ts` splits vendor, data, map, motion and i18n chunks; keep the entry chunk under the 500 kB warning threshold when adding large dependencies.
- Do not commit `.env.local`, `dist`, `test-results`, `dev-dist` (see `.gitignore`).
- Seed content is fictional; photos are Unsplash hotlinks with attribution fields. Do not present them as verified real businesses.
