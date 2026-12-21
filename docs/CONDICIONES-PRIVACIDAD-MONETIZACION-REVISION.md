# Mi Cocina Inteligente — textos legales y monetización
Fecha: 21-12-2026. **BORRADOR DE REVISIÓN; NO PUBLICAR NI ACTIVAR COBROS O ANUNCIOS.**
Titular previsto: persona física, régimen fiscal y datos de identificación pendientes de verificar. Contacto de soporte: micocinainteligente.soporte@gmail.com (envío y recepción verificados el 21-12-2026). No guardar datos personales del titular ni secretos en este repositorio.

Este documento desarrolla el [borrador interno](PRIVACIDAD-Y-MONETIZACION-BORRADOR.md) y el [registro técnico](privacy-processing-register.json). El [TODO de Stripe](../STRIPE_INTEGRATION_TODO.md) sigue siendo la referencia de implementación. Las propuestas contienen campos deliberadamente pendientes y no certifican cumplimiento.

## 1. Aviso legal — propuesta
Mi Cocina Inteligente es una aplicación web para consultar recetas, organizar menús, ingredientes y compras domésticas, y acceder a las herramientas que se encuentren habilitadas.

Titular y contacto: [PENDIENTE: nombre legal, NIF aplicable, domicilio profesional o establecimiento válido y otros medios de contacto exigibles]. Correo de soporte: micocinainteligente.soporte@gmail.com. [PENDIENTE: inscripción registral si corresponde]. Dominio previsto: https://mi-cocina-inteligente.taznarll.workers.dev/; comprobar también dominios alternativos.

La información sobre recetas, establecimientos, productos, precios y rutas puede proceder de terceros y presentar variaciones. Comprueba los precios y la información del producto en el establecimiento y en su etiquetado. Verifica los ingredientes y alérgenos antes de preparar o consumir una receta. La app no sustituye asesoramiento sanitario individual. Nada de lo anterior limita los derechos imperativos de los consumidores.

Los elementos originales de la app y los contenidos de terceros se rigen por sus respectivas licencias. No atribuir a la app derechos sobre materiales externos. [PENDIENTE: verificar licencias, atribuciones y contacto para reclamaciones.]

## 2. Condiciones de servicio — propuesta
### Uso y cuenta
Las funciones se destinan a la organización doméstica. Mantén tus credenciales protegidas y utiliza únicamente cuentas y datos sobre los que tengas autorización. En hogares compartidos, revisa qué información se comparte y con quién. No uses las herramientas para difundir contenido ilícito o vulnerar derechos ajenos. Las funciones opcionales pueden depender de servicios externos y de los permisos que concedas.

Los datos proporcionados por terceros pueden cambiar. Las incidencias, reclamaciones y solicitudes relacionadas con la cuenta pueden dirigirse a micocinainteligente.soporte@gmail.com. Las medidas sobre cuentas deben ser proporcionadas y conservar los derechos legalmente reconocidos. [PENDIENTE: flujos de incidencia, moderación si aplica, edad mínima y baja de cuenta.]

### Servicio de pago
Actualmente la integración Stripe es de prueba: no es una oferta comercial. Antes de vender, la ficha de cada producto indicará su contenido, duración, precio total con impuestos aplicables, modalidad de pago, requisitos técnicos, momento de activación y condiciones de renovación y cancelación si existen.

Las compras futuras se tramitarán mediante una página alojada por Stripe. La vuelta a la aplicación no acredita por sí sola el pago; la activación dependerá de su confirmación. Se facilitará una confirmación de contratación en soporte duradero y un canal de atención. [PENDIENTE: automatizar entrega y confirmación; procedimiento de facturación y reclamaciones.]

### Desistimiento, conformidad y reembolsos
Cuando sea aplicable, el consumidor podrá desistir dentro del plazo legal general de 14 días. Se podrá comunicar la decisión inequívoca al titular por un canal operativo; se facilitará el modelo legal y, cuando corresponda, una función de desistimiento en línea. El tratamiento de cada solicitud dependerá de la naturaleza del servicio, la normativa aplicable y el momento de ejecución. La mera aceptación de condiciones no equivale a renunciar al desistimiento. Si se pretende aplicar una excepción, se requerirán las condiciones legales específicas y la información y confirmación correspondientes. Se preservarán los derechos por falta de conformidad, reparación, reducción del precio y resolución cuando procedan.

