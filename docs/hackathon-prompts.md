# QuePlan — prompts para recrearlo en un hackathon

## Recomendación senior (léela antes de copiar)

**No uses un solo prompt gigante para construir toda la app.** Un prompt único sirve para _definir_ el producto, pero no para _ejecutarlo_: el agente pierde contexto, encadena errores y acabas depurando una bola de barro. En un hackathon necesitas algo que puedas demostrar en cada corte.

La estrategia que funciona es:

1. **Un prompt maestro** (la especificación) que se pega al inicio de cada sesión.
2. **Siete prompts de fase**, cada uno con un objetivo cerrado, archivos concretos y criterios de aceptación.
3. **Un `PLAN.md` vivo** donde el agente marca lo hecho y lo pendiente.
4. **Gates después de cada fase**: `format:check`, `typecheck`, `lint`, tests, build.
5. **Demo mode primero, Supabase después.** El jurado puede ver la app funcionando sin configurar nada.

Tiempo orientativo para 2 personas / 36–48 h:

| Fase                             | Tiempo | Resultado demostrable                 |
| -------------------------------- | ------ | ------------------------------------- |
| 0. Scaffold                      | 2–3 h  | App vacía con rutas, tema y layout    |
| 1. Datos + deck                  | 5–6 h  | Swipe funcional con datos demo        |
| 2. Detalle + guardados + filtros | 4–5 h  | Flujo completo anónimo                |
| 3. Mapa + deep links + SEO       | 4–5 h  | Mapa con marcadores y fichas públicas |
| 4. Auth demo + admin + reportes  | 3–4 h  | Moderación y confianza                |
| 5. Supabase + RLS                | 4–6 h  | Cloud mode real                       |
| 6. PWA + calidad + deploy        | 3–4 h  | Lighthouse, E2E y URL pública         |

Si el tiempo aprieta, **corta por la línea**: entrega fases 0–3 + 6 en demo mode. Eso ya es un producto convincente.

---

# 1. Prompt maestro (pegar al inicio de cada sesión)

