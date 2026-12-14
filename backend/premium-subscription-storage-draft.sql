-- DRAFT ONLY: isolated sandbox, not applied to Supabase.
-- Run in a disposable PostgreSQL test database first. No commercial grants.
begin;
create schema kitchen_subscription_sandbox;
revoke all on schema kitchen_subscription_sandbox from public, anon, authenticated;
create table kitchen_subscription_sandbox.subscriptions (
 subscription_id text primary key check (subscription_id ~ '^sub_[A-Za-z0-9_]{1,120}$'),
 user_id uuid not null references auth.users(id) on delete cascade,
 environment text not null default 'test' check (environment='test'),
 status text not null check (status in ('incomplete','active','past_due','canceled_at_period_end','canceled','unpaid')),
 paid_from timestamptz,
 paid_until timestamptz,
 verified boolean not null default false,
 revoked boolean not null default false,
 revision bigint not null default 0 check (revision>=0),
 updated_at timestamptz not null default now(),
 check ((paid_from is null and paid_until is null) or (paid_from is not null and paid_until is not null and isfinite(paid_from) and isfinite(paid_until) and paid_from<paid_until)),
 check (not verified or paid_until is not null)
);
create table kitchen_subscription_sandbox.events (
 event_id text primary key check (event_id ~ '^evt_[A-Za-z0-9]{1,120}$'),
 subscription_id text not null references kitchen_subscription_sandbox.subscriptions(subscription_id) on delete cascade,
 revision bigint not null check (revision>0),
 event_type text not null check (event_type in ('paid','payment_failed','cancel_scheduled','revoked')),
 processed_at timestamptz not null default now(),
 unique(subscription_id,revision)
);
alter table kitchen_subscription_sandbox.subscriptions enable row level security;
alter table kitchen_subscription_sandbox.events enable row level security;
revoke all on all tables in schema kitchen_subscription_sandbox from public, anon, authenticated;
-- A future trusted reconciler must lock the subscription row, validate authoritative
-- Stripe test data, assign a local revision and atomically insert the event and update
-- the subscription in a single transaction. Never trust a browser-supplied revision.
-- Do not grant roles or expose RPCs until concurrent replay and rollback tests pass.
-- No connection to kitchen_premium_private.entitlements is provided.
commit;
