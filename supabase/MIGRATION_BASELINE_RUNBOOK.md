# Runbook seguro — baseline y conciliación de Supabase

## Objetivo
Reconstruir un historial de migraciones reproducible a partir del estado real del proyecto Supabase, sin volver a ejecutar a ciegas la cadena histórica 0001–0032 ni migraciones que ya pudieron aplicarse manualmente.

**No ejecutar este runbook mediante `db push` en Production.** El baseline es una reconstrucción del estado actual, no una solicitud para recrear el esquema productivo.

## 1. Congelar cambios DDL y confirmar destino

1. No aplicar migraciones DDL nuevas hasta terminar la conciliación.
2. En el equipo que tenga Supabase CLI v3 y Docker, abrir el repositorio en una rama limpia.
3. Comprobar la versión de CLI y el estado de Docker.
4. Verificar explícitamente el proyecto `gigkxcytzwtueuixpzeo` antes de ejecutar comandos remotos.
5. Consultar el historial remoto:

```bash
npx supabase migration list --remote
```

Historial observado al 31-12-2026: `20261228024657 remote_schema` y `20261230174159 booking_web_push_notifications`. Si el resultado cambia, detener el procedimiento y actualizar este runbook con la nueva observación.

## 2. Exportar el estado remoto sin aplicar cambios

Crear una copia temporal de trabajo o utilizar un directorio de auditoría. Exportar el esquema remoto con el comando de dump de solo lectura:

```bash
npx supabase db dump --remote --schema public,private,extensions -f ./audit/remote-schema.sql
```

El comando `db dump` exporta estructura, no datos por defecto. La CLI omite esquemas administrados, incluidos `auth` y `storage`; por eso:
- Consultar y documentar políticas de Storage y buckets por separado.
- Consultar ACL de funciones, grants y default privileges por separado.
- Conservar los resultados de RLS, triggers, índices y funciones.
- No compartir dumps con secretos ni datos personales.

## 3. Comparar con el repositorio

Comparar el dump con:
- `supabase/migrations/`
- `supabase/migration-archive/`
- `supabase/SECURITY_HARDENING_VERIFY.sql`
- `supabase/SECURITY_RLS_TEST.sql`
- `supabase/MIGRATION_RECONCILIATION.md`

Puntos que deben quedar explicados:
- Por qué existe la versión remota `20261228024657 remote_schema` sin un archivo equivalente en Git.
- Por qué las tres migraciones manuales Premium/anual están en Git pero no aparecen registradas remotamente.
- Qué cambios se aplicaron manualmente o desde otra rama.
- Qué objetos de Storage y policies no aparecen en el dump de esquema.
- Qué privilegios se concedieron expresamente después de las migraciones de hardening.

## 4. Construir un baseline reproducible

1. Crear un directorio o branch limpio de baseline. No sobrescribir ni eliminar el archivo remoto existente hasta entender su procedencia.
2. Construir una representación del esquema actual, incluyendo funciones, tablas, policies, grants, triggers, índices y secuencias.
3. Mantener los objetos de Storage y sus policies en un artefacto de migración separado, porque el dump de esquema no es suficiente para reconstruirlos.
4. Revisar manualmente las funciones `SECURITY DEFINER`, `search_path`, permisos por rol y grants futuros.
5. Comparar con el proyecto remoto y probar una reconstrucción en una base local o branch de desarrollo aislado.

No utilizar `migration repair` para hacer coincidir números por conveniencia. Un baseline solo se considera válido cuando un entorno limpio puede reconstruirse con el esquema esperado y cuando se documentan las diferencias que no son reproducibles.

## 5. Incorporar migraciones nuevas

A partir del baseline:
- Las nuevas migraciones se guardan en `supabase/migrations/` con timestamp único.
- Cada migración debe probarse en local/Preview y revisarse antes de Production.
- No editar migraciones que ya fueron aplicadas en Production; crear una migración correctiva posterior.
- Revisar `get_issues` de Supabase después de cada cambio DDL.
- Mantener grants explícitos para cualquier objeto que el servidor requiera; los defaults de privilegios están endurecidos.

## 6. ACL de creación de reservas

La creación pública se está moviendo desde el cliente a `POST /api/booking/create`, que utiliza `service_role`. El grant de EXECUTE a service_role para el overload con token se añadió de forma aditiva a la base actual.

El archivo `supabase/migration-proposals/20261231_public_booking_acl_after_proxy.sql` contiene la propuesta de revocar llamadas directas desde `anon` y `authenticated`. **No aplicarlo hasta que la ruta de servidor esté desplegada y probada en Production.** `get_public_booking_data(text)` debe seguir disponible para consulta pública.

## 7. Comandos prohibidos mientras no exista aprobación específica

No ejecutar como parte de esta conciliación:
- `supabase db push`
- `supabase db reset --remote`
- `supabase migration repair`
- SQL de `supabase/migration-archive/`
- scripts que eliminen o recreen tablas, buckets, políticas o funciones productivas.

## 8. Evidencia de cierre

Adjuntar:
- Historial remoto antes y después.
- Dump remoto con fecha y commit.
- Inventario de Storage, RLS, ACL y funciones.
- Resultado de reconstrucción en ambiente aislado.
- Diff de baseline revisado.
- Aprobación específica antes de cualquier operación que altere historial o esquema productivo.

La conciliación está cerrada solo cuando el esquema real, los archivos ejecutables y el historial remoto describen la misma secuencia de forma reproducible.
