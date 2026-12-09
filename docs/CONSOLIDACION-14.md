# 14.5.6.0 — Registro de consolidación
Fecha: 2026-12-09. Base: 14.5.5.7, blob index.html 6e8fbad914be03bd6f6ba879b587d5385fdc122b.
## 1. Auditoría inicial
- Verificado: 2 bloques JavaScript válidos sintácticamente; 24 destinos de navegación con ramas de renderizado; 401 declaraciones de funciones detectadas. No equivale a pruebas de navegador.
- Supabase: 12 tablas públicas con RLS habilitado; 261 misiones y 6 recompensas; las otras 10 tablas están vacías. Asesor de seguridad sin alertas; rendimiento: 13 políticas con reevaluación por fila, 1 FK sin índice, 3 índices sin uso. No eliminar índices por falta de actividad en un proyecto nuevo.
- OAuth Google, Apple, Microsoft y Facebook desactivados explícitamente. Eliminación definitiva de cuenta y gestión de proveedores pendientes. Reconocimiento de alimentos e importación de recetas experimentales.
- Manifest presente; publicación y pruebas en dispositivos reales no verificadas.
## Orden de trabajo y criterios de cierre
1. Auditoría: inventario inicial y registro de incidencias (realizados); ampliar con pruebas funcionales durante los siguientes bloques.
2. Cuentas: registro, confirmación, acceso, recuperación, cierre, proveedores; comprobar con cuentas de prueba autorizadas, sin credenciales en repositorio.
3. Sincronización: persistencia, aislamiento, conflictos, recuperación entre dispositivos.
4. Hogar: invitación, aceptación, permisos, revocación y separación de datos.
5. Cocina: inventario, recetas, escáner, reconocimiento, voz y temporizadores; errores y alternativas manuales.
6. Economía: tickets, gastos, comparativas e histórico; fuentes y fechas reales.
7. Recompensas: moderación, puntos, canje, propiedad y persistencia; comprobar saldo insuficiente, duplicados y concurrencia.
8. Seguridad: revisar políticas efectivas, permisos, privacidad y optimización RLS/FK; no considerar el asesor como prueba exhaustiva.
9. Estabilidad: publicación, móvil, PWA, offline y regresiones.
## Reglas
No nuevas funcionalidades ni ampliaciones sociales hasta era 15.1 o posterior. No borrar funciones ni datos, ni contratar servicios sin autorización. Era 15.0 solo tras pruebas de aceptación. Registrar evidencia, bloqueo y resultado por incidencia. No declarar operativa una función solamente porque exista código.

## 14.5.6.1 — Cuentas (parcial)
- Auth.users: 0 registrados, 0 confirmados. Registro ahora usa PKCE y redirect explícito; errores de enlace visibles, contraseña limpiada, renovación concurrente unificada. Sintaxis y prueba simulada de tres renovaciones simultáneas correctas.
- Pendiente: verificar configuración SMTP y redirect en panel, registro/confirmación/login/recuperación/logout reales, proveedores externos. Conector no expone configuración Auth. No desactivar confirmación de correo ni contratar servicios. No cerrar fase 2.

## 14.5.6.2–14.5.6.3 — Autenticación (parcial)
- Site URL y Redirect URLs configuradas según capturas; registro por correo confirmado en Supabase (1 cuenta registrada, confirmada y con acceso). Correo de recuperación recibido, pero el cambio de contraseña falla al volver en otra pestaña; alternativa token hash programada, plantilla no editable sin SMTP personalizado. SMTP2GO rechazó correos personales; SMTP aplazado por decisión del propietario, que prioriza OAuth.
- Google OAuth creado y habilitado en Supabase según captura. Frontend habilitado en 14.5.6.3, caché actualizada, sintaxis comprobada y archivos releídos. Pendiente comprobar despliegue, acceso real y público objetivo de Google; no declarar cerrado el bloque. Facebook/Microsoft/Apple pendientes; no contratar servicios.

