# Google Places prototype — restricted testing only

Official references reviewed 2026-12-15:
- https://developers.google.com/maps/demo-key — Places API (New) supported; 100 requests/day per supported API, testing only, no production use.
- https://developers.google.com/maps/documentation/places/web-service/policies — attribution and caching requirements.
- https://developers.google.com/maps/comms/eea/places — EEA-specific permitted uses.

Do not enable billing. Keep GOOGLE_PLACES_ENABLED=false on production. A future isolated private test environment requires an authorized tester, separate quota and secret, confirmed permitted use, official attribution (including any third-party attribution), privacy notice and applicable terms. Do not copy Google results into market branches or price records, or combine with third-party mapping/routing without confirming applicable terms. The 20 requests per rolling 24 hours and 2 per rolling minute limits are application safeguards, not provider billing guarantees for standard paid keys. Mock tests do not validate actual credentials.
