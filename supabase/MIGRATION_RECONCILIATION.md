# Reconciliación del historial de migraciones

**Fecha de corte:** 31-12-2026  
**Rama de trabajo:** `hardening/chile-pilot-readiness`  
**Proyecto Supabase:** AgendaFlow (`gigkxcytzwtueuixpzeo`)

## 1. Historial remoto observado

La consulta actual a `supabase_migrations.schema_migrations` devuelve:

| Versión | Nombre remoto |
|---|---|
| `20261228024657` | `remote_schema` |
| `20261230174159` | `booking_web_push_notifications` |

Esta lectura reemplaza las cifras de auditorías anteriores. Las cinco migraciones de 26-12-2026 que aparecían en documentación histórica ya no aparecen en la consulta actual; no deben darse por existentes ni volver a registrarse por suposición.

## 2. Comparación con el repositorio Git

En la carpeta actual `supabase/migrations/` existen:

- `20261229204400_add_manual_premium_admin.sql`
- `20261230025500_manual_premium_admin_button.sql`
- `20261230031000_add_annual_premium_pricing.sql`
- `20261230174159_booking_web_push_notifications.sql`

No se encontró en el árbol Git el archivo que corresponde a la versión remota `20261228024657_remote_schema`.

Las tres migraciones de pagos manuales/anual sí describen objetos y funciones que se observan en la base remota, pero sus versiones no aparecen en la lista de historial remoto. Esto puede ocurrir si los cambios se aplicaron manualmente, mediante otra rama o en una secuencia distinta de la carpeta Git. No es prueba de que el SQL deba ejecutarse otra vez.

También existe un archivo histórico de migraciones 0001–0032 en `supabase/migration-archive/`; faltan versiones 0019–0021 y el prefijo 0009 tuvo duplicidad en archivos históricos. Estos archivos son referencia, no una cadena ejecutable.

## 3. Riesgos detectados

1. Un `db push` podría intentar volver a aplicar cambios ya presentes o fallar por objetos existentes.
2. Reparar el historial con `migration repair` podría ocultar diferencias entre el estado declarado y el esquema real.
3. Usar el directorio actual para generar un diff sin baseline limpio podría producir una migración incorrecta o destructiva.
4. Las tablas, grants, funciones, triggers y políticas de Storage requieren comparación independiente; un dump de esquemas no sustituye la revisión de buckets/policies.

## 4. Política temporal

Hasta cerrar el baseline:
- No aplicar nuevas migraciones DDL a Production sin revisión específica.
- No ejecutar la cadena histórica 0001–0032.
- No ejecutar `supabase migration repair`.
- No ejecutar `supabase db push` ni `supabase db reset --remote`.
- Mantener los cambios SQL nuevos en `supabase/migration-proposals/`, fuera del directorio ejecutable.
- Las lecturas de esquema, grants, RLS, índices y funciones siguen permitidas.

## 5. Próximo procedimiento

Seguir `MIGRATION_BASELINE_RUNBOOK.md` para:
1. Confirmar destino y exportar el esquema remoto.
2. Capturar roles/grants, funciones, triggers y policies por separado.
3. Comparar con el árbol Git y con el inventario de Storage.
4. Crear baseline reproducible en una copia de trabajo limpia.
5. Probar un reset local/branch de desarrollo, no Production.
6. Preparar la transición histórica como operación separada, con respaldo y revisión.