```text
Eres un ingeniero senior full-stack y líder técnico. Vas a construir "QuePlan", una PWA
mobile-first de descubrimiento por swipe para comida, lugares, eventos y voluntariado en
Cochabamba (Bolivia), con datos multi-ciudad desde el día uno.

OBJETIVO
Una app que se pueda abrir sin login, usar durante 60 segundos y entender sin explicación.
El flujo principal es: abrir → ver una tarjeta → swipe izquierda/derecha → guardar o
descartar → abrir el detalle → ver el mapa → compartir. Todo en español por defecto, con
toggle a inglés.

STACK OBLIGATORIO
- React 18 + TypeScript estricto + Vite.
- Tailwind CSS + componentes estilo shadcn/Radix escritos a mano.
- TanStack Query para datos; Zod para validar todo lo que entra o sale.
- React Router con rutas lazy.
- Vitest para lógica pura; Playwright para smoke tests.
- Backend: Supabase/PostGIS. Modo demo con localStorage cuando no hay variables de entorno.
- Mapas: Google Maps JS API como proveedor primario y Leaflet + Esri dark tiles como fallback.
- PWA con VitePWA.

REGLAS DE PRODUCTO
1. Anónimo primero: la app abre en el deck, sin muro de login. Las acciones locales se
   guardan por sesión y se fusionan con la cuenta al iniciar sesión.
2. Español primero. Ningún string de UI hardcodeado: todo va a es.json y en.json.
3. El contenido es un objeto localizado { es: string; en?: string }.
4. No inventes datos. Si no tienes una fuente, marca el ítem como demo y no le pongas
   teléfono, precio ni dirección inventados.
5. La ingesta nunca publica: candidatos van a ingestion_candidates y un humano aprueba.
6. El deck excluye de forma durable lo likeado, guardado y descartado.
7. Los eventos pasados no aparecen en el deck.
8. Los reportes están limitados a 5 por sesión por hora.
9. La clave de Google nunca llega al navegador: las fotos pasan por un proxy.
10. Accesibilidad AA: nombres accesibles, foco visible, teclado equivalente al gesto,
    prefers-reduced-motion y targets de 24 px.

MODELO DE DATOS (Zod como fuente de verdad)
- Item: id, type ('food' | 'place' | 'event'), cityId, citySlug, slug, name, description,
  categoryIds, categories, tags, lat, lng, address?, phone?, whatsapp?, website?,
  instagram?, priceMin?, priceMax?, currencyCode, isFree, isFeatured, sourceName,
  sourceUrl?, verifiedAt, images[], foodDetails?, placeDetails?, eventDetails?,
  rating?, isVolunteer?, bombonesReward?.
- Category: id, type, slug, name, icon.
- City: id, countryId, slug, name, lat, lng, timezone, currencyCode, isActive.
- UserAction: sessionId, itemId, action ('like' | 'save' | 'skip'), createdAt.
- Report: itemId, sessionId, reason, detail?, status.
- IngestionCandidate: source, sourceRef, data, status.
- FeatureFlags: sponsoredEnabled, analyticsEnabled.

CONTRATO DE API (misma interfaz para demo y cloud)
getCities, getCategories, getDeck, getMapItems, getItemBySlug, getSavedItems,
recordAction, getActions, submitReport, submitLead, getAdminItems, saveItem,
archiveItem, getCandidates, approveCandidate, rejectCandidate, getAnalytics,
getFeatureFlags, setFeatureFlag, importCsv.

RUTAS
- /                    swipe deck
- /map                 mapa + búsqueda + filtros + lista
- /saved               guardados
- /profile             perfil, bombones, misiones, reset
- /admin               panel (items, candidatos, reportes, analytics, fuentes, import)
- /p/:slug             ficha pública compartible
- /privacy /terms /cookies /for-businesses
- /?item=slug          deep link al detalle sobre el deck

EXPERIENCIA
- Swipe con Pointer Events, teclado (flechas) y botones; undo; animación respetando
  prefers-reduced-motion.
- Tarjeta con imagen, tipo, nombre, precio/distancia/rating, tags y chip "Por qué te sale".
- Detalle en sheet con imágenes, descripción, horarios, acciones, reporte y CTA de maps.
- Mapa oscuro con marcadores por tipo: comida #ef4444, lugar gratis #22c55e,
  lugar pagado #3b82f6, evento #f97316 con glow, voluntariado #a855f7 con glow.
- Mapa con clustering, búsqueda, chips por tipo con contadores, recentrado y geolocalización.
- El popup/info window del marcador debe quedar SIEMPRE por encima del mapa.
- Bombones: moneda social local, sin login, persistida en localStorage.
- Modo demo: usuario y admin demo; el editor no puede aprobar candidatos ni tocar flags.

CALIDAD
- TypeScript estricto, sin any. unknown + Zod en fronteras.
- Tests unitarios de ranking, filtros, CSV, calendario, extracción de captions, URLs y
  deduplicación.
- Playwright: swipe, undo, guardado, detalle, mapa, deep link, offline, admin demo,
  idioma y touch targets.
- axe AA en rutas principales, light y dark.
- Bundle inicial < 500 kB; sin claves de servidor en dist/.
- `npm run format:check`, `typecheck`, `lint`, `test`, `build` y `check:secrets` en verde
  antes de cada commit.

CÓMO TRABAJAR
- Antes de escribir código, lee este prompt y docs/PLAN.md.
- Haz cambios pequeños y coherentes con el estilo existente.
- Después de cada fase: ejecuta los gates, corrige lo que falle y actualiza PLAN.md.
- No pidas confirmación salvo que haya una decisión de producto bloqueante.
- Si algo no se puede verificar, dilo explícitamente; no lo presentes como hecho.
```

---

# 2. Prompt único (si insistes en one-shot)

Úsalo solo para un **demo en modo local**, no para producción. Si el agente tiene ventana de contexto corta, se romperá; en ese caso usa las fases.

