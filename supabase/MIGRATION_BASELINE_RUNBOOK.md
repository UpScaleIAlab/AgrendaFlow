# Runbook: generar y validar el baseline reproducible

## Objetivo

Crear una historia nueva y reproducible desde el esquema real de Supabase, sin reproducir a ciegas las migraciones históricas 0001–0032 ni aplicar nuevamente las cinco migraciones timestamped anteriores.

**No se debe ejecutar este procedimiento contra Production sin revisar el destino mostrado por CLI.** El proyecto de Preview comparte la misma base Supabase que Production.

## 1. Preparación local

Trabajar sobre `fix/free-premium-reconciliation-0033` y sincronizar la rama. Confirmar que el árbol de trabajo esté limpio.

En el equipo local deben estar instalados Supabase CLI v3 y Docker Desktop (o un daemon Docker en ejecución). `db pull` y `db dump` ejecutan herramientas de base dentro de contenedores.

La rama no contiene actualmente `supabase/config.toml` ni `supabase/config.jsonc`. Ejecutar `npx supabase init` desde la raíz para crear la configuración con la versión actual del CLI.

Comprobar:

```powershell
npx --yes supabase@latest --version
docker info
```

## 2. Enlazar y verificar destino

```powershell
npx supabase link --project-ref gigkxcytzwtueuixpzeo
npx supabase migration list --remote
```

Antes de continuar, verificar que el proyecto y la referencia sean `AgendaFlow / gigkxcytzwtueuixpzeo`. El historial remoto esperado al corte de esta auditoría son las cinco versiones documentadas en `MIGRATION_RECONCILIATION.md`.

## 3. Limpiar el historial remoto obsoleto (solo metadatos)

Como los 35 SQL previos fueron archivados fuera de `supabase/migrations/`, y ninguno de los cinco archivos timestamped coincide con una migración activa local, primero se retiran las cinco entradas remotas obsoletas del historial. **Esto no ejecuta SQL inverso ni revierte el esquema: solo elimina esas cinco filas de metadatos.**

Ejecutar esta orden solo después de obtener aprobación explícita para modificar el historial del proyecto compartido:

```powershell
npx supabase migration repair 20261226141337 20261226141839 20261226145337 20261226150456 20261226150832 --status reverted --remote
```

El CLI debe mostrar como destino `AgendaFlow (gigkxcytzwtueuixpzeo)` y pedir confirmación antes de modificar las cinco entradas. Si el nombre del proyecto o el número de versiones no coincide, responder No y detenerse.

Verificar la salida:

```powershell
npx supabase migration list --remote
```

En este punto el historial remoto debe quedar sin las cinco versiones antiguas. No ejecutar ni restaurar los archivos archivados.

## 4. Generar baseline desde el esquema remoto

Con la carpeta `supabase/migrations/` sin SQL histórico activo y el historial remoto despejado:

```powershell
npx supabase db pull --remote
```

Usar el motor pg-delta por defecto; no activar `--use-migra`. Revisar el destino y el prompt. El comando compara la base sombra con el esquema remoto y genera el SQL de baseline; al confirmar también registra la nueva versión como aplicada en el historial remoto.

La guía oficial confirma que pg-delta captura las personalizaciones propias en esquemas gestionados, incluidos triggers sobre `auth.users` que llaman funciones de `public` y políticas en `storage.objects`. Los objetos que pertenecen a extensiones y los datos de buckets no se exportan como DDL. Revisar toda advertencia del CLI y el archivo generado antes de continuar:
[Supabase — Local database migrations](https://supabase.com/docs/guides/local-development/database-migrations).

Conservar todos los archivos generados si el CLI produce más de una migración por límites transaccionales. No cambiar manualmente sus timestamps.

## 5. Incorporar la fila del bucket Storage

Las políticas de `storage.objects` deben venir en el baseline pg-delta. La fila del bucket es dato y no se captura como DDL. Se verificó en la base remota:

- Bucket: `business-logos`
- Público: `true`
- Límite: `3145728` bytes (3 MiB)
- MIME permitidos: `image/png`, `image/jpeg`, `image/webp`

El SQL idempotente está en `supabase/bootstrap/business_logos_storage.sql`.

Después de generar el baseline, crear una migración timestamped con:

```powershell
npx supabase migration new restore_business_logos_storage
```

Copiar el contenido de `supabase/bootstrap/business_logos_storage.sql` al archivo recién generado. Esta migración crea o actualiza únicamente la fila del bucket; no debe duplicar las políticas capturadas en el baseline.

## 6. Validar reconstrucción local desde cero

Con Docker disponible, iniciar el stack y aplicar las migraciones únicamente en esa base local:

```powershell
npx supabase start
npx supabase db reset
npx supabase migration list
```

No añadir `--remote` a `db reset`. Confirmar que el comando apunta al stack local. La reconstrucción debe crear todas las tablas, funciones, triggers, grants, RLS y políticas sin errores.

Ejecutar los verificadores versionados en la base local:

- `supabase/SECURITY_HARDENING_VERIFY.sql`
- `supabase/VERIFY_0033_free_premium.sql`

Ambos deben terminar sin excepciones. Verificar además que exista el bucket `business-logos` con sus límites y MIME esperados y las políticas:
`af_business_logos_owner_delete`, `af_business_logos_owner_insert`, `af_business_logos_owner_update` y `af_business_logos_public_read`.

`SECURITY_RLS_TEST.sql` necesita dos negocios con propietarios distintos; debe ejecutarse por separado con fixtures seguros y no copiando datos productivos.

## 7. Registrar la migración de Storage como aplicada en remoto

El bucket ya existe en la base remota y conserva la configuración verificada. Después de validar el reset local, no ejecutar la migración de Storage contra el proyecto remoto; marcar solo su versión como aplicada para sincronizar metadatos:

```powershell
npx supabase migration repair <VERSION_STORAGE> --status applied --remote
npx supabase migration list --remote
```

El resultado final esperado es que todas las migraciones locales canónicas (baseline y Storage) tengan la misma versión registrada en remoto, sin entradas remotas obsoletas ni migraciones locales pendientes.

## 8. Prohibiciones durante esta fase

- No ejecutar `supabase db push --remote`.
- No ejecutar `supabase db reset --remote`.
- No ejecutar manualmente archivos desde `supabase/migration-archive/`.
- No insertar ni borrar filas manualmente en `supabase_migrations.schema_migrations`.
- No marcar 0001–0032 como aplicadas en bloque.
- No crear el usuario QA hasta terminar el baseline, la revisión de Preview y la normalización del historial.
