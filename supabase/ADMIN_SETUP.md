# Configuración de cuentas internas y administradores de plataforma

Esta guía corresponde a la migración 0026_internal_and_platform_admin_roles.sql. Ejecuta la migración en Supabase SQL Editor después de las migraciones anteriores, incluida la 0025.

## 1. Cuenta interna permanente

La cuenta interna es una cuenta normal de FM Digital Growth con acceso permanente a su propio negocio. No tiene vencimiento de prueba ni requiere pago. Sigue aislada por las políticas RLS de su propio negocio.

1. Registra la cuenta desde /registro y confirma el correo si Auth lo exige.
2. En Supabase SQL Editor, reemplaza el correo de ejemplo y ejecuta:

\`\`\`sql
update public.businesses b
   set subscription_status = 'internal',
       subscription_period_end = null
  from auth.users u
 where b.owner_id = u.id
   and lower(u.email) = lower('correo-interno@tudominio.cl');

select b.id, b.name, b.subscription_status
  from public.businesses b
  join auth.users u on u.id = b.owner_id
 where lower(u.email) = lower('correo-interno@tudominio.cl');
\`\`\`

El resultado debe mostrar internal. No cambies este valor desde el navegador: está protegido para que solo el backend o un administrador autorizado pueda hacerlo.

## 2. Administrador de plataforma

Este rol permite entrar al panel /admin, revisar hasta 500 negocios recientes, consultar totales de clientes y reservas por negocio, y gestionar la vigencia. No convierte la sesión del navegador en una sesión service_role ni desactiva RLS para los usuarios normales.

1. Registra una cuenta dedicada para administración y confirma el correo.
2. Agrega su usuario a la lista privada de administradores con SQL:

\`\`\`sql
insert into public.platform_admins (user_id)
select id
  from auth.users
 where lower(email) = lower('administrador@tudominio.cl')
on conflict (user_id) do nothing;

select pa.user_id, u.email, pa.created_at
  from public.platform_admins pa
  join auth.users u on u.id = pa.user_id
 where lower(u.email) = lower('administrador@tudominio.cl');
\`\`\`

3. Inicia sesión con esa cuenta. El enlace Admin aparecerá en el encabezado del panel y abrirá /admin.

Puedes asignar ambos roles al mismo usuario: ejecuta los dos procedimientos con el mismo correo. También puedes mantener una cuenta interna separada de la cuenta administradora.

## Acciones disponibles en /admin

- **Hacer permanente:** cambia el negocio a internal sin vencimiento.
- **Activar 30 días:** concede una activación manual por 30 días.
- **Reiniciar prueba 15 días:** reinicia el periodo de prueba.
- **Pausar cuenta:** cambia el estado a expired y detiene el enlace público de reservas.

Cada cambio se registra en platform_admin_audit_log. La activación manual no reemplaza una suscripción ni un pago de Mercado Pago. El webhook no puede sobrescribir una cuenta que esté en estado internal.

## Revocar un administrador

\`\`\`sql
delete from public.platform_admins
 where user_id = (
   select id from auth.users
    where lower(email) = lower('administrador@tudominio.cl')
 );
\`\`\`

## Configuración del servidor

El panel requiere SUPABASE_SERVICE_ROLE_KEY como variable de entorno solo del servidor en Vercel. El proyecto ya utiliza esa variable en el webhook de Mercado Pago. No la agregues con prefijo NEXT_PUBLIC_, no la copies al frontend y no la compartas.

La migración debe ejecutarse en Supabase antes de probar /admin. Los commits de GitHub no aplican cambios a la base de datos por sí solos.
