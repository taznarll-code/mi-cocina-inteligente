# Project progress — baseline 2026-12-17
Source: docs/PLAN-MAESTRO.md, roadmap of 18 objectives (5+4+3+3+3).
Metric: fully closed objectives / total, equally weighted by objective; not code maturity or time estimate.
Baseline 1/18 = 5.6%; remaining 17/18 = 94.4%.
F1.1 closed for original inventory scope: old PRs reviewed/resolved, #76 deferred to phase 5, deployed files verified 10/10 by #115. New work tracked separately.
F1.2–F1.5 open: production security acceptance, hosted Auth/households, real encrypted recovery, release/mobile acceptance.
F2.1–F2.4 open: extraction/review, commercial evidence, local coverage, real basket savings.
F3.1–F3.3 open: adaptive consumption, nutrition/use, measured waste/savings.
F4.1–F4.3 open: UX/accessibility, performance/modularity, conversational assistant.
F5.1–F5.3 open: Premium/legal, external users/cost, launch model.
Current work: invitation lifecycle, 5/5 operations validated in isolated PostgreSQL 17 (create, owner permissions, read, accept, remove). Runs 50118558238 and 50118795396 passed; original permission, name and activity triggers included in second run. Full joint HTTP and hosted production acceptance remain separate gates.
#132 merged after three successful PR checks. No production SQL deployment.
Update counts only on documented closure; changes to roadmap denominator must be recorded explicitly.

## Update 2026-12-17 — transition to commercial intelligence
- #133 integrated (e185bc94), full invitation REST acceptance including expired invites and rejected-write integrity passed.
- #134 integrated (1d9fc605), five shared content fields over genuine local Auth REST passed (50124667607); all five PR checks successful. Production security installation remains blocked by real encrypted backup and hosted acceptance.
- Pause further expansion of security laboratories. Work on independent commercial objectives F2.1–F2.4 in larger batches, with no fabricated local prices or activation of paid services. Global closure count remains 1/18.

## 2026-12-19 — UX incremental 14.38.0
- F4.1 en curso: sistema visual inspirado en patrones móviles, navegación y portada con datos reales y accesos rápidos; 25 rutas conservadas. Sin cambios en la arquitectura de datos, OCR, seguridad o publicidad.
- Se aplaza el paquete iOS nativo a petición del usuario; la web sigue siendo la plataforma actual. La aceptación en dispositivos reales y el resto del diseño v15 siguen pendientes.

## 2026-12-19 — Despensa personal 14.38.1
- F4.1 avanza: alta directa por formato, total de envases, filtros por ubicación y búsqueda, controles de lote visibles, mensajes de guardado y tutorial actualizado. Sin modificaciones de esquema ni costes de servicios.
- Se conserva el objetivo abierto (1/18 cerrados). Siguiente módulo visual: compra, comparador y recetas; aceptación real en iPhone pendiente.

## 2026-12-19 — Lista de compra 14.38.2
- F4.1 avanza: estados y grupos de supermercado, búsqueda, edición validada, selección de ubicación al transferir y acceso explícito a la comparación. Se conservan las 25 rutas y la lógica comercial.
- Objetivos cerrados sin cambios (1/18). Siguiente módulo visual: comparador de supermercados; quedan pendientes la lista familiar, la revisión de accesibilidad y la validación física.

## 2026-12-19 — Evidencia de tickets en Compra 14.38.3
- F2.1/F2.2: lectura revisada del ticket personal visible inmediatamente en las sugerencias de Compra y el comparador, incluso cuando falta el peso. Se distinguen importe pagado, fecha y CP comercial de oferta comparable; nunca se deduce el precio del formato orientativo ni se mezcla cocido con seco.
- Se reutilizan registros personales existentes, sin migración, publicación adicional de datos personales, variación de puntos ni servicios de pago. La cobertura comercial y la aceptación en iPhone siguen abiertas.

## 2026-12-19 — Comparador 14.38.4
- F4.1 avanza: selección de formatos y consulta de supermercados independientes; referencias y tickets abiertos automáticamente, formatos sin datos plegados con acceso a todas las tiendas. Estados comerciales diferenciados y tarjetas de destino con distancia y cobertura de cesta.
- Sin cambios en cálculos, permisos, proveedores, publicidad, OCR o puntos. Se conserva el objetivo abierto (1/18); siguiente módulo: recetario y detalle de receta. Pendiente aceptación física.

## 2026-12-19 — Recetario 14.38.5
- F4.1 avanza: búsqueda prioritaria de las 317 recetas, vistas Explorar/Qué puedo cocinar, filtros plegables de disponibilidad, categoría, orden y favoritos, cambio de comensales y ficha con preparación accesible antes del comparador. Fotos existentes conservadas con atribución y estado de imagen no disponible.
- Estimaciones de compra de faltantes basadas en la lógica existente de precios; nunca se presenta un total incompleto como completo, ni el precio del ticket sin formato como comparable. Sin cambios en permisos, recetas, puntos, proveedores o publicidad. Pendiente aceptación física; siguiente módulo, menú semanal.

