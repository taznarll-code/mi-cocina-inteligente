# Auditoría y Consolidación V15
Hoja de ruta aprobada por el propietario el 12-12-2026.
Base pública: 14.6.18; desarrollo: 14.6.19.
## Reglas
No añadir funciones indiscriminadamente. Preservar datos y capacidades existentes. Cada reparación exige comprobación de escritura, pruebas y evidencia; distinguir código implementado, pruebas aisladas y validación real. No contratar servicios sin autorización. No asignar porcentajes arbitrarios. Registrar bloqueos y resultados. No publicar v15 estable sin aceptación.
## Orden de trabajo
1. 14.6: cerrar comparador: integrar histórico ODbL separado, fuentes locales, cestas reales, rutas autorizadas si viables, estados desconocidos explícitos. No exigir cobertura universal imposible.
2. 14.7: inventario: altas rápidas, variantes, escáner, cámara, fechas, envases, consumo, reposición y tickets.
3. 14.8: cuentas y familias: recuperación, eliminación, sincronización entre dispositivos, aislamiento, revocación, restauración, seguridad Supabase. Proveedores adicionales sujetos a viabilidad y autorización.
4. 14.9: recetas, nutrición, alérgenos, menús, fotos/licencias, aportaciones moderadas, misiones, recompensas, alarmas, notificaciones, offline, privacidad y rendimiento. Mantener pendientes del documento anterior.
5. 15.0 Alpha: modularización gradual con regresiones, sistema visual según V15-DESIGN-MASTER.md, navegación adaptable y conservación de funciones.
6. 15.0 Beta: pruebas reales iPhone/Safari, Android/Chrome, escritorio, usuarios simultáneos, actualización y recuperación.
7. 15.0 estable: aceptación funcional, seguridad, accesibilidad y estabilidad. Monetización después de consolidación y autorización.
## Hallazgos iniciales
- index.html ~954 kB, 610 declaraciones de funciones, 24 destinos; pruebas principalmente aisladas.
- Mensaje antiguo en ajustes afirma que no existen cuentas ni sincronización: comprobar alcance y corregir.
- Supabase: 20/20 tablas públicas con RLS, 1 advertencia de protección contra contraseñas filtradas, 21 avisos initplan, 1 aviso de políticas permisivas múltiples, 1 FK sin índice, 5 índices sin uso, 2 tablas privadas con RLS sin políticas (revisar aislamiento intencionado). No modificar permisos sin pruebas de equivalencia.
- Catálogo público: 532 registros, 29 dentro de vigencia declarada a fecha de auditoría, 23/145 ingredientes con referencias vigentes en auditoría estática, 43 sucursales, 0 precios específicos confirmados.
- Rama 14.6.19: 78 observaciones históricas Open Prices, 38 ingredientes, 14 cadenas, ninguna balear aceptada; no mezclar con precios vigentes.
## Puerta de aceptación (pendiente de validación integral)
- [ ] Sin errores críticos de seguridad o pérdida de datos conocidos.
- [ ] Navegación real de todas las pantallas.
- [ ] Registro, acceso y recuperación comprobados.
- [ ] Sincronización entre dos dispositivos.
- [ ] Aislamiento y permisos familiares.
- [ ] Restauración de copias.
- [ ] Inventario, recetas y compras de extremo a extremo.
- [ ] Comparador con límites explícitos y pruebas de cesta.
- [ ] Restricciones de alarmas/notificaciones iOS documentadas.
- [ ] Actualización sin pérdida de información.
- [ ] Responsive y accesibilidad.
- [ ] Regresión y despliegue final.
## Registro de ejecución
- 12-12-2026: auditoría inicial de código, documentación, CI y Supabase en lectura; no certificación integral. Próximo paso: cierre 14.6, integración visual del histórico independiente y pruebas de navegador del comparador. Revisar docs/pendientes-antes-v15.md y docs/CONSOLIDACION-14.md como antecedentes, sin descartar pendientes.

