begin;
create table kitchen_admin_private.commercial_plans(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null unique,
 name text not null check(char_length(btrim(name)) between 1 and 80),
 description text not null check(char_length(description)<=1000),
 price_cents integer not null check(price_cents between 1 and 10000000),
 billing_period text not null check(billing_period in ('monthly','annual')),
 currency text not null default 'EUR' check(currency='EUR'),
 created_at timestamptz not null default now(),
 archived_at timestamptz,
 archive_reason text,
 check((archived_at is null and archive_reason is null) or (archived_at is not null and archive_reason is not null and char_length(btrim(archive_reason)) between 1 and 200))
);
alter table kitchen_admin_private.commercial_plans enable row level security;
revoke all on kitchen_admin_private.commercial_plans from public,anon,authenticated;
create function public.kitchen_admin_plan_add(p_request_id uuid,p_name text,p_description text,p_price_cents integer,p_billing_period text) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 perform kitchen_admin_private.assert_owner();
 insert into kitchen_admin_private.commercial_plans(request_id,name,description,price_cents,billing_period) values(p_request_id,btrim(p_name),btrim(p_description),p_price_cents,p_billing_period) on conflict(request_id) do nothing returning id into result;
 if result is null then select id into result from kitchen_admin_private.commercial_plans where request_id=p_request_id and name=btrim(p_name) and description=btrim(p_description) and price_cents=p_price_cents and billing_period=p_billing_period;end if;
 if result is null then raise exception 'Request identifier already used' using errcode='22023';end if;
 return result;
end $$;
create function public.kitchen_admin_plan_archive(p_id uuid,p_reason text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform kitchen_admin_private.assert_owner();
 if p_reason is null or char_length(btrim(p_reason)) not between 1 and 200 then raise exception 'Invalid reason' using errcode='22023';end if;
 update kitchen_admin_private.commercial_plans set archived_at=now(),archive_reason=btrim(p_reason) where id=p_id and archived_at is null;
 return found;
end $$;
create function public.kitchen_admin_commercial(p_limit integer default 25,p_offset integer default 0) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform kitchen_admin_private.assert_owner();
 if p_limit is null or p_offset is null or p_limit not between 1 and 100 or p_offset not between 0 and 1000000 then raise exception 'Invalid pagination' using errcode='22023';end if;
 return jsonb_build_object('catalogue_mode','private_drafts','billing_enabled_by_catalogue',false,'active_grants',(select count(*) from kitchen_premium_private.entitlements where granted_at<=now() and revoked_at is null),'draft_count',(select count(*) from kitchen_admin_private.commercial_plans where archived_at is null),'total_count',(select count(*) from kitchen_admin_private.commercial_plans),'rows',coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id) from (select id,name,description,price_cents,billing_period,currency,created_at,archived_at,archive_reason from kitchen_admin_private.commercial_plans order by created_at desc,id limit p_limit offset p_offset) q),'[]'::jsonb));
end $$;
revoke all on function public.kitchen_admin_plan_add(uuid,text,text,integer,text),public.kitchen_admin_plan_archive(uuid,text),public.kitchen_admin_commercial(integer,integer) from public,anon,authenticated;
grant execute on function public.kitchen_admin_plan_add(uuid,text,text,integer,text),public.kitchen_admin_plan_archive(uuid,text),public.kitchen_admin_commercial(integer,integer) to authenticated;
commit;