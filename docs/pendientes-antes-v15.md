# Control de pendientes antes de v15

14.3: publicada y pruebas automáticas aprobadas.

## 14.4.1 Temporizadores simultáneos
- [x] Temporizadores independientes con nombre y controles.
- [x] Creación y control por voz; conservación entre pasos.
- [x] Avisos identificados.
- [x] Pruebas automáticas del nuevo código y publicación confirmadas (commit 6670043a6558700090a0fbc75d5eaa3d2c6930df).
- [x] Prueba física en iPhone: temporizadores y controles confirmados por Thor.
- [x] Alarmas visuales y auditivas: funcionamiento confirmado por Thor en 14.4.1.2 con la aplicación abierta.
- [x] Selector de sonidos, intensidad y prueba previa implementados en 14.4.3.
- [ ] Delimitar las restricciones de iOS con pantalla bloqueada o app cerrada (14.9).

## Siguientes puntos (en orden)
- [x] 14.4.2 Recuperación de preparación, pasos, ingredientes y temporizadores: pruebas automáticas, publicación y nueve comprobaciones físicas confirmadas por Thor en 14.4.2.1.
- [x] 14.4.3 Personalización de alarmas: acceso directo, sonidos e intensidad corregida confirmados por Thor en 14.4.3.3; CI y publicación aprobadas. Preferencias locales y pruebas incorporadas. Limitaciones de iOS en segundo plano conservadas como pendiente técnico; comprobación específica de persistencia y alarma seleccionada al vencer no comunicada por separado.
- [x] 14.5.1 Inventario y auditoría: 261 recetas integradas, CI y publicación aprobadas; cinco pruebas físicas confirmadas por Thor.
- [ ] 14.5.2 Fotografías y atribución: 107 referencias asignadas, 9 fichas contrastadas, 154 sin imagen. 14.5.2.3 añade búsqueda por lotes (3/5/10), filtro de licencias, candidatos y exportación JSON; sin asignación automática. Pendiente comprobar funcionamiento real de la API, carga visual y completar cobertura. Complementar con contribuciones comunitarias de fotos (14.5.4), siempre revisadas.
- [ ] 14.5.3 Revisión culinaria de ingredientes, instrucciones, tiempos y temperaturas; clasificación y equilibrio de categorías.
- [ ] 14.5.4 Recetas propias y colaboración comunitaria: plantilla universal (nombre, origen, categoría, dificultad, raciones, ingredientes con unidades y cantidades, pasos ordenados, tiempos, temperaturas, alérgenos y consejos); fotos propias de plato y pasos, aportación de fotos a recetas existentes; borradores privados, envío voluntario, consentimiento y derechos de imagen, validación estructural y duplicados, revisión de seguridad alimentaria y moderación administrativa previa a publicación; atribución al colaborador, edición/rechazo/retirada y denuncia. Integrar almacenamiento, autorización y políticas de acceso en 14.8 si no están disponibles; no exponer datos personales ni permitir publicación directa sin aprobación.
- [ ] 14.6 Comparador: cobertura, Mallorca, formatos, cesta, actualización e histórico.
- [ ] 14.7 Inventario: escáner, fotografía, tickets, unidades y reposición.
- [ ] 14.5.5.1 Primera entrega de misiones: 154 misiones dinámicas, acceso en ficha y menú, recompensas potenciales, selección y recodificación JPEG, cinco borradores privados locales por cuenta/invitado, sustitución y eliminación; sin envío, aprobación ni puntos reales. Pendiente CI, publicación y pruebas físicas.
- [ ] 14.5.5.2 Envío y moderación: migraciones Supabase kitchen_mission_photo_moderation y kitchen_mission_submission_limits aplicadas. Catálogo 261/154, RLS, permisos de columna, moderación ajena, puntos calculados en trigger, unicidad de primera foto, cinco pendientes, JPEG limitado. Advisors sin alertas. Cliente de envío, retirada, estados y panel de moderación implementado. Sin cuentas registradas ni moderadores asignados; pendiente alta de usuarios, prueba real y publicación comunitaria, clasificación y retirada de fotos aprobadas. No se envían borradores sin confirmación.
- [ ] 14.5.5.3 Publicación comunitaria: migración kitchen_community_photo_publication aplicada; consentimiento separado revocable, moderador autorizado, una foto pública por receta, lectura anónima limitada a receta/imagen/fecha; sin identificadores privados. Interfaz de autorización, revisión, publicación y retirada; carga diferida y misiones dinámicas. Pendiente CI, publicación, validación de API y pruebas con cuentas reales. No se publican fotos automáticamente.
- [ ] 14.5.5.4 Clasificación voluntaria semanal/mensual/histórica UTC: migración kitchen_opt_in_leaderboard aplicada, alias público opcional, agregados calculados por servidor, salida y retirada del alias, pruebas de permisos y advisors sin alertas; CI y publicación confirmadas (112d55ab2b6dcce2410c55dff1314950a4b10a28); pendiente pruebas físicas.
- [ ] 14.5.5.5 Insignias y niveles: progresión 1/5/25/50/100 aportaciones aprobadas; cinco insignias, barra de avance, menú y panel de misiones. Datos de aportaciones del servidor, cálculo visual sin privilegios ni canjes. Pendiente pruebas físicas y publicación. Ampliar a recetas cuando estén implementadas.
- [ ] 14.5.5.6 Tienda y canje: catálogo de seis recompensas digitales, saldo separado, canjes únicos y coste calculado por trigger SQL con bloqueo por usuario y RLS; interfaz y colección implementadas. Pendiente aplicar cosméticos al perfil/tema, pruebas autenticadas y publicación. No tiene valor monetario.
- [ ] 14.5.5 Misiones culinarias y recompensas comunitarias: convertir recetas sin foto en misiones voluntarias; mostrar aportación pendiente en ficha, galería y listado de misiones. Priorizar fotos originales de usuarios, con consentimiento de publicación y moderación. Propuesta de puntos no monetarios: primera foto aprobada 100, mejora de foto 30, fotos de preparación 50, receta nueva 200 o receta completa con fotos 350 (no acumulables entre sí), corrección confirmada 25. Concesión idempotente tras aprobación, prevención de duplicados y fraude, niveles y perfil público opcional; sin recompensas económicas ni suscripciones comprometidas. Integrar permisos, almacenamiento y moderación con 14.8. No bloquear indefinidamente el desarrollo por fotografías que no se encuentren: registrar pendientes como misiones sin presentar la cobertura como completa.
- [ ] 14.8 Cuentas: sincronización, permisos, proveedores viables, exportación/restauración/eliminación.
- [ ] 14.9 Nutrición, menú, presupuesto, offline, seguridad y rendimiento.

