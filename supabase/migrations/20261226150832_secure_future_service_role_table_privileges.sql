-- FM Digital Growth 037: no implicit service_role destructive grants on future tables.
-- This changes only default ACLs for future postgres-owned objects in public.
-- Existing service_role grants on current application tables remain unchanged.
begin;
alter default privileges for role postgres in schema public
  revoke all on tables from service_role;
create table public.__fmdg_service_default_acl_probe (
  id uuid primary key default gen_random_uuid()
);
do $verify$
begin
  if has_table_privilege('service_role','public.__fmdg_service_default_acl_probe','TRUNCATE')
     or has_table_privilege('service_role','public.__fmdg_service_default_acl_probe','DELETE')
     or has_table_privilege('service_role','public.__fmdg_service_default_acl_probe','TRIGGER')
     or has_table_privilege('service_role','public.__fmdg_service_default_acl_probe','MAINTAIN') then
    raise exception 'FMDG 037 abortada: service_role conserva privilegios destructivos predeterminados para tablas nuevas.';
  end if;
end;
$verify$;
drop table public.__fmdg_service_default_acl_probe;
commit;
