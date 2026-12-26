# FM Digital Growth — checklist de salida a mercado

Este documento registra lo que ya está preparado en la rama y los pasos externos que todavía requieren acceso manual a Supabase, Vercel, Mercado Pago y Meta.

## Cambios de esta entrega

- El checkout de Mercado Pago crea una suscripción `pending` mediante `POST /preapproval`, con monto CLP 7.990, frecuencia mensual, correo del cliente y `external_reference` igual al ID del negocio.
- El backend guarda el ID de la suscripción y evita crear varios checkouts pendientes para el mismo negocio.
- El webhook no habilita una cuenta solamente porque Mercado Pago haya autorizado un medio de pago. Debe consultar el pago y verificar `status = approved`.
- La migración 0028 incorpora protección contra webhooks repetidos, preferencias de WhatsApp y estado de entrega de notificaciones.
- La migración 0029 agrega un proceso reanudable de eliminación de cuenta con checkpoints; la eliminación se detiene si no puede verificarse la cancelación de Mercado Pago.
- Las funciones de avisos de prueba son heredadas y no deben activarse con el modelo Free-first.
- El flujo de eliminación exige contraseña y confirmación escrita, intenta cancelar la suscripción vinculada, elimina archivos de Storage y luego elimina el usuario de Supabase Auth.
- La página de configuración permite guardar el número destino y el consentimiento para los avisos de nuevas reservas por WhatsApp.
- La reserva pública intenta iniciar el aviso de WhatsApp después de guardar la cita. Un fallo del proveedor nunca revierte ni bloquea la reserva.

## 1. Supabase

**No ejecutes en bloque las migraciones históricas 0001–0032.** La auditoría del 26-12-2026 confirmó que ninguna de esas versiones figura en el historial de migraciones de Supabase, aunque gran parte de sus tablas, políticas y funciones sí existe en la base actual. No se debe interpretar la ausencia de registro como ausencia total de cambios, ni marcar versiones antiguas como aplicadas por suposición.

Problemas del historial Git:
- No hay archivos de migración 0019, 0020 ni 0021.
- Hay dos archivos diferentes con prefijo 0009.
- La migración 0026 se restauró a su versión original en la rama de trabajo; el cambio Free-first quedó en una migración incremental nueva.

Migraciones correctivas que sí aparecen registradas actualmente en Supabase:
```
supabase/migrations/20261226141337_free_first_entitlements_referrals_fix.sql
supabase/migrations/20261226141839_restrict_public_availability_helper.sql
supabase/migrations/20261226145337_advanced_security_hardening.sql
supabase/migrations/20261226150456_secure_future_object_privileges.sql
supabase/migrations/20261226150832_secure_future_service_role_table_privileges.sql
```

Antes de ejecutar cualquier otra migración histórica, primero debe generarse una línea base a partir del esquema real y conciliar los huecos/duplicidades. No uses `migration repair` para inventar historial.

### Verificación de seguridad

- `supabase/SECURITY_HARDENING_VERIFY.sql`: comprobación estructural de RLS, ACL, funciones, extensiones, bucket y privilegios predeterminados; es de solo lectura.
- La migración 036 elimina grants predeterminados de navegador/PUBLIC sobre tablas, secuencias y funciones futuras en `public`.
- La migración 037 también elimina los grants destructivos predeterminados de `service_role` para tablas futuras; cualquier tabla que el backend requiera debe tener permisos explícitos.
- La Preview de Vercel compiló y se verificaron CSP nonce y headers; producción no se ha actualizado. Los endpoints `/` y `/login` responden 200; `/api/account/delete` rechaza GET con 405.
- Vercel WAF limita `POST /api/account/delete` a 5 solicitudes por IP cada 10 minutos. Activar OWASP Core Ruleset en modo bloqueo requiere habilitar una opción de facturación; la petición recibió 402 y no se cambió el plan.
- `supabase/SECURITY_RLS_TEST.sql`: prueba bidireccional de aislamiento entre dos negocios; crea solo tablas temporales y termina con `ROLLBACK`.
- La activación de pagos y la entrega de créditos siguen reservadas a `service_role`. No llames esas funciones desde el navegador.
- Los RPC públicos de consulta y creación de reservas permanecen disponibles intencionalmente. Los helpers internos no deben exponerse como RPC.
- Las tablas de pagos, tareas de eliminación, avisos heredados y administración mantienen RLS sin políticas de navegador y sin grants para `anon`/`authenticated`; es deny-by-default intencional.

La auditoría estructural y las pruebas de aislamiento ya pasaron en el proyecto actual. Sigue pendiente habilitar la protección de contraseñas filtradas en Supabase Auth Dashboard. Vercel Firewall tiene una regla de 5 intentos por IP cada 10 minutos en el endpoint de eliminación. La activación de OWASP Core Ruleset en modo bloqueo requiere una acción de facturación del titular del equipo; no se habilitó automáticamente.
## 2. Variables de entorno en Vercel

Mantener estas variables solo del lado servidor:
- `SUPABASE_SERVICE_ROLE_KEY`
- `MERCADOPAGO_ACCESS_TOKEN`
- `MERCADOPAGO_WEBHOOK_SECRET`
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `CRON_SECRET`

Configurar además:
- `NEXT_PUBLIC_SITE_URL=https://www.fmdigitalgrowth.cl`
- `WHATSAPP_GRAPH_API_VERSION=v27.0`
- `WHATSAPP_BOOKING_TEMPLATE_NAME=nueva_reserva`
- `WHATSAPP_BOOKING_TEMPLATE_LANGUAGE=es_CL`

