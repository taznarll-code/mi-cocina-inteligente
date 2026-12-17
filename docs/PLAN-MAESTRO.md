# Plan maestro — Mi Cocina Inteligente

Fecha base: 2026-12-16. Aprobado por Thor como referencia de continuidad del proyecto.

## Misión
Asistente integral de alimentación y economía doméstica: identificar, organizar, aprender, planificar, comprar, cocinar, aprovechar y ahorrar. Recomendaciones basadas en existencias, necesidades y precios verificables, sin confundir valor estimado con ahorro real.

## Normas de trabajo
- Revisar lo existente antes de desarrollar; evitar duplicidades.
- Trabajar por bloques, desarrollar, probar, corregir, integrar, publicar y verificar.
- No declarar terminado algo solo por estar programado, ni confundir rama principal con producción.
- Registrar evidencia, bloqueos y decisiones. Priorizar seguridad, privacidad e integridad de datos.
- No contratar servicios de pago sin autorización explícita.
- Actualizar este documento al cerrar cada bloque. Si hay un bloqueo externo, registrarlo y continuar únicamente con tareas independientes y seguras.

## Línea base verificada el 16/12/2026
- Versión identificada en código y caché PWA: 14.36.0; versión efectivamente desplegada aún no verificada.
- index.html: 1.155.176 caracteres, 823 declaraciones de funciones identificadas; arquitectura monolítica.
- Cocina, recetas, despensas personal/familiar, lotes, caducidad, planificación, compras, tickets, gastos, ahorro, comunidad, administración: desarrollados con madurez desigual; falta aceptación completa.
- Supabase: 21 tablas públicas con RLS; 3 Edge Functions Premium sandbox. Avisos: 21 funciones públicas SECURITY DEFINER ejecutables por autenticados, protección contra contraseñas filtradas desactivada, 16 tablas privadas con RLS sin políticas (revisar intención), 6 claves foráneas sin índice de cobertura, 23 avisos de optimización RLS. No equivalen por sí mismos a vulnerabilidades confirmadas.
- Transferencia de administración familiar: SQL probado en transacciones revertidas; HTTP anónimo denegado; prueba con sesión real pendiente. RPCs sin EXECUTE para anon/authenticated y bandera de interfaz false. No activar hasta superar aceptación.
- Catálogo: 86 referencias (22 dentro de vigencia, 64 caducadas), 484 históricas; 0 nacionales vigentes confirmadas, 0 observaciones de sucursal. No inferir disponibilidad local.
- Monitor: 11 fuentes configuradas, 7 devolvieron enlaces en prueba (41 enlaces); estado persistido anterior aún no actualizado.
- Extractor HTML: rama market-publication-candidates, commit 27d51f1b61c23ca36c3462e4d50916dff7224369, ejecución 49835770983 superada: 24 páginas, 23 candidatos sin verificar, 9 páginas con candidatos, 7 sin precios extraíbles, 8 inaccesibles. No integrado en main en el momento de la auditoría. No publica precios.
- Mejoras de diagnóstico de cestas, lotes personales/familiares, recetas por caducidad, valoración económica y auditor de catálogo integradas en main (PR 100–106, según alcance); publicación efectiva por comprobar.
- No se han contratado servicios adicionales durante estos avances; facturación real no auditada.

## Hoja de ruta (orden de trabajo)
### Fase 1. Consolidación técnica — ACTUAL
- [ ] Inventariar ramas, pruebas y diferencias main/producción; consolidar cambios pendientes seguros.
- [ ] Auditar autorización interna de las 21 funciones privilegiadas, pruebas de denegación y aislamiento; revisar avisos restantes.
- [ ] Probar autenticación, recuperación, cierre de sesión y hogares con cuentas de prueba reales; transferencia queda cerrada hasta validación.
- [ ] Comprobar copias de seguridad y restauración en entorno seguro; documentar reversión.
- [ ] Preparar versión consolidada, pruebas de regresión, publicación y verificación de versión efectiva en ambos alojamientos, PWA y móvil.

### Fase 2. Inteligencia comercial
- [ ] Completar extractor HTML y revisión de candidatos; PDF/imágenes cuando sea necesario.
- [ ] Validar productos, unidades, fuentes, vigencia y ámbito geográfico.
- [ ] Mejorar cobertura local (Mallorca primero), precios por sucursal y actualización periódica.
- [ ] Verificar comparaciones de cestas reales, desplazamientos y ahorro efectivo.

