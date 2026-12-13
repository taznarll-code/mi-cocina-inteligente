begin;
create extension if not exists btree_gist with schema extensions;
alter table kitchen_referrals_private.reward_cycles
add constraint kitchen_reward_no_overlap exclude using gist
(inviter_id extensions.gist_uuid_ops with =, tstzrange(starts_at,ends_at,'[)') with &&);
commit;