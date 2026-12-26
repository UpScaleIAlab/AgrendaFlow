-- FM Digital Growth: read-only verification of advanced database hardening.
-- Run with postgres in Supabase SQL Editor after applying all committed security migrations.
-- No DDL or data mutations are performed.

do $verify$
declare
  v_count integer;
begin
  if not exists (
    select 1 from pg_catalog.pg_namespace where nspname='private'
  ) then
    raise exception 'FAIL: falta el esquema privado.';
  end if;

  if has_schema_privilege('anon','private','USAGE')
     or has_schema_privilege('anon','private','CREATE')
     or has_schema_privilege('authenticated','private','CREATE') then
    raise exception 'FAIL: el esquema private permite acceso no previsto.';
  end if;

  if not has_function_privilege('authenticated','private.agendaflow_business_access(uuid)','EXECUTE')
     or has_function_privilege('anon','private.agendaflow_business_access(uuid)','EXECUTE') then
    raise exception 'FAIL: ACL del helper privado incorrecta.';
  end if;

  if has_function_privilege('anon','public.agendaflow_business_access(uuid)','EXECUTE')
     or has_function_privilege('authenticated','public.agendaflow_business_access(uuid)','EXECUTE') then
    raise exception 'FAIL: el helper de negocio continúa expuesto por public.';
  end if;

  if has_function_privilege('authenticated','public.agendaflow_business_plan(uuid)','EXECUTE')
     or has_function_privilege('authenticated','public.agendaflow_professional_allowed(uuid,uuid)','EXECUTE')
     or has_function_privilege('authenticated','public.agendaflow_service_allowed(uuid,uuid)','EXECUTE')
     or has_function_privilege('authenticated','public.agendaflow_public_professional_availability(uuid,uuid)','EXECUTE') then
    raise exception 'FAIL: algún helper interno continúa expuesto a clientes.';
  end if;

  if not has_function_privilege('anon','public.get_public_booking_data(text)','EXECUTE')
     or not has_function_privilege('anon','public.create_public_appointment(text,uuid,timestamp with time zone,text,text,text,text)','EXECUTE')
     or not has_function_privilege('anon','public.create_public_appointment(text,uuid,uuid,timestamp with time zone,text,text,text,text)','EXECUTE') then
    raise exception 'FAIL: se rompieron los RPC públicos que usa el flujo de reservas.';
  end if;

  if has_function_privilege('anon','public.agendaflow_apply_confirmed_subscription_payment(uuid,text,text,timestamp with time zone)','EXECUTE')
     or has_function_privilege('authenticated','public.agendaflow_apply_confirmed_subscription_payment(uuid,text,text,timestamp with time zone)','EXECUTE')
     or not has_function_privilege('service_role','public.agendaflow_apply_confirmed_subscription_payment(uuid,text,text,timestamp with time zone)','EXECUTE') then
    raise exception 'FAIL: permisos de activación de pagos incorrectos.';
  end if;

  if exists (
    select 1
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public'
      and c.relkind in ('r','p')
      and not c.relrowsecurity
  ) then
    raise exception 'FAIL: hay tablas públicas sin RLS.';
  end if;

  if exists (
    select 1
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.proowner='postgres'::regrole
      and p.prokind='f'
      and p.prosecdef
      and p.proconfig is null
  ) then
    raise exception 'FAIL: existe SECURITY DEFINER sin search_path fijo.';
  end if;

  if exists (
    select 1 from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proowner='postgres'::regrole
      and pg_catalog.strpos(pg_catalog.pg_get_functiondef(p.oid),'auth.role()')>0
  ) then
    raise exception 'FAIL: queda uso de auth.role() en funciones de la aplicación.';
  end if;


  if exists (
    select 1
      from pg_catalog.pg_default_acl d
      cross join lateral pg_catalog.aclexplode(d.defaclacl) a
     where d.defaclrole = 'postgres'::regrole
       and d.defaclnamespace = 'public'::regnamespace
       and d.defaclobjtype in ('r','S','f')
       and a.grantee in (
         0::oid,
         'anon'::regrole::oid,
         'authenticated'::regrole::oid
       )
  ) then
    raise exception 'FAIL: existen privilegios predeterminados de navegador/PUBLIC para objetos futuros en public.';
  end if;


  if exists (
    select 1
      from pg_catalog.pg_default_acl d
      cross join lateral pg_catalog.aclexplode(d.defaclacl) a
     where d.defaclrole = 'postgres'::regrole
       and d.defaclnamespace = 'public'::regnamespace
       and d.defaclobjtype = 'r'
       and a.grantee in (
         0::oid,
         'anon'::regrole::oid,
         'authenticated'::regrole::oid,
         'service_role'::regrole::oid
       )
  ) then
    raise exception 'FAIL: privileges browser/service_role predeterminados para futuras tablas de public.';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_extension e
    join pg_catalog.pg_namespace n on n.oid=e.extnamespace
    where e.extname='btree_gist' and n.nspname='extensions'
  ) then
    raise exception 'FAIL: btree_gist no está en el esquema extensions.';
  end if;

  if exists (
    select 1 from storage.buckets
    where id='business-logos' and 'image/svg+xml'=any(allowed_mime_types)
  ) then
    raise exception 'FAIL: el bucket público permite cargar SVG.';
  end if;

  foreach v_count in array array[0] loop
    -- Marker for deterministic output after all assertions pass.
    raise notice 'PASS: hardening estructural verificado.';
  end loop;
end;
$verify$;

select
  count(*) filter (where relrowsecurity) as public_tables_with_rls,
  count(*) filter (where not relrowsecurity) as public_tables_without_rls
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('r','p');

select version,name
from supabase_migrations.schema_migrations
order by version;