### Fase 3. Inteligencia alimentaria
- [ ] Validar predicción de consumo, productos abiertos y menús adaptativos.
- [ ] Mejorar aprovechamiento y nutrición con criterios verificables.
- [ ] Medir desperdicio y ahorro sin atribuciones falsas.

### Fase 4. Experiencia de usuario
- [ ] Simplificar navegación y configuración inicial; móvil y accesibilidad.
- [ ] Medir rendimiento y modularizar progresivamente sin regresiones.
- [ ] Asistente conversacional y recomendaciones oportunas.

### Fase 5. Preparación comercial
- [ ] Auditar Premium, pagos/suscripciones en pruebas y condiciones legales/privacidad.
- [ ] Pruebas con usuarios externos, costes e ingresos reales.
- [ ] Definir modelo gratuito/Premium y lanzamiento sin comprometer imparcialidad.

## Criterio de cierre
Cada tarea debe tener evidencia de implementación, pruebas pertinentes, integración, publicación cuando proceda y verificación; si no aplica un paso, documentar por qué. No usar porcentajes arbitrarios de avance. Una tarea bloqueada no se marca como completada.

## Próxima acción
Consolidar inventario de cambios pendientes empezando por extractor de publicaciones y verificar estado de los alojamientos. Después priorizar auditoría de funciones privilegiadas antes de nuevas prestaciones.

## Referencias
- Producción: https://mi-cocina-inteligente.taznarll.workers.dev/
- GitHub Pages: https://taznarll-code.github.io/mi-cocina-inteligente/
- Repositorio: https://github.com/taznarll-code/mi-cocina-inteligente
- Pruebas: https://github.com/taznarll-code/mi-cocina-inteligente/actions

## Registro de consolidación — 2026-12-16
- PR 107 integrada y extractor HTML verificado en main; candidatos no publicados. Ejecución 49835770983 superada.
- Inventario de 23 PR antiguas abiertas: comparación individual por SHA contra main.
- Sin commits exclusivos (18): #96, #95, #94, #92, #91, #90, #89, #88, #87, #86, #85, #84, #83, #82, #81, #80, #79, #78. No requieren nueva fusión; conservar trazabilidad.
- Con commits exclusivos (5): #93 (laboratorio gateway), #76 (privacidad/despliegue), #67 (revisión comercial), #41 (tickets Baleares), #35 (diagnóstico despliegue/auth). Revisar cambios concretos antes de fusionar o cerrar.
- No se han cerrado PR ni alterado producción en esta revisión. Paso 1 sigue abierto: resolver cinco propuestas y verificar alojamientos.

- PR #93 resuelta y cerrada sin fusionar: laboratorio anterior sustituido por test-gateway.sql, test-client-role.sql y prueba de integración restringida en main. No borrar rama ni activar transferencias. Pendientes exclusivas: #76, #67, #41, #35.

- PR #76 revisada: contiene privacidad.html (borrador no definitivo) y cambios de empaquetado/publicación. main no contiene página independiente; test-advertising-status.mjs verifica estado desactivado incluso con flag true. Mantener PR abierta y bloquear fusión/publicidad hasta verificar responsable/contacto, bases jurídicas, proveedores y transferencias, conservación, derechos/supresión y consentimiento cuando corresponda. Trasladar aceptación legal a fase 5; no sustituir la revisión legal por un borrador. Siguiente revisión técnica: #67. PR #41 y #35 pendientes.

- Privacidad: PR #108 integrada (registro interno y control publicitario CI); PR #109 integrada (laboratorio PostgreSQL, ejecución 49862080875 superada).
- Protección de hogares instalada en Supabase el 16/12/2026: kitchen_households_owner_id_fkey cambió de ON DELETE CASCADE a ON DELETE RESTRICT. Ensayo transaccional con ROLLBACK seguido de instalación atómica validada. Consulta posterior confirma restricción validada, 2 hogares antes/después, 0 huérfanos. No se eliminaron cuentas. No se modificaron RLS ni permisos.
- SQL aplicado: ALTER TABLE public.kitchen_households DROP CONSTRAINT kitchen_households_owner_id_fkey, ADD CONSTRAINT kitchen_households_owner_id_fkey FOREIGN KEY(owner_id) REFERENCES auth.users(id) ON DELETE RESTRICT; ejecutado con lock_timeout 3s y statement_timeout 15s, comprobación previa/posterior. Reversión técnica posible restaurando CASCADE, no recomendada por riesgo de pérdida familiar.
- Supresión de cuentas sigue desactivada: falta procedimiento autenticado de solicitud/confirmación, revocación de sesiones, tratamiento de hogares y datos retenidos, pruebas completas. No publicar política definitiva ni publicidad hasta aceptación legal.

