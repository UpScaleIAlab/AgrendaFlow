-- FM Digital Growth: advanced security hardening (forward-only).
-- Scope: private authorization helpers, minimal function exposure, safer role checks,
-- extension placement, and public logo-upload MIME restrictions.
-- Does not delete customer, appointment, referral, billing, or account data.

begin;

-- ---------------------------------------------------------------------------
-- 1) Move the tenant authorization helper out of the exposed public API schema.
--    RLS policies still call it; API clients cannot invoke it as an RPC endpoint.
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.agendaflow_business_access(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
      from public.businesses b
     where b.id = p_business_id
       and b.owner_id = (select auth.uid())
       and b.subscription_status <> 'expired'
  );
$function$;

revoke all on function private.agendaflow_business_access(uuid) from public, anon;
grant execute on function private.agendaflow_business_access(uuid) to authenticated;

-- Migrate every current tenant policy to the private helper. The predicates
-- retain explicit owner isolation and preserve each table's existing operation.
alter policy af_notifications_tenant_select
  on public.appointment_notifications
  using (private.agendaflow_business_access(business_id));

alter policy af_notifications_tenant_update
  on public.appointment_notifications
  using (private.agendaflow_business_access(business_id))
  with check (private.agendaflow_business_access(business_id));

alter policy af_appointments_tenant_access
  on public.appointments
  using (private.agendaflow_business_access(business_id))
  with check (private.agendaflow_business_access(business_id));

alter policy af_blocked_times_tenant_access
  on public.blocked_times
  using (private.agendaflow_business_access(business_id))
  with check (private.agendaflow_business_access(business_id));

alter policy af_business_owner_update_active
  on public.businesses
  using (owner_id = (select auth.uid()) and private.agendaflow_business_access(id))
  with check (owner_id = (select auth.uid()) and private.agendaflow_business_access(id));

alter policy af_customers_tenant_access
  on public.customers
  using (private.agendaflow_business_access(business_id))
  with check (private.agendaflow_business_access(business_id));

alter policy af_professionals_tenant_access
  on public.professionals
  using (private.agendaflow_business_access(business_id))
  with check (private.agendaflow_business_access(business_id));

alter policy af_services_tenant_access
  on public.services
  using (private.agendaflow_business_access(business_id))
  with check (private.agendaflow_business_access(business_id));

alter policy af_weekly_blocked_tenant_access
  on public.weekly_blocked_times
  using (private.agendaflow_business_access(business_id))
  with check (private.agendaflow_business_access(business_id));

alter policy af_hours_tenant_access
  on public.working_hours
  using (private.agendaflow_business_access(business_id))
  with check (private.agendaflow_business_access(business_id));

-- The old public helper is no longer an API endpoint.
revoke all on function public.agendaflow_business_access(uuid)
  from public, anon, authenticated;

-- These are internal policy/trigger/RPC helpers. The public booking RPCs invoke
-- them as their trusted owner; direct API execution is not required by the app.
revoke all on function public.agendaflow_business_plan(uuid)
  from public, anon, authenticated;
revoke all on function public.agendaflow_professional_allowed(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.agendaflow_service_allowed(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.agendaflow_public_professional_availability(uuid, uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2) Replace deprecated auth.role() checks with the signed JWT role claim.
--    Only trusted service_role requests pass these gates. User-editable
--    raw_user_meta_data is never consulted for authorization.
-- ---------------------------------------------------------------------------
do $role_checks$
declare
  v_function record;
  v_definition text;
begin
  for v_function in
    select p.oid, p.proname
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proowner = 'postgres'::regrole
       and p.prokind = 'f'
       and pg_catalog.position('auth.role()' in pg_catalog.pg_get_functiondef(p.oid)) > 0
  loop
    v_definition := pg_catalog.replace(
      pg_catalog.pg_get_functiondef(v_function.oid),
      'auth.role()',
      '(auth.jwt() ->> ''role'')'
    );
    execute v_definition;
  end loop;
end;
$role_checks$;

-- Keep the non-definer subscription guard on a deterministic search path too.
alter function public.agendaflow_protect_subscription_fields()
  set search_path = pg_catalog, public, pg_temp;

-- ---------------------------------------------------------------------------
-- 3) Relocate the relocatable btree_gist extension to the dedicated extensions
--    schema. Existing extension-owned objects and constraints keep their OIDs.
-- ---------------------------------------------------------------------------
alter extension btree_gist set schema extensions;

-- ---------------------------------------------------------------------------
-- 4) Harden public logo uploads. Public read remains enabled for booking pages,
--    while writes accept only raster formats; active bucket contents were checked
--    and currently contain PNG/JPEG only.
-- ---------------------------------------------------------------------------
update storage.buckets
   set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']::text[]
 where id = 'business-logos';

-- ---------------------------------------------------------------------------
-- 5) Keep sensitive automation tables service_role-only, with RLS enabled and
--    no policies for browser roles. This is deliberate deny-by-default.
-- ---------------------------------------------------------------------------
do $assert_sensitive_acl$
declare
  v_table text;
begin
  foreach v_table in array array[
    'account_deletion_jobs',
    'business_subscription_payments',
    'business_trial_notifications',
    'platform_admin_audit_log',
    'platform_admins'
  ]
  loop
    if not coalesce((
      select c.relrowsecurity
        from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public'
         and c.relname = v_table
    ), false) then
      raise exception 'FMDG security hardening aborted: RLS is not enabled on public.% .', v_table;
    end if;

    if has_table_privilege('anon', format('public.%I', v_table), 'SELECT')
       or has_table_privilege('anon', format('public.%I', v_table), 'INSERT')
       or has_table_privilege('authenticated', format('public.%I', v_table), 'SELECT')
       or has_table_privilege('authenticated', format('public.%I', v_table), 'INSERT')
       or has_table_privilege('authenticated', format('public.%I', v_table), 'UPDATE')
       or has_table_privilege('authenticated', format('public.%I', v_table), 'DELETE') then
      raise exception 'FMDG security hardening aborted: browser-role grants found on public.% .', v_table;
    end if;
  end loop;
end;
$assert_sensitive_acl$;

comment on schema private is
  'Non-exposed application security helpers. Do not add this schema to Supabase Data API exposed schemas.';

notify pgrst, 'reload schema';
commit;
