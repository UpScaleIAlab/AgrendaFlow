# QA de salida — FM Digital Growth Agenda (Chile)

## Datos de ejecución
- Entorno: Preview / Producción
- URL:
- Versión/commit:
- Fecha y hora:
- Persona que prueba:
- Navegador/dispositivo:
- Resultado global: Pendiente / Aprobado / Rechazado

> Ejecutar primero en Preview con cuentas y negocios de prueba. No utilizar datos reales de clientes ni activar Premium de una cuenta productiva durante pruebas.

## 1. Landing y contenido comercial
- [ ] La portada abre en escritorio y móvil sin errores visuales.
- [ ] Los enlaces Crear cuenta gratis, Ver demo, Iniciar sesión, Privacidad y Términos funcionan.
- [ ] Free muestra $0 permanente y límites correctos.
- [ ] Premium muestra $7.990 por 30 días y $90.000 por 12 meses.
- [ ] La página indica que el pago es único, el comprobante se revisa y la activación es manual; no promete cobro automático.
- [ ] No se promete una notificación automática por WhatsApp.
- [ ] Los textos, botones, preguntas frecuentes y enlaces no muestran contenido de prueba.

## 2. Registro, correo y autenticación
- [ ] Crear cuenta QA con un email nuevo.
- [ ] Confirmar que Supabase solicita revisar el correo cuando la confirmación está habilitada.
- [ ] El correo llega desde el dominio verificado por Resend.
- [ ] El enlace de confirmación devuelve a la aplicación y permite entrar.
- [ ] Contraseña nueva exige 12 caracteres; el inicio de sesión sigue aceptando contraseñas antiguas válidas.
- [ ] La aceptación de Términos y la lectura de Privacidad son obligatorias en el registro.
- [ ] Si Turnstile está habilitado, el formulario exige un token válido.
- [ ] Cerrar sesión, iniciar sesión y verificar «Mantener sesión iniciada».
- [ ] Solicitar recuperación, validar el enlace manualmente y establecer una contraseña nueva.
- [ ] El formulario de recuperación no revela si un correo existe.
- [ ] Verificar errores de autenticación y recuperación sin revelar si un correo existe; probar el CAPTCHA cuando esté configurado.

## 3. Límites Free
- [ ] Cuenta nueva aparece Free desde el primer día, sin tarjeta ni período de prueba.
- [ ] Cuenta Free administra una agenda y un profesional activo.
- [ ] Puede activar hasta 3 servicios.
- [ ] Al intentar activar un cuarto servicio, la aplicación explica el límite sin borrar datos.
- [ ] Puede recibir hasta 50 reservas nuevas durante el mes.
- [ ] La reserva 51 se rechaza también desde la base de datos.
- [ ] Verificar el cambio de mes y la zona horaria America/Santiago para el cómputo del límite.
- [ ] Servicios y clientes históricos siguen visibles después de cambiar de Free a Premium.

## 4. Reserva pública y disponibilidad
- [ ] Una persona sin cuenta abre el enlace público.
- [ ] La página muestra solo servicios activos y permitidos por el plan.
- [ ] Solo muestra profesionales activos y disponibles.
- [ ] Cambiar servicio, profesional y fecha actualiza los horarios.
- [ ] No ofrece horas pasadas ni horarios fuera de jornada.
- [ ] Un bloqueo puntual impide reservar el horario.
- [ ] Un bloqueo semanal impide reservar los días seleccionados.
- [ ] Una reserva existente impide otra solicitud solapada.
- [ ] Dos clientes envían el mismo horario simultáneamente: solo una reserva queda registrada.
- [ ] Una reserva de salud exige RUT; otros rubros no lo exigen.
- [ ] Una reserva recién creada queda pendiente, no confirmada.
- [ ] La consulta pública no revela nombres, teléfonos, RUT ni notas de otros clientes.
- [ ] Una cuenta Free con 50 reservas no recibe nuevas solicitudes.
- [ ] El endpoint responde 403 a peticiones cross-origin, 415 si no recibe JSON y 413 si supera 16 KB; comprobar el rechazo de CAPTCHA cuando Turnstile esté configurado.
- [ ] No hay rate limit dedicado para `/api/booking/create` en la configuración actual de Vercel Hobby. Documentar esta limitación y no marcar 429 como requisito cumplido hasta incorporar rate limiting compartido (WAF/Redis u otro mecanismo persistente).

