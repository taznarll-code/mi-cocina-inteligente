# Mi Cocina Inteligente — Documento maestro de diseño v15
Estado: propuesta de diseño aprobada en alcance; decisiones visuales concretas pendientes de validación.
Fecha: 2026-12-11. Base funcional comprobada: v14.5.8.48.
## 1. Objetivo
Una aplicación doméstica moderna, agradable y rápida, que reduzca el trabajo de gestionar la cocina. Priorizar utilidad, claridad y comodidad sobre decoración. No introducir patrones de interacción compulsiva.
## 2. Principios obligatorios
- Mobile first; optimizar uso con una mano, pantallas pequeñas y escritorio.
- Mantener datos, sesiones, permisos, sincronización, recetas y funciones existentes. No eliminar funciones para simplificar el aspecto.
- Una acción principal por pantalla; opciones avanzadas bajo desplegables. No pedir datos innecesarios.
- Estados claros: cargando, vacío, error, sin conexión, guardado y sincronización pendiente.
- No presentar precios históricos como actuales ni distancias rectas como rutas.
## 3. Sistema visual propuesto
| Token | Claro | Oscuro |
|---|---|---|
| Fondo | #F5F7F4 | #111815 |
| Superficie | #FFFFFF | #1C2722 |
| Texto principal | #182A21 | #F0F6F1 |
| Texto secundario | #52665B | #B7C7BC |
| Verde acción | #176B48 | #70D5A1 |
| Ámbar aviso | #9A5400 | #FFC477 |
| Rojo urgente | #B42332 | #FF9B9B |
| Borde | #DCE5DD | #394A40 |
Tipografía: system-ui, -apple-system, sans-serif; título 28px, sección 20px, cuerpo 16px, auxiliar 13px. Escala de espacio 4/8/12/16/24/32px. Tarjetas radio 20px; controles radio 12px; áreas táctiles >=44px. Iconos de trazo uniforme, etiquetas textuales junto a estados. Contraste WCAG AA a verificar, foco visible, teclado y lectores de pantalla. Respeto de prefers-reduced-motion. No descargar fuentes por defecto.
## 4. Navegación propuesta
Barra inferior de cinco destinos: Inicio, Despensa, Añadir, Compra, Recetas. Añadir abre acciones rápidas (alimento, código de barras, cámara, lista). Perfil y selector personal/hogar en cabecera; accesos a familia, economía, avisos, menús y ajustes desde Más o panel contextual. Mantener enlaces directos y acceso a todos los módulos. En escritorio, barra lateral adaptable. La selección de ámbito debe ser visible antes de cualquier escritura.
## 5. Pantallas
| Pantalla | Diseño / acción principal |
|---|---|
| Inicio | Saludo sobrio, selector hogar, tarjetas de caducidad, compra, presupuesto y sugerencia de receta. Acciones rápidas. |
| Despensa | Nevera / despensa / congelador, buscador, filtros, agrupación por alimento y lote, cantidad y fecha, añadir con un toque. |
| Añadir | Buscador comercial por nombre parcial, resultado con variante y envase (patatas fritas congeladas 1 kg, malla 5 kg), ubicación sugerida editable, multiplicador de envases, fecha opcional, añadir y continuar, confirmación real del guardado. |
| Compra | Checks grandes, grupos por supermercado o categoría, añadir rápido, pendientes/comprados, traslado a despensa con revisión. |
| Comparador | Burbujas de todos los supermercados configurados y detectados, precio/envase, €/kg/l/ud, distancia km y estado de fuente; ordenar precio/cercanía/coste total. Mantener visibles sin precio; distinguir cesta parcial/completa. |
| Recetas | Imagen cuando disponible, título, tiempo, ingredientes disponibles/faltantes, coste si conocido, filtros y favoritos. |
| Menús | Semana visual, día y plato, modos stock/economía/variedad/fechas; reservas virtuales sin mutar existencias. |
| Hogar | Selector de hogar, miembros, perfiles, permisos, actividad privada del propietario, invitaciones. |
| Fechas | Grupos fecha superada/hoy/próximos 3 días/posterior/sin fecha. No sugerir consumo de caducados. |
| Reposición | Existencias, autonomía estimada, mínimos, compra pendiente, sugerencia editable. Historial insuficiente explícito. |
| Economía | Presupuesto, gastos, tickets, ahorro estimado vs confirmado, cobertura y gráficos simples. |
| Avisos | Prioridad, filtros, preferencias personales, lectura sincronizada y estado de conexión. |
| Ajustes y otros módulos | Inventariar todas las rutas existentes; aplicar sistema visual sin perder capacidades. |
## 6. Interacciones
Transiciones de 120–200 ms, confirmación discreta al guardar, indicador de progreso real, deshacer solo donde sea seguro. No bloquear con animaciones. Formularios con valores sugeridos editables, fechas sin inventar, errores junto al campo. Mantener foco y borradores durante sincronización; confirmar operaciones destructivas. El multiplicador de envases calcula cantidad total, no crea registros duplicados.
## 7. Precondiciones funcionales v15
Catálogo de variantes comerciales ampliado y diferenciación producto/ingrediente sin equivalencias culinarias falsas; entrada múltiple; sincronización de preferencias cuando proceda; cobertura y actualización verificable de precios; distancia por carretera si proveedor autorizado y viable (si no, línea recta explícita); optimización de cesta con cobertura; revisión de permisos y conflictos. No prometer precios universales ni disponibilidad sin fuente.
## 8. Ejecución por fases
1. Inventario de pantallas, flujos y pruebas; crear rama de diseño y referencia visual antes de alterar producción.
2. Tokens CSS y componentes reutilizables; navegación responsive y estados comunes.
3. Inicio, inventario, alta rápida y compra; luego comparador, recetas y menús.
4. Familia, economía, fechas, reposición, avisos y resto de pantallas.
5. Auditoría de accesibilidad, rendimiento, seguridad y regresión; pruebas reales en iPhone/Safari, Android/Chrome y escritorio. Publicar solo tras aprobación y pruebas.
## 9. Criterios de aceptación
- Alta de un producto habitual sin fecha en un máximo objetivo de tres acciones después de escribir: elegir variante, ajustar envases si necesario, guardar.
- Sin scroll horizontal a 320/375/390/430px; controles táctiles >=44px; zoom de texto 200% sin pérdida de acciones.
- Estados de precio y distancia siempre explícitos; no comparar cesta parcial como completa.
- Mantener al menos las 286 recetas protegidas por baseline y las funciones de la versión estable; no perder datos de prueba al actualizar o reinstalar caché.
- Pruebas automáticas de lógica, navegación y permisos, más pruebas manuales de altas, compras, sesión y dos cuentas familiares.
- Verificar contraste AA, navegación por teclado, etiquetas accesibles, modo oscuro y movimiento reducido.
- No aumentar costes sin autorización. Registrar cambios, versión, migraciones y posibilidad de reversión.
- Desactivar la publicación paralela por rama antes de depender de una puerta CI única; comprobar despliegue y versión pública.
## 10. Decisiones y límites
La paleta verde salvia, navegación de cinco accesos y tipografía del sistema son propuestas iniciales, no decisiones irreversibles. La renovación visual se realizará tras madurar la funcionalidad v14; no se modifica la aplicación con este documento. Sin pruebas visuales ni dispositivos reales aún. La demostración no sustituye una implementación.

