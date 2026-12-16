# Cuenta interna permanente de FM Digital Growth

La migración 0026_internal_and_platform_admin_roles.sql incorpora el estado interno para un negocio. Esta es la configuración necesaria para mantener una cuenta de pruebas sin vencimiento de 15 días.

## Asignar acceso permanente

1. Registra una cuenta normal desde /registro y confirma el correo.
2. En Supabase SQL Editor, sustituye el correo de ejemplo y ejecuta:

```sql
update public.businesses b
   set subscription_status = 'internal',
       subscription_period_end = null
  from auth.users u
 where b.owner_id = u.id
   and lower(u.email) = lower('correo-de-pruebas@tudominio.cl');

select b.id, b.name, b.subscription_status
  from public.businesses b
  join auth.users u on u.id = b.owner_id
 where lower(u.email) = lower('correo-de-pruebas@tudominio.cl');
```

El resultado debe mostrar internal.

## Qué permite una cuenta interna

- Entrar al panel habitual de la agenda sin depender del vencimiento de la prueba.
- Crear y editar servicios, horarios y bloqueos.
- Registrar, confirmar, modificar y administrar reservas.
- Consultar los clientes e historial de su propio negocio.
- Mantener activo el enlace público de reservas.

El estado interno no concede acceso a los negocios de otros usuarios. Se conserva la separación de datos por negocio mediante RLS.

## Importante

No asignes el estado internal desde el navegador. Los campos de suscripción están protegidos y deben cambiarse desde Supabase o mediante un proceso confiable del servidor.

La migración 0026 también deja preparada una estructura de administración global para una posible etapa futura, pero no es necesaria para las pruebas actuales. La ruta /admin redirige al panel de agenda y no debe utilizarse para administrar la cuenta de pruebas.
