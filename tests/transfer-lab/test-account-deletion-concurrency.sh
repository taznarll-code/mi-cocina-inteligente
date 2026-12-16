#!/usr/bin/env bash
set -euo pipefail
export PGOPTIONS='-c statement_timeout=15000 -c lock_timeout=10000'
p=(psql -X -qAt -v ON_ERROR_STOP=1)
a=fdec0000-0000-4000-8000-000000000011
b=fdec0000-0000-4000-8000-000000000012
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
call(){ "${p[@]}" -c "SET lab.session_id='$1'; SELECT concurrency_lab.request_action('$2');"; }
pair(){ call "$1" "$2" >"$tmp/a" & local x=$!; call "$3" "$4" >"$tmp/b" & local y=$!; wait "$x"; wait "$y"; cat "$tmp/a" "$tmp/b" | sort; }
test "$(pair "$a" request "$b" request)" = "$(printf 'different_session_pending\npending')"
winner=$("${p[@]}" -c 'SELECT session_id FROM concurrency_lab.requests')
test "$(pair "$winner" confirm "$winner" confirm)" = "$(printf 'confirmed\nnot_pending')"
test "$(call "$winner" request)" = pending
result=$(pair "$winner" confirm "$winner" cancel)
case "$result" in "$(printf 'cancelled\nnot_pending')"|"$(printf 'confirmed\nnot_pending')") ;; *) echo "Unexpected competing actions: $result"; exit 1;; esac
test "$(call "$winner" request)" = pending
"${p[@]}" -c "UPDATE concurrency_lab.requests SET expires_at=now()-interval '1 minute'"
call "$winner" request >"$tmp/request" & x=$!
"${p[@]}" -c "DELETE FROM concurrency_lab.requests WHERE expires_at<=statement_timestamp()" & y=$!
wait "$x"; wait "$y"
test "$(cat "$tmp/request")" = pending
test "$("${p[@]}" -c "SELECT count(*) FROM concurrency_lab.requests WHERE state='pending' AND expires_at>now()")" = 1
echo 'Concurrent requests, double confirmation, competing cancellation, and cleanup race passed'
