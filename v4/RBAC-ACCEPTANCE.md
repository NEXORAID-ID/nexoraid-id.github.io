# Stage 05 — role and permission acceptance (2026-12-05 WIB)

This is a route-family acceptance matrix, not proof of all 373 individual master-plan features. Production Discord UAT is intentionally not run while maintenance prevents bot login. No role grants or live records are changed by this document.

## Authorization matrix

O = Owner; M = Management; P = Penjoki (worker); S = Seller; C = Customer. Own = own customer order; assigned = assigned worker order; historical = own recorded settlement entitlement; condition = state/feature flag/ownership constraints also apply. Browser visibility never substitutes for API authorization.

| Action / family | O | M | P | S | C | Enforcement |
|---|---|---|---|---|---|---|
| Public catalog, health | public | public | public | public | public | worker.mjs |
| Account, sessions, cart, saved products, own history | own | own | own | own | own | customer.mjs, session check |
| Order creation | condition | condition | condition | condition | condition | checkout and customer role/state rules |
| List / detail / finance status | all | all | assigned / own | own | own | operations.mjs, exclusive dispatch |
| Quote, assignable list, ordinary assignment | condition | condition | no | no | no | operations.mjs; direct-checkout and exclusive-dispatch fences |
| Payment verification / rejection | yes | no | no | no | no | operations.mjs, workspace.mjs, bot bridge |
| Order status confirmation / cancellation | condition | condition | no | own pending cancel | own pending cancel | worker.mjs, operations.mjs, atomic transition SQL |
| Legacy processing transition | condition | condition | assigned, nonexclusive | no | no | worker.mjs, order-transition.mjs |
| Work evidence | no | no | assigned, applicable mode | no | no | operations.mjs; ticket lifecycle for canonical direct checkout |
| Manual completion | condition | no | no | no | no | worker.mjs, order-transition.mjs; direct checkout requires verified lifecycle |
| Close / reopen / delete canonical ticket | condition | no | no | no | no | owner-ticket-commands.mjs, bot live Owner and lifecycle fences |
| Worker transfer / fee / cost basis / archive | condition | no | no | no | no | operations.mjs |
| Attendance ON/OFF and automatic dispatch | no | no | own / eligible | no | no | workspace.mjs, worker-dispatch.mjs, workerPresence |
| Settlements and payouts | all reads / approvals | historical own | own | historical own | historical own | workspace.mjs, operations.mjs; historical earnings preserved |
| Operational report | full | operational | no | no | no | workspace.mjs |
| Performance | team | team | own | no | no | operations.mjs |
| Receipt / support / review | own | own | own | own | own | workspace.mjs; order conditions |
| Resolve support | yes | yes | no | no | no | workspace.mjs |
| Refunds and receipt rejection | condition | no | no | no | no | workspace.mjs |
| Collaboration overview/messages/attachments | condition | condition | assigned / own | own | own | collaboration.mjs; attachment visibility checks |
| Internal collaboration note / plan | yes | yes | no | no | no | collaboration.mjs |
| Catalog policy, suppliers, rental, investors | yes | no | no | no | no | business.mjs; public/member catalog separate |
| Cash ledger, expenses | yes | no | no | no | no | workspace.mjs, cash-ledger.mjs |
| Team role, suspension, capacity | yes | no | no | no | no | worker.mjs; Owner target protection |
| Audit and retention review | yes | no | no | no | no | worker.mjs, operations.mjs |
| Bot administrative panels / structure commands | live Owner | no | no | no | no | permissionGuard.js; Discord native command visibility still to check |
| Canonical legacy queue new orders / manual claim | blocked | blocked | blocked | blocked | blocked | jokiService.js, jokiRepository.js |
| Legacy queue completion | live Owner | no | no | no | no | jokiService.js, jokiRepository.js |

## Verified evidence

- Website tested SHA 32a75a32e24f8afe491cf42cb0f198c3d96fd8f9: Pages run 47491925785 passed 282/282 source tests, browser shell 153300 bytes under 153600 budget, five-role backend browser E2E and revoked-session browser E2E passed. Cloudflare staging/local D1 and security jobs passed in run 47491925838; deploy outcome was not yet established at inspection.
- Bot tested SHA 5140f2772a4eca95406ae5e6523ac3b10575a014: Bot CI 47491490928 passed 367/367, native Opus and system FFmpeg gate passed; security 47491490916 and cross-repo UAT 47491490889 passed.
- Railway deployment 57d8feb3-18bf-4a9f-85b2-1e737b8fef44 succeeded for that bot SHA. Runtime explicitly reports maintenance disabled business startup and Discord connection. Fresh target prepared; source retained; activationAuthorized=false.
- Subsequent main changes require fresh exact-SHA release verification. The passing browser fixtures do not mutate real Discord.

## Open acceptance conditions

1. In a controlled approved live window, verify exact canonical role membership, additional Owner, all Owner-role holders, role removal, persistent session refresh, account revocation and private audit delivery. Management/Seller require Owner-approved D1 grant plus exact Discord role on successful lookup; outage behavior and stored-vs-effective role list require review.
2. Check native Discord permissions and application command visibility as each of five roles. Native Administrator / Manage Channels can bypass bot application policy if incorrectly granted; review live channel overwrites, not just button handlers.
3. Run positive and negative real-ticket payment, completion, close/delete, handoff and assigned-worker flows; verify historical obligations, transcript and earnings privacy. Do not close real historical tickets merely for testing.
4. Complete exact final SHA CI, Cloudflare and Railway readiness and Fresh Start cutover acceptance. Keep maintenance on until authorized cutover. No claim of production stable or 373/373.

## Fail-closed runtime and local OAuth UAT

Effective authenticated web/bot actor role now requires current exact Discord membership; unverified staff sessions are restricted to customer, while explicitly configured Owner identities retain Owner access. Stored grant inspection is not runtime authorization. Existing D1-local UAT additionally exercises actual Worker PKCE entry, callback, hashed sessions, six synthetic identities (five roles and ungranted Seller-role member), nonmember login, privacy, role revocation/outage and logout. External Discord token and membership transport are mocked. No real OAuth, actual QRIS, Discord voice or production UAT claim. CI required for exact new revision.
