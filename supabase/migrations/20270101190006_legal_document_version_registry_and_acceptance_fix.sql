-- Centralize the current legal versions in a non-exposed schema.
-- The public RPC is an invoker wrapper; the internal definer function records
-- an authenticated business owner's acceptance against the database registry.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table if not exists private.legal_document_versions (
  document_key text primary key
    check (document_key in ('terms', 'privacy', 'dpa')),
  current_version text not null
    check (length(btrim(current_version)) between 1 and 80),
  updated_at timestamptz not null default now()
);

alter table private.legal_document_versions enable row level security;
revoke all on table private.legal_document_versions from public, anon, authenticated;

insert into private.legal_document_versions (document_key, current_version)
values
  ('terms', 'v1.0.2-2027-01-01'),
  ('privacy', 'v1.0.2-2027-01-01'),
  ('dpa', 'v1.0.1-2027-01-01')
on conflict (document_key) do update
set current_version = excluded.current_version,
    updated_at = now();

create or replace function private.accept_business_legal_terms(
  p_terms_version text,
  p_privacy_version text,
  p_dpa_version text
)
returns boolean
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'private', 'pg_temp'
as $function$
declare
  v_owner_id uuid;
  v_business_id uuid;
  v_expected_terms_version text;
  v_expected_privacy_version text;
  v_expected_dpa_version text;
begin
  v_owner_id := auth.uid();

  if v_owner_id is null then
    raise exception 'Debes iniciar sesión para aceptar las condiciones'
      using errcode = '42501';
  end if;

  select current_version into v_expected_terms_version
  from private.legal_document_versions where document_key = 'terms';

  select current_version into v_expected_privacy_version
  from private.legal_document_versions where document_key = 'privacy';

  select current_version into v_expected_dpa_version
  from private.legal_document_versions where document_key = 'dpa';

  if v_expected_terms_version is null
    or v_expected_privacy_version is null
    or v_expected_dpa_version is null then
    raise exception 'La configuración de versiones legales no está disponible'
      using errcode = '55000';
  end if;

  if p_terms_version is distinct from v_expected_terms_version
    or p_privacy_version is distinct from v_expected_privacy_version
    or p_dpa_version is distinct from v_expected_dpa_version then
    raise exception 'Las versiones legales enviadas no corresponden a las vigentes'
      using errcode = '22023';
  end if;

  select b.id into v_business_id
  from public.businesses b
  where b.owner_id = v_owner_id
  limit 1;

  if v_business_id is null then
    raise exception 'No encontramos un negocio asociado a tu cuenta'
      using errcode = 'P0002';
  end if;

  insert into public.business_legal_acceptances (
    business_id,
    owner_id,
    terms_version,
    privacy_version,
    dpa_version,
    accepted_at
  )
  values (
    v_business_id,
    v_owner_id,
    p_terms_version,
    p_privacy_version,
    p_dpa_version,
    now()
  )
  on conflict (business_id, terms_version, privacy_version, dpa_version)
  do nothing;

  return true;
end;
$function$;

revoke all on function private.accept_business_legal_terms(text, text, text)
  from public, anon, authenticated;
grant execute on function private.accept_business_legal_terms(text, text, text)
  to authenticated;

create or replace function public.accept_business_legal_terms(
  p_terms_version text,
  p_privacy_version text,
  p_dpa_version text
)
returns boolean
language sql
security invoker
set search_path to 'pg_catalog', 'public', 'private', 'pg_temp'
as $function$
  select private.accept_business_legal_terms(
    p_terms_version,
    p_privacy_version,
    p_dpa_version
  );
$function$;

revoke all on function public.accept_business_legal_terms(text, text, text)
  from public, anon;
grant execute on function public.accept_business_legal_terms(text, text, text)
  to authenticated;
