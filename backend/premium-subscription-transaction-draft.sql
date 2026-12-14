-- Isolated sandbox only. Apply after storage draft in a disposable database.
begin;
create function kitchen_subscription_sandbox.apply_event(
 p_event text,p_subscription text,p_revision bigint,p_type text,
 p_from timestamptz default null,p_until timestamptz default null
) returns text language plpgsql security invoker set search_path='' as $$
declare s kitchen_subscription_sandbox.subscriptions%rowtype;
begin
 if p_event is null or p_event !~ '^evt_[A-Za-z0-9]{1,120}$' or p_revision is null or p_revision<1
 or p_type is null or p_type not in ('paid','payment_failed','cancel_scheduled','revoked') then
 return 'invalid'; end if;
 select * into s from kitchen_subscription_sandbox.subscriptions
 where subscription_id=p_subscription for update;
 if not found then return 'unknown_subscription'; end if;
 if exists(select 1 from kitchen_subscription_sandbox.events where event_id=p_event) then return 'duplicate'; end if;
 if s.revoked then return 'revoked'; end if;
 -- Revision must be assigned by trusted reconciliation under this lock, not Stripe timestamps.
 if p_revision<>s.revision+1 then return 'revision_conflict'; end if;
 if p_type='paid' and (p_from is null or p_until is null or not isfinite(p_from) or not isfinite(p_until)
 or p_from>=p_until or (s.paid_until is not null and p_until<=s.paid_until)) then return 'invalid_period'; end if;
 insert into kitchen_subscription_sandbox.events(event_id,subscription_id,revision,event_type)
 values(p_event,p_subscription,p_revision,p_type) on conflict(event_id) do nothing;
 if not found then return 'duplicate'; end if;
 update kitchen_subscription_sandbox.subscriptions set
 revision=p_revision,updated_at=now(),
 status=case p_type when 'paid' then 'active' when 'payment_failed' then 'past_due' when 'cancel_scheduled' then 'canceled_at_period_end' else 'canceled' end,
 paid_from=case when p_type='paid' then p_from else paid_from end,
 paid_until=case when p_type='paid' then p_until else paid_until end,
 verified=case when p_type='paid' then true else verified end,
 revoked=(p_type='revoked')
 where subscription_id=p_subscription;
 return 'applied';
end; $$;
revoke all on function kitchen_subscription_sandbox.apply_event(text,text,bigint,text,timestamptz,timestamptz) from public,anon,authenticated;
-- No role grants. Caller verification and Stripe reconciliation are not implemented.
commit;
