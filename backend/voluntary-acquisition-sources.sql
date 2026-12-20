create schema kitchen_acquisition_private;
revoke all on schema kitchen_acquisition_private from public, anon, authenticated;
grant usage on schema kitchen_acquisition_private to authenticated;
create table kitchen_acquisition_private.sources(
 user_id uuid primary key references auth.users(id) on delete cascade,
 source text not null check(source in ('facebook','instagram','whatsapp','google','bing','tiktok','youtube','pinterest','referral','other'))
);
alter table kitchen_acquisition_private.sources enable row level security;
revoke all on kitchen_acquisition_private.sources from public,anon,authenticated;
create function kitchen_acquisition_private.status() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=kitchen_economy_private.current_user_id(); eligible boolean; answer text;
begin
 select (created_at>=timestamptz '2026-12-20 14:00:00+00' and created_at>=now()-interval '7 days') into eligible from auth.users where id=u;
 select source into answer from kitchen_acquisition_private.sources where user_id=u;
 return jsonb_build_object('eligible',coalesce(eligible,false),'source',answer);
end $$;
create function kitchen_acquisition_private.save(p_source text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=kitchen_economy_private.current_user_id(); eligible boolean;
begin
 if p_source is null then delete from kitchen_acquisition_private.sources where user_id=u; return kitchen_acquisition_private.status(); end if;
 if p_source not in ('facebook','instagram','whatsapp','google','bing','tiktok','youtube','pinterest','referral','other') then raise exception 'Invalid source' using errcode='22023';end if;
 select (created_at>=timestamptz '2026-12-20 14:00:00+00' and created_at>=now()-interval '7 days') into eligible from auth.users where id=u;
 if eligible is not true then raise exception 'New account required' using errcode='42501';end if;
 insert into kitchen_acquisition_private.sources(user_id,source) values(u,p_source) on conflict(user_id) do update set source=excluded.source;
 return kitchen_acquisition_private.status();
end $$;
create function kitchen_acquisition_private.report() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare owner uuid:=kitchen_admin_private.assert_owner(); total bigint; answered bigint; channels jsonb;
begin
 select count(*) into total from auth.users where created_at>=timestamptz '2026-12-20 14:00:00+00' and kitchen_economy_private.verified(id);
 select count(*) into answered from kitchen_acquisition_private.sources s join auth.users u on u.id=s.user_id where u.created_at>=timestamptz '2026-12-20 14:00:00+00' and kitchen_economy_private.verified(u.id);
 select coalesce(jsonb_object_agg(source,n),'{}'::jsonb) into channels from (select s.source,count(*) n from kitchen_acquisition_private.sources s join auth.users u on u.id=s.user_id where u.created_at>=timestamptz '2026-12-20 14:00:00+00' and kitchen_economy_private.verified(u.id) group by s.source) q;
 return jsonb_build_object('since','2026-12-20T14:00:00Z','verified',total,'reported',answered,'unknown',total-answered,'channels',channels);
end $$;
create function public.kitchen_acquisition_status() returns jsonb language sql set search_path='' as $$select kitchen_acquisition_private.status()$$;
create function public.kitchen_acquisition_save(p_source text) returns jsonb language sql set search_path='' as $$select kitchen_acquisition_private.save(p_source)$$;
create function public.kitchen_acquisition_admin_report() returns jsonb language sql set search_path='' as $$select kitchen_acquisition_private.report()$$;
revoke execute on all functions in schema kitchen_acquisition_private from public,anon,authenticated;
grant execute on function kitchen_acquisition_private.status(),kitchen_acquisition_private.save(text),kitchen_acquisition_private.report() to authenticated;
revoke execute on function public.kitchen_acquisition_status(),public.kitchen_acquisition_save(text),public.kitchen_acquisition_admin_report() from public,anon,authenticated;
grant execute on function public.kitchen_acquisition_status(),public.kitchen_acquisition_save(text),public.kitchen_acquisition_admin_report() to authenticated;
