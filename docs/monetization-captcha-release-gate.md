# M11 — CAPTCHA release gate (Turnstile)

Status: NOT ENABLED. Production authentication must not be changed before compatible clients are deployed.

- Obtain a production Turnstile widget for the actual host and store its secret only in Supabase Auth configuration; never commit the secret.
- Implement explicit widget rendering in the personal account dialog, one fresh token per signup, password login and recovery request. Reset after every attempt. Do not retain tokens in storage or logs.
- Confirm the current GoTrue REST payload for each endpoint against official documentation and test it in a separate environment.
- Verify legacy family access and any other authentication clients before enabling the global Supabase setting.
- Test missing, expired, replayed and valid tokens, widget failures, login, signup, recovery and email referral credit. Google login must remain operational.
- Deploy compatible clients, verify service worker update behavior, then enable server validation. Roll back server enforcement first if clients cannot authenticate.
- Until then, existing referral fraud controls remain active; CAPTCHA protection must not be advertised as active.

TODO(V14.27-M11-CAPTCHA): configuration, client implementation, staging validation and coordinated activation remain open.