- Supresión de cuentas: PR #110 y #111 integradas, laboratorios de solicitud y revocación superados. Ensayo reversible de preflight contra Supabase real superó creación y controles de denegación; rollback confirmado. SQL documentado en docs/account-deletion-preflight-review.sql. Falta prueba positiva con sesión real, rol mínimo, visibilidad de todos los hogares propios, integración de solicitud y revocación efectiva. No se ha habilitado borrado ni nuevo acceso.

- Infraestructura privada de solicitudes de supresión instalada y verificada en Supabase el 16/12/2026. Código aplicado: docs/account-deletion-private-install.sql (4e3dcc1ac28849a542f0ee1bd9d4e0cf0e7ac92f). Esquema privado, tabla requests con RLS, rol NOLOGIN/NOBYPASSRLS, función request_action; cero solicitudes, dos hogares conservados, ejecución anon/authenticated/service_role denegada. Sin RPC pública, sin borrado ni revocación efectiva. Pendiente auditoría posterior, retención/caducidad, pruebas HTTP autenticadas y concurrencia antes de habilitar cualquier acceso.

- Pausa temporal autorizada por Thor: retomar obligatoriamente el laboratorio Auth HTTP aislado (rama account-auth-isolated-http, ejecución 49873182637, SHA 64dc951e4e110223aa3f7f99c526874fed75e3f9). Revisar resultado, corregir fallos y verificar antes de habilitar supresión. PR #112 concurrencia integrada; limpieza cron job 3 activa, primera ejecución pendiente de verificar. Mientras se ejecuta, continuar revisión comercial PR #67, después #41 y #35. No activar eliminación ni publicidad.

- Consolidación posterior: #67 cerrada como redundante (pruebas comerciales en main superadas); #41 integrada (5eab00b97db0fbc7f4561ce66a6d04ce5ee4e566, cinco suites superadas); #35 integrada (beb8425bd464077b3bf42a0abbed43f375a9f925, diagnóstico Cloudflare 49874646653 superado, E03 no reproducido con token sintético). Publicación efectiva en Cloudflare pendiente de verificación. Laboratorio HTTP aislado 49873182637 superado (login, aislamiento, solicitud, confirmación, cancelación, logout y JWT revocado); PR #113 abierta para conservarlo, pendiente CI nueva. Auditoría SQL de producción: 0 solicitudes, 2 hogares, RLS activa, rol restringido, sin acceso público ni permisos de borrado. Cron job 3: primera ejecución 16/12/2026 18:37 UTC, succeeded. No activar eliminación ni publicidad; falta aceptación positiva en producción y revisión de gateway, retención y revocación.

- Cierre de sincronización pública: #113 integrada (bf851855), laboratorio Auth HTTP superado; #114 integrada (8aa4e5e9), guard administrativo acepta propietario y deniega usuario ordinario con sesión real, anónimo, token inválido y sesión revocada en entorno local. Auditoría SQL de producción: 21/21 funciones privilegiadas denegaron identidad sintética sin sesión válida en transacción de solo lectura revertida; no equivale a aceptación HTTP positiva en producción. Cloudflare actualizado mediante 894dff6, ejecución 49876747035 superada; versión Worker fafff1d5-66e1-4f5a-bf93-96a975ba7701. Auditoría independiente 49876524881, reejecución 16/12/2026 18:51 UTC: 10/10 SHA-256 coincidentes en Cloudflare y GitHub Pages (index, versión, SW, manifest e inventario); #115 integrada (bd1bdb41). No se ha habilitado eliminación de cuentas ni Google Places ni publicidad. Pendientes: aceptación Auth/transferencia en producción, auditoría de copias/restauración, revisión de retención y aceptación móvil real; continuar fase 1 sin activar funciones sensibles.

