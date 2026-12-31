# Directorio de migraciones

Esta carpeta contiene cuatro archivos SQL activos en Git:

- `20261229204400_add_manual_premium_admin.sql`
- `20261230025500_manual_premium_admin_button.sql`
- `20261230031000_add_annual_premium_pricing.sql`
- `20261230174159_booking_web_push_notifications.sql`

El historial remoto consultado el 31-12-2026 solo registra:
- `20261228024657 remote_schema`
- `20261230174159 booking_web_push_notifications`

El archivo `20261228024657_remote_schema.sql` no aparece en el árbol Git. Las migraciones Premium/anual están en Git y sus objetos se observan en la base remota, pero sus versiones no están registradas en el historial consultado. No asumir que deben ejecutarse de nuevo.

Los archivos históricos 0001–0032 se conservan en `supabase/migration-archive/` y no son ejecutables en bloque.

**No ejecutar `db push`, `db reset --remote` ni `migration repair` antes de completar `MIGRATION_BASELINE_RUNBOOK.md`.** Las propuestas SQL nuevas deben ubicarse en `supabase/migration-proposals/` hasta tener una historia reproducible y una revisión específica.
