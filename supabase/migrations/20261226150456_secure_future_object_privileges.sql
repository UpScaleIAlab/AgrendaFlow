-- FM Digital Growth 036: secure default privileges for future application objects.
-- Current tables and their existing grants are unchanged. This closes an unsafe
-- default inherited by future public tables created by the postgres migration role.

begin;

alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated;

alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated;

alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;

-- Validate defaults using a short-lived object owned by the migration role.
create table public.__fmdg_default_acl_probe (
  id uuid primary key default gen_random_uuid()
);

do $verify$
begin
  if has_table_privilege('anon','public.__fmdg_default_acl_probe','TRUNCATE')
     or has_table_privilege('authenticated','public.__fmdg_default_acl_probe','TRUNCATE')
     or has_table_privilege('anon','public.__fmdg_default_acl_probe','DELETE')
     or has_table_privilege('authenticated','public.__fmdg_default_acl_probe','DELETE')
     or has_table_privilege('anon','public.__fmdg_default_acl_probe','TRIGGER')
     or has_table_privilege('authenticated','public.__fmdg_default_acl_probe','TRIGGER')
     or has_table_privilege('anon','public.__fmdg_default_acl_probe','MAINTAIN')
     or has_table_privilege('authenticated','public.__fmdg_default_acl_probe','MAINTAIN') then
    raise exception 'FMDG 036 abortada: un rol de navegador conserva privilegios en una tabla nueva.';
  end if;
end;
$verify$;

drop table public.__fmdg_default_acl_probe;

commit;