## 11. Avance incremental 14.38.0 — 2026-12-19
Rama de diseño: base visual clara, tipografía del sistema, barra principal, herramientas agrupadas, portada con indicadores reales y accesos rápidos, estados de foco y movimiento reducido. Se conservan las 25 rutas, las 317 recetas y los tutoriales. Los cuatro idiomas de navegación también disponen de la nueva portada traducida. No se modifica persistencia, permisos, precios, OCR ni publicidad.
Esta fase prepara el objetivo F4.1; no se considera cerrada la v15. Pendientes: rediseño específico de módulos, modo oscuro, auditoría completa AA/zoom y validación física en iPhone, Android y escritorio. Sin nuevos servicios ni dependencias de ejecución.

## 12. Avance incremental 14.38.1 — 2026-12-19
Despensa personal: tarjetas de ubicación y contadores de lotes, búsqueda sin modificar existencias, selección de formato comercial sin perder el toque al salir del buscador, cálculo visible de envases, fechas opcionales y acciones de consumo/edición. Conserva los lotes y equivalencias, sin fusionar ni inventar fechas; el guardado local se confirma como tal y la sincronización remota no se presume. Tutorial específico actualizado en cuatro idiomas. Pruebas de escritorio y cinco anchos móviles; queda pendiente la aceptación en dispositivos reales y el rediseño específico del hogar compartido.

## 13. Avance incremental 14.38.2 — 2026-12-19
Lista personal de compra: contadores y progreso de los productos que continúan en la lista, estados pendientes/comprados separados, grupos por supermercado, filtros, edición no destructiva, guardado de comprados con ubicación elegida y sin fecha inventada. Se mantiene la comparación independiente de la vista filtrada, con acceso directo desde Inicio, sin cambios de proveedor, precio, cobertura o cuota. Tutorial actualizado en los cuatro idiomas. Sin migraciones; sigue pendiente la renovación específica de la lista del hogar compartido y la aceptación en dispositivos reales.

## 14. Avance incremental 14.38.4 — 2026-12-19
Comparador de formatos: tarjetas de producto con control propio de selección, comparaciones desplegables independientes y contadores de referencias/tickets/tiendas, paginación sin cambiar el producto ni enviar el formulario. Se abre automáticamente si hay evidencia; las tiendas sin precios siguen accesibles. Se enfatizan los importes observados con su fecha, zona y formato incierto; no se convierten en precios comparables. Los resultados de destinos separan distancia recta, cobertura y total estimado completo. Tutorial de Compra actualizado en cuatro idiomas. Sin cambios en fuentes, reglas de comparación, datos o cuotas.

## 15. Avance incremental 14.38.5 — 2026-12-19
Recetario: navegación de dos vistas, búsqueda por nombre/ingrediente con foco conservado, filtros plegables, favoritos y comensales accesibles; tarjetas con disponibilidad, coste de compra de faltantes y acciones claras. Ficha separa ingredientes, faltantes, preparación, modo cocina y comparación desplegable; conserva aportaciones fotográficas y favoritos del menú. Mantiene 317 recetas, fotos atribuidas y marcador de imagen pendiente/error, sin añadir imágenes falsas o servicios. Coste estimado usa el motor existente de referencias recientes, declara cobertura incompleta y no garantiza cesta de una sola tienda. Tutorial actualizado en los cuatro idiomas. Pendiente prueba física iPhone/Android.
