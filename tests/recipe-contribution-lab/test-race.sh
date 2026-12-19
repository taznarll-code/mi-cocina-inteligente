#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export PGOPTIONS='-c statement_timeout=15000'
psqlcmd=(psql -v ON_ERROR_STOP=1 -At)
run_submit() {
  local user="$1" out="$2"
  "${psqlcmd[@]}" >"$out" 2>&1 <<SQL
SET ROLE authenticated;
SELECT set_config('app.uid','$user',false),set_config('app.sid','$user',false);
BEGIN;
SELECT public.kitchen_recipe_submit(public.lab_recipe('Concurrencia receta laboratorio',false)||jsonb_build_object('steps',E'Hornea la berenjena hasta que quede tierna.\\nTritura la pulpa con limón y aceite de oliva.'),true);
SELECT pg_sleep(0.5);
COMMIT;
SQL
}
a=00000000-0000-0000-0000-000000000001
b=00000000-0000-0000-0000-000000000003
set +e
run_submit "$a" "$tmp/a" & p1=$!
run_submit "$b" "$tmp/b" & p2=$!
wait "$p1"; e1=$?
wait "$p2"; e2=$?
set -e
if ! { [[ "$e1" -eq 0 && "$e2" -ne 0 ]] || [[ "$e2" -eq 0 && "$e1" -ne 0 ]]; }; then cat "$tmp/a" "$tmp/b"; exit 1; fi
grep -q 'duplicate key' "$tmp/a" "$tmp/b"
rid=$("${psqlcmd[@]}" -c "SELECT id FROM kitchen_recipe_private.submissions WHERE title_key=md5(kitchen_recipe_private.title_key('Concurrencia receta laboratorio'))")
[[ -n "$rid" ]]
run_review() {
  "${psqlcmd[@]}" >"$1" 2>&1 <<SQL
SET ROLE authenticated;
SELECT set_config('app.uid','00000000-0000-0000-0000-000000000002',false),set_config('app.sid','00000000-0000-0000-0000-000000000002',false);
BEGIN;
SELECT public.kitchen_recipe_review('$rid',true);
SELECT pg_sleep(0.5);
COMMIT;
SQL
}
set +e
run_review "$tmp/r1" & p1=$!
run_review "$tmp/r2" & p2=$!
wait "$p1"; e1=$?
wait "$p2"; e2=$?
set -e
if ! { [[ "$e1" -eq 0 && "$e2" -ne 0 ]] || [[ "$e2" -eq 0 && "$e1" -ne 0 ]]; }; then cat "$tmp/r1" "$tmp/r2"; exit 1; fi
grep -q 'Review denied' "$tmp/r1" "$tmp/r2"
"${psqlcmd[@]}" -c "SELECT public.lab_assert((SELECT count(*)=1 AND sum(points)=200 FROM kitchen_recipe_private.submissions WHERE id='$rid'),'concurrent reward granted once')"
echo 'PASS simultaneous duplicate submissions and reviews'
