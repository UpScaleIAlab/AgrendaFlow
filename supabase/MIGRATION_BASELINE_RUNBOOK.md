# Runbook: generar y validar el baseline reproducible

## Objetivo

Crear una historia nueva y reproducible desde el esquema real de Supabase, sin reproducir a ciegas las migraciones históricas 0001–0032 ni aplicar nuevamente las cinco migraciones timestamped anteriores.

**No se debe ejecutar este procedimiento contra Production sin revisar el destino mostrado por CLI.** El proyecto de Preview comparte la misma base Supabase que Production.

## 1. Preparación local

Trabajar sobre `fix/free-premium-reconciliation-0033` y sincronizar la rama. Confirmar que el árbol de trabajo esté limpio.

En el equipo local deben estar instalados Supabase CLI v3 y Docker Desktop (o un daemon Docker en ejecución). La operación `db pull` levanta una base Postgres sombra y requiere Docker.

La rama no contiene actualmente `supabase/config.toml` ni `supabase/config.jsonc`. Ejecutar `supabase init` desde la raíz para crear la configuración con la versión actual del CLI. Supabase CLI v3.4.0+ crea `supabase/config.jsonc` por defecto.

Comprobar:

```sh
supabase --version
docker info
```

## 2. Enlazar y verificar destino

```sh
supabase link --project-ref gigkxcytzwtueuixpzeo
supabase migration list --remote
```

Antes de continuar, verificar que el proyecto y la referencia sean `AgendaFlow / gigkxcytzwtueuixpzeo`. El historial remoto esperado al corte de esta auditoría son las cinco versiones documentadas en `MIGRATION_RECONCILIATION.md`.

## 3. Generar baseline desde el esquema remoto

La carpeta `supabase/migrations/` está vacía de SQL intencionalmente. Ejecutar:

```sh
supabase db pull --remote
```

Usar el motor pg-delta por defecto; no activar `--use-migra`. Revisar el destino que imprime CLI y el prompt antes de confirmar. El comando compara la base sombra construida desde la carpeta local vacía con el esquema remoto y genera el SQL de baseline.

**Este comando también registra una nueva versión en `supabase_migrations.schema_migrations` cuando se confirma la actualización del historial remoto.** Por tratarse de la base compartida, no confirmar ese prompt sin autorización explícita para esa modificación de metadatos.

Conservar todos los archivos generados si el CLI produce más de una migración por límites transaccionales. No cambiar manualmente sus timestamps.

## 4. Incorporar la configuración de Storage

El pull del esquema no reconstruye de manera fiel las definiciones de buckets de Storage. Se verificó en la base remota:

- Bucket: `business-logos`
- Público: `true`
- Límite: `3145728` bytes (3 MiB)
- MIME permitidos: `image/png`, `image/jpeg`, `image/webp`

El SQL idempotente con la configuración y las cuatro políticas actuales está en `supabase/bootstrap/business_logos_storage.sql`.

Después de generar el baseline, crear una migración timestamped con:

```sh
supabase migration new restore_business_logos_storage
```

Copiar el contenido de `supabase/bootstrap/business_logos_storage.sql` al archivo recién generado. Esta migración restaura la fila del bucket y las políticas de `storage.objects`; las políticas se eliminan y recrean con sus definiciones actuales, por lo que el paso también es idempotente si pg-delta ya las incluyó en el baseline.

## 5. Validar reconstrucción local desde cero

Con Docker disponible, iniciar el stack local y aplicar las migraciones únicamente en esa base local:

```sh
supabase start
supabase db reset
supabase migration list
```

No añadir `--remote` a `db reset`. Confirmar que el comando apunta al stack local.

En el SQL Editor local o con `supabase db query` (sin `--remote`), ejecutar los verificadores versionados:

- `supabase/SECURITY_HARDENING_VERIFY.sql`
- `supabase/VERIFY_0033_free_premium.sql`

Ambos deben terminar sin excepciones. Verificar además que exista el bucket `business-logos` con sus límites y MIME esperados y que estén presentes las políticas:
`af_business_logos_owner_delete`, `af_business_logos_owner_insert`, `af_business_logos_owner_update` y `af_business_logos_public_read`.

`SECURITY_RLS_TEST.sql` necesita dos negocios con propietarios distintos; no es un test de esquema vacío y debe ejecutarse por separado en una base con fixtures adecuados. No copiar datos productivos para satisfacerlo.

## 6. Normalizar el historial remoto (operación separada)

Una vez que el baseline y la migración Storage hayan pasado la reconstrucción local, el objetivo remoto es que el historial refleje solo las migraciones canónicas nuevas.

La secuencia anterior contiene cinco versiones que no deben volver a ejecutarse. La reparación solo elimina esas filas de metadatos y no revierte SQL:

```sh
supabase migration repair --status reverted 20261226141337 20261226141839 20261226145337 20261226150456 20261226150832 --remote
```

Luego, la migración de Storage ya está presente en la base real y se marca como aplicada, sin ejecutarla de nuevo:

```sh
supabase migration repair --status applied <VERSION_STORAGE> --remote
supabase migration list --remote
```

La versión de baseline debe aparecer aplicada porque `db pull --remote` la registró al crearla. El resultado esperado es que todas las migraciones locales canónicas coincidan con las versiones remotas y no queden versiones antiguas sin archivo local.

**No ejecutar estas reparaciones remotas sin autorización explícita.** Son cambios de historial en la base compartida, aunque no alteran tablas ni datos.

## 7. Prohibiciones durante esta fase

- No ejecutar `supabase db push --remote`.
- No ejecutar `supabase db reset --remote`.
- No ejecutar manualmente archivos desde `supabase/migration-archive/`.
- No insertar filas a mano en `supabase_migrations.schema_migrations`.
- No marcar 0001–0032 como aplicadas en bloque.
- No crear el usuario QA hasta terminar el baseline, la revisión de Preview y la normalización del historial.
