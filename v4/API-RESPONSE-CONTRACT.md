# V4 API response metadata — Stage 03
Scope: additive response contract, not a new URL namespace or a complete OpenAPI specification.

- All existing /api/ routes remain unchanged; including /api/bot/ and the separate ticket-machine endpoint.
- X-API-Version: 4 identifies the existing contract. Clients must not assume a /api/v4/ alias exists.
- X-Request-ID: server-generated UUID for each API response, including errors and redirects. Never trusted from a client header; not an idempotency key. Retry creates a distinct ID.
- Unexpected server failure returns HTTP 500 and the existing generic JSON error message. The same ID is emitted in a structured error log with the method only; no token, query, URL, body, user ID or raw exception.
- Expected 4xx/5xx, JSON success shapes, attachment streams, Location and session cookies remain unchanged. Clients must continue to use the status code and existing fields.
- Browser catalog CORS behavior remains unchanged; these metadata headers are not newly exposed cross-origin.
- Existing idempotency keys, Owner-only access, D1 atomic writes, ticket lease retries and maintenance fences are unchanged.
- No changes to production environment variables, database bindings or Fresh Start.

Verification: four isolated Node 22 tests for metadata, redirect cookies, binary/expected error preservation and correlation passed. Integrated Worker and Cloudflare verification remain required.
