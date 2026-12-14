begin;
create table kitchen_admin_private.commercial_promotions(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null unique,
 plan_id uuid not null references kitchen_admin_private.commercial_plans(id),
 code text not null unique check(code ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$'),
 discount_type text not null check(discount_type in ('percent','fixed')),
 discount_value integer not null check((discount_type='percent' and discount_value between 1 and 100) or (discount_type='fixed' and discount_value between 1 and 10000000)),
 starts_on date not null,
 ends_on date not null check(ends_on>=starts_on),
 redemption_limit integer not null check(redemption_limit between 1 and 1000000),
 created_at timestamptz not null default now(),
 archived_at timestamptz,
 archive_reason text,
 check((archived_at is null and archive_reason is null) or (archived_at is not null and archive_reason is not null and char_length(btrim(archive_reason)) between 1 and 200))
);
alter table kitchen_admin_private.commercial_promotions enable row level security;
revoke all on kitchen_admin_private.commercial_promotions from public,anon,authenticated;
create function public.kitchen_admin_promotion_add(p_request_id uuid,p_plan_id uuid,p_code text,p_discount_type text,p_discount_value integer,p_starts_on date,p_ends_on date,p_redemption_limit integer) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; plan_price integer; normalized_code text:=upper(btrim(p_code));
begin
 perform kitchen_admin_private.assert_owner();
 select id into result from kitchen_admin_private.commercial_promotions where request_id=p_request_id and plan_id=p_plan_id and code=normalized_code and discount_type=p_discount_type and discount_value=p_discount_value and starts_on=p_starts_on and ends_on=p_ends_on and redemption_limit=p_redemption_limit;
 if result is not null then return result;end if;
 select price_cents into plan_price from kitchen_admin_private.commercial_plans where id=p_plan_id and archived_at is null for share;
 if plan_price is null then raise exception 'Plan unavailable' using errcode='22023';end if;
 if p_discount_type='fixed' and p_discount_value>plan_price then raise exception 'Discount exceeds price' using errcode='22023';end if;
 if p_ends_on<(now() at time zone 'Europe/Madrid')::date then raise exception 'Promotion already expired' using errcode='22023';end if;
 insert into kitchen_admin_private.commercial_promotions(request_id,plan_id,code,discount_type,discount_value,starts_on,ends_on,redemption_limit) values(p_request_id,p_plan_id,normalized_code,p_discount_type,p_discount_value,p_starts_on,p_ends_on,p_redemption_limit) on conflict(request_id) do nothing returning id into result;
 if result is null then select id into result from kitchen_admin_private.commercial_promotions where request_id=p_request_id and plan_id=p_plan_id and code=normalized_code and discount_type=p_discount_type and discount_value=p_discount_value and starts_on=p_starts_on and ends_on=p_ends_on and redemption_limit=p_redemption_limit;end if;
 if result is null then raise exception 'Request identifier already used' using errcode='22023';end if;
 return result;
end $$;
create function public.kitchen_admin_promotion_archive(p_id uuid,p_reason text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform kitchen_admin_private.assert_owner();
 if p_reason is null or char_length(btrim(p_reason)) not between 1 and 200 then raise exception 'Invalid reason' using errcode='22023';end if;
 update kitchen_admin_private.commercial_promotions set archived_at=now(),archive_reason=btrim(p_reason) where id=p_id and archived_at is null;
 return found;
end $$;
create function public.kitchen_admin_promotions(p_limit integer default 25,p_offset integer default 0) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform kitchen_admin_private.assert_owner();
 if p_limit is null or p_offset is null or p_limit not between 1 and 100 or p_offset not between 0 and 1000000 then raise exception 'Invalid pagination' using errcode='22023';end if;
 return jsonb_build_object('mode','private_drafts','redemption_enabled',false,'total_count',(select count(*) from kitchen_admin_private.commercial_promotions),'draft_count',(select count(*) from kitchen_admin_private.commercial_promotions where archived_at is null),'rows',coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id) from (select a.id,a.plan_id,b.name as plan_name,b.price_cents,b.archived_at as plan_archived_at,a.code,a.discount_type,a.discount_value,a.starts_on,a.ends_on,a.redemption_limit,a.created_at,a.archived_at,a.archive_reason from kitchen_admin_private.commercial_promotions a join kitchen_admin_private.commercial_plans b on b.id=a.plan_id order by a.created_at desc,a.id limit p_limit offset p_offset) q),'[]'::jsonb));
end $$;
revoke all on function public.kitchen_admin_promotion_add(uuid,uuid,text,text,integer,date,date,integer),public.kitchen_admin_promotion_archive(uuid,text),public.kitchen_admin_promotions(integer,integer) from public,anon,authenticated;
grant execute on function public.kitchen_admin_promotion_add(uuid,uuid,text,text,integer,date,date,integer),public.kitchen_admin_promotion_archive(uuid,text),public.kitchen_admin_promotions(integer,integer) to authenticated;
commit;