// Initial deployment: hard-disabled. No credentials, DB connections, or payment calls.
Deno.serve((_request: Request) => new Response(JSON.stringify({
  service: "premium-sandbox",
  version: "14.27.0",
  enabled: false,
  error: "Sandbox disabled"
}), {status: 503, headers: {"content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff"}}));
