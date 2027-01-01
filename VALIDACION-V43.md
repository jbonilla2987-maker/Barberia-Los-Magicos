# Los Mágicos · V43 candidata (2027-01-01)

Esta rama mantiene la versión V42 en producción. No desplegar la rama principal ni las reglas por separado sin probar la migración.

## Cambios
- Reservas y horarios vinculados por ID mediante transacción y reglas getAfter.
- La agenda lee los horarios de inicio del barbero antes de escribir; evita colisiones de duración entre clientes que usen esta versión.
- Reserva sin preferencia conserva el bloqueo del barbero interno hasta asignación.
- Cancelar conserva la cita y libera el horario para cualquier cliente. Los estados no retroceden por doble clic.
- Zona horaria de Panamá para fechas comerciales y anticipación de reservas.
- Resumen de servicio, duración y precio; manejo de error, selección estable y botón bloqueado durante reserva.
- Agrupación de repintados por frame y conservación de selección de cobro.
- El barbero puede actualizar únicamente el estado operativo y la marca de tiempo de su puesto activo bajo las reglas nuevas.

## Validación local
`node --test booking-core.test.mjs`
`node --input-type=module --check < app.js`

## Antes de publicar
1. Usar proyecto Firebase de prueba y datos sintéticos, configuración independiente y respaldo de producción.
2. Desplegar firestore.rules en ese proyecto y comprobar con Auth anónimo, admin y barbero.
3. Probar dos pestañas con usuarios diferentes: mismo horario y servicios de 45/60/90 minutos; confirmar, cancelar, reservar con otro cliente, asignar sin preferencia, marcar completada y cambiar estado del puesto.
4. Verificar flujo de cobros, productos, reportes y diseño móvil/escritorio. No se modificaron sus reglas de negocio.
5. Verificar documentos históricos: los slots sin duración usan 30 minutos de respaldo; reconciliar esos registros con sus citas antes de abrir una agenda que contenga reservas futuras antiguas.
6. Publicar cliente y reglas de forma coordinada una vez aprobado. Las reglas anteriores exigen que el ID de cita coincida con el slot, las nuevas exigen el vínculo explícito con el ID aleatorio.
7. La validación transaccional de intervalos está en el cliente: las reglas aseguran el vínculo atómico de una cita con un slot, no verifican todos los intervalos vecinos. Para resistencia a clientes manipulados, se requiere una Cloud Function o reserva por bloques validada en backend. No calificar esta versión como auditada para producción hasta completar las pruebas.

No se han conectado ni modificado datos reales de Firebase.
