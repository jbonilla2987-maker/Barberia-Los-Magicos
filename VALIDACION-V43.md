# Los Mágicos · V44 candidata premium (2027-01-01)

**No desplegar producción hasta comprobar la configuración real y coordinar el cliente y las reglas.** La rama mantiene V42 en producción. Esta actualización conserva cobros, comisiones, productos, puestos y el portal del barbero.

## Cambios
- Reservas y horarios unidos atómicamente por ID y marca de tiempo; validación del servicio y precio vigentes, el barbero activo, el rango horario y la fecha comercial de Panamá tanto en cliente como en reglas.
- Validación de intersecciones de 30/45/60/90 minutos en las reglas Firestore, incluida escritura simultánea y lotes manipulados. Los registros históricos sin duración se bloquean conservadoramente por 90 minutos.
- Cancelación con historial, liberación del horario y reutilización por otro cliente; cambios de estado sincronizados con el horario.
- Panel de atención con cobros pendientes, citas sin barbero y próxima cita; filtros de agenda por fecha, estado y cliente, historial de cancelaciones, sincronización y tarjetas compactas en móvil.
- Renderizado del módulo visible, agrupación de repintados, suscripción de disponibilidad limitada al día elegido y limpieza al cambiar de perfil.
- Permisos del puesto del barbero limitados al estado operativo, y comprobación del rol activo del administrador.
- Cobros: bloqueo de doble envío, rechazo transaccional, verificación de producto, precio, stock, totales y comisiones antes de aprobar. Los precios de servicio personalizados siguen permitidos; si cambió un precio de producto, debe reenviarse la solicitud.
- Los identificadores de slots siguen siendo públicos para compatibilidad con el esquema histórico; nunca incluyen nombre ni teléfono del cliente. La cita con datos personales conserva sus permisos privados.

## Resultados comprobados
- 8 pruebas de lógica Node: exitosas.
- 11 pruebas de reglas en emulador Firestore, proyecto ficticio demo-magicos: exitosas. Incluye concurrencia, autenticación por rol, cancelación, rebooking, timestamps y cobros.
- 3 pruebas de interfaz con Firebase simulado: dashboard y agenda a 1440 y 390 px; cliente a 390 px. Sin errores JavaScript ni desbordamiento horizontal de página en el dashboard. Se inspeccionaron capturas.
- Sintaxis JavaScript y compilación de reglas verificadas localmente.

## Repetir las pruebas (Node y Java 21)
1. npm install
2. npm test
3. npm run test:rules

El proyecto demo-magicos no usa datos de producción. No ejecutar estas pruebas con el ID de producción. No se han realizado operaciones en Firebase real.

## Antes de publicar
1. Respaldar datos y reglas vigentes de Firestore. Confirmar qué versión está realmente desplegada.
2. Usar proyecto Firebase independiente y cuenta de prueba; importar datos sintéticos representativos o una muestra anonimizada. Confirmar que servicios activos tienen duración 30,45,60 o 90 y precio numérico; perfiles activos tienen active=true; revisar futuras reservas históricas sin duración y reconciliar con las citas.
3. Probar reserva real del cliente, asignación sin preferencia, confirmar/cancelar/completar, dos clientes simultáneos, cobro con y sin producto, cambio de estado del puesto, inventario, comisiones y exportaciones en el proyecto de prueba.
4. Aprobar la publicación y coordinar ventana de cambio: desplegar las reglas V44 y el cliente V44 juntos, porque el contrato de documentos cambia. Evitar mezclar V42/V43/V44 con las reglas nuevas. Verificar reserva de prueba y caja tras publicar.
5. Si hay un fallo, restaurar versión y reglas compatibles de manera coordinada; no eliminar reservas creadas durante la transición.

## Límites
- No se comprobó el entorno de producción ni la configuración real de Firebase; los flujos de interfaz se probaron con datos ficticios. El proceso real de aprobación de caja y exportación de reportes debe probarse en staging.
- La verificación de cruces asume los horarios estándar del catálogo actual (09:00–19:00, inicios cada 30 minutos, duración máxima 90); cambios de horario o duración requieren actualizar y probar conjuntamente frontend y reglas.
- Las reglas limitan la manipulación por clientes y barberos. El administrador conserva poder de mantenimiento, por lo que debe operar desde la interfaz.
