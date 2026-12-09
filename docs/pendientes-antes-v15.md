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
- [ ] 14.5.2 Fotografías y atribución: 107 referencias asignadas, 9 fichas contrastadas, 154 sin imagen. 14.5.2.3 añade búsqueda por lotes (3/5/10), filtro de licencias, candidatos y exportación JSON; sin asignación automática. Pendiente comprobar funcionamiento real de la API, carga visual y completar cobertura.
- [ ] 14.5.3 Revisión culinaria de ingredientes, instrucciones, tiempos y temperaturas; clasificación y equilibrio de categorías.
- [ ] 14.5.4 Recetas propias.
- [ ] 14.6 Comparador: cobertura, Mallorca, formatos, cesta, actualización e histórico.
- [ ] 14.7 Inventario: escáner, fotografía, tickets, unidades y reposición.
- [ ] 14.8 Cuentas: sincronización, permisos, proveedores viables, exportación/restauración/eliminación.
- [ ] 14.9 Nutrición, menú, presupuesto, offline, seguridad y rendimiento.

No cerrar un punto sin pruebas y validación real. Sin coste adicional contratado. La v15 sigue en la hoja de ruta.
