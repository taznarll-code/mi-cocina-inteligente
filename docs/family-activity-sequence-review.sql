-- REVIEW ONLY. No production application authorized.
BEGIN;
REVOKE ALL ON SEQUENCE public.kitchen_family_activity_id_seq FROM anon, authenticated;
COMMIT;