## 14.5.7.0 — Sincronización (parcial)
- Google validado: una identidad Google y una email en auth.identities, dos cuentas confirmadas. Facebook/Microsoft/Apple y SMTP aplazados por el propietario; acceso público Google no comprobado.
- RLS personal: SELECT/INSERT/UPDATE autenticados, propietario auth.uid(), excluye anónimos. Antes de pruebas: cero perfiles guardados.
- Guardado: reintentos limitados 2/4/8 s, reanudación online y protección ante respuesta de conflicto. No se añade persistencia local de datos privados; cerrar pestaña sin guardar sigue siendo riesgo. Pruebas simuladas: correctas (éxito, fallo red, conflicto, offline). Pendiente: despliegue, guardado real, aislamiento entre cuentas y recuperación en otro dispositivo. No cerrar fase.

### Validación real — 09/12/2026
- Propietario confirma instalación PWA iPhone y seis pruebas: apertura desde icono, Google, recuperación de siete alimentos, alta de producto en lista de compra, modificación de nombre de perfil, cierre y reapertura de aplicación.
- Supabase verificado en lectura: cuenta Google, siete alimentos, un producto de compra, nombre visible no vacío, versión 8 (anterior 6), guardado 17:32:13 UTC, último inicio 17:32:29 UTC. No se consultan nombres ni correos.
- Persistencia básica PWA aprobada por usuario y corroborada en servidor. Pendientes: sincronización real entre dos dispositivos, aislamiento funcional de cuentas y cierre offline con cambios pendientes. Continuar con hogar familiar sin dar por cerradas estas pruebas restantes.

## 14.5.8.0 — Hogar familiar (en validación)
- Auditoría: hogares e invitaciones vacíos; RLS restringe hogares a propietario/miembros aceptados y las invitaciones a emisor/destinatario. UPDATE por columna: no permite cambiar propietario ni identificadores; presupuesto y datos compartidos editables por miembros. No se modifican políticas ni datos personales.
- Frontend: confirma creación mediante respuesta del servidor, selecciona nuevo hogar, avisa de invitación duplicada y explicita separación de datos personales/compartidos. Sintaxis comprobada y caché actualizada.
- Pendiente validar despliegue, creación, invitación, aceptación, edición compartida y revocación entre dos cuentas reales; actualización por sondeo cada 15 segundos con pantalla familiar visible. No cerrar fase.

## 14.5.8.1 — Pantalla de acceso
- PWA 14.5.8.0 confirmada por captura, recuperación de 7 alimentos y 1 compra tras Google. Propietario solicita pantalla inicial separada.
- Añadida bienvenida, recuperación de sesión antes de mostrar cocina, Google, acceso/registro por correo con diálogo existente y modo invitado explícito. Tras salir vuelve a bienvenida. Se conserva almacenamiento de sesión actual; no se promete recordar sesión tras cierre completo. No se modifican datos ni esquema.
- Verificación de sintaxis y pruebas simuladas de estados inicial, autenticado, salida e invitado: correctas. Pendiente prueba visual PWA y acceso real, y pruebas familiares.

## 14.5.8.2 — Auditoría de cocina, primera pasada
- Propietario confirma pantalla de acceso 14.5.8.1. Hogares e invitaciones todavía 0; estado personal 1. No se crean hogares ni cuentas de prueba sin intervención del propietario.
- Motor de cantidades: 5 pruebas aisladas correctas (kg/g, incompatibilidad g/ml, faltantes por raciones, caducidad, asignación sin doble cómputo). Escáner: validación checksum antes de aceptar; formato de envase cero/no finito sustituido por valor manual inicial válido. Verificación de sintaxis y lectura posterior.
- Recetario: 261 recetas finales, 0 incidencias de estructura, 0 duplicados normalizados, 0 instrucciones breves, 0 ingredientes repetidos. No implica validación culinaria individual.
- Pendientes pruebas reales de cámara, voz, hogar entre cuentas, sesión persistente, economía, recompensas y regresiones. No declarar 70% alcanzado.