## 5. Notificaciones
- [ ] Activar Push en Android compatible y recibir una nueva solicitud.
- [ ] Probar Chrome/Edge escritorio con notificaciones del sistema habilitadas.
- [ ] Verificar el comportamiento de PWA en iPhone/iPad cuando corresponda.
- [ ] Desactivar permisos y comprobar que la app muestra instrucciones.
- [ ] El fallo de una notificación nunca elimina ni revierte la reserva.
- [ ] Para negocios de salud, confirmar que el aviso de pantalla bloqueada no revela información sensible.
- [ ] La interfaz no ofrece WhatsApp como integración operativa mientras permanezca deshabilitado.

## 6. Premium y pagos manuales
- [ ] El enlace mensual abre un pago único por $7.990.
- [ ] El enlace anual abre un pago único por $90.000.
- [ ] Confirmar en Mercado Pago que ninguno se configuró como suscripción recurrente.
- [ ] Adjuntar un comprobante QA JPG/PNG/WEBP de hasta 4 MB.
- [ ] Un archivo que supere 4 MB se rechaza con explicación.
- [ ] Un cuerpo de solicitud superior al límite devuelve 413.
- [ ] El comprobante se guarda en el bucket privado y no tiene URL pública.
- [ ] La solicitud queda pendiente y el negocio continúa en Free.
- [ ] Administración rechaza un comprobante y registra el motivo.
- [ ] Administración aprueba un mensual y se conceden 30 días.
- [ ] Administración aprueba un anual y se conceden 12 meses.
- [ ] La aprobación queda auditada con administrador, fecha y período.
- [ ] Una segunda aprobación del mismo comprobante no duplica el período.
- [ ] No se dispara ningún cargo recurrente ni webhook de suscripción.

## 7. Seguridad y aislamiento entre negocios
- [ ] Crear dos negocios QA con propietarios distintos.
- [ ] Confirmar que A no puede leer o modificar clientes, reservas, servicios, horarios, profesionales, notificaciones o comprobantes de B.
- [ ] Confirmar aislamiento en ambas direcciones.
- [ ] Probar IDs de otro negocio en endpoints de edición y eliminación.
- [ ] Un usuario no administrador no puede consultar ni ejecutar endpoints de plataforma.
- [ ] Las funciones administrativas de activación y revisión solo se ejecutan desde service_role.
- [ ] Probar intentos sin sesión en rutas protegidas.
- [ ] Verificar que no se filtran tokens, service_role, contraseñas, correos, teléfonos ni RUT en los logs.
- [ ] Ejecutar los verificadores de seguridad con fixtures QA y revisar los resultados.
- [ ] Confirmar en Supabase que los RPC antiguos de creación siguen sin revocarse hasta desplegar y verificar el nuevo endpoint en Producción; después aplicar la revocación y comprobar que `anon` y `authenticated` no pueden invocar los RPC de creación y `service_role` sí.

## 8. Consentimiento y analítica
- [ ] Sin consentimiento, no se cargan GA4 ni Meta Pixel.
- [ ] «Rechazar opcionales» mantiene ambas etiquetas bloqueadas.
- [ ] «Aceptar analítica y marketing» inicia solo las etiquetas configuradas.
- [ ] «Preferencias de cookies» permite cambiar o revocar la elección.
- [ ] GA4 recibe page_view y los eventos sign_up, login, booking_requested y premium_payment_link_opened.
- [ ] Meta Pixel recibe PageView, CompleteRegistration, Lead e InitiateCheckout cuando marketing fue aceptado.
- [ ] Ningún evento envía email, nombre, teléfono, RUT, notas, ID de reserva o nombre de servicio.
- [ ] Validar en GA4 DebugView y Meta Events Manager / Pixel Helper.
- [ ] Confirmar que datos QA no se usan como conversiones de campañas reales.

## 9. Monitoreo y fallas
- [ ] Configurar Sentry con DSN de Preview.
- [ ] Provocar en Preview un error controlado y comprobar que llega a Sentry.
- [ ] Confirmar que el evento no contiene PII.
- [ ] Configurar DSN de producción solo después de validar Preview.
- [ ] Revisar Vercel Runtime Errors / Logs para rutas de reserva, Auth y pagos.
- [ ] Comprobar que una indisponibilidad de Sentry no rompe la agenda.
- [ ] Verificar que el dashboard no expone excepciones internas al usuario final.

## 10. Dispositivos y accesibilidad
- [ ] Chrome/Edge escritorio.
- [ ] Android Chrome.
- [ ] iPhone Safari y PWA instalada.
- [ ] Tablet.
- [ ] Formularios utilizables con teclado.
- [ ] Foco visible, etiquetas, mensajes de error y contraste suficientes.
- [ ] No hay scroll horizontal, botones cortados ni modales imposibles de cerrar.

## Registro de defectos
| ID | Escenario | Resultado esperado | Resultado obtenido | Evidencia sin datos personales | Severidad | Estado |
|---|---|---|---|---|---|---|
| QA-001 | | | | | | |
