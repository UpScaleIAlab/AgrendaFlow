# Directorio de migraciones

Este directorio queda intencionalmente sin archivos `.sql` hasta generar y validar el baseline del esquema remoto real.

No ejecutar `supabase db push`, `supabase db reset --remote` ni scripts del archivo histórico. Los SQL históricos se conservaron fuera de este directorio, en `supabase/migration-archive/`.

El primer archivo ejecutable debe ser el baseline exportado desde el proyecto Supabase real con `supabase db pull --remote` usando Supabase CLI v3 y Docker. Después se añadirá una migración separada para reconstruir el bucket y las políticas de Storage que no quedan representados por la configuración del bucket en el pull.

La reparación de las cinco versiones históricas en `supabase_migrations.schema_migrations` no forma parte de esta normalización de Git. Requiere una operación remota controlada y aprobación explícita.