## 14.5.8.3 — Voz y economía
- Corregidos decimales con coma en dictado, meses fuera de rango y cesta vacía presentada como total cero. Diez pruebas aisladas correctas: cantidad decimal, segundo alimento, medio litro, mes inválido, comparación de periodos equivalentes, total de ticket, totales ambiguos, exclusión de total en líneas de ticket, cesta vacía y compra mixta. Sintaxis correcta.
- Pendientes micrófono real, OCR de fotografías, temporizadores en iPhone, verificación externa de precios, hogar y pruebas de seguridad. No se modifican datos ni esquema.

## 14.5.8.4 — Misiones y recompensas
- Auditoría de servidor: 261 misiones, 6 premios activos, 0 aportaciones y 0 canjes. Revisados triggers de envío, revisión y canje, restricciones únicas de usuario/receta, primera foto y usuario/premio, y bloqueos transaccionales. 12/12 tablas públicas con RLS. Sin cambios de esquema ni datos.
- Cliente: comprueba que la retirada devuelve exactamente el ID solicitado. Ocho pruebas aisladas correctas de saldo, límites, niveles y exclusión de aportaciones pendientes o ajenas. Sintaxis correcta, versión y caché releídas.
- Pendiente validar realmente moderación, concurrencia, canjes, consentimiento y publicación con cuentas autorizadas. RLS y triggers revisados no sustituyen pruebas negativas reales. No cerrar fase.

## 14.5.8.5 — Temporizadores y asesores
- Nueve pruebas aisladas de temporizadores adicionales correctas (inicio, tiempo restante, nombre duplicado, duración mínima, pausa, reanudación, vencimiento, aviso único, formato). Corregida carrera al pausar temporizador principal vencido; prueba aislada correcta. Sintaxis y versiones comprobadas.
- Asesores actuales: 1 alerta de protección de contraseñas filtradas desactivada, 13 avisos initplan (varias políticas ya contienen SELECT; no modificar automáticamente), 1 FK sin índice y 3 índices familiares sin uso. No se eliminan índices ni se alteran políticas sin pruebas de equivalencia. Pendiente optimización FK y verificación de coste/configuración de protección de contraseñas.
- Pendiente comprobar alarmas reales en iPhone, funcionamiento tras bloqueo de pantalla, y regresiones. No se garantizan avisos con app cerrada. Sin modificaciones de datos ni esquema.

## 14.5.8.6 — Recuperación de sesión y rendimiento
- Se conserva el refresh token de sessionStorage ante desconexión o fallo temporal de servidor; respuesta HTTP 400/401/403 invalida la sesión. Botón de reintento en bienvenida. Cuatro pruebas aisladas correctas. No se amplía persistencia a localStorage; cierre completo sigue pendiente.
- Migración reward_redemptions_fk_index aplicada y verificada mediante pg_indexes: índice kitchen_reward_redemptions_reward_code_idx sobre reward_code. No modifica permisos ni filas. Pendiente reejecutar asesores y validar políticas initplan antes de alterarlas.
- Código y caché 14.5.8.6 releídos. Pendientes publicación real, pruebas de red en iPhone, hogar, moderación, cámara, voz y sincronización multidispositivo. Avance estimado, no certificación.

## 14.5.8.7 — Aislamiento y guardado al salir de primer plano
- Pruebas SQL de lectura bajo rol authenticated con claims simulados dentro de transacciones revertidas: propietario ve 1 fila, otra cuenta 0, identidad anónima 0. No se devuelven datos personales ni se modifican filas. No equivale a prueba de escritura ni de acceso real entre dispositivos.
- Guardado: reinicia contador de reintentos ante nuevas modificaciones e intenta enviar cambios pendientes al ocultar la app, si hay red, sesión y no existe conflicto ni petición en curso. Seis pruebas aisladas correctas de condiciones de ejecución. No garantiza persistencia si iOS suspende la petición ni si se cierra offline.
- Sintaxis correcta, código/caché releídos. Pendientes pruebas reales PWA y hogar, persistencia tras cierre completo, optimización de políticas y pruebas de moderación. No se modifican datos ni permisos.

