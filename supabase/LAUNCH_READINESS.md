# FM Digital Growth — checklist de salida a mercado

Este documento registra lo que ya está preparado en la rama y los pasos externos que todavía requieren acceso manual a Supabase, Vercel, Mercado Pago y Meta.

## Cambios de esta entrega

- El checkout de Mercado Pago crea una suscripción `pending` mediante `POST /preapproval`, con monto CLP 7.990, frecuencia mensual, correo del cliente y `external_reference` igual al ID del negocio.
- El backend guarda el ID de la suscripción y evita crear varios checkouts pendientes para el mismo negocio.
- El webhook no habilita una cuenta solamente porque Mercado Pago haya autorizado un medio de pago. Debe consultar el pago y verificar `status = approved`.
- La migración 0028 incorpora protección contra webhooks repetidos, preferencias de WhatsApp y estado de entrega de notificaciones.
- La migración 0029 agrega un proceso reanudable de eliminación de cuenta con checkpoints; la eliminación se detiene si no puede verificarse la cancelación de Mercado Pago.
- La migración 0030 agrega una bandeja de salida idempotente para el aviso del día 14 y el aviso del día 15 de la prueba.
- El flujo de eliminación exige contraseña y confirmación escrita, intenta cancelar la suscripción vinculada, elimina archivos de Storage y luego elimina el usuario de Supabase Auth.
- La página de configuración permite guardar el número destino y el consentimiento para los avisos de nuevas reservas por WhatsApp.
- La reserva pública intenta iniciar el aviso de WhatsApp después de guardar la cita. Un fallo del proveedor nunca revierte ni bloquea la reserva.

## 1. Supabase

Ejecutar en SQL Editor solo las migraciones que aún no estén aplicadas, respetando sus dependencias. El tramo de endurecimiento, pagos, eliminación y avisos contiene:

```
supabase/migrations/0022_public_booking_access_and_weekly_blocks.sql
supabase/migrations/0023_preserve_service_history.sql
supabase/migrations/0024_business_update_requires_active_subscription.sql
supabase/migrations/0025_harden_public_booking_rpcs.sql
supabase/migrations/0026_internal_and_platform_admin_roles.sql
supabase/migrations/0027_referral_program.sql
supabase/migrations/0028_billing_account_whatsapp.sql
supabase/migrations/0029_notification_account_deletion_hardening.sql
supabase/migrations/0030_trial_expiry_email_notifications.sql
```

No ejecutes una migración si sus cambios ya están presentes en la base. Compara antes el esquema real con cada archivo; parte de esta configuración se pudo aplicar manualmente y no se debe asumir que existe el historial de Supabase CLI.

Luego comprobar que existen:
- `public.agendaflow_claim_due_trial_notifications_for_business(uuid,timestamptz,integer)` (RPC de Preview limitada a un negocio de prueba)
- `businesses.mp_last_payment_id`
- `businesses.whatsapp_notification_phone`
- `businesses.whatsapp_notifications_enabled`
- `appointment_notifications.whatsapp_status`
- `public.agendaflow_apply_confirmed_subscription_payment(uuid,text,text,timestamptz)`
- `public.business_subscription_payments` (registro único de pagos ya aplicados)
- `public.account_deletion_jobs` (checkpoints y reintentos de eliminación)
- `public.business_trial_notifications` (estado idempotente de cada aviso de prueba)
- `public.agendaflow_claim_due_trial_notifications(timestamptz,integer)` (RPC exclusiva de `service_role`)

La función de activación de pago está restringida a `service_role`. No debe llamarse desde el navegador.

### Prueba de aislamiento RLS

Usa dos cuentas de prueba diferentes, con negocios activos o internos, y reemplaza los UUID en `supabase/SECURITY_RLS_TEST.sql`. Ejecuta el archivo en SQL Editor.

Resultado esperado:
- Cada cuenta ve su propio negocio y sus propios datos.
- Cada consulta cruzada devuelve cero filas.
- Los intentos de actualizar datos del otro negocio devuelven cero filas.
- El script termina con ROLLBACK, sin conservar cambios.

No reemplaza una auditoría formal, pero permite detectar regresiones comunes de aislamiento entre tenants.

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

## 5. Avisos de vencimiento de prueba por correo

La migración 0030 y la ruta `/api/cron/trial-notifications` gestionan los avisos con una bandeja de salida persistente:
- Día 14: correo cuando quedan 24 horas o menos para el vencimiento, informando que queda un día de prueba y ofreciendo continuidad por $7.990 CLP mensuales.
- Día 15: correo después de cumplirse `trial_ends_at`, informando que la prueba terminó, que la agenda está pausada y que puede activarse la suscripción mediante Mercado Pago.
- Los avisos solo se generan para negocios cuyo estado siga siendo `trial`. Si la cuenta pasa a `active` o `internal`, se omiten los avisos pendientes.
- La combinación negocio/tipo de aviso es única; el backend registra estados y utiliza una clave de idempotencia al enviar con Resend.

Vercel Schedules ejecuta el proceso cada 15 minutos en `America/Santiago`; la ejecución real puede desplazarse por la ventana de jitter del plan. Para activarlo, configura `RESEND_API_KEY`, `RESEND_FROM_EMAIL` y `CRON_SECRET` en el entorno Preview correspondiente y despliega esta rama. El remitente debe pertenecer al dominio verificado en Resend. La ruta rechaza llamadas sin el secreto.

En Preview, configura obligatoriamente `TRIAL_NOTIFICATION_TEST_BUSINESS_ID` y `TRIAL_NOTIFICATION_TEST_EMAIL`. Preview usa exclusivamente `agendaflow_claim_due_trial_notifications_for_business`, que reclama avisos de un solo negocio y envía los mensajes solo a la bandeja de prueba indicada. No envía a la dirección del dueño. Esta protección permite probar desde Preview aunque la URL Supabase apunte temporalmente al proyecto compartido. No manipules fechas de negocios con suscripciones activas ni con `mp_preapproval_id`.

Para probarlo, usa un negocio de prueba dedicado y ajusta su `trial_ends_at` para que falten menos de 24 horas; ejecuta el endpoint y verifica el correo del día 14 y el registro `sent`. Para el día 15, usa otra cuenta de prueba cuyo `trial_ends_at` haya vencido hace menos de una hora y cuyo estado sea `trial`. La hora exacta de término se muestra en el correo; no alteres fechas de cuentas reales.

## 6. Eliminación de cuenta

El flujo requiere:
- Sesión válida.
- Reautenticación con contraseña.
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
- Probar los dos correos de vencimiento con negocios de prueba y confirmar que no se repitan.
- Revisar móvil/desktop y tema claro/oscuro.
- Resolver la dependencia entre PR #4 y PR #7 antes de fusionar.
- No promover a producción hasta cerrar las pruebas de pago y borrado.

## Limitaciones conocidas

- Las notificaciones WhatsApp configuradas aquí cubren nuevas reservas. No envían todavía mensajes por cambios o cancelaciones de citas.
- Los créditos de referidos de negocios que ya tienen una suscripción activa quedan registrados y su aplicación requiere coordinar el periodo con Mercado Pago. No se descuenta ni difiere automáticamente un cobro futuro.
- El resultado del pago se confirma mediante webhook; los parámetros de retorno del navegador nunca activan la cuenta.
