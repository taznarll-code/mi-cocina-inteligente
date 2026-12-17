-- Disposable fixture: exact restoration of definitions and access control.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM lab_module_audit.original b LEFT JOIN pg_proc p ON p.oid=b.oid WHERE p.oid IS NULL OR b.proowner IS DISTINCT FROM p.proowner OR b.proacl IS DISTINCT FROM p.proacl OR b.definition IS DISTINCT FROM pg_get_functiondef(p.oid))
 THEN RAISE EXCEPTION 'Module rollback definition or ACL mismatch'; END IF;
 IF (SELECT count(*) FROM kitchen_diagnostics_private.incidents)<>1 OR (SELECT count(*) FROM kitchen_premium_private.entitlements)<>1 OR (SELECT count(*) FROM kitchen_referrals_private.attributions)<>1 THEN RAISE EXCEPTION 'Fixture data changed during rollback'; END IF;
END $$;
SELECT 'PASS: combined module rollback restores original definitions, ownership and ACLs; fixture data retained';