- 12-12-2026: 14.6 paso 1: integración del archivo ODbL en market-history.html mediante módulo assets/open-history.mjs; filtros, paginación, atribución, descarga y exclusión del optimizador. Pruebas de lógica y estructura añadidas a CI; pendiente resultado final y prueba de navegador real. No se modifica producción.

- 12-12-2026: 14.6-A02 regresión superada (49005544303). 14.6-A03 ejecución 49005664410 bloqueada durante instalación de Chromium: Playwright incompatible con Ubuntu 26.04. Fijado runner Ubuntu 24.04; pendiente nueva ejecución. No se ha probado aún la interfaz ni modificado producción.

- 12-12-2026: INC-001 resuelta: ejecución 49005760267 confirma instalación Chromium en Ubuntu 24.04. INC-002: prueba de búsqueda aceite esperaba 5, devuelve correctamente 8 (5 aceite, 2 atún en aceite, 1 tortas de aceite), contrastados con archivo original. Corregida expectativa en commit 24a0f8e384dc3d2dd85117ca1ecff6a52ec4c81a. Pendiente nueva ejecución completa; no se modificó lógica de búsqueda ni producción.

- 12-12-2026: INC-001 e INC-002 cerradas; navegador 49005854997 superado a 320/390/1280 px y fallo de carga simulado. Regresión 49005881976 superada. Preparados marcadores 14.6.19, caché y aviso de novedades. Pendiente verificar CI del release, publicar y validar iPhone físico. Siguiente: pruebas del comparador con cestas.

- 12-12-2026: 14.6.19 publicada (49006102563), seis escenarios básicos de cesta superados (49006150512). 14.6-A05.1/A05.2: validación de entradas malformadas, importes enteros seguros, rutas obligatorias válidas, límite de tiendas y desempates deterministas; módulo y código inline sincronizados. Nuevas pruebas pendientes de CI. Sin precios nuevos ni modificación de producción.

- 12-12-2026: 14.6-A05.1/A05.2 superadas en CI 49006396613. A05.3: selección de hasta 15 candidatos prioriza proveedores únicos y mejores precios por ingrediente antes de ranking global. Caso de 16 sucursales añadido; pendiente CI. El límite sigue siendo heurístico y no garantiza óptimo global. No se modifica producción.

- 12-12-2026: 14.6-A05.3 validada en CI 49006520737. A05.4: roadTrip ampliado de dos a cinco paradas, enumeración de hasta 120 órdenes, trayectos dirigidos, regreso obligatorio, descarte de conexiones inválidas y desempate por duración. Pruebas sintéticas añadidas. Módulo independiente: no conectado a proveedor ni interfaz; no acredita distancias reales. Pendiente CI y selección de proveedor autorizado sin coste.

- 12-12-2026: adaptador HeiGIT validado con respuestas simuladas (CI 49006807634). Documentación oficial confirma nuevo dominio api.heigit.org y endpoint /openrouteservice/v2/matrix/{profile}; requiere clave Standard. Fuentes: https://api.heigit.org/ y https://playground.heigit.org/. Bloqueo: sin clave, proxy autenticado ni prueba real. Mantener desactivado; no exponer credenciales en frontend, no enviar coordenadas automáticamente. Antes de activar: revisar condiciones/privacidad/cuotas, limitar solicitudes en servidor y verificar matriz real. Continuar consolidación del comparador con distancias rectas explícitas; no declarar rutas reales operativas.

- 12-12-2026: comparador probado en Chromium aislado a 320/390/1280 px (49007048968, éxito), conversión de unidades, envases, preferencias, ahorro y cesta incompleta con datos sintéticos. Preparada 14.6.20 (regresión 49007148660). Se conserva pendiente comercial local, rutas reales y validación física; avanzar a 14.7 sin declararlos resueltos.

- 12-12-2026: 14.6.20 desplegada (49007349020). 14.7.1: edición personal por lote, validación común para alta manual y edición, conservación de id, barcode, equivalencia e historial; no fusión ni migración de registros. Pruebas aisladas añadidas, pendiente CI y navegador. Otras vías de alta y edición familiar pendientes. Sin modificación de producción.