## Auditoría familiar — corrección de servidor posterior a 14.5.8.7
- Escritura personal con claims simulados y rol authenticated: propietario 1 fila, otra cuenta 0; rollback y versión original 8 comprobada.
- Creación de hogar con nombre únicamente correcta; ID explícito rechazado por permisos de columna (esperado). Prueba de invitación detectó recursión RLS 42P17.
- Migración break_household_invite_policy_recursion aplicada: helper booleano de propiedad en esquema privado, SECURITY DEFINER con search_path vacío, acceso restringido a authenticated y verificación de auth.uid y no anónimo. Política invite_create conserva requisitos de propietario e invitación no aceptada. Documentación oficial RLS consultada.
- Repetición transaccional: creación e invitación correctas, antes de aceptar 0 hogares visibles, después 1, edición compartida 1 fila, tras abandonar 0. Rollback confirmado: 0 hogares y 0 invitaciones persistentes. Asesor de seguridad conserva únicamente advertencia de contraseñas filtradas. Pendiente comprobar UI real, revocación por propietario, invitaciones vencidas y concurrencia. No se modifica frontend ni versión PWA.

## 14.5.8.8 — Validación familiar avanzada
- Transacción de prueba con dos identidades existentes simuladas: edición con versión vigente 1 fila, versión obsoleta 0, aceptación caducada 0, vigente 1, revocación por propietario 1, lectura y escritura tras revocación 0. Rollback confirmado: 0 hogares e invitaciones. Pruebas secuenciales, no concurrencia real.
- Cliente: confirmación explícita de respuesta de invitación (hogar, destinatario y estado pendiente) y bloqueo de autoinvitación insensible a mayúsculas. Cuatro pruebas aisladas correctas, sintaxis y caché verificadas.
- Pendiente uso real entre dispositivos, moderación y canje, sesión persistente y pruebas de cámara/voz. Sin cambios en datos personales ni permisos en esta fase.

## Auditoría transaccional de misiones y recompensas (14.5.8.8)
- Catálogo: 261 misiones (154 sin foto asignada, 107 con foto) y 6 premios activos. Permisos por columna impiden asignar puntos o coste desde el cliente.
- Pruebas SQL revertidas, con dos identidades simuladas y moderador temporal: dos aportaciones pendientes con cero puntos; canje sin saldo rechazado; autoaprobación sin filas; moderación autorizada asigna 200 puntos; canje legítimo cuesta 150. Segunda prueba: sexta aportación pendiente rechazada, canje duplicado rechazado, gasto superior al saldo rechazado y saldo final 350 tras ganar 500 y gastar 150.
- Verificación posterior: cero contribuciones, canjes y moderadores persistentes. Se usaron cadenas de imagen sintéticas para probar permisos y contabilidad, no fotografías reales. No se prueba decodificación JPEG, publicación, concurrencia real ni UI. No se cambian código, esquema ni versión PWA.

## Era 15.1 — Ampliación de recompensas solicitada por el propietario
- Nuevas misiones: aportación de recetas originales completas y recomendación de la aplicación a amigos. Reservadas para después de consolidar 15.0, según reglas de auditoría.
- Propuesta pendiente de validación: receta completa aprobada 200 puntos, fotografía original +100 (sin doble premio por la misma foto), información nutricional verificada +50, consejos de preparación y conservación +25; máximo 375. Requisitos: nombre, categoría, origen, ingredientes y cantidades/unidades, comensales, tiempos, pasos detallados, alérgenos conocidos, foto original. Moderación independiente, detección de duplicados y derechos de contenido.
- Referidos: enlace/código individual, 100 puntos por nuevo usuario confirmado con actividad mínima; hitos únicos acumulables 5/+250, 10/+500, 25/+1500, 50/+3000. Criterio de actividad por definir; sin autoinvitaciones, duplicados ni puntos por clics; atribución única y controles de abuso en servidor. No exponer contactos ni exigir acceso a agenda.
- Puntos propuestos, no aprobados definitivamente. No implementado; sin cambios de código ni base de datos. No aumenta porcentaje de consolidación.

