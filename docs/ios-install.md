# Instalar QuePlan como app móvil en iOS (y Android)

QuePlan ya es una **PWA**: funciona como app instalable sin App Store. Esta guía cubre
las dos rutas: instalación desde Safari (lo que ya está listo) y publicación nativa en
la App Store con Capacitor (si el hackathon lo exige).

## Ruta A — PWA instalable (lista hoy)

### Requisitos que la app ya cumple

- `manifest.webmanifest` con `id`, `name`, `start_url`, `display: standalone` e iconos
  192/512/maskable (`vite.config.ts`).
- `apple-touch-icon` opaco de 180 px (`public/icons/apple-touch-icon.png`, generado por
  `npm run icons`).
- Metatags iOS en `index.html`:
  - `apple-mobile-web-app-capable=yes`
  - `apple-mobile-web-app-status-bar-style=default`
  - `apple-mobile-web-app-title=QuePlan`
  - `mobile-web-app-capable=yes`
- Header con `env(safe-area-inset-top)` para no chocar con la barra de estado.
- Service worker con `navigateFallback` y caché de fotos/tiles.

### Instalar en iPhone / iPad (usuario)

1. Abrir `https://queplan-ten.vercel.app` en **Safari**.
2. Tocar **Compartir** → **Añadir a pantalla de inicio**.
3. Confirmar **Añadir**. El icono aparece junto a las demás apps.
4. Abrir desde el icono: se lanza a pantalla completa, sin barras de Safari.

Notas:

- iOS requiere HTTPS (Vercel lo da) y que la página se haya cargado al menos una vez.
- Si el usuario borra los datos del sitio, la app instalada queda sin caché y necesita
  conexión la primera vez.
- Cambios de versión: `registerType: 'autoUpdate'` + `skipWaiting` actualizan el service
  worker; un par de recargas aplica la nueva versión.

### Instalar en Android / Chrome

1. Abrir la URL en Chrome.
2. Menú → **Instalar aplicación** / **Añadir a pantalla de inicio**.
3. La PWA respeta `display: standalone` y el tema del sistema.

### Verificar instalación (checklist)

- [ ] `https://queplan-ten.vercel.app/manifest.webmanifest` responde 200 con `id: "/"`.
- [ ] `apple-touch-icon.png` responde 200 y es PNG (no SVG).
- [ ] En iPhone, al añadir, el icono no tiene fondo negro ni bordes redondeados dobles.
- [ ] Al abrir desde el icono, no aparece la barra de Safari.
- [ ] El header no queda tapado por la hora/batería (safe-area).
- [ ] Offline: la app abre y muestra el último deck/cache.

## Ruta B — App nativa en App Store con Capacitor

Solo si el jurado pide “app en la App Store”. La PWA sigue siendo el producto; Capacitor
la empaqueta.

### 1. Instalar dependencias

```bash
npm i @capacitor/core @capacitor/cli @capacitor/ios
npx cap init "QuePlan" "bo.queplan.app" --web-dir dist
```

### 2. Configurar `capacitor.config.ts`

```ts
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'bo.queplan.app',
  appName: 'QuePlan',
  webDir: 'dist',
  server: {
    // En desarrollo, apuntar al server de Vite; en producción se sirve dist/.
    androidScheme: 'https',
    iosScheme: 'https',
  },
};

export default config;
```

### 3. Build y sincronizar

```bash
npm run build
npx cap add ios
npx cap sync ios
npx cap open ios   # abre Xcode
```

### 4. En Xcode

- Seleccionar el target → **Signing & Capabilities** → equipo y bundle id.
- **Info.plist**: `CFBundleDisplayName = QuePlan`, `UIViewControllerBasedStatusBarAppearance = NO`.
- **Assets**: añadir el icono 1024 px (App Store) y el splash.
- Permisos opcionales: `NSLocationWhenInUseUsageDescription` si se usa geolocalización.
- Configurar `ITSAppUsesNonExemptEncryption = NO` si no se usa cifrado personalizado.

### 5. Publicar

- Archive → Distribute App → App Store Connect.
- Crear la ficha, screenshots, política de privacidad (URL pública) y enviar a revisión.
- Tiempo de revisión: variable; planifica 1–3 días.

### Consideraciones

- El service worker y la caché offline funcionan dentro del WebView.
- Google Maps JS API necesita la clave restringida por dominio/bundle; en WebView se
  suele usar la misma clave con `iosBundleId` en la restricción.
- Las notificaciones push nativas requieren APNs; la PWA no las tiene en iOS.
- Actualizar la app: `npm run build && npx cap sync ios` y subir build.

## Qué NO hacer

- No publiques la clave de Google Maps en el cliente; en nativo también debe ir restringida.
- No dependas solo del service worker para datos críticos en iOS: si el usuario limpia
  datos, la primera carga necesita red.
- No asumas que la PWA puede acceder a Bluetooth, NFC o HealthKit: Capacitor lo resuelve,
  la PWA no.