[PENDIENTE: definir producto y duración; revisar tratamiento de servicio digital frente a contenido digital; procedimiento efectivo de devolución, desistimiento, cancelación, facturación y atención. No usar cláusulas genéricas de no devolución.]

## 3. Política de privacidad — propuesta
Responsable: [PENDIENTE: identidad legal]. Contacto de privacidad: micocinainteligente.soporte@gmail.com. Este texto debe reflejar exclusivamente el tratamiento verificado en cada función publicada.

| Finalidad y datos previstos | Proveedor observado o candidato | Base jurídica propuesta, pendiente de validación |
|---|---|---|
| Cuenta, autenticación, preferencias y estado personal/hogar | Supabase | Ejecución del servicio solicitado; confirmar alcance y datos necesarios |
| Distribución web y seguridad técnica | Cloudflare / GitHub Pages | Servicio solicitado e interés legítimo de seguridad, previa evaluación |
| Localización/búsqueda de tiendas y rutas, si el usuario las solicita | OpenStreetMap / Overpass / OpenRouteService | Determinar necesidad y consentimiento según flujo; permiso del dispositivo no sustituye por sí solo la base RGPD |
| Búsqueda de productos y códigos | Open Food Facts / Open Prices | Servicio solicitado; verificar consultas y datos transmitidos |
| Consulta de recetas e imágenes | TheMealDB / Wikimedia / jsDelivr | Servicio solicitado; verificar solicitudes, identificadores y destinatarios |
| Compra y verificación de pago | Stripe (solo Sandbox actualmente) | En fase comercial, ejecución contractual y obligaciones legales que correspondan |
| Compartir voluntariamente una receta | Destino elegido, p. ej. Facebook | Iniciativa del usuario; indicar exactamente qué se comparte y que el destino tiene sus propias reglas |
| Publicidad y comunicaciones promocionales | AdSense desactivado; marketing no habilitado | Consentimiento separado cuando exigible; no activar antes de revisar |

La cámara y los permisos del dispositivo se analizarán por separado: comprobar si alguna imagen se transmite o almacena, y a quién. No afirmar que todo se procesa localmente sin prueba. Verificar los datos de diagnóstico, comunidad y eventuales usos de IA antes de describirlos. No utilizar información de salud o alergias con fines publicitarios.

