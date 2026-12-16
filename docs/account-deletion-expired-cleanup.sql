-- Installed 2026-12-16. Private staging only; no account deletion.
-- Hourly cleanup of expired transient requests, including confirmed requests.
-- Reassess confirmed retention and coordination BEFORE enabling actual deletion.
BEGIN;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM cron.job WHERE jobname='kitchen-account-deletion-expired-cleanup') THEN RAISE EXCEPTION 'job already exists'; END IF; END $$;
SELECT cron.schedule('kitchen-account-deletion-expired-cleanup','37 * * * *',$cleanup$SET lock_timeout='3s'; SET statement_timeout='15s'; DELETE FROM kitchen_account_deletion_private.requests WHERE expires_at <= statement_timestamp() AND state IN ('pending','cancelled','confirmed');$cleanup$);
COMMIT;
-- Disable with SELECT cron.unschedule('kitchen-account-deletion-expired-cleanup');
