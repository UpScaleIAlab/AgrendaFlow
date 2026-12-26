# Reconciliación del historial de migraciones

**Fecha de corte:** 2026-12-26  
**Repositorio:** `UpScaleIAlab/AgrendaFlow`  
**Rama auditada:** `fix/free-premium-reconciliation-0033`  
**Commit de partida:** `86539034cee0afef237fb8cefee7780424c9f477`  
**Proyecto Supabase:** `AgendaFlow` (`gigkxcytzwtueuixpzeo`)

## 1. Historial remoto observado

La tabla `supabase_migrations.schema_migrations` contiene cinco versiones:

| Versión remota | Nombre registrado |
|---|---|
| `20261226141337` | `20261226060500_free_first_entitlements_referrals_fix` |
| `20261226141839` | `20261226141800_restrict_public_availability_helper` |
| `20261226145337` | `advanced_security_hardening` |
| `20261226150456` | `secure_future_object_privileges` |
| `20261226150832` | `secure_future_service_role_table_privileges` |

La versión y el nombre difieren en las dos primeras filas. Las versiones son los identificadores de historial que compara Supabase CLI. No existen filas registradas para las migraciones numeradas 0001–0032. Esto no significa que sus efectos estén ausentes del esquema actual.

## 2. Problemas de la carpeta anterior

- Había 35 archivos SQL en `supabase/migrations/`: 30 históricos numerados y cinco archivos timestamped.
- El prefijo `0009` aparecía dos veces.
- El contenido del archivo `0009_trial_period_fifteen_days.sql` en la rama candidata era una reescritura Free-first, no el original histórico de 15 días.
- Las fuentes 0019, 0020 y 0021 faltaban en la rama candidata, aunque se recuperaron desde ramas históricas del mismo repositorio.
- Ejecutar esa carpeta como una secuencia limpia no sería reproducible ni seguro: hay colisiones de nombres, archivos ausentes y efectos que ya están presentes o fueron sustituidos en la base actual.

## 3. Normalización aplicada en Git

Los SQL anteriores se movieron fuera del directorio que ejecuta Supabase CLI:

- `migration-archive/legacy/`: secuencia histórica 0001–0032. Incluye los originales recuperados 0009 y 0019–0021.
- `migration-archive/branch-overrides/`: copia del contenido Free-first que ocupaba el nombre 0009 en la rama candidata.
- `migration-archive/remote-prebaseline/`: las cinco migraciones timestamped que coinciden con las versiones observadas en el historial remoto.

El directorio `supabase/migrations/` queda sin archivos SQL activos hasta incorporar el baseline generado desde el esquema remoto. Esto evita que los archivos históricos se ejecuten accidentalmente con `db push` o `db reset`.

## 4. Recuperación y procedencia de los archivos

- Original `0009_trial_period_fifteen_days.sql`: recuperado desde `security/rls-tenant-hardening`, commit `5c08db22037cebba2c68c0d82b45a5298ef8cf04`, blob `90e9e913b8a14460e7a3ad87c243fa5072e2b716`.
- `0019_business_country_pricing.sql`: recuperado desde `feat/international-pricing`, commit `4098d40466280fdae2f8100aee575abd3d38e98c`, blob `1707dc1e3032726cf377f7a271dea4f0743800c3`.
- `0020_preserve_deleted_services.sql`: recuperado desde `fix/chile-reservations-whatsapp`, commit `c80551ee82bc224f7c36193b20548100e05f6979`, blob `7942768d79e4e5bc62fc0b2f9e60dba439f876ce`.
- `0021_restore_weekly_public_blocks.sql`: recuperado desde `fix/chile-reservations-whatsapp`, commit `c80551ee82bc224f7c36193b20548100e05f6979`, blob `71cee005c17469d150f5917bc79acaf2d17fb44f`.

Se conservaron los blobs originales; no se reescribió el SQL histórico durante el archivado.

## 5. Estado de las operaciones

Este cambio solo modifica la estructura documental del repositorio. No ejecuta SQL, no cambia el esquema remoto, no modifica `schema_migrations`, no crea usuarios, no altera variables de entorno y no modifica Production.

El baseline reproducible todavía debe generarse y validarse con Supabase CLI v3 + Docker siguiendo `MIGRATION_BASELINE_RUNBOOK.md`. La reparación del historial remoto de cinco versiones es un paso separado y debe ejecutarse solo con autorización explícita.
