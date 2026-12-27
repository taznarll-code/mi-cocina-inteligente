# STRIPE_INTEGRATION_TODO — Mi Cocina Inteligente

Revisión: 2026-12-27. Escenario A: ya existe una llamada de creación de Checkout Session. Solo se modificó el objeto de parámetros en las dos copias desplegadas del módulo de Checkout. Entorno de pruebas exclusivamente.

## Values to Replace

No se detectaron valores de ejemplo ni parámetros sample_only ausentes en las llamadas existentes. No se sustituyeron por placeholders.

| Campo conservado | Valor actual |
|---|---|
| mode | payment (pago único) |
| success_url | base + ?premium=test-return (base existente, no de ejemplo) |
| cancel_url | base + ?premium=test-cancel (base existente, no de ejemplo) |
| line_items | quantity: 1; price_data dinámico del pedido, 499 céntimos EUR; Mi Cocina Premium (prueba) |

El catálogo de pruebas que facilitó el propietario tiene un producto y precio de 4,99 EUR. No se sustituyó el price_data existente por su Price ID, por la regla de preservación del escenario A. Si se desea vincular el catálogo, verificar que ese precio pertenece al mismo sandbox y autorizar el cambio por separado.

## Configured Parameters

La llamada de servidor está alojada en Supabase Edge Functions, no en el árbol GitHub actual. No se inventan rutas relativas de archivos que no existen en el repositorio. Localizaciones verificadas:

