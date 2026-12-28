#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
sql() { psql -X -v ON_ERROR_STOP=1 -Atq "$@"; }
# Connect only to the workflow service's disposable database.
test "$(sql -c 'SELECT current_database()')" = reward_economy_lab
auth="SET ROLE authenticated; SELECT set_config('request.jwt.claims','{\"sub\":\"00000000-0000-0000-0000-000000000001\",\"session_id\":\"00000000-0000-0000-0000-000000000011\"}',false);"
auth2="SET ROLE authenticated; SELECT set_config('request.jwt.claims','{\"sub\":\"00000000-0000-0000-0000-000000000002\",\"session_id\":\"00000000-0000-0000-0000-000000000022\"}',false);"
r1="SELECT public.kitchen_economy_redeem(1,0,'10000000-0000-0000-0000-000000000001');"
r2="SELECT public.kitchen_economy_redeem(1,0,'10000000-0000-0000-0000-000000000002');"
clear() { sql -c 'TRUNCATE kitchen_economy_private.credits,public.kitchen_reward_redemptions'; }
ledger() { sql -c "SELECT (SELECT count(*) FROM kitchen_economy_private.credits WHERE kind='points'),(SELECT coalesce(sum(points),0) FROM kitchen_economy_private.credits),(SELECT count(*) FROM public.kitchen_reward_redemptions),(SELECT coalesce(sum(cost),0) FROM public.kitchen_reward_redemptions)"; }
parallel() {
  local first="$1" second="$2" expectation="$3" pid ready=0 result=0
  PGAPPNAME=rewards-lab-first sql >"$tmp/first" 2>&1 <<SQL &
BEGIN;
$auth
$first
SELECT pg_sleep(3);
COMMIT;
SQL
  pid=$!
  for _ in {1..100}; do
    if [[ "$(sql -c "SELECT count(*) FROM pg_locks l JOIN pg_stat_activity a ON a.pid=l.pid WHERE a.application_name='rewards-lab-first' AND l.locktype='advisory' AND l.granted")" != 0 ]]; then ready=1; break; fi
    sleep .05
  done
  if [[ "$ready" != 1 ]]; then wait "$pid" || true; cat "$tmp/first"; return 1; fi
  sql >"$tmp/second" 2>&1 <<SQL || result=$?
$auth
$second
SQL
  wait "$pid" || { cat "$tmp/first"; return 1; }
  if [[ "$expectation" == ok ]]; then
    [[ "$result" == 0 ]] || { cat "$tmp/second"; return 1; }
  else
    [[ "$result" != 0 ]] && grep -q 'Insufficient points' "$tmp/second" || { cat "$tmp/second"; return 1; }
  fi
}
parallel "$r1" "$r1" ok
[[ "$(ledger)" == '1|100|0|0' ]]
echo 'PASS: repeated concurrent request grants once'
clear
parallel "$r1" "$r2" insufficient
[[ "$(ledger)" == '1|100|0|0' ]]
echo 'PASS: competing time rewards respect balance'
clear
parallel "$r1" "INSERT INTO public.kitchen_reward_redemptions(reward_code,cost) VALUES ('lab-cosmetic',100);" insufficient
[[ "$(ledger)" == '1|100|0|0' ]]
echo 'PASS: time and cosmetic spending share the same balance'
clear
parallel "INSERT INTO public.kitchen_reward_redemptions(reward_code,cost) VALUES ('lab-cosmetic',100);" "$r1" insufficient
[[ "$(ledger)" == '0|0|1|100' ]]
echo 'PASS: cosmetic and time spending in reverse order'
test "$(sql -c "$auth2 SELECT public.kitchen_economy_status()->>'points_balance';" | tail -1)" = 150
test "$(sql -c "$auth SELECT public.kitchen_economy_status()->>'points_balance';" | tail -1)" = 50
test "$(sql -c "$auth SELECT public.kitchen_economy_status()->>'ads_active';" | tail -1)" = false
test "$(sql -c "$auth SELECT public.kitchen_economy_status()->>'clock_started';" | tail -1)" = false
echo 'PASS: account isolation, pending points excluded and no ads clock'