No cerrar un punto sin pruebas y validación real. Sin coste adicional contratado. La v15 sigue en la hoja de ruta.

## Monetización posterior a la validación integral
- [ ] Auditar cookies, almacenamiento local, SDK y solicitudes externas; distinguir funciones estrictamente necesarias de analítica, personalización y publicidad opcionales.
- [ ] Centro de consentimiento con aceptar/rechazar al mismo nivel, categorías opcionales desactivadas inicialmente, registro y revocación; no iniciar rastreadores antes de consentimiento válido.
- [ ] Evaluar publicidad contextual, afiliación, patrocinios, premium y estadísticas agregadas verdaderamente anónimas. No vender identificadores, cookies ni datos personales de usuarios como modelo predeterminado; revisar base jurídica, destinatarios, contratos, derechos y normativa vigente antes de compartir datos.
- [ ] Políticas de privacidad/cookies, gestión de derechos y auditoría de seguridad y costes antes de activar monetización. Sin terceros publicitarios ni rastreadores nuevos hasta completar y validar todas las funciones pendientes y autorizar el lanzamiento.

### Aportaciones de recetas — avance 14.38.6
La plantilla personal permite autor (alias), fotos por paso y evaluación orientativa de 200/350 puntos. No otorga puntos ni comparte la receta. Para activar la parte pendiente, verificar copia cifrada y restauración según production-backup-runbook.md; después probar en entorno aislado las reglas de consentimiento, revisión por moderador distinto del autor, unicidad de receta y recompensa, retirada, límites de almacenamiento, proyección pública sin identificadores privados y saldo/clasificación existentes. Mantener el despliegue de la plantilla independiente de la migración.
