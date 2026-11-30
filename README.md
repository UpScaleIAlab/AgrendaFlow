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
- Selección de rubro y país al registrarse (Chile, Perú, México y España).
- Precio de suscripción local asociado a cada negocio.
- Demo interactiva con datos ficticios.

## Estado de esta entrega
El registro y login se conectan a Supabase Auth. Los nuevos registros crean un negocio con rubro y fechas de prueba de 15 días. La agenda autenticada carga y sincroniza servicios, horarios, bloqueos y reservas con Supabase. El formulario público obtiene los servicios y la disponibilidad mediante una función RPC que no expone datos personales. La creación de reservas públicas utiliza una función transaccional que valida horarios, bloqueos y solapamientos, y guarda el cliente y la reserva. El panel actualiza las reservas periódicamente.

La demo interactiva usa datos ficticios en el navegador y no modifica cuentas reales. La migración 0008 aplica el vencimiento de prueba en RLS y en operaciones de base de datos; el panel redirige a una pantalla de cuenta pausada. El checkout actual utiliza un enlace fijo de Mercado Pago para Chile. Perú, México y España muestran su precio local, pero sus medios de cobro todavía deben integrarse por país; el endpoint impide enviar negocios internacionales al checkout chileno. Antes de producción aún deben probarse RLS y el flujo completo con dos cuentas/dispositivos distintos, además de revisar los ajustes de Auth, CAPTCHA, copias de seguridad y despliegue.

## Configuración
1. Crea un proyecto Supabase.
2. Copia `.env.example` a `.env.local` y completa `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Ejecuta las migraciones en orden desde Supabase SQL Editor:
   - `0001_agendaflow_schema.sql`
   - `0002_business_sector_signup.sql`
   - `0003_business_trial_period.sql`
   - `0004_public_booking_availability.sql`
   - `0005_appointment_integrity.sql`
   - `0006_booking_lock_consistency.sql`
   - `0007_authenticated_table_permissions.sql`
   - `0008_trial_access_security.sql`
   - `0009_rls_tenant_hardening.sql`
   - `0009_trial_period_fifteen_days.sql`
   - `0010_trial_signup_fifteen_days.sql`
   - `0011_signup_sector_cleanup.sql`
   - `0012_readable_booking_slugs.sql`
   - `0013_health_customer_rut.sql`
   - `0014_weekly_blocked_times.sql`
   - `0015_appointment_notifications.sql`
   - `0016_business_booking_logo.sql`
   - `0017_business_logo_rls_fix.sql`
   - `0018_public_booking_slug_lookup_fix.sql`
   - `0019_business_country_pricing.sql`
   - `0020_preserve_deleted_services.sql`
   - `0021_restore_weekly_public_blocks.sql`
5. En Authentication > URL Configuration configura la URL local y la de producción.
6. Ejecuta `npm install` y `npm run dev`.

## Rutas
- `/` landing.
- `/demo` demo interactiva con datos ficticios.
- `/registro` alta de cuenta con rubro.
- `/login` inicio de sesión.
- `/dashboard` agenda.
- `/dashboard/servicios`, `/dashboard/horarios`, `/dashboard/clientes`.
- `/reservar/[slug]` formulario público conectado a Supabase.

No exponer claves `service_role` ni `secret` en el navegador.
