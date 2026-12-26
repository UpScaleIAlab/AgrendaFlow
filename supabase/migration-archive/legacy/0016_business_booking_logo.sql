-- Business logo for public booking pages, safely scoped to each tenant.
begin;
alter table public.businesses add column if not exists logo_url text;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('business-logos','business-logos',true,3145728,array['image/png','image/jpeg','image/webp','image/svg+xml'])
on conflict(id) do update set public=true,file_size_limit=3145728,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "af_business_logos_public_read" on storage.objects;
create policy "af_business_logos_public_read" on storage.objects for select to anon,authenticated using(bucket_id='business-logos');

drop policy if exists "af_business_logos_owner_insert" on storage.objects;
create policy "af_business_logos_owner_insert" on storage.objects for insert to authenticated with check(
 bucket_id='business-logos'
 and (storage.foldername(name))[1]=auth.uid()::text
 and exists(select 1 from public.businesses b where b.id=((storage.foldername(name))[2])::uuid and b.owner_id=auth.uid())
);
drop policy if exists "af_business_logos_owner_update" on storage.objects;
create policy "af_business_logos_owner_update" on storage.objects for update to authenticated using(
 bucket_id='business-logos'
 and (storage.foldername(name))[1]=auth.uid()::text
 and exists(select 1 from public.businesses b where b.id=((storage.foldername(name))[2])::uuid and b.owner_id=auth.uid())
) with check(
 bucket_id='business-logos'
 and (storage.foldername(name))[1]=auth.uid()::text
 and exists(select 1 from public.businesses b where b.id=((storage.foldername(name))[2])::uuid and b.owner_id=auth.uid())
);
drop policy if exists "af_business_logos_owner_delete" on storage.objects;
create policy "af_business_logos_owner_delete" on storage.objects for delete to authenticated using(
 bucket_id='business-logos'
 and (storage.foldername(name))[1]=auth.uid()::text
 and exists(select 1 from public.businesses b where b.id=((storage.foldername(name))[2])::uuid and b.owner_id=auth.uid())
);

create or replace function public.get_public_booking_data(p_slug text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_business public.businesses%rowtype; v_result jsonb;
begin
 select b.* into v_business from public.businesses b
 where b.slug=p_slug or exists(select 1 from public.business_slug_aliases a where a.old_slug=p_slug and a.business_id=b.id)
 order by (b.slug=p_slug) desc limit 1;
 if not found then return null; end if;
 select jsonb_build_object(
  'business',jsonb_build_object('name',v_business.name,'phone',v_business.phone,'slug',v_business.slug,'timezone',v_business.timezone,'logo_url',v_business.logo_url),
  'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'duration',s.duration_minutes,'price',s.price_clp) order by s.name) from public.services s where s.business_id=v_business.id and s.active=true),'[]'::jsonb),
  'hours',coalesce((select jsonb_agg(jsonb_build_object('weekday',h.weekday,'enabled',h.enabled,'opens_at',h.opens_at,'closes_at',h.closes_at) order by h.weekday) from public.working_hours h where h.business_id=v_business.id),'[]'::jsonb),
  'busy',coalesce((select jsonb_agg(jsonb_build_object('starts_at',x.starts_at,'ends_at',x.ends_at)) from (
   select a.starts_at,a.ends_at from public.appointments a where a.business_id=v_business.id and a.status<>'cancelled' and a.ends_at>now()
   union all select bt.starts_at,bt.ends_at from public.blocked_times bt where bt.business_id=v_business.id and bt.ends_at>now()
  ) x),'[]'::jsonb)
 ) into v_result;
 return v_result;
end $$;
revoke all on function public.get_public_booking_data(text) from public;
grant execute on function public.get_public_booking_data(text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
