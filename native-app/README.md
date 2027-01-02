# Mi Cocina Inteligente — Native LAB 0.1.0

2027-01-01. New separate React Native/Expo project, no WebView, no HTML/CSS app shell. iOS and Android targets. The existing public PWA, backend, and monetization remain unchanged. Temporary LAB bundle identity; not an app-store submission.

## Included
Native views for Inicio, Despensa, Recetas, Compra and Novedades; native modal sheets; shopping progress; local add/remove/check; recipe favorites and ingredient-to-shopping; local persistence. Existing brand icon and bundled sample images with attribution. The news feed is a three-recipe offline sample, not the live publication feed.

## Run
Node 20.19+; npm ci; npm run check; npx expo install --check; npm run bundle.
A device/simulator needs an Expo-compatible native development build or the Android LAB APK. The JS bundles are not APK/IPA installers. CI is separate from the public deployment.
No production credentials, live user tables or payments accessed.

## Gate before store release
1. Real screenshots on native Android and iPhone, app layout and interaction review.
2. Integrate existing account/session (secure token storage, OAuth deep links), confirm Supabase RLS and per-user authorization. Local LAB data must never silently sync into a real account.
3. Migrate actual recipe catalog, inventory and shopping, offline conflict handling, Novedades, tools, tickets, rewards and referrals. Existing functionalities do not disappear from the PWA during migration.
4. App lifecycle, gestures, accessibility, Dynamic Type, safe area, tablet layout, localization, device performance, network interruption, storage recovery.
5. Native purchase/ads policy review for each store; current Stripe sandbox and AdSense are not automatically transferred. Keep monetization off in LAB.
6. Repeat full security protocol and verify signed builds, real-device tests, privacy disclosures, store listing and review.

## iPhone simulator verification
A separate iOS workflow on branch `native/mobile-lab-ios` builds an unsigned simulator app using macOS/Xcode, launches it, and captures the five native tabs. The app accepts only the five explicit LAB navigation links. This does not produce a signed IPA or make any App Store submission. Invalid local rows now fail closed rather than rendering malformed data.

## Isolated SDK upgrade candidate (2027-01-01)
Expo 58.1.5 / React Native 0.88.2 / React 19.3.0, using the versions declared in Expo's bundled native module matrix. Local dependency check, 8 logic tests and both platform exports passed. npm audit baseline: 11 alerts (2 high, 9 moderate); upgrade candidate: 3 moderate, 0 high/critical. Remaining reports concern minimatch in the Expo fingerprint/build dependency chain. No forced downgrade or incompatible override applied. Native APK and iPhone simulator verification must still be repeated on this candidate before adoption; the ongoing builds use SDK 55. Node 22.13+ is required for this candidate.

## Real catalog migration (2027-01-01)
317 recipes from the existing public HTML snapshot (SHA-256 `29629cca1d79e16b952635d157ce2adca1897a218530cb68235671a2a983e9f8`), including 22 revision maps, ingredient quantities/units and preparation instructions. Static AST importer does not execute the web app. Stable recipe IDs, searchable accent-insensitive catalog, category and favorites filters, 18-item pagination, last 15 entries in catalog order. Only three existing attributed photographs are used; other entries have compact neutral placeholders. Shopping adds ingredient names, not scaled quantities. No live community recipes or profiles are migrated yet. Validate with `npm run check` and `npm run bundle`.

## Guided cooking (2027-01-01)
Native full-screen step-by-step preparation using the imported instructions without rewriting them. Adjustable foreground timer (1–120 min) based on an absolute deadline; no background alarm, no saved cooking progress. Pantry matches exact normalized names only, not quantities or synonyms. Add missing ingredients to the pending shopping list as a deduplicated batch. 19 local tests and both platform exports. Device UI validation pending.
iOS SDK55 baseline built and launched; only the initial screenshot was valid. Remaining images showed the system deep-link confirmation. Candidate iOS switches to real UI taps and per-screen assertions plus distinct-image validation; do not count a build alone as a navigation pass.

## Registro multiplataforma — 2027-01-01
Web estable: 14.38.26 (main, b483147ad8007611cacb48ca1091f5157a34e431). Native LAB: SDK58, iOS y Android comparten los mismos componentes y lógica. Cada cambio funcional debe registrarse y contrastarse con la web; si ya existe en una plataforma, no se duplica ni sustituye una implementación más completa.

| Función | Web | Native LAB iOS/Android |
| --- | --- | --- |
| Catálogo público | Operativo | 317 recetas importadas; actualización automática pendiente |
| Ingredientes preparados | Lista y borrador | Lista temporal, no modifica despensa |
| Temporizador principal | Pausa, ajustes y alarmas | Pausa, reanudación, ±1/5 min, máximo 180 min; sin alarma en segundo plano |
| Temporizadores adicionales, voz, guardado de preparación | Presentes en web según disponibilidad del navegador | Pendientes |
| Cuenta, datos y familia | Web existente | Persistencia local aislada; integración segura pendiente |
| Premium y anuncios | Estado comercial existente | Desactivados en LAB |

Gate: comprobación de web sin sesión y sesión de prueba cuando corresponda; pruebas unitarias, compilación y navegación real en ambos sistemas nativos; registrar limitaciones y resultados por separado. Publicar web solo mediante su flujo de release, nunca desde la rama LAB. No realizar cobros reales ni activar Apple Developer sin autorización. No se toca el PC.

## Incidencia Android — 2027-01-02 | LAB 0.1.1
Thor detecta falta de imágenes y ausencia de registro en el APK anterior. Confirmada la causa en el código: LAB no integra aún autenticación ni sincronización de cuenta. Se actualiza el catálogo común iOS/Android desde web 14.38.28 (SHA-256 d22b437786feea981710bcb34b7f1d748154c6c8908dbb9e89118f37c4b1b1d1): 340 recetas, 107 imágenes con metadatos de licencia existentes (3 empaquetadas, 104 remotas); 233 sin imagen. Las fotos remotas requieren conexión; si fallan, se muestra un aviso sin impedir cocinar. Créditos y enlace de licencia en ficha. Se conserva el identificador de cada receta y la persistencia LAB local. 22 pruebas y exportaciones Hermes iOS/Android superadas. Pendiente validar en APK/simulador y en dispositivo real. No se toca web estable ni Supabase, Stripe o AdSense. Próximo bloqueo de salida comercial: registro e inicio de sesión reales con la misma cuenta de la web, almacenamiento seguro, autorización por usuario y sincronización; después paridad de funciones. No se considera versión comercial.

### 0.1.2 — Cuenta real (LAB)
Acceso por correo y contraseña con Supabase y verificación de usuario confirmado en servidor. La consulta de despensa y compra es de solo lectura y exclusivamente de la cuenta autenticada. No se guardan tokens en AsyncStorage; al cerrar la app se debe iniciar sesión nuevamente. Registro, recuperación y Google todavía se hacen en la web. La demostración local se abre expresamente y no se sincroniza. No se han cambiado políticas, datos, pagos ni la web. Pruebas unitarias con clientes simulados; falta autenticar en un dispositivo real y validar el APK/iOS. Las 233 recetas sin foto siguen pendientes.