## 14.5.8.9 — Validación económica y catálogo
- Catálogo externo leído desde GitHub: 41 ofertas de seis cadenas, fechas de consulta 2026-12-09; no se verifican precios ni disponibilidad externa real en esta intervención.
- Cliente: rechaza resultados no finitos y cantidades de envases fuera del rango entero seguro; valida fechas calendario y orden consulta/vencimiento. Siete pruebas aisladas correctas, incluido catálogo existente, fecha inválida, año bisiesto, overflow, envases completos, precio negativo y precisión decimal. Sintaxis correcta.
- Pendientes pruebas reales de tickets OCR, precios, sesiones persistentes, PWA, publicación de fotos y concurrencia. No se modifican datos ni esquema. Porcentaje de avance orientativo, no criterio de aceptación.

## 14.5.8.10 — Resiliencia de la PWA y puerta de aceptación
- Service worker: navegación normal con HTTP 5xx recurre a la copia local si existe; respuestas 404 conservadas, callbacks con code/error no sustituidos por caché ante 5xx; no se guardan respuestas de navegación con parámetros en la caché general. Fallo de escritura de caché no impide entregar respuesta de red. Seis pruebas con entorno simulado correctas; sintaxis comprobada.
- Manifest e icono SVG presentes y coherentes con rutas del service worker. Verificación posterior de código y caché en GitHub. No se acredita despliegue en dispositivo ni persistencia del login tras cierre completo.
- Puerta de aceptación 15.0 pendiente: iPhone instalado, actualización, login/recuperación y cierre, sincronización entre dispositivos, pérdida de red y restauración, hogar con dos cuentas, escáner/cámara/voz, ticket real, temporizadores, publicación/moderación y canje de fotos reales. Advertencia contraseñas filtradas y optimizaciones RLS pendientes. No se declara 100% ni se cambian datos/esquema.

## Requisito de aceptación 15.0 — Diagnóstico y reporte de fallos
- Solicitud del propietario: reporte automático de fallos de usuarios reales y canal manual de incidencias. Prioridad antes de 15.0.
- Diseño propuesto: eventos técnicos con códigos predefinidos, módulo, versión, hora, plataforma general, frecuencia y estado; no almacenar mensajes arbitrarios de excepciones, URLs completas, tokens, correos, fotos, recetas privadas ni datos de despensa. Aviso de privacidad, opción de desactivar diagnóstico, límites de frecuencia, deduplicación, retención limitada y acceso administrativo restringido. Reporte manual voluntario con aviso de no incluir datos personales.
- Panel de incidencias con prioridad, recuento, primera/última aparición, estado y versión de reparación. Validar permisos de escritura/lectura, fallos de red y evitar recursión del propio reportero. No reparar automáticamente código de producción sin revisión y pruebas.
- Pendiente implementación y pruebas; no se han modificado código ni esquema en esta intervención.

## 14.5.8.11 — Primera fase de diagnóstico
- Migración privacy_preserving_diagnostics aplicada: tabla RLS con INSERT limitado a código, versión y plataforma; identificador de cuenta y hora generados por servidor; sin SELECT para usuarios. Trigger privado con límite 20/día y deduplicación 5 minutos. Prueba SQL: dos eventos iguales generan una fila, lectura y código no permitido bloqueados; rollback deja cero eventos.
- Cliente: consentimiento voluntario por navegador (desactivado por defecto), informe manual por categoría, eventos automáticos runtime/rejection/sync/family/PWA, solo con sesión y conexión. Seis pruebas aisladas correctas de consentimiento, manual, código inválido, deduplicación y campos enviados. No se envían mensajes ni trazas. No se garantiza capturar fallos de login sin sesión, cámara, voz o temporizadores automáticamente.
- Código/caché releídos en GitHub. Pendiente prueba desde iPhone, panel administrativo, retención automática (pg_cron no instalado), alertas y validación límite diario. No se contratan servicios. Changelog markdown no accesible; documentación RLS consultada.

