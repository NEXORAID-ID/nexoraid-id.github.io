# Stage 03 — API route inventory and bridge acceptance

Source snapshot: website 30ea05a9ed83641c9dc538a6ef1e0e86ecf5f274; bot ed23f56aea8ad6d59be4577c78e01acdfedfb7f6. This is a route-family inventory, not a machine-readable OpenAPI schema or an exhaustive RBAC proof. Dynamic :id placeholders represent the existing UUID paths. Do not add new routes or enable maintenance writes based on this document.

| Handler | Canonical path families under /api/ | Method / access notes |
|---|---|---|
| worker | health, catalog | GET; public health/catalog; catalog rate-limit lane |
| worker | auth/login, auth/callback, auth/logout, auth/logout-all, me, me/discord-membership | GET OAuth/identity, POST logout; session/Origin fencing; OAuth mutation blocked in maintenance |
| worker | orders, orders/:id/claim, orders/:id/status | GET/POST orders, POST actions; actor scope and SQL transition checks; completion Owner only |
| worker | team, team/capacity, team/suspension, team/role, security/retention-review | GET team/review, POST mutations; handler-specific Owner/staff checks |
| operations | dashboard, performance, audit, settlements, orders/:id, orders/:id/assignable, orders/:id/finance | GET; actor scoped, private fields redacted, bounded lists |
| operations | orders/:id/{quote,payment,evidence,assign,cancel,seller-fee,cost-basis,handoff,archive} | POST; action-specific role and state constraints |
| customer | customer/history.csv, customer/cart, customer/saved, customer/sessions, customer/sessions/revoke, customer/checkout | GET export/sessions; cart and saved read/write; POST revoke/checkout; own-account scope |
| workspace | workspace/{payouts,expenses,presence,support,report}, workspace/payouts/:id, workspace/support/:id | GET/POST as defined by handler; role and record-specific access |
| workspace | workspace/orders/:id/{receipt,support,review,refund,timeline,reject-receipt,completed-refund,receipt-refund} | GET timeline, POST mutations; owner-only money decisions |
| cash-ledger | workspace/cash-ledger | GET/POST; Owner only; opening/close actions |
| business | business/catalog, business/catalog-costs, business/policies, business/notifications, business/notifications/read | GET catalog/costs/notifications, POST catalog/policies/read; cost endpoint Owner only |
| business | business/suppliers, business/suppliers/:id, business/rental-stock, business/investors, business/investors/{attest,post-policy,bonus}, business/distributions | handler-specific GET/POST; Owner business controls |
| collaboration | collaboration/calendar, collaboration/orders/:id/{overview,message,plan,attachment}, collaboration/orders/:id/attachment/:tail | GET calendar/overview/download; POST message/plan/upload; binary upload distinct from JSON |
| ticket-links | orders/:id/ticket | GET/POST; linked record scope and bot actor restrictions |
| ticket-queue | bot/ticket-queue | POST only; separate machine credential, guild header, no actor header; queue maintenance fence |

## Discord actor API allowlist

The worker rewrites /api/bot/ to /api/ only after bearer and guild/actor validation. Actual permitted routes are GET health (membership diagnostic Owner-only), GET orders?probe=1, GET/POST workspace/presence, GET workspace/payouts (worker only), GET/POST orders, GET orders/:id/finance, POST orders/:id/{claim,status,evidence,payment,handoff}, GET/POST orders/:id/ticket, POST workspace/orders/:id/reject-receipt, POST collaboration/orders/:id/attachment/payment. Payment/handoff/reject-receipt are Owner-only. The allowlist is authoritative; not every browser route can be called by the bot.

## Ticket machine contract

Read diagnostics: health, readiness, ticket-lifecycle-readiness, ticket-lifecycle-capability, dispatch-policy, missing-status, message-status. Remaining actions are fenced by maintenance: owner-ticket-commands, owner-ticket-claim, owner-ticket-result, ticket-lifecycle-close, ticket-lifecycle-reopen, ticket-lifecycle-prepare, ticket-lifecycle-finish, dispatch, closure-begin, closure-finish, closure-state, closure-status, lease, renew, check, retry, ack. The queue has atomic lease acquisition, expiration, retry backoff and atomic acknowledgment/link persistence; do not blindly retry a mutation. Existing job recovery and role tests still apply.

## Response and transport

See API-RESPONSE-CONTRACT.md. Bot ed23f56 preserves HTTP status for non-JSON 4xx responses; checkout with unchanged request_id may retry ambiguous network/5xx/malformed success only. Other mutations, finance reads and payment attachment uploads are not retried. Errors carry a validated optional requestId and apiVersion when supplied by server. No change to credentials, payload, data or business rules. Nine Node 22 fixture contract tests passed before push; pushed source and test blob hashes matched local tested files.

## Evidence and release status

- Website 35ca02f1: 251/251 tests, local D1 and security passed; browser shell size failed.
- Website eee6b7b0: 259/259 tests and security passed; browser shell size failed.
- Website 2ae138b9: Pages/browser/security/deploy run 47490260569 passed; local D1 and security jobs in 47490260712 passed, Cloudflare deployment not yet confirmed at audit time.
- Bot ed23f56: cross-repository UAT run 47490564948 passed. Dependency audit 47490564952 failed on six moderate findings in glob/rimraf/node-pre-gyp/opus/prism-media (GHSA-c6wh-w8c3-cv3g). Do not disable or lower the audit gate. Native audio dependency remediation requires compatibility tests.
- Original 373 individual feature IDs remain unavailable in repository evidence. Do not claim 373/373 based on route families.
- Remaining: full final-SHA CI, production-equivalent worker and Discord recovery UAT, complete per-endpoint payload and RBAC specification, latency/failure metrics and deployment evidence. No resource cutover, maintenance switch or production data mutation authorized by this audit.