```text
Construye desde cero una app web llamada QuePlan en el directorio actual. Es una PWA
mobile-first, en español, para descubrir comida, lugares y eventos en Cochabamba mediante
swipe. No hay login obligatorio: la app abre directamente en el deck.

STACK: React 18, TypeScript estricto, Vite, Tailwind, Radix, TanStack Query, Zod,
React Router, Vitest, Playwright, VitePWA. Sin any. Sin strings de UI hardcodeados:
es.json y en.json.

ALCANCE DE ESTE DEMO
- Modo demo con datos locales; no configures Supabase ni Google Maps.
- Datos: 24 ítems de Cochabamba claramente marcados como demo, repartidos en comida,
  lugares y eventos. Nada de teléfonos, precios ni direcciones inventadas.
- Persistencia en localStorage por sesión anónima.

PANTALLAS
1. "/" deck: tarjeta grande con imagen, tipo, nombre, descripción corta, precio/distancia,
   tags y chip "Por qué te sale". Botones de descartar, guardar y me gusta; swipe con
   Pointer Events; flechas del teclado; undo; animaciones con prefers-reduced-motion.
2. "/saved": lista de guardados con opción de quitar.
3. "/map": mapa Leaflet con tiles oscuros de Esri, marcadores por tipo (comida #ef4444,
   lugar gratis #22c55e, lugar pagado #3b82f6, evento #f97316), clustering, búsqueda,
   chips por tipo con contadores, recentrado y geolocalización. Al hacer clic en un
   marcador, muestra una tarjeta con "Ver detalles" SIEMPRE por encima del mapa.
4. Detalle en sheet: imágenes, descripción, horarios, precio, acciones, reporte y botón
   "Abrir en Maps". Compartir por URL /p/:slug.
5. "/profile": idioma, tema, bombones, reset de preferencias y misiones de voluntariado.
6. "/admin": items, candidatos, reportes, analytics, fuentes e import CSV. Un usuario
   demo admin puede aprobar; un editor no puede aprobar ni cambiar flags.
7. Legales: /privacy, /terms, /cookies, /for-businesses.

REGLAS
- Deck durable: like/save/skip se excluyen de decks posteriores; reset limpia el stack.
- Eventos con fecha pasada no aparecen.
- Reportes limitados a 5 por sesión por hora.
- Ranking cliente: distancia, rating, afinidad de tags y sponsored máximo 1 por cada 8,
  con sponsored desactivado por defecto.
- Accesibilidad AA: foco visible, nombres accesibles, teclado, contraste, 24 px targets.
- PWA instalable, offline shell, SEO por ruta, sitemap y manifest.
- Tests unitarios de ranking, filtros y CSV; Playwright de swipe, guardado, detalle, mapa,
  deep link, offline y admin demo.

ORDEN
1. Scaffold + tokens + layout + rutas + i18n.
2. Tipos Zod + seed demo + API local + deck.
3. Detalle + guardados + filtros + perfil.
4. Mapa + deep links + SEO.
5. Admin + reportes + CSV.
6. PWA + a11y + tests + build.

CRITERIOS DE ACEPTACIÓN
- `npm run format:check`, `typecheck`, `lint`, `test`, `build` pasan.
- Se puede usar todo el flujo sin login y sin variables de entorno.
- El mapa muestra marcadores y el popup queda por encima del mapa.
- La app se ve bien a 360, 390, 768 y 1280 px, en claro y oscuro.
- No hay claves ni secretos en el bundle.

Al terminar, entrega: comandos ejecutados, rutas implementadas, tests que pasan y
limitaciones conocidas. No inventes resultados.
```

---

# 3. Prompts por fase

## Fase 0 — Scaffold, diseño y rutas

