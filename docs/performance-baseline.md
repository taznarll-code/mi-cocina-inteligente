# Rendimiento: laboratorio aislado
Base: 9a488ae29ae7fff69b5ba6a8a1fbaf75978ecf9c, versión 14.38.25.
Medición local exacta de bytes (Node zlib, no representa la compresión configurada en producción):

| Archivo | Bytes crudos | gzip | Brotli |
|---|---:|---:|---:|
| index.html | 1401425 | 317578 | 241235 |
| international.js | 70688 | 26789 | 17808 |
| international-settings.js | 11343 | 4055 | 3561 |

El HTML incluye gran parte del JavaScript, CSS y datos. No se debe separar ni
reordenar sin medir dependencias de arranque, navegación y caché PWA.

El laboratorio levanta un servidor HTTP local con gzip y bloquea terceros,
service workers y llamadas a producción. Usa la autorización sintética del
fixture de regresión solo dentro del navegador local; no valida el login real.
Mide el acceso y cinco pantallas principales con viewport móvil, Chromium a
velocidad normal y CPU ralentizada 4x. Registra peticiones, tiempos, tareas
largas y errores JS. No equivale a Safari/iPhone, red móvil ni experiencia real.
Los límites brutos iniciales de 1.550.000, 80.000 y 13.000 bytes son guardarraíles
propuestos, no objetivos de optimización. Los tiempos se informan sin umbral
hasta disponer de mediciones repetidas y comparables.
No se modifica el código de la aplicación ni la publicación.

## Resultado de referencia (sin optimización)
GitHub Actions 52339859683 / 52339869013: éxito. Carga local completa 200 ms
(CPU 1x) y 531 ms (4x). 5 pantallas en ambos escenarios, sin excepciones JS.
En CPU 4x: recetas 130 ms hasta dos frames, tres tareas largas de 247, 70 y 79 ms.
Las tres solicitudes de mercado ocurrían antes del inicio de sesión, con
23.528 bytes de cuerpo gzip en conjunto (no incluye cabeceras).

## Cambio propuesto
Posponer exclusivamente estas tres peticiones hasta la entrada autorizada;
una promesa compartida evita duplicar solicitudes por entradas repetidas.
El usuario no autenticado debe generar cero solicitudes de mercado incluso
tras esperar 300 ms. Después del acceso sintético, el catálogo y el directorio
deben contener datos, y cada solicitud debe completarse una vez. No se toca
la autorización, el catálogo, sus precios, ni su tratamiento. No se impone
una mejora temporal mínima; depende de las condiciones del runner.
El servicio worker y las llamadas a terceros permanecen bloqueados en el
laboratorio, por lo que la experiencia offline y el acceso real quedan pendientes.

## 31/12/2026 — controles de publicación y CI
La versión del candidato es 14.38.26. Los 13 fallos del 30/12 se separaron
entre la emulación offline WebKit (10) y metadatos de versión desincronizados (3).
La última prueba WebKit recupera el shell con origen HTTP detenido y control
negativo; no equivale al modo avión de un iPhone real.

- La prueba de Facebook verifica sus enlaces sin acoplarse a una versión fija.
- Workers comprueba versión visible, diagnóstico y caché del service worker.
- La publicación requiere main y una orden manual explícita, o un marcador
  de publicación único que coincide exactamente con version.json en un push
  autorizado por los filtros del workflow. Las pruebas y PR no publican.
- IndexNow solo se habilita junto a una publicación explícita en main.
- La validación Workers por PR no consulta endpoints de producción.
- Las modificaciones de shell, SW, versión y manifiesto disparan la prueba PWA.

Validación local del candidato: política de publicación (incluye negativos),
Facebook, novedades y control de módulos públicos, sin contactar producción.
Pendientes: CI del commit integrado, prueba física Safari/iPhone, validación
del procedimiento de recuperación del despliegue y autorización de publicación.

### Segunda pasada de CI
El commit integrado `aeafcde` aprobó 9/10 workflows. La nueva validación
Workers (52922806965) reveló que el fixture VM de test-account-gate.mjs
no definía marketStartAfterAccess, una dependencia introducida en el candidato.
El fixture ahora registra la llamada y verifica cero inicios sin sesión válida,
un inicio con acceso verificado y ningún inicio adicional al volver a bloquear.
No se modificó la función real de autorización ni la carga del mercado.
Se añadieron las pruebas de acceso, Facebook y política de publicación al
workflow de regresión común. Las 18 pruebas restantes de runtime/comportamiento
se ejecutaron localmente sobre los archivos del candidato, con proveedores
simulados cuando correspondía; el dry-run de Wrangler se verifica en CI.
