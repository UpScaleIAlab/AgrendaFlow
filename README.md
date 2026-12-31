# FM Digital Growth — Agenda online profesional

FM Digital Growth, desarrollado por FM Digital, ofrece una agenda profesional para negocios que quieren crecer.

## Funciones
- Agenda diaria y semanal.
- Crear, editar, confirmar, completar y cancelar reservas.
- Servicios con precio y duración sincronizados con Supabase.
- Horarios semanales y bloqueos sincronizados con Supabase.
- Enlace público que consulta servicios y disponibilidad reales.
- Reservas públicas guardadas en Supabase junto con los datos del cliente.
- Validación transaccional para impedir dos reservas simultáneas en la misma franja.
- Contacto manual por WhatsApp.
- Registro e inicio de sesión con Supabase Auth.
- Selección de rubro al registrarse.
- Demo interactiva con datos ficticios.

## Estado de esta entrega
El registro y login se conectan a Supabase Auth. Los nuevos registros crean un negocio directamente en el plan Free, sin período de prueba ni tarjeta. La agenda autenticada carga y sincroniza servicios, horarios, bloqueos y reservas con Supabase. El formulario público obtiene los servicios y la disponibilidad mediante una función RPC que no expone datos personales. La creación de reservas públicas utiliza una función transaccional que valida horarios, bloqueos y solapamientos, y guarda el cliente y la reserva. El panel actualiza las reservas periódicamente.

La demo interactiva usa datos ficticios en el navegador y no modifica cuentas reales. El modelo comercial actual comienza en Free y ofrece Premium mediante links de pago únicos de Mercado Pago: mensual CLP 7.990 por 30 días o anual CLP 90.000 por 12 meses. El negocio realiza el pago, adjunta una captura del comprobante y el administrador verifica el pago antes de activar Premium manualmente. No hay cobros ni renovaciones automáticas. WhatsApp Business API y el flujo automático de suscripciones de Mercado Pago permanecen desactivados para esta etapa. La eliminación de cuenta reautentica la contraseña en el servidor y elimina los datos del negocio y el usuario Auth.