```text
Continúa QuePlan. Lee el prompt maestro y docs/PLAN.md. Implementa SOLO la fase 0.

OBJETIVO
Un esqueleto navegable, accesible y con identidad visual, sin lógica de negocio todavía.

TAREAS
1. Inicializa Vite + React + TS estricto. Configura el alias "@/".
2. Tailwind con tokens semánticos: background, foreground, card, primary, secondary,
   muted, border, ring, destructive; radios y sombras consistentes; dark mode por clase.
3. Layout: header sticky con logo, navegación (Descubrir, Guardados, Mapa), selector de
   ciudad, toggle de idioma, toggle de tema y botón de sesión. Bottom nav en móvil.
4. Rutas lazy: /, /map, /saved, /profile, /admin, /p/:slug, /privacy, /terms, /cookies,
   /for-businesses, 404.
5. i18n con es.json y en.json; español por defecto; persistencia de idioma.
6. Componentes base: Button, Card, Badge, Input, Label, Sheet, Dialog, Tabs, Skeleton,
   Spinner, EmptyState, ErrorState, LoadingState.
7. ErrorBoundary y ScrollToTop.
8. Placeholders honestos en cada ruta; nada de datos falsos presentados como reales.

ACEPTACIÓN
- Todas las rutas cargan sin errores de consola.
- El layout no desborda a 360 px.
- El toggle de idioma cambia textos visibles.
- El toggle de tema funciona y persiste.
- `format:check`, `typecheck`, `lint` y `build` pasan.

NO HAGAS
- No implementes el deck ni el mapa todavía.
- No añadas dependencias pesadas sin justificarlas.
```

## Fase 1 — Tipos, seed y deck

```text
Continúa QuePlan. Implementa SOLO la fase 1.

OBJETIVO
El flujo principal: abrir la app y hacer swipe sobre datos demo.

TAREAS
1. Define en src/types/index.ts los esquemas Zod: itemSchema, categorySchema, citySchema,
   imageSchema, foodDetailsSchema, placeDetailsSchema, eventDetailsSchema, actionSchema,
   reportSchema, candidateSchema, filtersSchema. Exporta los tipos inferidos.
2. Crea src/lib/demo/seed.ts con 24 ítems de Cochabamba: 10 comida, 8 lugares, 6 eventos.
   Cada uno con id estable, slug único, nombre/descripción es/en, coordenadas reales
   verificables, tags, imágenes con atribución y sourceName/sourceUrl/verifiedAt.
   No inventes teléfonos, precios ni direcciones.
3. Define el contrato QuePlanApi en src/lib/api/types.ts.
4. Implementa el adaptador local src/lib/api/local.ts con localStorage y sesión anónima
   (queplan.session.v1). Debe implementar getDeck, getMapItems, getItemBySlug,
   getSavedItems, recordAction, getActions, submitReport y getCategories.
5. Implementa useDeck con TanStack Query: carga, acción, undo, exclusión durable y
   prefetch de la siguiente imagen.
6. Implementa ranking.ts puro: distancia, rating, afinidad de tags y sponsored máximo
   1 por cada 8, con sponsored desactivado por defecto.
7. SwipeCard: imagen, tipo, nombre, descripción, precio/distancia/rating, tags y chip
   "Por qué te sale". Swipe con Pointer Events, botones y flechas; respeta reduced motion.
8. Tests unitarios de ranking y de la exclusión durable del deck.

ACEPTACIÓN
- La app abre en "/" y muestra una tarjeta.
- Like/save/skip avanzan y no reaparecen al recargar.
- Undo recupera la última tarjeta.
- Teclado y botones producen el mismo resultado que el gesto.
- `test`, `typecheck`, `lint` y `build` pasan.
```

## Fase 2 — Detalle, guardados, filtros y perfil

```text
Continúa QuePlan. Implementa SOLO la fase 2.

OBJETIVO
Completar el ciclo anónimo: descubrir → entender → guardar → volver.

TAREAS
1. DetailSheet compartido, accesible, con foco atrapado y cierre con Escape.
   Contenido: carrusel de imágenes, tipo, nombre, descripción, precio, horarios,
   dirección, rating, tags, fuente, acciones (like/save/share/report) y "Abrir en Maps".
2. Guardados: /saved con lista, vaciado y estado vacío; quitar un guardado.
3. Filtros: tipos, precio, distancia, rating, categorías y solo gratis. Persistidos por
   sesión; validados con Zod al leerlos.
4. Perfil: idioma, tema, bombones, reset de preferencias, misiones de voluntariado y
   estado de reclamación.
5. Bombones: moneda social local, sin login, no negativa, con tests.
6. Reportes: diálogo con motivo y detalle; límite de 5 por sesión por hora en local.
7. i18n completo de todo lo anterior en es.json y en.json.

ACEPTACIÓN
- Desde una tarjeta se abre el detalle y se puede guardar, compartir y reportar.
- /saved refleja las acciones y permite quitar.
- Los filtros cambian el deck y sobreviven a la recarga.
- El límite de reportes funciona y está testeado.
- `test`, `typecheck`, `lint` y `build` pasan.
```

