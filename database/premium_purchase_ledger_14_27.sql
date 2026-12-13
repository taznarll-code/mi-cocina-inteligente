-- Payment ledger foundation only. No public checkout or fulfillment endpoint.
begin;
create table kitchen_premium_private.purchases (
 id uuid primary key default gen_random_uuid(),
 user_id uuid references auth.users(id) on delete set null,
 provider text not null check(length(provider) between 1 and 40),
 provider_payment_id text not null check(length(provider_payment_id) between 1 and 255),
 environment text not null check(environment in ('test','live')),
 amount_minor integer not null check(amount_minor>0),
 currency text not null check(currency ~ '^[A-Z]{3}$'),
 status text not null check(status in ('pending','paid','refunded','disputed','failed')),
 created_at timestamptz not null default now(),
 verified_at timestamptz,
 check(status not in ('paid','refunded','disputed') or verified_at is not null),
 unique(provider,environment,provider_payment_id)
);
alter table kitchen_premium_private.purchases enable row level security;
revoke all on kitchen_premium_private.purchases from public,anon,authenticated;
create index kitchen_premium_purchases_user on kitchen_premium_private.purchases(user_id);
-- No trigger grants an entitlement: only a future trusted payment verifier may
-- fulfill a live, validated purchase atomically. Test purchases must never grant live access.
-- TODO(V14.27-M18): signed webhook, server-side price and account validation,
-- event deduplication, refund/dispute state transitions and reconciliation.
commit;