- [premium-sandbox](https://supabase.com/dashboard/project/evxuploifsajbobvqfry/functions/premium-sandbox), archivo interno `_shared/premium-test-checkout.mjs`, versión 19 (diagnóstico privado posterior).
- [premium-sandbox-webhook](https://supabase.com/dashboard/project/evxuploifsajbobvqfry/functions/premium-sandbox-webhook), archivo interno `_shared/premium-test-checkout.mjs`, versión 14.
- [index.html](index.html) contiene el cliente existente; se restauró la invocación privada de su panel en Perfil por autorización posterior del propietario.

| Parámetro | Valor |
|---|---|
| ui_mode | hosted_page |
| billing_address_collection | auto |
| phone_number_collection.enabled | false |
| automatic_tax.enabled | false |
| allow_promotion_codes | true |
| submit_type | auto |
| consent_collection.terms_of_service | required |
| name_collection.individual.enabled | true |
| name_collection.individual.optional | true |
| integration_identifier | hosted_web_0001 |
| origin_context | web |
| payment_method_collection | omitido: solo corresponde a subscription según las instrucciones |

No se eliminaron parámetros. Se conservaron metadata, client_reference_id, idempotency key, URLs, producto e importe. No se modificaron autenticación, permisos JWT, adaptador REST ni webhook.

## Setup and next steps

- [ ] Confirmar en Workbench la versión efectiva de API del sandbox: actualmente se usa REST directo, sin SDK de Stripe ni cabecera Stripe-Version. Se aplicó hosted_page tal como indica Studio cuando no hay versión SDK determinable. Si se adopta SDK <21.0.0, revisar hosted; a partir de 21.0.0, hosted_page. Confirmar que también admite integration_identifier y origin_context. No se fijó una versión de API inventada.
- [ ] Verificar en Supabase que existen los secretos de servidor `STRIPE_TEST_SECRET_KEY` y `STRIPE_TEST_WEBHOOK_SECRET` (del mismo sandbox), y la configuración de base de datos restringida `PREMIUM_DATABASE_PASSWORD`. Se mantienen los nombres existentes y no se cambian valores. Nunca copiar claves a GitHub ni al navegador. No se necesitan nuevas dependencias Stripe, ni .env ni VITE_ para este adaptador; usa fetch.
- [ ] Verificar que en el sandbox de Stripe están configuradas las URL públicas reales de condiciones de servicio, privacidad y soporte; el asistente de Stripe mostraba URL de ejemplo. La aceptación de condiciones es obligatoria; no usar esos enlaces de ejemplo para clientes.
- [x] PRUEBA DE EXTREMO A EXTREMO (pago exitoso y conciliación de servidor, 26/12): iniciar sesión con una cuenta de prueba verificada y habilitada para Premium de prueba, solicitar un pedido nuevo, comprobar redirección al Checkout alojado y verificar que muestra 4,99 EUR, nombre opcional, condiciones y campo de código promocional. Usar tarjeta de prueba Visa 4242 4242 4242 4242, fecha futura (12/34), CVC 123, solo en sandbox. No usar tarjetas reales. El pago exitoso quedó conciliado; ver evidencia al final.
- [ ] Pruebas restantes: rechazo con 4000 0000 0000 0002, cancelación, idempotencia, retorno e historial visual, rechazo de solicitudes no autorizadas; verificar también gestión de reembolsos y disputas en el sandbox nuevo.
- [ ] BLOQUEO PARA DESCUENTOS: el webhook conserva deliberadamente la validación exacta de 499 céntimos EUR. Un código que reduzca el total puede cobrarse en sandbox pero no conciliarse (400). No crear ni utilizar cupones reductores hasta autorizar por separado una revisión segura de los importes y descuentos del pedido. También revisar el efecto de Adaptive Pricing en caso de monedas distintas. No se ha debilitado esta validación.
- [ ] BLOQUEO PARA PRODUCCIÓN: el código rechaza claves y sesiones live, y el webhook de pruebas registra operaciones sin conceder Premium. Diseñar y aprobar por separado el cumplimiento de pedidos y asignación del derecho Premium tras un pago confirmado; probar duplicados, reembolsos, disputas y seguimiento. Resolver configuración fiscal y comercial, condiciones y privacidad antes de producción. No cambiar las claves a live en estas funciones ni activar cobros reales.

### Estructura y flujo

Único archivo nuevo en el repositorio: este documento. No se añadieron rutas, tablas ni archivos de servidor. Flujo existente: cliente autenticado → Edge Function de pruebas → pedido de servidor → Stripe Hosted Checkout → retorno al cliente → webhook firmado → validación del pedido y registro de prueba (sin conceder Premium).

Comprobaciones realizadas: pruebas locales con adaptador REST simulado de ambas copias (codificación de parámetros, importes, metadata, idempotencia, rechazo de clave live y detección de descuento incompatible). Despliegue de ambas funciones verificado releyendo los 15 y 14 archivos respectivos; todos coinciden con el contenido previsto. **No se ha realizado una transacción real ni una transacción de sandbox extremo a extremo con tarjeta**, pendiente de la prueba autenticada.

### Verificación posterior — 26/12/2026

- Las funciones de pruebas siguen activas en las versiones 17 (Checkout, JWT requerido) y 14 (webhook, validación de firma en el código).
- La base de datos registra 6 pedidos de prueba, 5 compras verificadas (2 pagadas, 2 en disputa y 1 reembolsada), 5 eventos asociados y 0 derechos Premium activos. El último pedido registrado es del 18/12/2026, anterior al despliegue actual; por tanto, no acredita el nuevo Checkout.
- Interfaz: se restauró `premiumTestPanel()` en Perfil y se reutilizó `accessAuthorized()` como requisito adicional de sesión verificada. Diez comprobaciones locales de la interfaz pasaron, incluyendo cuenta propietaria, otras cuentas, ausencia de sesión, verificación y avisos de retorno/cancelación. Se verificó en el código desplegado de Supabase que `fetchVerifiedUser()` exige el correo verificado del propietario igualmente en el servidor. Publicación confirmada en Cloudflare (ejecución GitHub Actions 114, exitosa; index.html HTTP 200 y coincidencia exacta con el archivo desplegado). Se mantuvo la versión visible 14.38.25; se corrigió una aserción estática desactualizada de Facebook para comprobar que también permanece el enlace de soporte. Pendiente realizar una prueba autenticada con tarjeta de sandbox; no se han activado cobros reales.

### Recursos

- https://docs.stripe.com/api/checkout/sessions/create
- https://docs.stripe.com/testing
- https://dashboard.stripe.com/test/apikeys
- https://dashboard.stripe.com/workbench/webhooks
- https://support.stripe.com
- https://docs.stripe.com/mcp


## Diagnóstico HTTP 503 — 26/12/2026

- El intento del propietario a las 10:48:52 (Europe/Madrid) creó un pedido de pruebas en la base de datos, pero el endpoint devolvió HTTP 503.
- `premium-sandbox` v18: se añadió exclusivamente diagnóstico privado de la respuesta de Stripe en `_shared/premium-sandbox-stripe.mjs`. No se cambiaron parámetros de Checkout, autenticación JWT ni restricciones de modo de pruebas. Los otros 14 archivos coinciden byte a byte; el webhook no se modificó.
- Pruebas simuladas: rechazo de API, privacidad de datos, respuesta sandbox válida, rechazo de modo activo y error de transporte. La causa real aún no está confirmada.
- Pendiente: el propietario debe intentar abrir el pago de prueba una vez; consultar después `function_edge_logs` para obtener el campo rechazado o la etapa fallida. No usar tarjetas reales. No activar cobros reales hasta validar la compra completa y su reconciliación.

- Segundo intento, 10:52:30 (Europe/Madrid): Stripe respondió HTTP 400 `invalid_request_error`, solicitud `req_fiWh123VZKSKK5`, sin código o parámetro identificados en el diagnóstico sanitizado. Pendiente consultar el cuerpo de respuesta en Stripe Workbench del mismo sandbox. No modificar parámetros por conjetura.

- A las 10:54 el propietario mostró Workbench del entorno de prueba, sin registros posteriores al 21/12. Posible desajuste de sandbox, no confirmado. `premium-sandbox` v19 añade únicamente clasificación segura del rechazo y consulta GET del Price ID facilitado (comprueba producto, importe, moneda, tipo y modo prueba); no modifica el catálogo ni los parámetros de Checkout. Pruebas simuladas verificadas y despliegue leído de vuelta; JWT activo, otros 14 archivos intactos. Pendiente un intento del propietario para ejecutar la comprobación real.

- Tercer intento, 10:57:48 (Europe/Madrid): HTTP 503 en Edge Function; Stripe devuelve HTTP 400 `invalid_request_error`, solicitud `req_JKhWASb04etksf`, campos `consent_collection` / `terms_of_service`, clasificación `terms-of-service`; API efectiva `2026-11-18.endive`. La consulta del precio `price_1UpBWyFskau6HlyZgSJCpyua` devuelve 404, sin coincidencia. El rechazo de condiciones es la causa inmediata del 503; el 404 es una comprobación diagnóstica independiente, que apunta a un posible sandbox distinto o precio eliminado/no accesible.
- [x] En Stripe, seleccionar explícitamente el entorno Mi Cocina Inteligente – Pruebas que contiene el precio indicado y copiar su clave secreta de prueba. En [Supabase Edge Function Secrets](https://supabase.com/dashboard/project/evxuploifsajbobvqfry/functions/secrets), actualizar `STRIPE_TEST_SECRET_KEY` con esa clave, sin compartirla en chat, código o capturas. No usar una clave publicable ni live.
- [ ] Confirmar en ese mismo sandbox una URL válida y propia de condiciones de servicio, no la URL de ejemplo. Mantener `consent_collection.terms_of_service=required`. Verificar que `STRIPE_TEST_WEBHOOK_SECRET` corresponde al endpoint de pruebas de ese mismo sandbox antes de realizar una compra de prueba con tarjeta. Comprobar destinos de webhook antes de sustituir la clave si hay otros consumidores.
- [ ] Repetir apertura del Checkout y comprobar logs: precio accesible y coincidente, sesión de prueba creada y redirección correcta. Solo entonces realizar prueba de tarjeta y conciliación. No se han cambiado claves, condiciones, parámetros ni realizado cobros en este diagnóstico.

- 11:11:36 (Europe/Madrid): tras actualizar el propietario `STRIPE_TEST_SECRET_KEY` en Supabase, el servidor registró `test-session-response` con `validId:true, validUrl:true` y el propietario confirmó visualmente Checkout alojado en entorno de prueba. Error 503 de apertura resuelto en este intento; no se ha completado compra ni verificado webhook. El diagnóstico de catálogo se ejecutaba ante un fallo, por lo que este éxito no confirma por sí solo el Price ID. Pendiente comprobar importe, condiciones y destino/secreto del webhook en el mismo sandbox antes del pago de prueba.

## Resultado de la prueba real en sandbox — 26/12/2026 y revisión 27/12/2026

- El propietario identificó dos sandboxes distintos. El nuevo `Mi Cocina Inteligente – Pruebas` (cuenta terminada en 6HlyZ) abrió Checkout correctamente con la clave actualizada. El destino anterior estaba en el otro sandbox; el primer pago de 11:18 CET se completó antes de crear el nuevo destino y no se verificó en Supabase.
- El propietario creó el destino `Mi Cocina Inteligente Premium - Pruebas V2`, activo, de su cuenta, formato Resumen (snapshot), versión API `2026-11-18.endive`, endpoint `premium-sandbox-webhook`, con 11 eventos de Checkout, disputas y reembolsos. Actualizó el secreto de firma del destino en `STRIPE_TEST_WEBHOOK_SECRET` de Supabase sin compartir su valor. El nuevo destino y clave deben mantenerse en el mismo sandbox; el destino antiguo requiere su propio secreto si se vuelve a utilizar.
- Segunda compra autenticada: 26/12 a las 11:47:48 CET, endpoint Checkout HTTP 200; webhook HTTP 200 a las 11:48:49 CET. Verificación directa de base de datos: compra Stripe, entorno `test`, 499 EUR céntimos, estado `paid`, 0 reembolsados, usuario coincide con pedido y evento coincide con pago/pedido. Relectura el 27/12 confirma el estado. No existe derecho comercial activo para ese usuario, como exige el aislamiento de pruebas.
- No se ha comprobado aún visualmente el historial de pagos en la aplicación. Siguiente paso: propietario entra en Perfil → Mi Cocina Premium · Pruebas → Consultar estado de pagos y confirma que aparece Pagado 4,99 €. No repetir el pago para esa comprobación.
- No se consideran verificados el catálogo Price ID, descuentos, condiciones/privacidad/soporte para producción, todos los escenarios adversos ni la concesión del acceso comercial. El estado correcto de esta prueba es compra registrada sin activar Premium comercial. No se modificaron código, claves ni configuración live en esta revisión del 27/12.
