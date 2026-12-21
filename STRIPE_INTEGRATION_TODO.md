# Stripe Checkout — integración pendiente de despliegue (21-12-2026)

## Estado y alcance
Escenario A: existe Checkout en Supabase Edge Functions, no en el frontend ni como código servidor versionado en este repositorio. La copia activa de `premium-sandbox` v16 ejecuta el checkout; `premium-sandbox-webhook` v13 incluye una copia del módulo de checkout que no se ejecuta en el modo webhook. Se preparó el mismo cambio limitado a la llamada en ambas copias. Pruebas locales con transporte Stripe simulado correctas; no se ha enviado ninguna petición de pago a Stripe ni desplegado las funciones. No modificar la función de diagnóstico, rutas, autenticación, secretos, almacenamiento, webhooks ni interfaz.

## Values to Replace
Ninguno de los parámetros sample_only del checkout existente es un marcador de posición.
- mode: `payment` (por diseño, un único pago de prueba).
- success_url: base autorizada + `?premium=test-return`.
- cancel_url: base autorizada + `?premium=test-cancel`.
- line_items: price_data dinámico del pedido de prueba verificado en el servidor (499 céntimos EUR); no es un precio comercial.
- No se cambia ninguno de estos valores ni se elimina ningún parámetro.

## Configured Parameters
Fuente actual (externa a GitHub): [premium-sandbox](https://supabase.com/dashboard/project/evxuploifsajbobvqfry/functions/premium-sandbox), [premium-sandbox-webhook](https://supabase.com/dashboard/project/evxuploifsajbobvqfry/functions/premium-sandbox-webhook), archivo existente `_shared/premium-test-checkout.mjs` en cada función. No hay un enlace relativo a un archivo servidor versionado; se conserva así la separación del backend. Los parámetros siguientes están preparados, no aplicados a los servicios activos.

| Parameter | Value |
|---|---|
| ui_mode | hosted_page |
| billing_address_collection | auto |
| phone_number_collection.enabled | false |
| automatic_tax.enabled | false |
| allow_promotion_codes | true |
| submit_type | auto |
| consent_collection.terms_of_service | required |
| consent_collection.promotions | auto |
| name_collection.individual.enabled | true |
| name_collection.individual.optional | true |
| integration_identifier | hosted_web_0001 |
| origin_context | web |
| payment_method_collection | omitido: mode=payment; always solo para subscription |

Adaptador REST directo; no hay SDK Stripe instalado para determinar versión. `hosted_page` es el valor actual documentado; verificar versión efectiva de la cuenta Sandbox, sin forzar ni adivinar una cabecera Stripe-Version.

### Cambio exacto preparado
Dentro de la llamada, reemplazar exclusivamente:
```js
stripe.checkout.sessions.create({mode:'payment',
```
por:
```js
stripe.checkout.sessions.create({ui_mode:'hosted_page',billing_address_collection:'auto',phone_number_collection:{enabled:false},automatic_tax:{enabled:false},allow_promotion_codes:true,submit_type:'auto',consent_collection:{terms_of_service:'required',promotions:'auto'},name_collection:{individual:{enabled:true,optional:true}},integration_identifier:'hosted_web_0001',origin_context:'web',mode:'payment',
```
El resto permanece idéntico, incluyendo metadata, client_reference_id, line_items, URLs e idempotencyKey. No se eliminan parámetros. Se probó cada copia con el adaptador REST existente y una respuesta simulada: serialización de todos los parámetros, conservación del precio, metadata, URLs y clave de idempotencia. No se ha probado la aceptación real por la API.

## Setup and next steps
**Bloqueos antes de desplegar incluso el checkout de prueba:**
1. Consultar el [borrador de condiciones y privacidad](docs/CONDICIONES-PRIVACIDAD-MONETIZACION-REVISION.md). Stripe exige URL válida de términos de servicio al usar `terms_of_service: required`. Publicar condiciones revisadas y configurar URL en [datos públicos](https://dashboard.stripe.com/settings/public) del entorno apropiado.
2. La referencia de Stripe documenta que `consent_collection.promotions: auto` solo está disponible para comerciantes y clientes de EE. UU. Cuenta española: confirmar con Stripe si admite el parámetro; si no, autorizar desactivar esa función en Checkout Studio y gestionar un consentimiento independiente en la app. No cambiar el valor fijo sin autorización.
3. Los webhooks y la reconciliación existentes exigen exactamente 499 céntimos; los descuentos alterarían el importe. No crear ni distribuir códigos en Sandbox hasta que se decida si mantener el precio fijo o aprobar una revisión separada de conciliación. No hay conflicto actual con un parámetro discounts (no existe).
4. Confirmar configuración / identificador de integración en entorno Sandbox; comprobar que API efectiva acepta todos los parámetros antes de sustituir las funciones actuales.

**Entorno y dependencias:** ya existe Supabase/Deno con pg y adaptador REST Stripe. No se instala SDK ni se crea .env. Mantener `STRIPE_TEST_SECRET_KEY`, `STRIPE_TEST_WEBHOOK_SECRET` y configuración restringida de base y autenticación existentes en secretos del servidor; no convertir a claves live. No compartir secretos por chat. Mantener verify_jwt true para checkout y configuración de webhook existente.

**Estructura:** STRIPE_INTEGRATION_TODO.md y [borrador coordinado legal y de monetización](docs/CONDICIONES-PRIVACIDAD-MONETIZACION-REVISION.md). No se añaden rutas ni archivos de aplicación. Titular previsto persona física; datos y situación fiscal por verificar. Correo de soporte: micocinainteligente.soporte@gmail.com (envío y recepción verificados el 21-12-2026). Configurar este correo como contacto público de soporte en Stripe y verificarlo allí antes de activar pagos; no cambiar el correo de acceso ni el titular. Nombre visible del remitente pendiente de ajuste. Antes de desplegar, volver a descargar los archivos de las funciones y comprobar versiones para no sobrescribir cambios concurrentes; aplicar únicamente el cambio indicado a ambas copias.

**Flujo actual:** cuenta verificada → pedido de prueba en servidor → creación de sesión Stripe test → redirección hospedada → webhook firmado y consulta canónica de Stripe → historial de compras de prueba. Nunca concede acceso Premium comercial.

**Pruebas posteriores:** en Sandbox exclusivamente, probar tarjeta 4242 4242 4242 4242 con fecha futura y CVC de tres dígitos, cancelación, rechazo, reintento e idempotencia, aceptación de condiciones, webhook y reembolso/disputa; validar que no hay acceso Premium comercial, que un importe alterado no se acredita y que claves o eventos live se rechazan. No usar tarjetas reales. No desplegar a producción comercial.

**Fase posterior con autorización:** decidir productos, precio e impuestos; configurar Price IDs recurrentes y un flujo de suscripción con renovación/cancelación y conciliación de facturas separado del actual pago de prueba; revisar condiciones, privacidad, obligaciones fiscales y conformidad antes de activar cobros. No convertir `mode` a subscription en el sandbox actual sin revisar el adaptador, validación y conciliación; el usuario ordenó no modificarlos en esta tarea.

Recursos: [Stripe API Checkout](https://docs.stripe.com/api/checkout/sessions/create), [consentimiento](https://docs.stripe.com/api/checkout/sessions/create?query=consent_collection), [tarjetas de prueba](https://docs.stripe.com/testing), [soporte](https://support.stripe.com), [MCP](https://docs.stripe.com/mcp).