Los usuarios podrán ejercer acceso, rectificación, supresión, limitación, oposición y portabilidad cuando procedan, retirar el consentimiento y reclamar ante la Agencia Española de Protección de Datos (https://www.aepd.es/). Contacto: micocinainteligente.soporte@gmail.com. [PENDIENTE: flujo para solicitudes, verificación de identidad, plazos y tratamiento de copias de seguridad]. Existe una exportación local y copia cifrada; no presentarlas como una exportación completa de los datos del servidor. La eliminación de la cuenta y el alcance de la exportación del servidor siguen pendientes.

[PENDIENTE: plazos de conservación por finalidad y copias, base jurídica definitiva, destinatarios y roles de cada proveedor, contratos, ubicaciones y mecanismos de transferencia internacional, datos obligatorios y consecuencias de no facilitarlos, derechos de menores y decisiones automatizadas si existen.] Los avisos deben estar disponibles en el momento de recoger datos y también mediante un enlace permanente.

## 4. Política de cookies y consentimiento — propuesta
El servicio utiliza tecnologías de almacenamiento donde sean necesarias para las funciones que el usuario solicita, como mantener la sesión o guardar preferencias. El inventario técnico determinará el nombre, dominio, proveedor, finalidad, duración y clasificación de cada cookie, almacenamiento local u otra tecnología. No confundir cookies con todos los tratamientos de terceros.

Las tecnologías opcionales no se activarán antes de la elección válida del usuario cuando sea exigible. El panel deberá ofrecer Aceptar, Rechazar y Configurar, sin favorecer aceptar sobre rechazar, además de permitir cambiar la elección fácilmente. La elección publicitaria será independiente de las condiciones de uso y del marketing.

AdSense está desactivado. No añadir scripts ni activar anuncios hasta disponer de una CMP certificada compatible con el TCF, validar su integración y revisar las obligaciones de Google y de protección de datos. [PENDIENTE: inventario dinámico y comprobación de red antes y después de aceptar, rechazar y retirar.]

## 5. Lista de comprobación antes de publicar
- [x] Titular previsto: persona física (confirmado por el usuario; no presupone alta fiscal).
- [x] Contacto de soporte y privacidad: micocinainteligente.soporte@gmail.com (envío y recepción verificados).
- [ ] Confirmar identidad, datos públicos exigibles y situación fiscal con asesoría. Introducir datos únicamente en un canal aprobado para su publicación; nunca secretos en GitHub.
- [ ] Inventariar cookies y flujos reales, bases jurídicas, encargados, transferencias, conservación, edad y derechos; verificar baja y exportación servidor.
- [ ] Preparar páginas públicas estables, accesibles sin cuenta; revisar textos y coherencia con interfaz y configuración; registrar versión y fecha.
- [ ] Definir producto y precio comercial, impuestos, confirmación de pedido, entrega, reembolso, desistimiento y cancelación.
- [ ] Vincular a Stripe el enlace de condiciones validado; probar primero en Sandbox. Confirmar con Stripe la recogida de consentimiento promocional en España y resolver descuentos frente a comprobación de importe.
- [ ] Configurar CMP, comprobar bloqueo previo, rechazo y retirada; revisar AdSense y obtener autorización antes de activar publicidad.
- [ ] Mantener controles de seguridad existentes; no cambiar el registro a aprobado ni modificar el release gate antes de satisfacer evidencias y revisión legal.

## 6. Transparencia y contacto requeridos antes de monetizar
Revisión 21-12-2026: Stripe confirmó por correo la activación de la cuenta comercial; esto no activa los pagos de la aplicación. Google AdSense informó el 16-12-2026 de que el sitio estaba en revisión y recomendó secciones públicas «Quiénes somos» y «Contacto». No consta aprobación posterior en el correo consultado. No almacenar enlaces privados al buzón ni identificadores de cuenta en el repositorio.

### Quiénes somos — texto para futura sección pública
Mi Cocina Inteligente es un proyecto independiente que nace para simplificar la organización de la cocina doméstica. Reúne recetas, planificación de menús, gestión de ingredientes y listas de compra para ayudar a aprovechar los alimentos y organizar mejor el día a día. Las herramientas de consulta permiten explorar productos y precios cuando hay información disponible; las decisiones de compra corresponden siempre al usuario. Queremos mejorar la aplicación escuchando sugerencias y corrigiendo incidencias.

### Contacto — texto para completar
Para consultas sobre la aplicación, avisos de errores, sugerencias o solicitudes de privacidad, contacta con micocinainteligente.soporte@gmail.com. No incluyas contraseñas, códigos de verificación, datos de tarjetas ni información innecesaria en los mensajes. [PENDIENTE: información de atención comercial y datos del titular legal según normativa aplicable.]

Buzón independiente gratuito creado: micocinainteligente.soporte@gmail.com. Envío, recepción, recuperación y doble factor comprobados por el usuario. Pendiente: ajustar el nombre visible del remitente. No contratar Google Workspace ni cambiar el titular del AdSense o de Stripe sin una decisión expresa. Añadir los enlaces públicos antes de inicio de sesión, también accesibles desde los ajustes de la app. No publicar el texto con marcadores pendientes.

### Última evidencia CI
En main, las pruebas de [privacidad](https://github.com/taznarll-code/mi-cocina-inteligente/actions/runs/50788317203), [navegación](https://github.com/taznarll-code/mi-cocina-inteligente/actions/runs/50788317185), [cocina](https://github.com/taznarll-code/mi-cocina-inteligente/actions/runs/50788317154) y [despliegue Worker](https://github.com/taznarll-code/mi-cocina-inteligente/actions/runs/50788317183) finalizaron correctamente el 21-12-2026. Esto no sustituye pruebas de Stripe ni certifica privacidad. Mantener el bloqueo de anuncios y las pruebas de pagos aisladas.

## Fuentes oficiales de consulta
- [Ley 34/2002, arts. 10, 21, 22, 27 y 28](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758)
- [TRLGDCU, arts. 97–108 y derechos de conformidad](https://www.boe.es/buscar/act.php?id=BOE-A-2007-20555)
- [RGPD, arts. 5, 6, 12–22, 28 y 44–49](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX%3A32016R0679)
- [Guía de cookies AEPD](https://www.aepd.es/guias/guia-cookies.pdf)
- [Requisitos CMP Google AdSense](https://support.google.com/adsense/answer/13554020?hl=es)
- [Stripe Checkout API](https://docs.stripe.com/api/checkout/sessions/create)

Sin revisión fiscal y jurídica final. Este fichero no sustituye una política pública ni confirma la aceptación de Stripe o Google.
