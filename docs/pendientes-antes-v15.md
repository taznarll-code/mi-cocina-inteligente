# Control de pendientes antes de v15

14.3: publicada y pruebas automáticas aprobadas.

## 14.4.1 Temporizadores simultáneos
- [x] Temporizadores independientes con nombre y controles.
- [x] Creación y control por voz; conservación entre pasos.
- [x] Avisos identificados.
- [x] Pruebas automáticas del nuevo código y publicación confirmadas (commit 6670043a6558700090a0fbc75d5eaa3d2c6930df).
- [x] Prueba física en iPhone: temporizadores y controles confirmados por Thor.
- [x] Alarmas visuales y auditivas: funcionamiento confirmado por Thor en 14.4.1.2 con la aplicación abierta.
- [ ] Mejora posterior antes de v15: selector de sonidos (clásico, sirena potente, campana, voz), ajuste de volumen y prueba previa. Delimitar las restricciones de iOS con pantalla bloqueada o app cerrada.

## Siguientes puntos (en orden)
- [x] 14.4.2 Recuperación de preparación, pasos, ingredientes y temporizadores: pruebas automáticas, publicación y nueve comprobaciones físicas confirmadas por Thor en 14.4.2.1.
- [ ] 14.4.3 Personalización de alarmas: selector, sirena, campana, voz, intensidad de tonos y prueba implementados. Acceso directo al menú 14.4.3.2 confirmado por Thor. CI y publicación aprobadas. Thor confirma acceso y sonidos, pero diferencia de intensidad insuficiente. 14.4.3.3 incorpora curva cúbica de ganancia y máximo digital acotado. Pendiente verificar intensidad, persistencia y alarma al vencer. Las limitaciones de iOS en segundo plano siguen registradas.
- [ ] 14.5 Recetas: inventario, duplicados, fotografías, instrucciones, recetas propias.
- [ ] 14.6 Comparador: cobertura, Mallorca, formatos, cesta, actualización e histórico.
- [ ] 14.7 Inventario: escáner, fotografía, tickets, unidades y reposición.
- [ ] 14.8 Cuentas: sincronización, permisos, proveedores viables, exportación/restauración/eliminación.
- [ ] 14.9 Nutrición, menú, presupuesto, offline, seguridad y rendimiento.

No cerrar un punto sin pruebas y validación real. Sin coste adicional contratado. La v15 sigue en la hoja de ruta.
