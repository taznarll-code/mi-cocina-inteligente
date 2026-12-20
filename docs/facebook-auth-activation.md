# Facebook login and sharing — deployment checklist

Status 2026-12-20: Facebook sign-in disabled in the existing Supabase project. Google active. Sharing links does not need Facebook OAuth, a Meta API key or a Facebook SDK.

Before enabling login:
1. In Meta for Developers, an owner creates an application for authentication and configures the public profile and email permissions. Set valid privacy URL, data deletion process, contact information and the exact callback shown by Supabase. Do not request friends, publishing or ad permissions.
2. Enter Meta App ID and App Secret directly in Supabase Auth > Providers > Facebook. Never place the secret in the client, GitHub, chats or screenshots; no paid services are required by the implementation. Complete Meta's applicable review/availability requirements.
3. Check authorized origins and redirects, run real test account access using existing PKCE flow on the two production origins, verify account continuity for matching verified email and behavior with different email before enabling frontend entry points.
4. Manual linking is a separate optional feature requiring the authenticated identity-linking flow and provider configuration. Do not enable until testing proves identical Supabase user UUID before/after linking, conflict handling and safe unlink (never remove last access method). No automatic publishing, contacts import or friendship data collection. User confirms each share in Facebook.
5. Update privacy disclosures and deletion/withdrawal workflow before activation. Provider docs: https://supabase.com/docs/guides/auth/social-sign-in/auth-facebook and https://supabase.com/docs/guides/auth/auth-identity-linking.

Community recipe publication is a separate pending production backup and moderation acceptance gate. Private sharing exports only text by explicit action and does not award points or create a public database entry.