No configurar tokens privados con el prefijo `NEXT_PUBLIC_`. `RESEND_FROM_EMAIL` debe usar un dominio verificado en Resend. `CRON_SECRET` debe ser un valor aleatorio de al menos 16 caracteres; Vercel lo envía en el encabezado `Authorization` del schedule.

## 3. Mercado Pago

La integración ya no necesita el enlace estático de un plan creado manualmente en el Dashboard. El backend crea una suscripción mediante API y la vincula al negocio.

En Mercado Pago:
1. Para Preview, usa credenciales de prueba y configura en la aplicación de prueba la URL de notificaciones:
   `https://flowagenda-git-fix-public-booking-access-and-237909-up-scale-ia.vercel.app/api/webhooks/mercadopago`
2. Para Production, configura en la aplicación de producción la URL:
   `https://www.fmdigitalgrowth.cl/api/webhooks/mercadopago`
3. Activa los eventos **Planes y suscripciones** y **Pagos** en cada aplicación.
4. Guarda cada Access Token y su secreto de webhook en Vercel, con alcance **Preview** para pruebas y **Production** para el dominio real. No uses el token productivo en Preview.
5. Ejecuta un checkout de prueba y valida que el webhook consulte el pago real, que Supabase active la cuenta y que un referido válido reciba un único crédito.

El webhook debe recibir:
- `subscription_preapproval`: creación, autorización, pausa o cancelación de la suscripción.
- `subscription_authorized_payment`: cobros de suscripción.
- `payment`: estado del pago asociado.

La cuenta se activa únicamente después de confirmar un pago aprobado. Volver desde el checkout no es prueba de pago.

Documentación oficial:
- https://www.mercadopago.cl/developers/es/docs/subscriptions/subscription-notifications
- https://www.mercadopago.cl/developers/es/reference/online-payments/subscriptions/create-preapproval/post

## 4. WhatsApp Business Cloud API

La integración está preparada, pero no enviará mensajes hasta configurar las credenciales y la plantilla de Meta.

En Meta:
1. Crear/seleccionar una aplicación con WhatsApp Business Platform.
2. Obtener un token de sistema con permiso de mensajería y el Phone Number ID emisor.
3. Crear y aprobar una plantilla de categoría Utility, en idioma `es_CL`, con nombre `nueva_reserva`.
4. Configurar los cinco valores de entorno de WhatsApp indicados arriba.
5. En el dashboard de cada negocio, entrar a **Configuración**, escribir el número destino en formato internacional y activar el consentimiento para avisos.
6. Probar una nueva reserva desde un teléfono diferente y confirmar que llega el aviso al número del negocio.

Texto sugerido para la plantilla, con seis variables en este orden:

```
Nueva reserva para {{1}}
Cliente: {{2}}
Servicio: {{3}}
Fecha: {{4}}
Hora: {{5}}
Teléfono: {{6}}
```

Meta requiere una plantilla aprobada para mensajes iniciados por el negocio fuera de la ventana de atención de 24 horas. Esta integración usa una plantilla Utility para avisos de reserva.

Documentación:
- https://www.postman.com/meta/whatsapp-business-platform/request/o65u5m5/send-message-template-text
- https://developers.facebook.com/docs/graph-api/guides/versioning

## 5. Avisos heredados de vencimiento de prueba

El producto vigente crea todas las cuentas nuevas en Free, sin prueba de 15 días. Las tablas y funciones históricas 0030/0031 se conservan por compatibilidad; no deben reactivarse ni configurarse para nuevos usuarios. El dashboard muestra el plan vigente y no depende de correos de vencimiento de prueba.

No configures nuevos schedules ni variables de Resend para esta función heredada.
## 6. Eliminación de cuenta

El flujo requiere:
- Sesión válida.
- Reautenticación de contraseña verificada en el servidor, no solo en la interfaz.
- Confirmación escrita `ELIMINAR`.
- Cancelación de una suscripción vinculada antes de borrar la cuenta.
- Eliminación de los archivos del bucket `business-logos`.
- Eliminación transaccional de las reservas antes del negocio, para respetar la relación de clientes con citas que impide borrar clientes mientras tengan reservas.
- Eliminación del usuario de Auth después de limpiar los datos del negocio.

Si existe una suscripción activa sin ID de Mercado Pago vinculado, la operación se detiene para evitar que queden cobros recurrentes sin cancelar. En ese caso debe intervenir soporte.

Prueba primero con una cuenta de prueba, nunca con una cuenta que contenga información que necesites conservar.

## 7. Cierre antes de producción

- Aplicar las migraciones pendientes hasta 0030, respetando el orden y verificando sus dependencias.
- Configurar variables en Preview con credenciales de prueba.
- Ejecutar el script RLS con dos cuentas reales de prueba.
- Probar alta, renovación, rechazo, cancelación y vuelta desde checkout.
- Probar una reserva desde otro dispositivo.
- Probar WhatsApp solo después de aprobar plantilla y configurar token.
- Probar eliminación de una cuenta de prueba sin datos que deban conservarse y verificar la cancelación recurrente en Mercado Pago cuando corresponda.
- Confirmar que los avisos de prueba heredados continúan desactivados.
- Revisar móvil/desktop y tema claro/oscuro.
- Resolver la dependencia entre PR #4 y PR #7 antes de fusionar.
- No promover a producción hasta cerrar las pruebas de pago y borrado.

## Limitaciones conocidas

- Las notificaciones WhatsApp configuradas aquí cubren nuevas reservas. No envían todavía mensajes por cambios o cancelaciones de citas.
- Los créditos de referidos de negocios que ya tienen una suscripción activa quedan registrados y su aplicación requiere coordinar el periodo con Mercado Pago. No se descuenta ni difiere automáticamente un cobro futuro.
- El resultado del pago se confirma mediante webhook; los parámetros de retorno del navegador nunca activan la cuenta.