- 12-12-2026: edición personal validada CI 49007810916. Centralización habitAdd/habitAddBatch para altas personales, validación previa de lotes, rechazo de IDs repetidos, conservación de lista de compra y borrador ante rechazo. Pruebas añadidas; pendiente CI y navegador. Publicación de aportaciones comerciales de tickets sigue siendo operación externa separada, no transacción distribuida. Edición familiar pendiente.

- 12-12-2026: altas personales y protección de lotes/lista superadas (49007996503). Edición familiar implementada usando permiso can_pantry, identificador estable, versión del hogar y PATCH condicional; altas familiares incluyen ubicación y validación de fecha. Pruebas aisladas añadidas, pendiente CI, navegador y prueba real entre cuentas. Sin cambios de RLS ni datos de producción.

- 12-12-2026: 14.7.1: añadida prueba Chromium aislada del diálogo real de edición personal/familiar a 320/390/1280 px, persistencia local simulada, validaciones, lotes y conflictos mediante adaptador ficticio. Commits bc069eaa51b121c96da1e72e7b9c1c2f85fc061d y 37d8ea12a56271ae45a49b8ddb05c7853da003be. Escrituras verificadas; CI navegador 49008525635 y regresión 49008525633 pendientes de resultado. No acredita aplicación completa ni dos cuentas reales; sin cambios de producción o Supabase.

- 12-12-2026: 14.7.1 regresión 49008525633 y navegador 49008525635 superados; logs del trabajo 150741783724 confirman inventario aislado a 320/390/1280 px y comparador/histórico sin regresiones detectadas. Pendiente aceptación real entre cuentas y Safari físico. 14.7.2: catálogo existente conserva cantidad total pero no distingue número de envases y contenido individual; mantener qty como total compatible, no inferir metadatos de registros antiguos ni modificar precios o lotes automáticamente. Sin publicación.

- 12-12-2026: 14.7.2 primera implementación en rama inventory: alta manual personal con campos opcionales número de envases y contenido, qty total y packageFormat original. Sin migración, sin división automática de lotes, sin cambios de precios. Prueba aislada scripts/test-pantry-packages.mjs integrada en CI. Commits c2688415f1d69e9c5b273834c403d133cf214d9d, 502e11f146869ecc22ccbc9341c0d137e533df6e y 5a0046691148caf10ed4084d37bc860eae75e8c4. Pendiente CI, navegador del alta, coherencia al modificar unidad, consumo parcial, persistencia nube y extensión familiar. No publicar todavía.

- 12-12-2026: 14.7.2 desplegada (49009158036). 14.7.3: paquetes y consumo familiar con versión condicional, historial conjunto si permisos can_pantry y can_usage; sin historial cuando solo can_pantry. Regresiones 49009297779 y 49009457531 y navegador 49009423372 superados (fixtures aislados). Auditoría de backend/family-activity.sql: actor derivado de auth.uid(), lectura reservada al administrador, sin vínculo por producto; no introducir atribución manipulable desde cliente ni alterar RLS. Añadida prueba integración consumo/reposición real de funciones (03f714a4526d10f67abbba259d64e50d8054614b), pendiente CI. Atribución detallada por producto, pruebas reales entre cuentas y Safari físico pendientes. Sin cambios de Supabase ni publicación 14.7.3.

- Cierre candidato 14.7.3: altas de dos lotes con fechas distintas, escáner y foto individual, tickets con conservación de precio por línea y aviso de posible duplicado mediante SHA-256 (200 huellas). Regresión 49013625172 superada. Sin cambios SQL. Pendiente comprobar navegador final, publicación, pruebas Safari físico, cuentas familiares reales, atribución por producto en servidor y foto múltiple. Huella no es idempotencia distribuida; importaciones públicas no son transacción conjunta con inventario. Preparados index, SW y version.json 14.7.3. No declarar V15 estable.