## Diagnóstico — registro administrativo privado
- Límite diario validado en transacción: 20 informes aceptados y 21.º bloqueado; rollback sin residuos.
- Migración private_diagnostic_incident_register aplicada: tabla privada de estados y vista security_invoker agregada por código, versión y plataforma; ventana de 30 días. Sin acceso de esquema para anon/authenticated. Estados pendiente, investigación, reparado y reabierto calculado cuando hay un informe posterior a la reparación en el mismo grupo. La vista no expone IDs de cuentas.
- Prueba reversible confirma los cuatro estados, recuento y aislamiento de esquema. Cero eventos e incidencias persistentes tras la prueba. No prueba reaparición entre versiones diferentes; queda pendiente correlación transversal de versiones, panel visual, alertas y purga programada. Sin cambios frontend; versión 14.5.8.11.

## Diagnóstico — retención programada
- pg_cron 1.6.4 habilitado; job kitchen-diagnostics-retention activo, 17 3 * * * (hora del servidor). Elimina exclusivamente eventos de diagnóstico de más de 30 días. No elimina registro administrativo ni datos de cocina. Primera ejecución programada aún no comprobada.
- Prueba reversible del filtro temporal: evento de 31 días eliminado y de 29 días retenido; sin residuos de prueba. Pendiente clasificación de gravedad, panel, alertas, correlación entre versiones y comprobación de ejecución cron. No se contrató servicio nuevo ni cambió versión frontend.

## Diagnóstico — prioridad automática y vigilancia
- Migración diagnostic_incident_priority aplicada: vista privada security_invoker con niveles critical/high/medium/low por código, cuentas afectadas, frecuencia y reapertura. Prueba reversible confirma runtime_error en 3 cuentas critical, sync_failed high, manual_camera medium, manual_general low; cero eventos tras rollback.
- Trabajo de retención sigue activo. Intento de crear vigilancia horaria independiente rechazado por límite de cinco automatizaciones activas. No se modifican tareas existentes; pendiente integración autorizada o alternativa. Panel visual y correlación transversal de versiones pendientes. Versión frontend sin cambios 14.5.8.11.

## 14.5.8.12 — Panel privado de mantenimiento
- Clasificación de gravedad creada previamente y validada con cuatro categorías en transacción reversible; no se activa vigilancia ChatGPT por decisión del propietario.
- Migración diagnostic_dashboard_read_access aplicada: lista privada de mantenedores vacía, funciones privadas con autorización explícita y RPC público security invoker; respuesta agregada de hasta 200 grupos en 30 días sin identificadores. Pruebas SQL: mantenedor temporal ve grupo, usuario normal recibe authorized=false e items vacíos, anon sin EXECUTE; rollback deja cero eventos y cero mantenedores. Acceso de esquema authenticated necesario para funciones, tablas/vistas privadas sin grants de lectura.
- Ajustes incluye Centro de mantenimiento para usuarios conectados, consulta protegida y limpieza al salir. Cinco pruebas simuladas: acceso denegado, lista vacía, escape de contenido, limpieza y ocultación para invitado. Código y caché 14.5.8.12 releídos. Pendiente identificar expresamente cuenta administradora, probar REST/iPhone, gestión de estados desde interfaz y correlación de versiones. No se asignaron privilegios permanentes ni contrataron servicios.