## 2026-12-20 — Plantilla de aportaciones 14.38.6
- F4.1 / 14.5.5 avanza: acceso desde recetario y misiones, alias voluntario de autor, fotos propias por paso comprimidas en el navegador, portada y comprobación de siete requisitos. Vista previa y persistencia de los borradores personales; los pasos modificados pierden la asociación de la imagen anterior para evitar atribuciones erróneas.
- Recompensa potencial no acumulable: 200 por receta nueva suficientemente documentada, 350 por receta completa con foto final y fotos distintas de todos los pasos (hasta 12 fotos). No se abona al guardar, no se publica identidad privada ni se atribuye el recetario inicial a un autor desconocido.
- Pendiente activación real de aportaciones comunitarias: consentimiento explícito por envío, moderación sin autoaprobación, deduplicación del catálogo, retirada de consentimiento, proyección pública solo con alias y saldo/clasificación server-side idempotentes. La base actual únicamente tiene aportaciones de fotografías; no se modifica producción sin copia cifrada recuperable y pruebas de aceptación. No hay costes nuevos ni cambio en los puntos de tickets.

## 2026-12-20 — Recetario social 14.38.7
- Las 317 recetas iniciales generan páginas públicas estáticas en el alojamiento Worker existente, con URL estable, título y descripción Open Graph individuales y logotipo de la aplicación. La ficha es legible sin sesión y enlaza a su receta en la app; la URL no contiene datos de la cuenta. No se incorpora SDK, píxel, permiso publicitario ni publicación automática.
- Compartir desde el recetario por Facebook, menú nativo o copiar enlace; las recetas personales permiten revisar y compartir voluntariamente el texto y su alias, no la imagen privada ni una URL que exponga esos datos. Los enlaces de Facebook son externos y la selección de destinatarios y publicación la confirma el usuario allí.
- Se comprobó el endpoint público de configuración Auth: Google habilitado, Facebook y Apple deshabilitados. El flujo OAuth PKCE ya reconoce Facebook, pero no se habilita sin credenciales Meta, configuración y pruebas de identidad. Las aportaciones moderadas siguen en la rama `feature/recipe-contribution-lab`; no se toca el esquema de producción ni el saldo.

## 2026-12-20 — Acceso directo a Facebook 14.38.8
- El enlace «Compartir en Facebook» es visible junto al encabezado en cada tarjeta del recetario y de las sugerencias inteligentes, y al principio y al final de la ficha detallada. Se reutiliza el enlace seguro a la página pública de cada receta, sin abrir menús adicionales ni publicar automáticamente.
- Se mantienen el menú general de compartir, la privacidad de las recetas personales, el acceso actual y las 317 recetas. No se toca Supabase ni la configuración de Meta.

## 2026-12-20 — Vista previa social 14.38.9
- Las 317 páginas públicas incluyen tiempo, ración de referencia y procedencia del recetario. Las 107 recetas iniciales con referencia fotográfica utilizan la imagen pública de Wikimedia (105 archivos distintos, metadatos de licencia comprobados), dimensiones, créditos y enlace de licencia; las restantes conservan el logotipo. También se muestra la foto orientativa y su atribución en la página pública. No se exponen fotos personales, identificadores de cuenta ni autores no registrados.
- Sin servicios adicionales: el manifiesto estático versionado conserva las URLs de imagen públicas, no requiere consultas a Wikimedia en cada despliegue. La presentación definitiva y la actualización de caché de Facebook dependen de Meta.

## 2026-12-20 — Identidad gráfica social 14.38.10
- Aprobado el diseño verde corporativo con nombre y logotipo más grandes. Las tarjetas JPEG 1200×630 se componen fuera del servidor durante el despliegue; sin servicios de imagen ni APIs de pago. Fotografías existentes completas, sin inventar platos; crédito y licencia en la tarjeta y en el enlace público. Las 210 recetas pendientes muestran una tarjeta con la marca y la indicación de fotografía pendiente; las misiones permanecen intactas. Si no se puede descargar una foto verificada durante la compilación, se conserva su URL pública anterior para no ocultarla. Dos tarjetas de pollo ya verificadas se incluyen como archivos versionados para garantizar sus vistas previas sin depender de la descarga.
- No se cambia el dominio, Facebook Login, URLs canónicas, autenticación, ni usuarios o datos privados. Facebook decide el formato final, puede mostrar el dominio técnico y conservar su caché.

### 14.38.11 — Compartir la aplicación e invitaciones
- En la bienvenida, bajo los accesos, se puede compartir el enlace público general, por el menú nativo, Facebook, WhatsApp o copia. La imagen social de la aplicación usa el logo y verde corporativos; no modifica las tarjetas de recetas.
- El perfil personal consulta los RPC de referidos existentes para obtener un código opaco y los contadores de cuentas verificadas y pendientes. No se asignan puntos ni se concede Premium. No se cambia el backend ni se activa ningún servicio de pago.
- El enlace de invitación se conserva durante la sesión de registro y se envía como metadato únicamente al crear una cuenta por correo. El servidor aplica sus controles existentes de verificación y deduplicación. Google OAuth sigue funcionando, pero aún no atribuye referidos. No se promete que Facebook conserve el código en su previsualización, por lo que la invitación personal ofrece compartir nativo, WhatsApp y copia.
- Se añade una regresión para la captura, validación, privacidad, aislamiento entre cuentas y contadores del servidor. La creación real de cuentas queda fuera de las pruebas automatizadas de producción.