## Consolidación — 2026-12-17
- Respaldo: #116–#120 integradas; R2 privado EU, recuperación integral sintética 49893018427 superada; límite lógico interno 1 GB, reserva propuesta 100 MB, no límite de facturación. Clave privada definitiva y credenciales de exportación pendientes; ninguna copia real ni programación activada.
- Índices: #121 integrada (00a44b0d), nueve candidatos verificados en PostgreSQL 17.12, ejecución 49982495275. RLS: #122 integrada (2f5a4bf7), tres cambios de initplan verificados en PostgreSQL 17.12, ejecución 49982499987. Ambos SQL son de revisión; no instalados en producción. Docker Hub bloqueó pruebas anteriores; Ubuntu 24.04 y repositorio firmado PGDG resolvieron el bloqueo.
- Índices sin escaneos: 19, de los que 16 son únicos o respaldan restricciones; conservar los otros tres (40 KiB) por su utilidad prevista y porque idx_scan=0 no demuestra inutilidad. Ningún índice eliminado.
- Invitaciones familiares: conservar las dos políticas UPDATE permisivas; verificadas restricciones de columnas y guardas de aceptación, permisos y nombre. Pendiente aceptación HTTP real y pruebas conjuntas; no ampliar permisos.
- 16 tablas privadas RLS sin políticas: ningún permiso directo de tabla o columna para anon/authenticated; nueve funciones privadas SECURITY DEFINER ejecutables por authenticated, ninguna por anon. Revisadas definiciones: autorización específica presente, validación de sesiones y estado de cuenta desigual. Preparado validador privado en rama privileged-session-guard-review, SHA 2c9d56b12b69f60f1bff24a1991d2bb1bd15c0cb; laboratorio 50107391071 pendiente de resultado al registrar. No instalar ni modificar callers hasta verificar pruebas sintéticas y HTTP reales y conservar contratos de retorno. No habilitar supresión, publicidad ni Premium comercial.
- Próxima prioridad: terminar validación de sesiones y revisar retención de datos, especialmente supresión y copias. Mantener bloqueada instalación SQL de producción hasta respaldo real verificado y aprobación correspondiente.

## Consolidación de sesiones y retención — 2026-12-17
- #123 integrada (93a8da8f): validador privado de sesión, laboratorio PostgreSQL 17 superado. #124 integrada (17a01ca3): limpieza de solicitudes caducadas en laboratorio, conservación de usuarios y hogares e idempotencia. Auditoría previa de cron 3: 23/23 ejecuciones correctas en 48 horas, 0 solicitudes y 2 hogares conservados; no demuestra eliminación de una fila real caducada.
- #125 integrada (702ce9ba): aceptación del validador por HTTP con Auth local auténtico, ejecución 50108960806 superada; aislamiento y revocación global comprobados. #126 diagnóstico (58d1dc69), #127 Premium (86905184), #128 referidos (32e29b92): controles centrales revisados e integrados en GitHub; laboratorios individuales 50109783411, 50110218430 y 50110823075 superados. No son migraciones de producción.
- Laboratorio conjunto en rama privileged-modules-http-acceptance: ejecución 50111693820 superada, registro explícito PASS de las nueve entradas por HTTP con Auth local, usuario autorizado y ordinario, aislamiento, restricciones comerciales y cierre de sesión. Emplea tablas simplificadas, identidad de demostración ficticia y gateway exclusivo de laboratorio; no equivale a aceptación de API real alojada ni a cobertura íntegra de datos y vistas de producción.
- Reversión: definiciones originales de diagnóstico, Premium y referidos conservadas. Ensayo de referidos superado; nueva ejecución conjunta 50112121302 pendiente al registrar este punto. Validar restauración exacta de cuerpos, propiedad, ACL y conservación de datos ficticios antes de integrar la rama. Regresiones generales de las dos últimas actualizaciones superadas.
- Bloqueos vigentes: exportación real cifrada y recuperación independiente con clave definitiva, aprobación de instalación, aceptación móvil y HTTP alojada con cuentas de prueba controladas. No modificar funciones reales, activar supresión, publicidad, recompensas o Premium comercial. No programar copias reales sin verificar credenciales, custodia y límites de coste.
