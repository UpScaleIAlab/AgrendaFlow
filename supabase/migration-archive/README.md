# Archivo histórico de migraciones

Este directorio es un archivo documental, no una ruta de ejecución de Supabase CLI. La CLI solo debe encontrar migraciones activas bajo `supabase/migrations/`.

## Estructura

- `legacy/`: SQL históricos 0001–0032, incluyendo las versiones originales recuperadas 0019, 0020 y 0021 y el archivo original de trial 0009.
- `branch-overrides/`: variante Free-first que había sobrescrito el nombre histórico `0009_trial_period_fifteen_days.sql` en la rama candidata. Se conserva por trazabilidad, pero no se presenta como la migración original 0009.
- `remote-prebaseline/`: cinco migraciones timestamped que sí aparecen en el historial remoto actual. Se guardan como evidencia de la secuencia anterior al baseline, no para volver a ejecutarlas.

No mover estos archivos de vuelta a `supabase/migrations/` ni ejecutar su contenido en bloque. Consulta `supabase/MIGRATION_RECONCILIATION.md` y `supabase/MIGRATION_BASELINE_RUNBOOK.md`.
