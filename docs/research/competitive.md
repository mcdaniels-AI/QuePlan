# Competitive research: swipe discovery for food, places and events

**Scope:** Tinder (swipe mechanics + monetization reference), Yango Food and PedidosYa (local supply, trust and conversion), plus Bumble BFF, Airbnb Experiences, Google Maps lists, TodoTix and Cochabamba directories.
**Method:** public help centers, app store listings and reviews, investor filings, local press, third-party analyses. Prices and feature gates change constantly; anything not confirmed on a first-party page is marked **(unverified)**.
**Date of research:** November 2026. QuePlan context: anonymous-first, Cochabamba-first, demo + Supabase cloud modes.

---

## 1. Product overview and positioning

**Tinder** is the reference implementation of binary card discovery: 190+ countries, 40+ languages, 18+, iOS 16+/Android 10+, and a free tier that gives "the ability to match, chat, and connect" ([Tinder Overview](https://www.help.tinder.com/hc/en-us/articles/115004647686-Tinder-Overview)). Its positioning in 2026 is no longer "dating" but "connections" — the FAQ now bundles Double Date, Music Mode, Passport and Chemistry under that umbrella ([tinder.com/faq](https://tinder.com/faq)). Critically for QuePlan, Tinder is _inventory-poor_: the same finite pool of people, re-shown, with paid visibility as the escape valve. Food/place/event supply is effectively infinite and non-rival, which changes the economics of everything downstream.

**PedidosYa** (Delivery Hero) is the incumbent in Bolivia, operating since 2018 and naming six top markets — Santa Cruz, La Paz, Cochabamba, El Alto, Sucre, Tarija — across restaurants, supermarkets, pharmacies and shops ([pedidosya.com.bo/restaurantes](https://www.pedidosya.com.bo/restaurantes); [bento.travel](https://www.bento.travel/bolivia/food-delivery)). Its Bolivia catalogue claims "+800 restaurantes con delivery" ([pedidosya.com.bo/cadenas](https://www.pedidosya.com.bo/cadenas)). Scale signals: 50M+ Android downloads and 4.6★ from 2.29M Play reviews ([Google Play](https://play.google.com/store/apps/details?id=com.pedidosya)).

**Yango Food / Yango Comida** is the challenger, and the more instructive one for a LatAm-first product. It is a super-app (rides, food, package delivery, maps, Yango Pay) where food is a _tab_, not an app. Bolivia was Yango's first Latin American market (rides December 2022); Comida launched in Santa Cruz in June 2024, Cochabamba in 2025, and La Paz in September 2026 with 206 partner restaurants ([La Razón](https://larazon.bo/espacio-empresarial/2026/09/23/yango-comida-llega-a-la-paz-y-expande-su-servicio-de-delivery-en-bolivia); [RC Bolivia](https://rcbolivia.com/yango-bolivia-lanza-yango-plus-una-suscripcion-con-cashback-en-delivery-de-comida-y-viajes/)). Positioning: "order from the app you already use for rides", ~35 min average delivery, free delivery as the acquisition weapon.

**Adjacent references.** Bumble BFF spun out as a standalone US app in September 2025 — photo verification for _every_ member, interest tags, photo prompts, one-on-one matching plus Groups with chat/posts/video calls; it generated no revenue as of Dec 2025 ([Bumble 10-K](https://d18rn0p25nwr6d.cloudfront.net/CIK-0001830043/92d3a2c1-6385-4a52-be90-0bc93575312a.pdf), [BFF help](https://support.bumblebff.com/hc/en-us/articles/30291300715421-Making-friends-on-BFF)). Airbnb Experiences relaunched May 2025 in 650 cities with 19 categories plus "Originals" ([Airbnb Newsroom](https://news.airbnb.com/product-releases/airbnb-2025-summer-release)). Google Maps "Saved lists" is the de-facto consumer behaviour QuePlan must beat: private/shared lists, view link vs editor invite, notes up to 4,000 characters, 3,000-place cap per list, "Nearby saved" within ~25 km ([Google Maps Help](https://support.google.com/maps/answer/7280933)). TodoTix is the Bolivian ticketing rail (concerts, FEXCO) with per-sector pricing tiers and a visible service fee ([todotix.com](https://www.todotix.com/ticket/1698-airbag-cbba)).

---

## 2. Core user flows

**Tinder.** Onboarding is deliberately thin: location + gender, then age/distance/gender preferences ([Powering Tinder](https://www.help.tinder.com/hc/en-us/articles/7606685697037-Powering-Tinder-The-Method-Behind-Our-Matching)). New users in many markets now hit **Face Check**, a video selfie that confirms liveness and photo match ([Tinder fact file](https://datingfile.com/reviews/tinder)). Loop: card → swipe/tap → match modal → chat. 2025–26 additions target lower-pressure entry: **Double Date**, **Modes**, **Group Hangouts**, and a free-text "Your Type Lately" preference; returning users get **Prefilled Basics** instead of a blank profile ([Match Group Q2 2026 remarks](https://www.sec.gov/Archives/edgar/data/891103/000089110326000128/mtch8-k20260804ex992.htm)).

**PedidosYa.** Address first, catalogue second — the address is the product's filter. Documented flow: "Ingresas tu dirección → ves los restaurantes de tu zona → eliges productos → añades al pedido → eliges método de pago → sigues el trayecto en vivo" ([Google Play listing](https://play.google.com/store/apps/details?id=com.pedidosya)). Retention hooks: "Repite tus pedidos fácilmente", favourites, scheduled delivery, daily promotions, and order-status push at confirmation/preparation/dispatch.

**Yango Food.** Address entry → nearest store/restaurant resolution → menu → checkout → live courier map. The app description is unusually explicit about the mechanics: "Enter your address, and the app will find the nearest restaurant or store so your meal can arrive as quickly as possible", plus a promotions section recompiled daily and filters by dish/cuisine ([Google Play](https://play.google.com/store/apps/details?id=com.yango.eats)).

**Airbnb Experiences.** Discovery → experience page (host bio, photos, itinerary, "who's going") → date/time slot → checkout. Cancellation is 1 day by default (some 72h); host cancellation triggers automatic full refund ([Airbnb help](https://www.airbnb.com/help/article/2972)). Winter 2025 added "Who's going" guest previews and Reserve Now, Pay Later ([Airbnb Winter Release](https://news.airbnb.com/airbnb-2025-winter-release/)).

**TodoTix.** Event page → sector map → quantity → cart with fee breakdown → QR ticket stored offline ("tus entradas ahora disponibles SIN internet") → gate scan ([Play listing](https://play.google.com/store/apps/details?hl=es_GT&id=app.tickets.todotix)). The offline-QR detail matters: venue connectivity in Bolivia is unreliable.

**QuePlan takeaway:** every one of these products is _address- or identity-gated before value is delivered_. QuePlan's anonymous-first stance is a genuine structural advantage — but only if the deck renders before any location permission prompt.

---

## 3. Swipe and gesture interaction design

**Gestures (Tinder).** Left = Nope, right = Like, up = Super Like; the up-gesture was created because a tap target felt wrong ("eliminate the need for a tap target"), and it was A/B tested in Australia before US launch ([VentureBeat](https://venturebeat.com/technology/why-swipe-right-wasnt-in-the-first-version-of-tinder)). Card affordances: tap for next photo, long-press for the previous one, scroll for bio (behaviour widely documented; **unverified** as of 2026 builds).

**Buttons.** Tinder keeps a redundant button row (rewind, nope, super like, like, boost) precisely so the gesture is never the only path. That redundancy is the accessibility answer, not a design compromise.

**Keyboard (Tinder Web).** The documented scheme is ←/→ for nope/like, ↑ to expand the profile, space to advance photos, Enter for Super Like, with a persistent grey legend at the bottom of the card rather than a one-time modal ([Medium teardown, 2017](https://medium.com/@melodyling/tinders-migration-from-mobile-to-web-88593b39fa9c)). Treat key assignments as _historical_ — the pattern (arrows + space + enter, always-visible legend) is the durable lesson.

**Undo.** Tinder's **Rewind** is a single-step undo, only the immediately previous Like/Nope/Super Like, subscriber-only, "yellow arrow icon on the main screen" ([Tinder Help](https://www.help.tinder.com/hc/en-us/articles/115004493323-Rewind)). It cannot scroll history — swipe three more and the earlier card is gone. This is a monetized _regret window_, and it is the single most-complained-about gate after "who liked you".

**Limits.** Free Tinder has an unpublished daily like cap and ads; running out is the primary paywall trigger ([Smooch](https://www.smooch.com/free-dating/is-tinder-free/)). Delivery apps invert this: no discovery limit at all, monetization sits at checkout (fees, minimums, Plus).

**Haptics and animation.** No first-party spec exists. Third-party teardowns describe directional card fling with rotation, a red/green "stamp" overlay revealed mid-drag, and spring-back below a threshold ([NativeScript teardown](https://blog.nativescript.org/tinder-style-cards-with-nativescript---love-at-first-swipe)). Tinder's accessibility statement confirms animations respect OS-level "reduce motion" settings ([Accessibility Statement](https://tinder.com/accessibility/intl/en/)). QuePlan already has `prefers-reduced-motion` handling — the competitive bar is _haptic confirmation on commit_ plus a visible stamp so the decision is legible before the card leaves.

**Empty states.** Tinder's out-of-likes state is a paywall with a countdown; the "no more people nearby" state pushes distance/preference changes. PedidosYa/Yango's equivalent is "no restaurants deliver to this address" — a dead end with no recovery path, which is exactly the failure reviewers complain about (see §13).

---

## 4. Ranking and recommendation logic

**Tinder (documented).** Tinder retired Elo in 2019 and now states four inputs: **recency/activity** ("we prioritize potential matches who are active, and active at the same time"), **proximity**, **stated interests**, and **anonymized photo-similarity cues** ("we'll suggest profiles with similar photos to ones members have Liked before"), plus **Likes/Nopes** as reinforcement ([Powering Tinder](https://www.help.tinder.com/hc/en-us/articles/7606685697037-Powering-Tinder-The-Method-Behind-Our-Matching)). Mechanically it is a multi-stage retrieval: Elasticsearch filters by geo-index and preferences down to ~1,000 candidates, then ML scores them; a typical user has already actioned ~10,000 profiles, heavy users ~70,000 ([Elastic customer story](https://www.elastic.co/customers/tinder)). Note the _reciprocal_ property — your visibility depends on where you land in someone else's queue — which does not exist for restaurants.

**PedidosYa (not published).** Partner-side analyses converge on three blocks: operational signals (prep time, cancellation rate, availability, rating, photo/menu completeness), commercial signals (partnership tier, boost, Plus participation, promotions), and consumer/context signals (order history, zone, time of day, day of week, historical basket) ([GDA analysis, Apr 2026](https://blog.growthdeliveryapp.com/es/blog/algoritmo-pedidosya)). The stated objective is _probability of a completed order with a good experience_, personalized per user and per moment — "two phones on the same block can see a different order". Treat as informed inference, not fact.

**Yango.** Publicly claims "tailored restaurant recommendations" and an improved address flow, nothing about weights ([Business Insider Africa interview](https://africa.businessinsider.com/local/markets/yango-deli-a-quest-to-transform-the-restaurant-business-in-africa/znzs2sh)).

**Implication for QuePlan.** The repo's architecture — SQL hard filters in `get_deck`, client-side `rankDeck` for distance/rating/taste/sponsored — mirrors the right split. Two competitive lessons: (a) **recency is the strongest documented signal** in the swipe world, so events must decay fast and closed venues must be filtered before ranking, not after; (b) **exploration needs an explicit budget**. None of these products document an epsilon-explore share, and all of them show filter-bubble symptoms. A visible "1 in 8 is a wildcard" rule is cheap, honest and demo-able.

---

## 5. Filters and question types

| Dimension        | Tinder                                    | PedidosYa                                                       | Yango                           | Airbnb Exp.              | TodoTix                   |
| ---------------- | ----------------------------------------- | --------------------------------------------------------------- | ------------------------------- | ------------------------ | ------------------------- |
| Category/cuisine | Interests, "Your Type Lately" free text   | Vertical + cuisine (pollo, hamburguesas, pizzas, sushi…)        | Dish/cuisine filters            | 19 categories            | Category                  |
| Price            | —                                         | Sort by delivery cost; promo/discount filter                    | Promotions section              | Price band               | Sector tiers (Bs 250–700) |
| Distance         | km radius slider; Passport to change city | Address/zone defines catalogue                                  | Address defines catalogue       | City/neighbourhood + map | City                      |
| Dietary          | —                                         | — (menu-level only)                                             | —                               | —                        | —                         |
| Date/time        | —                                         | Scheduled delivery                                              | —                               | Date + time slot         | Date/function             |
| Party size       | —                                         | —                                                               | —                               | Spots available          | Ticket quantity           |
| Other            | Age, gender, orientation, verified-only   | Free delivery, online payment, own-delivery vs platform, pickup | Free delivery, supermarkets tab | "Who's going"            | Sold-out states           |

Sources: [Tinder tiers](https://tinder.com/feature/subscription-tiers), [PedidosYa Play listing](https://play.google.com/store/apps/details?id=com.pedidosya), [iProfesional filter description](https://www.iprofesional.com/actualidad/320808-las-mejores-apps-de-delivery-de-comida-para-la-cuarentena), [Yango Play listing](https://play.google.com/store/apps/details?id=com.yango.eats), [Airbnb](https://news.airbnb.com/product-releases/airbnb-2025-summer-release), [TodoTix](https://www.todotix.com/ticket/1698-airbag-cbba).

**Gaps nobody covers:** dietary restriction as a _hard_ filter (vegetarian/vegan is "very limited" in Cochabamba per [Tripbase](https://www.tripbase.com/destinations/cochabamba-bolivia/food)), party size for venues, "open right now" as a first-class filter rather than a sort, and budget-in-bolivianos for a group. These are QuePlan openings, not nice-to-haves.

---

## 6. Map and location discovery

- **PedidosYa** uses a delivery-radius model, not a browse-the-map model. The address pin _is_ the filter, and the company warns zones change with driving time, rain and traffic ([bento.travel](https://www.bento.travel/bolivia/food-delivery)). Markers exist only for courier tracking, not discovery.
- **Yango** same pattern: address-first, then courier marker on a live map with ETA.
- **Google Maps** is the real competitor here: saved-list pins with per-list visibility toggles, "Nearby saved" (~25 km), notes, and collaborator invites ([Help](https://support.google.com/maps/answer/7280933)). Its weakness is decision support — a list of 40 pins is not a decision.
- **Airbnb Experiences** improved search and maps in the Winter 2025 release to surface "hidden gems" ([Newsroom](https://news.airbnb.com/airbnb-2025-winter-release/)).
- **TodoTix/FEXCO** ships an interactive venue map plus "cómo llegar" ([FEXCO app listing](https://apps.apple.com/bo/app/fexco-2026/id6480575026)).

**Semantics worth copying:** cluster by _neighbourhood_, not by grid (Cochabamba's meaningful units are Centro/El Prado, Recoleta, Cala Cala, La Cancha/mercados, Queru Queru). Marker colour should encode one thing only — open now / closing soon / event tonight. Directions must deep-link to the platform the user actually has (`geo:` on Android, `maps:` on iOS, with a web fallback). "Real-time availability" is only honest for events with ticket inventory; for restaurants, show "kitchen open until 22:30" instead of fake table availability.

---

## 7. Profiles, social and trust

**Verification.** Tinder's Face Check is a stored face map, deletable only by closing the account except in EEA/Switzerland; Match claims a >60% reduction in bad-actor exposure (company figure) ([Tinder fact file](https://datingfile.com/reviews/tinder)). Bumble requires photo verification for all BFF members and retains scans up to three years ([Bumble BFF privacy](https://bumble.com/bff/privacy)). Airbnb highlights 200M+ identity-verified users ([Newsroom](https://news.airbnb.com/product-releases/airbnb-2025-summer-release)) and vets experience hosts on expertise, online presence, education and licences ([TechCrunch](https://techcrunch.com/2025/05/13/airbnb-lauches-services-and-experinces-as-it-thinks-about-connecting-travelers)).

**Reviews.** PedidosYa restricts reviews to users who "deberán haber tenido una experiencia con el Oferente", bans discriminatory/obscene content, and takes perpetual ownership of published comments ([PedidosYa comment policy](https://www.pedidosya.cl/about/comments)). That purchase-gating is the honest minimum; it does not stop review-bombing or merchant-supplied reviews, which reviewers allege indirectly by complaining that ratings don't match reality.

**Reporting and moderation.** Tinder routes unmatch/report through a "Safety Toolkit" reachable from profile or chat ([FAQ](https://tinder.com/faq)). QuePlan already rate-limits reports (5/session/hour) — a stronger baseline than most.

**QuePlan opportunity:** for places and events, trust is _provenance_, not identity. "Verified by QuePlan editor on 2026-11-12", "photo taken by us", "price confirmed this week" beats a blue tick. That also aligns with the repo invariant that ingestion never publishes.

---

## 8. Notifications and re-engagement

- **Tinder:** match, message, "you missed a match", like-digest teasers (deliberately opaque to drive Gold), activity surges. The industry playbook — immediate match push, message push with preview, expiry warning, "5 new people near you" — is documented in vendor guidance ([GetStream](https://getstream.io/blog/dating-app-features/)).
- **PedidosYa:** transactional and dense — confirmation, preparation, dispatch, courier proximity ([Play listing](https://play.google.com/store/apps/details?id=com.pedidosya)). Plus marketing pushes for daily promotions.
- **TodoTix:** "notificaciones de eventos y actualizaciones", plus purchase notifications and a "Para ti" feed ([Play listing](https://play.google.com/store/apps/details?hl=es_GT&id=app.tickets.todotix)).
- **Airbnb:** trip-scoped — itinerary, check-in, experience reminders.

**What works for QuePlan:** event-time triggers are the highest-signal notifications available and none of these competitors own them in Cochabamba. "Your saved place closes in 40 min", "the concert you swiped right on is tonight, 8 tickets left", "it's 12:30 — 6 almuerzo spots under Bs 25 within 10 min". Cap at 2/week outside transactional, and never notify to announce a paywall.

---

## 9. Monetization and pricing

**Tinder.** Three tiers, nested: Plus (unlimited likes, unlimited rewinds, Passport, Incognito, ad-free), Gold (+ see who likes you, weekly Super Likes, 1 Boost/month), Platinum (+ prioritized likes) ([tiers page](https://tinder.com/feature/subscription-tiers)). Prices are personalized by region, age, tenure and bundle; US App Store reference points: Plus $9.99, Gold $13.99–$24.99, 1 Boost $3.99–$7.99 ([datingfile](https://datingfile.com/reviews/tinder)). Boost = 30 minutes near the top of the stack, marketed as "up to 10x more profile views" ([FAQ](https://tinder.com/faq)). Tinder has settled age-pricing litigation ($60.5M, California).

**PedidosYa Plus.** Bs 35/month in Bolivia, free delivery at participating merchants flagged "P+" ([Urgente.bo](https://www.urgente.bo/noticia/pedidosya-market-inaugura-en-la-paz-el-supermercado-digital-mas-grande-de-bolivia)). The benefit covers _delivery cost only_ — not the service fee, not the tip ([Plus T&C](https://www.pedidosya.com.ar/about/tyc_plus)). Delivery fees in La Paz run Bs 4–9 by zone; Market subscribers get 10% off Mon/Tue capped at Bs 50 ([Jornada](https://jornada.com.bo/pedidosya-market-el-supermercado-digital-que-lleva-mas-de-5-000-productos-hasta-la-puerta-de-los-bolivianos)). Regional Plus pricing sits at roughly "5 or 6 deliveries" per month; retention reportedly >80% ([Infonegocios](https://infonegocios.biz/y-ademas/pedidosya-plus-llega-a-uruguay)).

**Yango Plus.** Bs 20/month after a 30-day free trial: free delivery on food orders over Bs 20 at selected restaurants, 5% cashback on food, 5–7% cashback on rides; card payments only, Santa Cruz first ([RC Bolivia](https://rcbolivia.com/yango-bolivia-lanza-yango-plus-una-suscripcion-con-cashback-en-delivery-de-comida-y-viajes/)). Yango undercuts PedidosYa Plus by ~43%.

**Marketplace commissions.** Airbnb takes 20% on experiences and 15% on services, with one price shown to guests ([TechCrunch](https://techcrunch.com/2025/05/13/airbnb-lauches-services-and-experinces-as-it-thinks-about-connecting-travelers)). PedidosYa restaurant commission rates are not public; tiered partnership (basic/premium/top) is reported by partners **(unverified)** ([GDA](https://blog.growthdeliveryapp.com/es/blog/algoritmo-pedidosya)).

**Ticket fees.** TodoTix's service fee is visible per line item and runs ~4.7% (Bs 350 → Bs 16.49) plus tiered early-bird pricing ([AIRBAG listing](https://www.todotix.com/ticket/1698-airbag-cbba)).

**QuePlan guidance:** the competitive floor for a subscription is **Bs 20–35/month**. Since QuePlan has no delivery cost to absorb, a subscription must sell _access and certainty_ (early event tickets, table-hold requests, offline city packs), not "unlimited swipes". Sponsored placement — already capped at 1 per 8 and off by default — is the safer hackathon story.

---

## 10. Analytics and experimentation

- **Match Group** publishes a north-star proxy: **Sparks** = users in six-way conversations per week, and **Sparks Coverage** = share of active users experiencing a Spark. Tinder's DAU returned to YoY growth in September 2026 after three and a half years, credited to recommendation work, Double Date/Modes and trust & safety ([Q3 2026 release](https://ir.mtch.com/investor-relations/news-events/news-events/news-details/2026/Match-Group-Announces-Third-Quarter-Results)). Note the discipline: they optimized a _conversation_ metric, not swipes.
- **Tinder's A/B history** is public in fragments: Super Like tested in Australia (3x match rate claim), "Your Type Lately" in select markets, text-based Search in Canada reaching ~10% of exposed users with tens of thousands of searches ([MTCH 8-K, Aug 2026](https://www.sec.gov/Archives/edgar/data/891103/000089110326000128/mtch8-k20260804ex992.htm)).
- **Delivery apps** optimize impression→order conversion, cancellation rate, and repeat-order rate; partner guidance explicitly frames ranking as "probability of completed order" ([GDA](https://blog.growthdeliveryapp.com/es/blog/algoritmo-pedidosya)).

**QuePlan funnel to instrument:** deck impression → detail open → save/like → share/outbound click (maps/tickets) → return within 7 days. Suggested north star: **"decisions per session that end in an outbound action"** (directions, reservation link, ticket link, share) — a decision metric, not a dwell metric. Guardrail: skip rate on already-saved items must be ~0 (deck exclusion invariant).

---

## 11. Integrations

| Layer    | Incumbents                                                                                                                                                                                                                                                                      | Notes for QuePlan                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Maps     | Google Maps (lists, offline), Yango Maps, OSM                                                                                                                                                                                                                                   | QuePlan already caches OSM/Unsplash in the service worker; keep OSM as the no-key default |
| Payments | Cards, cash, QR wallets (PedidosYa); USD₮ via Peso (Yango, 40% off first order up to Bs 40) ([Economy](https://www.economy.com.bo/articulo/business/yango-bolivia-convierte-primera-plataforma-servicios-urbanos-pais-incorporar-pagos-usd%E2%82%AE/20260909100804023939.html)) | Cash remains essential; any checkout demo should show "pago en efectivo"                  |
| Delivery | PedidosYa fleet, Yango couriers, merchant own delivery ("Envío del Local")                                                                                                                                                                                                      | QuePlan should deep-link, never fulfil                                                    |
| Tickets  | TodoTix QR + offline tickets, FEXCO venue maps                                                                                                                                                                                                                                  | Deep-link with `?item=` slug → outbound ticket URL                                        |
| Calendar | Airbnb itinerary, Bumble "Plans" (coffee / bite / outdoors / live music / games night) ([Bumble](https://bumble.com/the-buzz/bumble-for-friends))                                                                                                                               | ICS export + "add to calendar" is a cheap differentiator                                  |
| Social   | Airbnb group chat for experiences, Bumble Groups                                                                                                                                                                                                                                | Share-a-deck via WhatsApp is the Bolivian distribution channel                            |
| Auth     | Tinder Face Check, Bumble photo verification, Airbnb ID verification                                                                                                                                                                                                            | QuePlan: optional Google/Apple + anonymous session id, never gated                        |

---

## 12. Accessibility and localization

- **Tinder** publishes a WCAG 2.2 AA target, keyboard operability, screen-reader support, text scaling, double-tap zoom as an alternative to pinch, and OS-level animation suppression ([Accessibility Statement](https://tinder.com/accessibility/intl/en/)). This is the most complete statement among the three.
- **PedidosYa / Yango**: no public accessibility statement found **(unverified)**. App Store metadata lists Spanish + English only for PedidosYa, and iOS 17+ minimum ([App Store](https://apps.apple.com/us/app/pedidosya-food-delivery/id490099807)).
- **Localization**: Tinder ships 40+ languages; PedidosYa localizes currency, city and catalogue per country but keeps one Spanish voice across LatAm; Yango runs per-market country managers with local collections ("in-app collections featuring local chefs… meals under $5 with no delivery fee", [Yango blog](https://yango.com/career/blog/yango-food-in-cote-d-ivoire-the-triangle-of-success)).
- **Bolivia-specific**: Quechua/Aymara place names, "Bs" formatting with comma decimals, 12-hour colloquial times ("a las 8 de la noche"), and the fact that many users operate on low-end Android with limited data. QuePlan's es/en JSON split is fine, but **Spanish must be the source of truth** and copy should be written in Bolivian Spanish, not translated from English.

---

## 12b. Edge cases and failure modes

| Failure                | How incumbents behave                                               | Observed complaint                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| No location permission | PedidosYa blocks the catalogue until an address is set              | "app often appears like there is no restaurant selling" ([Play review](https://play.google.com/store/apps/details?id=com.pedidosya))                         |
| Address/GPS wrong      | Yango pins land elsewhere                                           | "tu déplaces vers ta localisation sur la carte mais ça enregistre ailleurs" ([Play, FR](https://play.google.com/store/apps/details?id=com.yango.eats&hl=fr)) |
| No couriers in zone    | Yango cancels the order without a reason                            | "my order was canceled twice… the reason for cancellation was not even stated" ([Play](https://play.google.com/store/apps/details?id=com.yango.eats))        |
| Missing/incorrect item | Coupon offered instead of refund                                    | "me dieron de forma automática un cupón, y yo quería… la devolución" ([Play, ES](https://play.google.com/store/apps/details?gl=US&hl=es&id=com.pedidosya))   |
| Payment failure        | Card declines on foreign cards; QR paid but order cancelled         | "Payment taken, order cancelled, no customer support" ([App Store](https://apps.apple.com/au/app/pedidosya-food-delivery/id490099807?see-all=reviews))       |
| Fake profiles / bots   | Survive verification                                                | Trustpilot summary: "flooded with fake profiles, bots" ([Trustpilot](https://www.trustpilot.com/review/tinder.com))                                          |
| Expired event          | Airbnb refunds on host cancellation; TodoTix marks AGOTADO per tier | —                                                                                                                                                            |
| Empty deck             | Tinder paywalls; delivery apps dead-end                             | —                                                                                                                                                            |

**QuePlan requirements that fall out of this:** a demo-mode deck that never depends on geolocation; a "sin ubicación → usa el centro de Cochabamba" fallback; expired events filtered in SQL _and_ archived; duplicate places merged by normalized name + distance (already in the ingestion design); an explicit "reportar" path with the existing rate limit; and never converting a failed payment into a coupon without a stated alternative.

---

## 13. What users praise and complain about

**Tinder — praise.** Simple, fast, "easy to get matches", works on the free tier for many; the swipe itself remains the most legible decision gesture in consumer software ([Trustpilot summary](https://www.trustpilot.com/review/tinder.com)).

**Tinder — complaints.** Trustpilot sits at **1.1/5 across ~5,150 reviews, 89% one-star**. Recurring clusters, with quotes:

- _Likes held hostage:_ "the free version is basically useless — you get teased with likes you can't see, and the second you pay, those likes suddenly turn into dead accounts" (Reza, US, Jan 2026).
- _Paywall-then-nothing:_ "I pay for tinder gold 1 week… I discover that the likes are people I disliked" (steve neasry, Feb 2026).
- _Bans without appeal:_ "banned on the first day of using Plus account for sending someone a message that contained the word 'money'" (Wyatt TR, Jan 2026).
- _Bots:_ "flooded with fake profiles, scammers, and Instagram promos".
- Independent review of 1-star text puts "likes locked behind payment" at ~25% of complaints ([Unstar](https://unstar.app/blog/is-tinder-worth-it-legit-dating-app-reviews-2026)).

**PedidosYa — praise.** Broad catalogue, real-time tracking, daily promos, cash + card + wallet, and a genuinely useful supermarket vertical (fruit/veg +98% growth in 2026) ([Jornada](https://jornada.com.bo/pedidosya-market-el-supermercado-digital-que-lleva-mas-de-5-000-productos-hasta-la-puerta-de-los-bolivianos)).

**PedidosYa — complaints.** 4.6★ overall but a consistent 1-star undercurrent:

- _Refund friction:_ "casi 3 horas sin recibirlo… falta de compromiso y de soluciones reales" (Diego Perez, Sept 2026).
- _Plus doesn't cover fees:_ "el envío te lo cobran aunque eres plus… la tarifa de servicio no debe existir" (Aug 2026).
- _Pricing opacity:_ "inflan los precios, para hacer supuestos descuentos. Incluso pago el plus y no sirve de absolutamente nada" (Yanett Molina, Sept 2026, 191 helpful votes).
- _Support dead-ends:_ "para anular el pago te piden la 1era orina de la mañana" (Claudia Scoccia, Sept 2026, 101 helpful).
- _Wrong order, no recourse:_ "casi todos los pedidos están mal o falta un ítem y es difícil conseguir un reembolso" (Sebastien P., Sept 2026).

**Yango Food — praise.** Super-app convenience, ~35 min average, aggressive free-delivery promos, USD₮ payments for the unbanked/crypto-curious.

**Yango Food — complaints.** Play rating 3.7–3.8 with 3.8K reviews:

- _Silent cancellations:_ Noria A (206 helpful): "my order was canceled twice… the reason for cancellation was not even stated".
- _Wrong/cold food:_ "what they advertise and what is delivered is always different… the food arrives cold and pizzas mushed up" (Fadilah M Ng'andu, 175 helpful).
- _App instability and GPS drift:_ "l'application… le GPS on en parle même pas… j'ai l'impression que les frais des services sont aléatoires".
- _Menu underspecification:_ "les repas proposés manquent de précision (contenu réel de la sauce par exemple)".

**Airbnb Experiences — complaints.** Trustpilot 1.2/5 (18.7K reviews, 85% one-star), dominated by support and refund failures rather than the experiences themselves: "support told us to leave and book a hotel but couldn't confirm a refund… leaving us on the street with our luggage" (Maria Aresti, Oct 2026).

**Cross-cutting pattern.** Every one of these products fails at the _moment of commitment_, not at discovery. Discovery is solved; recovery is not. QuePlan's differentiation should live in the post-decision moment.

---

## 14. Prioritized opportunities for QuePlan

Ordered by demo impact × effort, with the repo's invariants in mind.

**P0 — Demo-critical (build/verify this week)**

1. **Swipe parity, then one better.** Keep left/right/up + button row + `←/→/↑/Enter` keyboard + single-step undo _free_ (Tinder charges for it; that is a gift). Add a visible "why this card" chip — "a 6 min · abierto hasta 22:30 · Bs 25" — because no incumbent explains its own ranking.
2. **Deck that works with zero permissions.** Demo mode already seeds localStorage; make the first screen render a full deck with a fake "Centro, Cochabamba" location and a one-tap "usar mi ubicación". This is the single biggest structural advantage over PedidosYa/Yango.
3. **Expired-event handling as a visible feature.** A "ya pasó" state with "avisarme la próxima" instead of silent disappearance. Directly exploits invariant 7 and beats TodoTix, which only marks tiers AGOTADO.
4. **Outbound decision, not dead end.** Every card ends in one of: directions (deep link), ticket link (`?item=<slug>`), WhatsApp share, or "guardar para después". Instrument it as the north star.

**P1 — Trust and differentiation** 5. **Provenance badges over identity verification.** "Verificado por QuePlan · 12 nov", "precio confirmado", "foto propia". Cheap, honest, and consistent with "ingestion never publishes". 6. **Explainable sponsored slot.** Keep 1-per-8 and `sponsored_enabled=false` by default; in the demo, show the toggle and a label ("promocionado") so the ethics story is visible rather than claimed. 7. **Report/flag with the existing 5-per-hour limit surfaced in UI** ("te quedan 3 reportes esta hora") — turns an internal guardrail into a trust signal.

**P2 — Retention and local depth** 8. **Time-aware deck.** "Ahora" / "Almuerzo" / "Esta noche" / "Este finde" as the primary filter, mapped to open-hours and event `starts_at`. No competitor does this well; it is the most Cochabamba-native idea available. 9. **Group mode without accounts.** Share a deck link; friends vote with 👍/👎 on the same cards; the host sees a tally. Bumble's Groups and Google Maps' collaborator lists require accounts — QuePlan does not have to. 10. **Price honesty layer.** Bs ranges with "precio típico" and "última verificación", because "inflan los precios" is the loudest delivery complaint in the region. 11. **Offline city pack.** 40 saved cards + map tiles + hours, installable from the saved screen. TodoTix proved offline QR matters; nobody has done offline discovery.

**P3 — Post-hackathon** 12. Subscription at **Bs 20–25/month** (undercut Yango Plus) selling early event access and table-hold requests, never "unlimited swipes". 13. Merchant self-serve "claim this place" flow feeding `ingestion_candidates`, approved by a human — the Airbnb-host-playbook applied to Cochabamba restaurants. 14. Reservation/ticket handoff partnerships (TodoTix for events, direct WhatsApp for restaurants — the actual booking rail in Bolivia).

---

## 15. Open questions / unverified

- Tinder's current web key bindings (2017 documentation may be stale).
- Whether PedidosYa Bolivia applies the same "P+" fee exclusions as Argentina; Bolivian T&C were last dated 2023 at time of an August 2026 check ([bento.travel](https://www.bento.travel/bolivia/food-delivery)).
- PedidosYa restaurant commission percentages in Bolivia (partner-tier figures are third-party inference).
- Yango Food's Bolivia catalogue size outside Santa Cruz/Cochabamba/La Paz.
- Whether TodoTix's ~4.7% fee is fixed or tier-dependent; one listing only.
- Any formal accessibility conformance for PedidosYa or Yango (none published).
- Real Cochabamba event inventory depth: TodoTix's Cochabamba listings are sparse (AIRBAG, Llajta Rock), suggesting events are the thinnest vertical and therefore the biggest differentiation opportunity.
