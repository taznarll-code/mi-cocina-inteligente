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
