begin;
alter table kitchen_premium_private.purchases add column refunded_minor integer not null default 0 check(refunded_minor>=0 and refunded_minor<=amount_minor);
create function kitchen_premium_private.record_test_refund(p_payment text,p_total integer) returns text
language plpgsql security invoker set search_path='' as $$
declare p kitchen_premium_private.purchases%rowtype;
begin
 select * into strict p from kitchen_premium_private.purchases where provider='stripe' and environment='test' and provider_payment_id=p_payment and order_id is not null for update;
 if p_total is null or p_total<0 or p_total>p.amount_minor then raise exception 'Invalid refund total';end if;
 if p.status not in ('paid','refunded','disputed') then raise exception 'Payment not verified';end if;
 update kitchen_premium_private.purchases set refunded_minor=greatest(refunded_minor,p_total),
 status=case when greatest(refunded_minor,p_total)=amount_minor then 'refunded' else status end
 where id=p.id returning * into p;
 return p.status;
end;$$;
revoke all on function kitchen_premium_private.record_test_refund(text,integer) from public,anon,authenticated;
-- Trusted adapter must retrieve the canonical cumulative successful refund amount.
-- Sandbox only; no live entitlement mutation. Dispute resolution remains separate.
commit;