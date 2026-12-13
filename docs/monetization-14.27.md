# 14.27 — Publicidad y crecimiento por invitaciones
## Requisitos del propietario
- Publicidad exclusivamente en acceso a escáner/cámara, entrada al menú de herramientas y apertura de herramientas individuales.
- Tres nuevos registros completados mediante invitaciones propias conceden siete días sin publicidad.
- Recompensa no acumulable: solo iniciar un nuevo ciclo tras finalizar el periodo gratuito. No guardar créditos ni extender la recompensa durante dicho periodo.
## Diseño técnico propuesto
- Eventos scanner_open, tools_menu_open, tool_open; no interrumpir captura, cálculos, permisos ni navegación de emergencia.
- Adaptador central de anuncios desactivado por defecto; si no hay anuncio, consentimiento aplicable o conexión, continuar sin bloquear. Intervalo mínimo configurable entre intersticiales; no inventar impresiones ni incentivar clics.
- Enlaces propios compartidos voluntariamente; no importar contactos ni enviar mensajes automáticamente.
- Atribución única de cuenta nueva con correo confirmado; excluir autorreferencias, cuentas existentes y duplicados. Validar en servidor, nunca confiar en contador local.
- Ciclos y caducidad en UTC con reloj del servidor: 168 horas desde tercera conversión válida; durante periodo activo no acreditar ni reservar nuevas conversiones. Al vencer empezar 0/3. Operación atómica e idempotente, RLS y auditoría mínima. No almacenar direcciones de amigos para compartir.
- Recompensa vinculada a cuenta y sincronizada entre dispositivos. Invitados sin cuenta no tienen contador de referidos. No prometer detección infalible de fraude.
- Probar límites de ciclo, concurrencia, caducidad, duplicados, fallos de red, denegación de consentimiento, accesibilidad y ausencia de anuncios fuera de eventos.
- Antes de activar proveedor: verificar políticas vigentes para web/PWA, formatos de transición, privacidad y tratamiento de menores. No activar anuncios reales ni contratar servicios sin autorización.

## Código personal de referido — requisito confirmado
- Asignar automáticamente a cada cuenta un código aleatorio, único, permanente e intransferible (ejemplo MC-7K9X2P); no derivarlo de datos personales. Unicidad comprobada en servidor y reintento ante colisión.
- Dos vías equivalentes: enlace de invitación con parámetro ref y campo opcional de código manual en el formulario de alta. Mostrar el código atribuido antes de confirmar y permitir corregirlo antes del registro.
- Conservar la atribución pendiente durante la verificación de correo; confirmar una sola relación invitador-invitado por cuenta nueva, del lado servidor. No permitir cambiar el invitador tras confirmar el registro ni atribuir cuentas preexistentes.
- Mostrar código, acción copiar/compartir, progreso 0/3 y caducidad de recompensa en el panel privado. No revelar correos ni identidades de invitados sin base legítima. Durante siete días activos no acreditar conversiones adicionales ni acumularlas para otro ciclo.
