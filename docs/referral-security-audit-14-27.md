# V14.27 — M11 referral security audit

2026-12-13: live database privilege audit passed. Seven private tables have RLS enabled and no SELECT/INSERT/UPDATE/DELETE privileges for anon or authenticated. Eleven private functions inspected: anon has no EXECUTE; authenticated may execute only my_totals, my_cycle and admin_summary, which enforce identity/authorization. Eight mutation/helper functions are not callable by either role.

Verified earlier: duplicate email and Gmail alias guards, selected disposable domains, burst detection, non-overlapping 168-hour reward cycles, administrative aggregate metrics and automated UI function checks (7/7 integration tests; run 49145485022).

Release gates still open:
- TODO(V14.27-M11-CAPTCHA): see monetization-captcha-release-gate.md; no active CAPTCHA.
- TODO(V14.27-M11-CONCURRENCY): test parallel confirmations on independent database connections in a test environment, including exactly one reward after threshold.
- TODO(V14.27-M11-VISUAL): verify actual admin dashboard with authorized session.
- TODO(V14.27-M08-GOOGLE): deferred Google referral attribution; normal Google login remains.
- Real email signup/confirmation end-to-end.
- Review pseudonymous fingerprint retention and privacy disclosures before publication.
- Existing Supabase warning: leaked-password protection disabled; review availability and compatibility.

Do not equate burst alerts with confirmed fraud. No automated account bans. No publication or paid-service commitments authorized by this audit.
