-- REVIEW ONLY. Not applied to production. Requires verified backup and operator approval.
-- Run individually outside transaction blocks; inspect existing index definitions first.
-- If an index with the proposed name exists, verify its definition before proceeding.
CREATE INDEX CONCURRENTLY IF NOT EXISTS commercial_promotions_plan_id_idx ON kitchen_admin_private.commercial_promotions (plan_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS transfer_requests_household_id_idx ON kitchen_household_private.transfer_requests (household_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS transfer_requests_owner_id_idx ON kitchen_household_private.transfer_requests (owner_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS transfer_requests_recipient_id_idx ON kitchen_household_private.transfer_requests (recipient_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS purchases_order_id_idx ON kitchen_premium_private.purchases (order_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS test_disputes_purchase_id_idx ON kitchen_premium_private.test_disputes (purchase_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS test_payment_events_order_id_idx ON kitchen_premium_private.test_payment_events (order_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS kitchen_market_feedback_user_id_idx ON public.kitchen_market_feedback (user_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS kitchen_photo_contributions_recipe_idx ON public.kitchen_photo_contributions (recipe);
-- Verify each new index is ready and valid and covers the intended FK.
-- No changes to RLS, grants, FK actions, or user records.
-- Reversal: DROP INDEX CONCURRENTLY for each newly created, verified nonconstraint index only.
