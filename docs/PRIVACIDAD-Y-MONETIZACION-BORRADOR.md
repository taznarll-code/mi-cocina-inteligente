# Mi Cocina Inteligente — preparación de privacidad y monetización

Estado: borrador técnico interno, 14 de diciembre de 2026. No constituye una política publicada ni una certificación de cumplimiento. No copiar a dist hasta completar la revisión.

## Inventario preliminar observado en index.html
| Tratamiento | Finalidad | Revisión pendiente |
|---|---|---|
| Cuenta y correo, sesiones y PKCE | Autenticación, recuperación y sincronización | Base contractual, conservación, cierre de cuenta, proveedores |
| Inventario, recetas, preferencias, hogar y compras | Funciones solicitadas por el usuario | Minimización, exportación, eliminación y separación de hogares |
| LocalStorage y SessionStorage | Preferencias, sesión, configuración, copias locales | Inventario exhaustivo de claves dinámicas, duración y clasificación |
| Service worker y Cache Storage | Disponibilidad e instalación PWA | Borrado de caché, prueba de aislamiento por origen |
| Ubicación | Supermercados próximos; consulta aproximada a servicios cartográficos | Verificar precisión transmitida, destinatarios, revocación y ausencia de seguimiento de fondo |
| Cámara y lector de códigos | Identificación de productos | Verificar si imágenes se procesan solo localmente y cuándo se transmiten |
| Fotografías y aportaciones de precios | Comunidad y moderación | Consentimiento separado, revocación, retirada, metadatos |
| Diagnóstico opcional | Detección de incidencias | Inventario de eventos, retención y revocación |
| Stripe Sandbox | Pruebas restringidas sin dinero real | No habilitar producción; condiciones y fiscalidad pendientes |
| AdSense | Monetización futura | Sin activar scripts de anuncios antes de verificar consentimiento y propiedad |

## Propuesta de textos públicos (incompleta)
Privacidad: Mi Cocina Inteligente utiliza información de cuenta y datos que el usuario incorpora para ofrecer funciones de gestión de cocina y sincronización. Las funciones de ubicación, cámara y aportaciones comunitarias deben explicar sus finalidades antes de utilizarlas. El usuario podrá ejercer los derechos que correspondan conforme al RGPD mediante un canal de contacto del responsable, pendiente de definir. No publicar este párrafo sin completar todas las obligaciones informativas.

Cookies y tecnologías equivalentes: distinguir almacenamiento estrictamente necesario de analítica y publicidad. No utilizar almacenamiento opcional sin base válida. El rechazo deberá ser tan accesible como la aceptación; proporcionar configuración granular y retirada posterior. No afirmar que no hay cookies de terceros sin comprobar solicitudes y almacenamiento reales.

Condiciones: describir funcionalidades gratuitas, limitaciones de estimaciones de precios, disponibilidad, uso de cuentas y aportaciones, procedimientos de soporte y reclamaciones. Para Premium, definir precio total, impuestos, periodicidad, renovación, cancelación, desistimiento y reembolsos antes de cobrar. El importe de prueba no es un precio comercial aprobado.

## Datos obligatorios pendientes
- Identidad jurídica del responsable, domicilio y canal de contacto; información fiscal y comercial aplicable.
- Bases jurídicas por finalidad, conservación por categoría, destinatarios, encargados y garantías de transferencias internacionales.
- Contratos de tratamiento y alcance real de Cloudflare, Supabase, Google, Stripe y servicios de datos/cartografía.
- Procedimientos verificados de acceso, rectificación, supresión, oposición, limitación, portabilidad y retirada de consentimiento; reclamación ante autoridad competente.
- Condiciones de edad y tratamiento de información potencialmente sensible.
- Inventario real de cookies, almacenamiento y solicitudes de red por pantalla; no inferir ausencia de rastreo a partir de código estático.
- Revisión jurídica previa a publicación.

## Puertas de activación
1. Confirmar propiedad y funcionamiento del dominio Pages; conservar origen anterior.
2. Autorizar redirecciones exactas y probar sincronización sin borrar datos locales.
3. Completar textos legales y enlazarlos desde la web pública.
4. Configurar CMP certificada por Google, preferentemente la de AdSense; no desarrollar un banner que pretenda sustituirla.
5. Probar aceptación, rechazo, configuración y revocación en sesión limpia y móvil; verificar red y almacenamiento antes y después.
6. Solicitar revisión AdSense y mantener anuncios apagados hasta cumplir condiciones.
7. Validar pago, devolución, disputa e idempotencia exclusivamente en sandbox; no activar cobros reales sin autorización y revisión comercial.

## Referencias oficiales
- https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX%3A32016R0679 (arts. 5, 6, 12–22, 28, 44 y ss.)
- https://www.aepd.es/preguntas-frecuentes/17-internet-y-redes-sociales/FAQ-1707-importancia-de-las-cookies-en-la-proteccion-de-datos
- https://support.google.com/adsense/answer/13554116
- https://support.google.com/adsense/answer/7670013

No incluye credenciales, información privada de usuarios ni datos de identificación del titular. Puede estar visible en el repositorio; no forma parte del paquete web del workflow Pages.