## Configuración
1. Crea un proyecto Supabase.
2. Copia `.env.example` a `.env.local` y completa `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. No ejecutes en bloque la cadena histórica de migraciones. El historial remoto actual solo registra las migraciones correctivas 033–035; las versiones 0001–0032 no aparecen registradas, aunque gran parte de sus efectos existe. Faltan los archivos 0019–0021 y hay dos archivos con prefijo 0009. Reconciliar el esquema real y el historial antes de aplicar cualquier migración antigua.
4. En Authentication > URL Configuration configura la URL local y la de producción.
5. Ejecuta `npm install` y `npm run dev`.

## Rutas
- `/` landing.
- `/demo` demo interactiva con datos ficticios.
- `/registro` alta de cuenta con rubro.
- `/login` inicio de sesión.
- `/dashboard` agenda.
- `/dashboard/servicios`, `/dashboard/horarios`, `/dashboard/clientes`.
- `/reservar/[slug]` formulario público conectado a Supabase.

No exponer claves `service_role` ni `secret` en el navegador.


## Correcciones incorporadas en esta rama de revisión

Esta rama agrega migraciones incrementales para Supabase:

- `0022_public_booking_access_and_weekly_blocks.sql`: restablece la comprobación de vigencia de la prueba/suscripción en la consulta pública, devuelve los campos `sector`, `logo_url` y `weekly_busy`, y aplica aislamiento por negocio y control de vigencia a `weekly_blocked_times`.
- `0023_preserve_service_history.sql`: conserva servicios usados por reservas como servicios pausados y mantiene la validación de bloqueos semanales desde la base de datos.

No ejecutes estas migraciones a ciegas. Antes, comprueba el historial real de migraciones de Supabase y confirma que existen las tablas y funciones previas requeridas. La aplicación de estas migraciones en Supabase es un paso manual separado de los commits de GitHub.
- `0024_business_update_requires_active_subscription.sql`: elimina la política permisiva que permitía a un dueño modificar campos del negocio incluso con la prueba/suscripción vencida. La consulta del negocio propio se mantiene para permitir el flujo de cuenta pausada.
- `0025_harden_public_booking_rpcs.sql`: endurece el `search_path` de las funciones privilegiadas, evita que una reserva pública sobrescriba nombre o RUT de un cliente existente y elimina el motivo interno de los bloqueos semanales de la respuesta pública.
- `0026_internal_and_platform_admin_roles.sql`: incorpora cuentas internas permanentes sin vencer el periodo y mantiene el aislamiento por negocio. La estructura de administración global queda reservada para una etapa futura y no es necesaria para las pruebas.

## Experiencia de producto recuperada y onboarding
- Se restaura la portada con los nueve rubros admitidos por el registro.
- El carrusel inferior presenta nueve ejemplos de solicitudes, con un mensaje específico para cada rubro.
- La demo interactiva `/demo` permite probar los nueve rubros con servicios, reservas ficticias y mensajes personalizados.
- La guía de inicio ahora es interactiva: navegación por pasos, avance marcado, ejemplos visuales de agenda/servicios/horarios/reservas/clientes, recomendaciones para los nueve rubros, preguntas frecuentes desplegables, accesos directos a cada sección y contacto directo por WhatsApp. Se presenta una vez en su nueva versión y el botón **Tutorial** permite repetirla.
- `0025_harden_public_booking_rpcs.sql`: endurece el `search_path` de las funciones privilegiadas, evita que una reserva pública sobrescriba nombre o RUT de un cliente existente, y elimina el motivo interno de los bloqueos semanales del payload público.


## Cuenta interna de pruebas

La migración 0026 habilita el estado `internal` para mantener un negocio de pruebas sin vencimiento, conservando el aislamiento de sus propios datos. Para asignarlo o verificarlo consulta `supabase/ADMIN_SETUP.md`. La ruta `/admin` redirige al panel habitual: no se necesita un panel global para probar la agenda.


## Seguridad, facturación y notificaciones (rama de preparación de salida)

- La migración incremental `0028_billing_account_whatsapp.sql` añade idempotencia para pagos confirmados, preferencias de avisos por WhatsApp y estados de entrega.
- `0029_notification_account_deletion_hardening.sql` crea el registro reanudable de eliminación de cuentas y endurece la autorización de avisos.
- `0030_trial_expiry_email_notifications.sql` conserva la bandeja de salida heredada; no se usa con el alta Free-first.
- El endpoint de suscripciones automáticas y su webhook se conservan como trabajo futuro; no forman parte del flujo comercial productivo actual. La activación Premium vigente se realiza manualmente después de revisar el comprobante de un link de pago único.
- `supabase/SECURITY_RLS_TEST.sql` contiene una prueba de aislamiento entre dos negocios para ejecutar con dos usuarios de prueba.
- La configuración de WhatsApp Business está oculta mientras la integración oficial permanece desactivada. No ofrecer ni prometer notificaciones automáticas por WhatsApp en esta etapa.
- `/cuenta/eliminar` requiere contraseña y confirmación expresa. El servidor cancela la suscripción vinculada, limpia los archivos del bucket de logos y elimina el usuario Auth con sus datos asociados.
- `supabase/LAUNCH_READINESS.md` contiene los pasos manuales para completar credenciales, webhooks, plantilla de WhatsApp y pruebas de salida.

Las integraciones externas permanecen deshabilitadas hasta completar la configuración de secretos y credenciales en Vercel y los respectivos paneles de Mercado Pago y Meta. Los avisos de vencimiento de prueba permanecen como funcionalidad heredada y no deben reactivarse en el modelo Free-first.


## Estado de migraciones y seguridad (26-12-2026)

- Supabase registra actualmente las versiones `20261226141337` (Free/Premium), `20261226141839` (helper de disponibilidad privado) y `20261226145337` (hardening de seguridad) y `20261226150456` (privilegios predeterminados seguros) y `20261226150832` (sin grants destructivos predeterminados para service_role).
- Las migraciones históricas `0001–0032` no figuran en el historial de Supabase. Esto no significa que todos sus objetos falten: gran parte del esquema y sus funciones ya existen. No marques ese tramo como aplicado sin reconciliarlo con una línea base del esquema real.
- El repositorio tiene huecos `0019–0021` y dos archivos con versión `0009`; deben resolverse antes de reconstruir el historial histórico.
- `supabase/SECURITY_RLS_TEST.sql` y `supabase/SECURITY_HARDENING_VERIFY.sql` son pruebas de lectura y rollback; no aplican cambios permanentes.
- `supabase/migrations/20261226145337_advanced_security_hardening.sql` mueve la autorización por negocio a `private`, retira helpers internos de la API pública, moderniza las comprobaciones de rol y limita MIME types del bucket público de logos.
- `supabase/migrations/20261226150456_secure_future_object_privileges.sql` elimina privilegios predeterminados inseguros en futuros objetos del esquema `public`.
- `supabase/migrations/20261226150832_secure_future_service_role_table_privileges.sql` evita que `service_role` herede permisos destructivos en futuras tablas; los grants deben declararse explícitamente.
- La protección contra contraseñas filtradas debe activarse en Supabase Auth Dashboard; no se habilita desde una migración SQL.