## Fase 3 — Mapa, deep links y SEO

```text
Continúa QuePlan. Implementa SOLO la fase 3.

OBJETIVO
Que el mapa sea una segunda forma real de descubrir, no un adorno.

TAREAS
1. /map con Leaflet + tiles oscuros de Esri (sin API key). Marcadores por tipo:
   comida #ef4444, lugar gratis #22c55e, lugar pagado #3b82f6, evento #f97316 con glow,
   voluntariado #a855f7 con glow.
2. Clustering, búsqueda por nombre/barrio/categoría, chips por tipo con contadores,
   leyenda, recentrado y geolocalización opcional.
3. Popup de marcador con nombre, dirección, precio y "Ver detalles"; debe quedar por
   encima del mapa y abrir el mismo DetailSheet.
4. Google Maps como proveedor primario si VITE_GOOGLE_MAPS_API_KEY existe; Leaflet como
   fallback automático si falla la carga o la autenticación. InfoWindow con zIndex alto.
5. Deep link /?item=slug y ficha pública /p/:slug con SEO (title, description, canonical,
   Open Graph), sitemap y 404.
6. Compartir con Web Share API y fallback de copiar enlace.

ACEPTACIÓN
- El mapa muestra los ítems y el popup se ve sobre el mapa.
- Búsqueda y chips actualizan mapa y lista.
- /p/:slug funciona en frío y muestra la fuente.
- El fallback Leaflet funciona si Google falla.
- `test`, `typecheck`, `lint` y `build` pasan.
```

## Fase 4 — Auth demo, admin y confianza

```text
Continúa QuePlan. Implementa SOLO la fase 4.

OBJETIVO
Demostrar que el producto se puede moderar y operar.

TAREAS
1. Auth demo: usuario y admin con credenciales visibles en /profile; sesión persistida;
   logout; el deck sigue usable sin login.
2. /admin con seis pestañas: Items, Candidatos, Reportes, Analytics, Fuentes, Import.
3. Items: listar, buscar, crear/editar borrador, publicar/archivar.
4. Candidatos: aprobar crea un draft; rechazar lo marca; el editor NO puede aprobar.
5. Reportes: listar y resolver; estados y contadores.
6. Analytics: métricas agregadas simples, sin PII.
7. Fuentes: listar y activar/desactivar.
8. Import CSV: parser puro y testeado, validación Zod, vista previa y errores por fila.
9. Roles: admin y editor. El editor no cambia flags ni aprueba candidatos.

ACEPTACIÓN
- Se puede entrar como admin demo y recorrer las seis pestañas.
- Aprobar un candidato crea un draft visible en Items.
- El editor no ve acciones de aprobación ni flags.
- El CSV inválido no rompe la app y muestra errores claros.
- `test`, `typecheck`, `lint` y `build` pasan.
```

## Fase 5 — Supabase, RLS y paridad

