#!/usr/bin/env bash
set -euo pipefail
# Only run against the disposable CI database.
test "${PGDATABASE:-}" = transfer_lab
test "${PGHOST:-}" = localhost
test "${CI:-}" = true
tmp=$(mktemp -d)
first=""
second=""
cleanup(){ if [[ -n "$first" ]]; then kill "$first" 2>/dev/null || true; fi; if [[ -n "$second" ]]; then kill "$second" 2>/dev/null || true; fi; rm -rf "$tmp"; }
trap cleanup EXIT
psql -X -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO transfer_lab.households VALUES ('00000000-0000-0000-0000-000000000110','00000000-0000-0000-0000-000000000120',7,'["rice"]','["milk"]','[12]');
INSERT INTO transfer_lab.members VALUES
('00000000-0000-0000-0000-000000000110','00000000-0000-0000-0000-000000000130','00000000-0000-0000-0000-000000000120',true,'{"budget":true}'),
('00000000-0000-0000-0000-000000000110','00000000-0000-0000-0000-000000000140','00000000-0000-0000-0000-000000000120',true,'{"budget":false}');
INSERT INTO transfer_lab.requests(id,household_id,owner_id,recipient_id,expires_at) VALUES
('00000000-0000-0000-0000-000000000101','00000000-0000-0000-0000-000000000110','00000000-0000-0000-0000-000000000120','00000000-0000-0000-0000-000000000130',now()+interval '24 hours');
SQL
# First connection holds the write locks until a local file signals that
# the second connection has demonstrably reached a database lock wait.
cat > "$tmp/first.sql" <<SQL
BEGIN;
SET LOCAL statement_timeout='30s';
SELECT transfer_lab.accept_request('00000000-0000-0000-0000-000000000101','00000000-0000-0000-0000-000000000130');
\\! touch '$tmp/locked'
\\! timeout 25 bash -c 'until test -f "$tmp/release"; do sleep 0.1; done'
COMMIT;
SQL
PGAPPNAME=transfer_lab_first psql -X -v ON_ERROR_STOP=1 -f "$tmp/first.sql" >"$tmp/first.log" 2>&1 &
first=$!
for i in {1..100}; do test -f "$tmp/locked" && break; kill -0 "$first" 2>/dev/null || { cat "$tmp/first.log"; exit 1; }; sleep 0.1; done
test -f "$tmp/locked"
PGAPPNAME=transfer_lab_second psql -X -v ON_ERROR_STOP=1 -v VERBOSITY=verbose >"$tmp/second.log" 2>&1 <<'SQL' &
SET statement_timeout='30s';
SELECT transfer_lab.accept_request('00000000-0000-0000-0000-000000000101','00000000-0000-0000-0000-000000000130');
SQL
second=$!
blocked=false
for i in {1..100}; do
 if [[ "$(psql -X -Atqc "SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name='transfer_lab_second' AND wait_event_type='Lock' AND cardinality(pg_blocking_pids(pid))>0)")" == t ]]; then blocked=true; break; fi
 kill -0 "$second" 2>/dev/null || break
 sleep 0.1
done
test "$blocked" = true
touch "$tmp/release"
wait "$first" || { cat "$tmp/first.log"; exit 1; }
first=""
if wait "$second"; then cat "$tmp/second.log"; echo 'Second acceptance unexpectedly succeeded'; exit 1; fi
second=""
grep -q '42501: transfer denied' "$tmp/second.log"
psql -X -v ON_ERROR_STOP=1 <<'SQL'
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.households WHERE id='00000000-0000-0000-0000-000000000110' AND owner_id='00000000-0000-0000-0000-000000000130' AND version=8 AND pantry='["rice"]'::jsonb AND shopping='["milk"]'::jsonb AND expenses='[12]'::jsonb) THEN RAISE EXCEPTION 'household state changed unexpectedly'; END IF;
 IF (SELECT count(*) FROM transfer_lab.members WHERE household_id='00000000-0000-0000-0000-000000000110')<>1 OR NOT EXISTS(SELECT 1 FROM transfer_lab.members WHERE household_id='00000000-0000-0000-0000-000000000110' AND member_id='00000000-0000-0000-0000-000000000140' AND owner_id='00000000-0000-0000-0000-000000000130' AND permissions='{"budget":false}'::jsonb) THEN RAISE EXCEPTION 'member state changed unexpectedly'; END IF;
 IF NOT EXISTS(SELECT 1 FROM transfer_lab.requests WHERE id='00000000-0000-0000-0000-000000000101' AND status='accepted') THEN RAISE EXCEPTION 'request not accepted'; END IF;
END $$;
SQL
echo 'PASS: observed lock wait, one acceptance, second rejected, version incremented once'