## 14.5.8.13 — Gestión de incidencias y detección específica
- Migraciones diagnostic_incident_state_management y diagnostic_camera_voice_codes aplicadas. RPC público invoker y función privada con autorización explícita; solo grupos existentes de últimos 30 días, estados pending/investigating/fixed y versión de reparación válida. Pruebas SQL: investigación y reparación permitidas; versión inválida, grupo inexistente y usuario normal rechazados; anon sin EXECUTE. Sin residuos ni mantenedores permanentes.
- Cliente: botones de gestión con confirmación, validación de versión, recarga tras éxito y limpieza al salir. Cuatro comprobaciones simuladas correctas de controles, versión inválida, petición válida y bloqueo tras limpiar. Captura selectiva de fallos de arranque de cámara y voz; excluye denegación ordinaria de cámara y errores de voz no seleccionados. Respeta consentimiento y sesión. Nuevos códigos aceptados y clasificados medium en prueba reversible SQL. No se envían audio ni imágenes.
- Código y caché releídos, sintaxis comprobada. Advisor mantiene dos INFO de tablas privadas sin políticas deliberadamente y WARN contraseñas filtradas previo. Pendiente administrador real, prueba REST/dispositivo, correlación entre versiones y verificación cron real; alertas aplazadas. No se contratan servicios.

## Diagnóstico — regresiones entre versiones
- Migración diagnostic_cross_version_regressions aplicada. Comparación numérica de versiones; un código en la misma plataforma posterior a una reparación, en versión igual o superior a la corregida, se marca como posible reapertura si no tiene estado propio. No se afirma identidad causal de errores genéricos.
- Prueba reversible: versión antigua pendiente; versión corregida y posterior reabiertas; comprobación independiente de otra plataforma. La primera prueba reveló que deduplicación por cuenta/código/versión agrupa plataformas en cinco minutos; segunda prueba usa dos cuentas. Cron activo sin ejecución histórica todavía. Sin cambios frontend, versión 14.5.8.13; pendiente validación real y autorización del administrador. Alertas aplazadas.

## Validación real — diagnóstico y autorización
- iPhone confirmó interfaz 14.5.8.13 mediante enlace con parámetro; icono instalado anteriormente permanecía en 14.5.8.1. Primer informe manual_general iOS recibido 2026-12-09 18:44:27 UTC. Se autoriza exclusivamente cuenta Google emisora, coincidente con cuenta original de pruebas, tras petición de continuar; un mantenedor verificado, sin publicar identificadores. Pendiente prueba visual y gestión real desde iPhone, actualización del icono y captura automática real.

## 14.5.8.14 — Descubrimiento seguro de actualizaciones
- Ciclo manual real de diagnóstico confirmado en iPhone: informe general recibido, consulta administrativa, investigación y cierre con versión 14.5.8.13. No representa reparación de un fallo real.
- Corregido el entorno de pruebas de regresión: stub de window.addEventListener; ejecución GitHub Actions 48376989269 concluida correctamente.
- Nuevo version.json 14.5.8.14, detección de versiones mediante consulta de red con parámetro temporal y sin caché, al iniciar, regresar a primer plano, recuperar conexión y manualmente en Ajustes. Actualización explícita con confirmación; bloqueada con operaciones personales/familiares pendientes o preparación activa. Cinco pruebas aisladas de comparación de versiones y sintaxis de scripts correctas. Código, caché y marcador verificados en repositorio.
- Pendiente comprobar despliegue web y actualización en PWA iOS real; clientes anteriores a 14.5.8.14 necesitan recibir primero esta versión. No se afirma actualización automática integral; detección automática y aplicación voluntaria. Sin cambios en datos ni servicios de pago. Captura automática real, cron y otras pruebas de aceptación 15.0 pendientes.

## 14.5.8.15 — Avisos de actualización en Inicio
- iPhone confirmó botón Buscar actualizaciones de 14.5.8.14 y respuesta de versión vigente. Nueva versión incorpora aviso en Inicio, detalles de instalada/publicada/última consulta correcta y validación de marcador; protección ampliada para formularios enfocados, importación y carga de nube. Siete pruebas simuladas correctas de aviso, detalles, render, bloqueo de cambios, navegación, marcador inválido y versión vigente. Sintaxis correcta. Código, caché y version.json releídos. Pendiente comprobar despliegue y transición real desde PWA iOS con conservación de datos; sin cambios de base de datos.