```text
Continúa QuePlan. Implementa SOLO la fase 5.

OBJETIVO
Cloud mode real sin romper el modo demo.

TAREAS
1. Migraciones en supabase/migrations en orden: init (tablas, enums, triggers, PostGIS),
   rls (políticas, storage, grants), rpc (get_deck, admin_analytics, admin_stale_items,
   admin_archive_past_events).
2. Tablas: countries, cities, categories, items, item_images, food_details, place_details,
   event_details, user_item_actions, reports, leads, analytics_events, feature_flags,
   ingestion_candidates, user_roles, event_sources.
3. RLS: items publicados y children públicos; acciones personales solo del dueño;
   reportes/leads aceptan inserts anónimos; analytics insert-only; ingesta solo staff.
4. get_deck security definer y volatile, devuelve camelCase compatible con itemSchema,
   filtra ciudad, tipos, precio, distancia, eventos pasados y acciones del usuario/sesión.
5. Trigger de rate limit de reportes (5 por sesión/hora) y trigger que sincroniza
   lat/lng con geography(Point,4326).
6. remote.ts: mapear snake_case a camelCase, validar con Zod y mantener el mismo contrato
   QuePlanApi. Detectar modo con VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.
7. seed.sql idempotente con los mismos ítems del seed demo y fechas relativas.
8. Tests SQL de RLS estructural, comportamiento por rol y rate limit.

ACEPTACIÓN
- La app funciona igual en demo y cloud.
- Anon no ve borradores, roles ni acciones ajenas.
- Un editor no puede aprobar candidatos ni tocar flags.
- get_deck y el adaptador local devuelven la misma forma.
- Las migraciones aplican limpias en un proyecto nuevo.
```

## Fase 6 — Edge Functions, PWA y calidad

```text
Continúa QuePlan. Implementa SOLO la fase 6.

OBJETIVO
Cerrar el producto: integraciones seguras, PWA, accesibilidad, rendimiento y deploy.

TAREAS
1. Edge Functions en Deno: photo-proxy (allowlist de hosts, bloqueo de IPs privadas,
   tamaño máximo), google-places, osm-overpass, event-ingest, extract-event, freshness.
   Auth: bearer de admin/editor o header x-cron-secret.
2. La clave de Google vive solo en el servidor; el cliente usa photo-proxy.
3. PWA: manifest, iconos, service worker con navigateFallback y runtime caching de
   Unsplash/OSM/Esri; página offline.
4. SEO: metadatos por ruta, canonical, Open Graph, sitemap, robots.
5. Accesibilidad: axe AA en /, /map, /saved, /profile, /admin, /p/:slug, light y dark;
   foco visible; teclado; contraste; targets de 24 px.
6. Rendimiento: lazy routes, manual chunks, imágenes responsive, presupuesto de bundle
   < 500 kB; medir Lighthouse.
7. Playwright: smoke de swipe, undo, guardado, detalle, mapa, deep link, offline, admin,
   idioma y touch targets. Pre-seed de consentimiento/hint/idioma para evitar overlays.
8. check:secrets: escanear dist/ y fallar si aparece una clave de servidor.
9. Deploy en Vercel con rewrite SPA para /map, /saved, /admin, /p/:slug y legales.

ACEPTACIÓN
- Lighthouse: accesibilidad y SEO ≥ 95, best practices ≥ 95.
- axe sin violaciones serious/critical.
- El service worker no rompe deep links ni la navegación offline.
- El bundle no contiene secretos.
- La URL de producción abre en frío, sin login y sin variables locales.
```

---

# 4. Reglas para que el agente no te sabote

- Pídele **siempre** el plan antes del código en la primera sesión: “enumera archivos y pasos, no escribas aún”.
- Después de cada fase, pídele **evidencia**: comandos ejecutados y salida resumida. Si dice “listo” sin comandos, no está listo.
- Prohíbe explícitamente `any`, `@ts-ignore` y datos inventados.
- Oblígale a leer `CLAUDE.md`/`AGENTS.md` y `docs/PLAN.md` al inicio.
- Si una fase se atasca más de 20 minutos, pídele que **reduzca el alcance** y deje un TODO honesto; no que “simule” que funciona.
- Guarda un commit por fase. Así puedes volver atrás sin perder el demo.
- Ten siempre un **plan B**: si el mapa falla, la lista de resultados debe seguir siendo usable; si Supabase falla, demo mode debe seguir funcionando.

# 5. Qué NO meter en el prompt

- Credenciales, tokens o URLs privadas.
- “Hazlo bonito” sin tokens ni referencias visuales.
- Funciones de pago, scraping de Instagram o scraping de Google Maps.
- Datos de negocios reales sin fuente verificable.
- Promesas de “producción” si el hackathon solo necesita un demo estable.
