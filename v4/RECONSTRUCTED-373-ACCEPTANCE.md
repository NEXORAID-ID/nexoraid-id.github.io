# Reconstructed 373-item engineering acceptance register

**Historical evidence archive — not an active checklist.** Use [MASTER-CHECKLIST-373.md](MASTER-CHECKLIST-373.md) as the single canonical target. IDs are different reconstructions; do not add their totals. Original recorded test evidence is preserved below.

**Not the recovered original checklist.** This is a proposed working replacement reconstructed from the 25 session instructions, approved business rules, and the A–K target counts in `MASTER-PLAN-CURRENT.md`. Original A01–K46 wording was not retrieved. R-prefixed IDs are new, not original identifiers. No new prices, permissions or business terms are authorized by this register.

Every item begins OPEN (individual verification pending), even where implementation or historical CI exists. A passing test count is not a feature count. To close an item, record exact website/bot commit, source path, named test or reproducible procedure, result, and any required live evidence. Use PARTIAL for implementation without required verification; BLOCKED for missing external evidence or policy; VERIFIED only after the stated criterion is satisfied. Do not count a group as complete based on historical tests. Live production mutations, backup/restore, Fresh Start and maintenance changes remain subject to existing approval and release gates.

## Evidence baseline (not per-item certification)

- Web main before mobile regression correction: `0ec666f`; 300 source tests passed, browser gate failed; production reported `c4787ba`, schema 27, maintenance ON. Browser correction candidate: `161aaa2`, CI pending at inspection.
- Bot main `e3f30a4`: 401 tests passed, security and cross-repository UAT passed; Railway drift skipped, live deployment not certified.
- Fresh schema 28 target and bot namespace prepared but not active; last documented source obligations: five active orders and two payment claims. Require current read-only preflight and binding-matched backup/restore before cutover.
- Local full checkout unavailable due to GitHub DNS; connector writes and GitHub Actions are the current verification path.

## R-A — Attendance and automatic assignment (19)

Candidate evidence locations (inspect before assigning individual status): v4/worker-dispatch.mjs; v4/worker-handoff.mjs; v4/workspace.mjs; tests/worker-dispatch.test.mjs; tests/worker-handoff.test.mjs.

| ID | Acceptance criterion | Status | Exact evidence |
|---|---|---|---|
| R-A01 | Discord attendance panel renders authorized ON/OFF controls | OPEN | — |
| R-A02 | Worker portal exposes authorized ON/OFF controls | OPEN | — |
| R-A03 | Discord ON sets canonical availability | OPEN | — |
| R-A04 | Discord OFF clears canonical availability without cancelling assigned orders | OPEN | — |
| R-A05 | Portal ON/OFF synchronizes with Discord | OPEN | — |
| R-A06 | Role revocation excludes worker from eligibility | OPEN | — |
| R-A07 | Suspended workers are excluded from dispatch | OPEN | — |
| R-A08 | Per-worker configured capacity is enforced | OPEN | — |
| R-A09 | Available status reflects active ticket load | OPEN | — |
| R-A10 | Busy status prevents excess assignment | OPEN | — |
| R-A11 | Paid eligible orders are assigned automatically | OPEN | — |
| R-A12 | Customer cannot select worker | OPEN | — |
| R-A13 | Worker cannot manually claim exclusive assignment | OPEN | — |
| R-A14 | Random selection is fair among eligible workers | OPEN | — |
| R-A15 | Waiting queue persists when no worker is eligible | OPEN | — |
| R-A16 | Worker returning ON drains eligible waiting orders | OPEN | — |
| R-A17 | Concurrent dispatch prevents duplicate assignment | OPEN | — |
| R-A18 | Restart recovery resumes pending assignments | OPEN | — |
| R-A19 | Assignment history and notifications expose only authorized records | OPEN | — |

## R-B — Accounts, catalog and inventory (24)

Candidate evidence locations (inspect before assigning individual status): v4/customer.mjs; v4/membership.mjs; v4/session-renewal.mjs; v4/catalog-inventory.mjs; tests/catalog*.test.mjs; tests/storefront-session.test.mjs.

| ID | Acceptance criterion | Status | Exact evidence |
|---|---|---|---|
| R-B01 | Discord OAuth starts and returns to storefront | OPEN | — |
| R-B02 | Nonmember can create customer account | OPEN | — |
| R-B03 | Identity maps to canonical Discord ID | OPEN | — |
| R-B04 | Customer profile is readable only within authorized scope | OPEN | — |
| R-B05 | Owner-approved seller registration is persisted | OPEN | — |
| R-B06 | Owner-approved management grants are enforced | OPEN | — |
| R-B07 | Session persists within configured expiry and revocation rules | OPEN | — |
| R-B08 | Logout clears session and cookie | OPEN | — |
| R-B09 | Session/device history and revocation work | OPEN | — |
| R-B10 | Catalog retains all approved service IDs and prices | OPEN | — |
| R-B11 | GTA Legacy and Enhanced variants are distinguished | OPEN | — |
| R-B12 | Non-joki catalog reflects approved offerings | OPEN | — |
| R-B13 | Category navigation works | OPEN | — |
| R-B14 | Subcategory navigation works | VERIFIED | `catalog.js`, `tests/catalog-navigation.test.mjs` — source #31 all canonical subcategories and variant inheritance; Chromium navigation and back/forward assertions. See batch 01. |
| R-B15 | Catalog search returns matching approved services | OPEN | — |
| R-B16 | Catalog filters and sorting preserve variant identity | OPEN | — |
| R-B17 | Product detail displays accurate variant and price | OPEN | — |
| R-B18 | Product image references valid assets | OPEN | — |
| R-B19 | Owner can activate/deactivate approved products | OPEN | — |
| R-B20 | Owner can edit approved prices without changing history | OPEN | — |
| R-B21 | Owner can record approved cost and margin inputs | OPEN | — |
| R-B22 | Configured stock/quotas are enforced | OPEN | — |
| R-B23 | Unavailable products are blocked from checkout | VERIFIED | `catalog.js`, `tests/catalog-navigation.test.mjs`, `tests/checkout-integrity.test.mjs` — source #32 disabled/missing SKU blocks checkout; #97 atomic rollback on quota/disabled catalog. See batch 01. |
| R-B24 | Discord catalog links resolve correctly | OPEN | — |

## R-C — Cart, checkout, invoice and payment (33)

Candidate evidence locations (inspect before assigning individual status): v4/direct-checkout.mjs; v4/shared-cart.mjs; v4/checkout-fee-invoice.mjs; tests/checkout-integrity.test.mjs; tests/direct-checkout.test.mjs; tests/checkout-recovery.test.mjs.

| ID | Acceptance criterion | Status | Exact evidence |
|---|---|---|---|
| R-C01 | Add approved variant to cart | VERIFIED | `app.js`, `tests/browser.mjs` — exact variant selected and added, cart retains exact SKU and quantity (heist/rank and OptiWindows scenarios). See batch 02. |
| R-C02 | Direct Buy Now creates correct checkout intent | OPEN | — |
| R-C03 | Quantity change enforces valid bounds | VERIFIED | `catalog.js`, `tests/storefront-checkout.test.mjs`, `tests/v4.test.mjs` — source #64, #253, #273 reject fractional, zero, excessive and manipulated quantities; browser changes quantity and checks subtotal. See batch 02. |
| R-C04 | Remove item recalculates cart total | OPEN | — |
| R-C05 | Authenticated cart syncs server-side | VERIFIED | `v4/customer.mjs`, `v4/shared-cart.mjs`, `tests/shared-cart-route.test.mjs`, `tests/shared-cart.test.mjs` — source #245–248 exact origin/flag route, scoped read/write and revision conflicts; source #102–106 client synchronization logic. Isolated server acceptance; live device UAT remains separate. See batch 02. |
| R-C06 | Cart is shared across devices | PARTIAL | Server revision/isolation and client reuse tests passed; new simultaneous edit regression submitted; full two-browser authenticated E2E/live acceptance not yet demonstrated. See batch 02. |
| R-C07 | Checkout uses authoritative catalog price | VERIFIED | `v4/customer.mjs`, `tests/checkout-integrity.test.mjs` — source #96 price override evaluated inside batch; #273 server calculates exact price, not client amount. See batch 02. |
| R-C08 | Checkout validates exact variant | VERIFIED | `v4/customer.mjs`, `tests/catalog-variants.test.mjs`, `tests/storefront-checkout.test.mjs` — source #45–46 stable distinct variant SKUs and parent deactivation, #252–253 exact IDs and reject untrusted data; browser variant estimates. See batch 02. |
| R-C09 | Checkout checks quota and availability atomically | VERIFIED | `v4/customer.mjs`, `tests/checkout-integrity.test.mjs` — source #97 quota and disabled catalogue rollback all order/group/item/audit/outbox rows; repeated request is not charged a new quota. See batch 02. |
| R-C10 | Checkout stores immutable price snapshot | VERIFIED | `v4/customer.mjs`, `v4/direct-checkout.mjs`, `tests/checkout-integrity.test.mjs`, `tests/direct-checkout.test.mjs` — source #96 original estimate preserved across price change and replay; #128 database rejects invoice amount mutation. See batch 02. |
| R-C11 | Idempotency key prevents duplicate invoice | VERIFIED | `v4/direct-checkout.mjs`, `tests/checkout-integrity.test.mjs` — source #95 simultaneous cart/single retry yields one order and one outbox; isolated portal D1 replay passed. See batch 01. |
| R-C12 | Reload preserves checkout intent | VERIFIED | `v4/portal.mjs`, `tests/checkout-recovery.test.mjs`, `tests/portal-backend-e2e.mjs` — source #99–101 and browser lost-response recovery preserves original key/payload after reload and locks changes. See batch 02. |
| R-C13 | Lost response recovers existing order | VERIFIED | `tests/checkout-recovery.test.mjs`, `tests/portal-backend-e2e.mjs` — source #99–101 uncertain key and matching receipt; lost-response recovery with persisted original key and isolated D1 replay passed. See batch 01. |
| R-C14 | Concurrent checkout cannot oversell configured inventory | OPEN | — |
| R-C15 | Unavailable line prevents payment | OPEN | — |
| R-C16 | One invoice records the configured Rp500 fee separately | VERIFIED | `v4/direct-checkout.mjs`, `tests/direct-checkout.test.mjs` — source #128 cart group exactly one persisted Rp500 charge, anchor immutable, separate service principal and fee ledger. See batch 02. |
| R-C17 | Summary shows subtotal fee and payable total | OPEN | — |
| R-C18 | Unique invoice number is generated | OPEN | — |
| R-C19 | QRIS uses official Owner-configured static payment asset | OPEN | — |
| R-C20 | Receipt upload validates format and size | OPEN | — |
| R-C21 | Receipt storage is private | OPEN | — |
| R-C22 | Customer sees payment pending after upload | VERIFIED | `tests/direct-checkout.test.mjs`, `tests/portal-backend-e2e.mjs` — source #128 screenshot claim remains quoted, zero verified receipts until Owner action; browser payment proof flow passed. See batch 02. |
| R-C23 | Only Owner can verify payment | VERIFIED | `tests/direct-checkout.test.mjs`, `tests/direct-payment-correction-candidate.test.mjs` — source #128–129 customer/management/worker and revoked owner denied; authorized Owner verifies after proof. See batch 02. |
| R-C24 | Only Owner can reject payment | OPEN | — |
| R-C25 | Duplicate verification cannot credit funds twice | VERIFIED | `tests/direct-payment-correction-candidate.test.mjs` — source #129 duplicate transfer reference rejected, stale claim verification rejected, replacement claim preserved; totals checked against actual verified receipts. See batch 02. |
| R-C26 | Partial payment records amount actually received | VERIFIED | `tests/direct-payment-correction-candidate.test.mjs` — source #129 schema28 actual 149500 recorded on 150500 invoice; no dispatch before full payment. Isolated schema28, not current production. See batch 02. |
| R-C27 | Short payment keeps unpaid balance | VERIFIED | `tests/direct-payment-correction-candidate.test.mjs` — source #129 outstanding 1000 claim after 149500 receipt, unpaid remains quoted and assignment blocked until full payment. Isolated schema28. See batch 02. |
| R-C28 | Excess payment records amount due for Owner decision | VERIFIED | `tests/direct-payment-correction-candidate.test.mjs` — source #129 actual 150700 on 150500 invoice, rejects refund 201, accepts confirmed 200 and tracks excess_returned. Isolated schema28. See batch 02. |
| R-C29 | Invoice print/export uses authorized snapshot | OPEN | — |
| R-C30 | Payment history lists authorized events | OPEN | — |
| R-C31 | Payment verification triggers authorized Discord notification | OPEN | — |
| R-C32 | Payment/order state stays consistent across web and bot | OPEN | — |
| R-C33 | Mobile checkout avoids unnecessary worker selection or forms | OPEN | — |

## R-D — Five dashboards and UX (35)

Candidate evidence locations (inspect before assigning individual status): v4/portal.html; v4/portal.mjs; v4/portal-ui.mjs; v4/portal.css; tests/browser.mjs; tests/portal-backend-e2e.mjs.

| ID | Acceptance criterion | Status | Exact evidence |
|---|---|---|---|
| R-D01 | Owner overview uses real counts | OPEN | — |
| R-D02 | Owner order management uses authorized data | OPEN | — |
| R-D03 | Owner team management supports approved grants | OPEN | — |
| R-D04 | Owner catalog controls use authoritative API | OPEN | — |
| R-D05 | Owner audit view is searchable | OPEN | — |
| R-D06 | Owner business settings use approved values | OPEN | — |
| R-D07 | Management order monitoring excludes privileged mutations | OPEN | — |
| R-D08 | Management worker attendance monitoring reflects canonical state | OPEN | — |
| R-D09 | Management support escalation persists | OPEN | — |
| R-D10 | Management operational report excludes unauthorized finance | OPEN | — |
| R-D11 | Worker dashboard shows assigned orders only | OPEN | — |
| R-D12 | Worker attendance shows canonical state | OPEN | — |
| R-D13 | Worker sees relevant earnings and payout history | OPEN | — |
| R-D14 | Worker can request approved payout | OPEN | — |
| R-D15 | Worker reports work obstacles | OPEN | — |
| R-D16 | Seller profile and approval status display correctly | OPEN | — |
| R-D17 | Seller sees own orders only | OPEN | — |
| R-D18 | Seller sales statistics reflect actual transactions | OPEN | — |
| R-D19 | Seller commission follows configured policy | OPEN | — |
| R-D20 | Seller payout view follows permissions | OPEN | — |
| R-D21 | Customer profile and sessions display correctly | OPEN | — |
| R-D22 | Customer active orders and history are isolated | VERIFIED | `tests/portal-backend-e2e.mjs`, `v4/customer.mjs` — independent customer isolation for order list, dashboard, detail, finance, ticket, timeline, collaboration, cancellation and CSV. See batch 01. |
| R-D23 | Customer invoice and receipt status reflect server state | OPEN | — |
| R-D24 | Customer tracking and ticket link reflect order state | OPEN | — |
| R-D25 | Customer cancellation follows state and policy | OPEN | — |
| R-D26 | Customer refund history is scoped | OPEN | — |
| R-D27 | Customer notifications and support are scoped | OPEN | — |
| R-D28 | Dashboard navigation exposes only authorized views | VERIFIED | `v4/portal.mjs`, `tests/browser.mjs` — all five role menu acceptance tests passed; each exposed view matched exact expected list and active panel. See batch 01. |
| R-D29 | Search filter and pagination operate correctly | OPEN | — |
| R-D30 | Mobile navigation remains reachable on short screens | VERIFIED | `app.js`, `premium.css`, `tests/browser.mjs` — both localhost and intercepted Worker origins, five short-screen sizes each; account CTA reachable, overflow assertions and mobile dock collision checks passed. See batch 01. |
| R-D31 | Tablet and desktop layouts have no horizontal overflow | OPEN | — |
| R-D32 | Loading skeleton reflects actual pending request | OPEN | — |
| R-D33 | Empty state and error retry remain actionable | OPEN | — |
| R-D34 | Toast and confirmation dialogs are accessible | OPEN | — |
| R-D35 | PWA installs and offline fallback excludes sensitive data | OPEN | — |

## R-E — Ticket and order lifecycle (48)

Candidate evidence locations (inspect before assigning individual status): v4/ticket-queue.mjs; v4/ticket-lifecycle.mjs; v4/owner-ticket-commands.mjs; tests/ticket-queue.test.mjs; tests/ticket-lifecycle.test.mjs; bot docs/ticket-flow.md.

| ID | Acceptance criterion | Status | Exact evidence |
|---|---|---|---|
| R-E01 | Website order writes durable ticket intent | OPEN | — |
| R-E02 | Outbox intent survives web restart | OPEN | — |
| R-E03 | Bot leases ticket job atomically | OPEN | — |
| R-E04 | Lease expiry recovers unfinished job | OPEN | — |
| R-E05 | Bot acknowledges only completed job | OPEN | — |
| R-E06 | Repeated delivery does not duplicate ticket | OPEN | — |
| R-E07 | At most one active ticket per customer | OPEN | — |
| R-E08 | Multiple orders share eligible customer ticket | OPEN | — |
| R-E09 | Each order has exactly one canonical embed | OPEN | — |
| R-E10 | Embed reflects order ID and product | OPEN | — |
| R-E11 | Embed reflects payment status | OPEN | — |
| R-E12 | Embed reflects work status | OPEN | — |
| R-E13 | Ticket channel created in approved category | OPEN | — |
| R-E14 | Category overflow selects authorized capacity | OPEN | — |
| R-E15 | Channel name uses approved convention | OPEN | — |
| R-E16 | Customer gets permitted channel access | OPEN | — |
| R-E17 | Assigned worker gets scoped channel access | OPEN | — |
| R-E18 | Unassigned worker cannot access private ticket | OPEN | — |
| R-E19 | Transferred worker loses obsolete access | OPEN | — |
| R-E20 | Management gets only approved support scope | OPEN | — |
| R-E21 | Owner payment button requires Owner role | OPEN | — |
| R-E22 | Owner completion button requires Owner role | OPEN | — |
| R-E23 | Payment button rejects stale or duplicate action | OPEN | — |
| R-E24 | Completion requires valid paid workflow state | OPEN | — |
| R-E25 | Worker cannot finalize order | OPEN | — |
| R-E26 | Owner close action is state-gated | OPEN | — |
| R-E27 | Owner reopen action is state-gated | OPEN | — |
| R-E28 | Owner delete action is state-gated | OPEN | — |
| R-E29 | Close persists canonical status | OPEN | — |
| R-E30 | Transcript is generated before deletion | OPEN | — |
| R-E31 | Transcript goes to approved private archive | OPEN | — |
| R-E32 | Archive preserves order and ticket references | OPEN | — |
| R-E33 | Deletion occurs only after successful required archive | OPEN | — |
| R-E34 | Failed transcript blocks destructive close path | OPEN | — |
| R-E35 | Reopen restores authorized permissions | OPEN | — |
| R-E36 | Ticket state appears correctly on web | OPEN | — |
| R-E37 | Ticket link appears only for authorized participant | OPEN | — |
| R-E38 | Nonmember checkout returns join instructions | OPEN | — |
| R-E39 | Join/rejoin reconciles pending ticket safely | OPEN | — |
| R-E40 | Existing legacy tickets are not claimed or deleted | OPEN | — |
| R-E41 | Discord rate limit is handled with bounded retry | OPEN | — |
| R-E42 | Missing Discord channel triggers controlled reconciliation | OPEN | — |
| R-E43 | Bot restart restores ticket work without duplication | OPEN | — |
| R-E44 | Cancelled unpaid order can be removed only with authorized audit | OPEN | — |
| R-E45 | Refund state is reflected without altering historic payment evidence | OPEN | — |
| R-E46 | Illegal order state transitions fail closed | OPEN | — |
| R-E47 | Order status timeline has actor and timestamps | OPEN | — |
| R-E48 | Cross-system order/ticket lifecycle remains consistent under concurrency | OPEN | — |

## R-F — Discord community and operations (25)

Candidate evidence locations (inspect before assigning individual status): bot docs/command-list.md; bot docs/role-flow.md; bot docs/session19-reliability.md; bot src/.

| ID | Acceptance criterion | Status | Exact evidence |
|---|---|---|---|
| R-F01 | Welcome message uses configured channel | OPEN | — |
| R-F02 | Member onboarding uses approved role mapping | OPEN | — |
| R-F03 | Role synchronization respects authoritative IDs | OPEN | — |
| R-F04 | Role removal removes stale authorization | OPEN | — |
| R-F05 | Testimonial posts use approved destination | OPEN | — |
| R-F06 | Testimonial mentions are constrained | OPEN | — |
| R-F07 | Announcements use configured audience | OPEN | — |
| R-F08 | Notification center scopes messages by role | OPEN | — |
| R-F09 | Slash commands register deterministically | OPEN | — |
| R-F10 | Slash commands check guild and actor permission | OPEN | — |
| R-F11 | Buttons validate interaction context | OPEN | — |
| R-F12 | Duplicate interaction handling is idempotent | OPEN | — |
| R-F13 | Embed content stays within Discord limits | OPEN | — |
| R-F14 | Channel naming preserves approved emoji convention | OPEN | — |
| R-F15 | Moderation commands enforce permissions | OPEN | — |
| R-F16 | Moderation actions emit audit event | OPEN | — |
| R-F17 | Private moderation log excludes secrets | OPEN | — |
| R-F18 | Giveaway state persists and recovers | OPEN | — |
| R-F19 | Giveaway permission and configuration validation | OPEN | — |
| R-F20 | Bot errors return safe actionable response | OPEN | — |
| R-F21 | Health reports readiness without credentials | OPEN | — |
| R-F22 | Rate limit retry is bounded | OPEN | — |
| R-F23 | Reconnect recovers approved subscriptions | OPEN | — |
| R-F24 | Restart does not mutate unrelated legacy channels | OPEN | — |
| R-F25 | Public Discord links route to official resources | OPEN | — |

## R-G — Music and voice reliability (24)

Candidate evidence locations (inspect before assigning individual status): bot docs/music-live-acceptance.md; bot docs/music-reliability-design.md; bot docs/release-gate.md; bot src/.

| ID | Acceptance criterion | Status | Exact evidence |
|---|---|---|---|
| R-G01 | Play accepts permitted audio source | OPEN | — |
| R-G02 | Search/resolve uses permitted source integration | OPEN | — |
| R-G03 | Unavailable media fails with clear error | OPEN | — |
| R-G04 | Queue maintains request order | OPEN | — |
| R-G05 | Queue shows current and upcoming tracks | OPEN | — |
| R-G06 | Pause changes player state | OPEN | — |
| R-G07 | Resume continues paused playback | OPEN | — |
| R-G08 | Skip advances to next playable entry | OPEN | — |
| R-G09 | Stop releases active queue resources | OPEN | — |
| R-G10 | Playback completion advances queue once | OPEN | — |
| R-G11 | Concurrent commands do not create duplicate players | OPEN | — |
| R-G12 | Guild voice state is isolated | OPEN | — |
| R-G13 | User command checks approved voice access | OPEN | — |
| R-G14 | Voice connect uses supported Discord transport | OPEN | — |
| R-G15 | Voice disconnect recovers or exits cleanly | OPEN | — |
| R-G16 | Network interruption has bounded reconnect | OPEN | — |
| R-G17 | FFmpeg decoder smoke runs on actual audio | OPEN | — |
| R-G18 | Opus native encoder and decoder smoke run | OPEN | — |
| R-G19 | Sample rate/format matches voice transport | OPEN | — |
| R-G20 | Playback timing avoids accelerated audio | OPEN | — |
| R-G21 | Audio buffering avoids stutter within agreed test conditions | OPEN | — |
| R-G22 | Resource use is bounded under queue load | OPEN | — |
| R-G23 | Restart behavior preserves defined queue policy | OPEN | — |
| R-G24 | Live test guild confirms play controls and listening quality | OPEN | — |

## R-H — Financial management and commissions (49)

Candidate evidence locations (inspect before assigning individual status): v4/cash-ledger.mjs; v4/business.mjs; v4/order-transition.mjs; v4/workspace.mjs; tests/commission-ledger-guards.test.mjs; tests/cash-ledger.test.mjs; tests/annual-report.test.mjs.

| ID | Acceptance criterion | Status | Exact evidence |
|---|---|---|---|
| R-H01 | Record gross verified receipts once | OPEN | — |
| R-H02 | Record operational expense with authorized actor | VERIFIED | `v4/workspace.mjs`, `tests/v4.test.mjs` — full schema four-role API test #297 denies worker expense write, accepts Owner and persists actor via SQL/audit batch. See batch 03. |
| R-H03 | Cash ledger lists incoming and outgoing entries | VERIFIED | `v4/cash-ledger.mjs`, `tests/cash-ledger.test.mjs` — source #18, #20 verifies incoming 5000, outgoing 30000, excludes noncash usage; 100-row preview does not truncate totals. See batch 03. |
| R-H04 | Opening balance requires Owner reconciliation | VERIFIED | `v4/cash-ledger.mjs`, `tests/cash-ledger.test.mjs` — source #18 rejects non-Owner, requires explicit confirmed opening, duplicate opening conflicts, DB immutability. See batch 03. |
| R-H05 | Gross turnover totals use verified records | OPEN | — |
| R-H06 | Net profit uses approved recognized costs | OPEN | — |
| R-H07 | Owner income reflects approved allocation | VERIFIED | `v4/migrations/0027_worker_handoffs.sql`, `tests/v4.test.mjs`, `tests/worker-handoff.test.mjs` — #297 Owner 6000 on 15000 principal, #311 transfer owner 60500 on 100500 including fee. See batch 03. |
| R-H08 | Worker earnings reflect approved allocation | VERIFIED | `v4/workspace.mjs`, `tests/v4.test.mjs`, `tests/worker-handoff.test.mjs` — #297 personal settlement 9000 and hides Owner share; #311 recipient worker 40000, retained fee not allocated to worker. See batch 03. |
| R-H09 | Seller income reflects approved policy | OPEN | — |
| R-H10 | Product unit cost has controlled edit access | OPEN | — |
| R-H11 | Margin uses recorded approved cost | OPEN | — |
| R-H12 | Normal worker allocation is 60 percent | VERIFIED | `v4/migrations/0027_worker_handoffs.sql`, `tests/v4.test.mjs` — #295 14999 gross -> 8999 worker (integer floor), full schema #297 15000 -> 9000. See batch 03. |
| R-H13 | Normal Owner allocation is 40 percent | VERIFIED | `v4/migrations/0027_worker_handoffs.sql`, `tests/v4.test.mjs` — #295 14999 -> 6000 Owner residual, full schema #297 15000 -> 6000. See batch 03. |
| R-H14 | Fadly to Rizki transfer allocates 40 percent to recipient | VERIFIED | `v4/worker-handoff.mjs`, `tests/worker-handoff.test.mjs` — #311 Fadly-to-Rizki fixture actual API handoff and full migration settlement recipient 40000 on 100000 principal. See batch 03. |
| R-H15 | Fadly to Rizki transfer allocates 60 percent to Owner | VERIFIED | `v4/worker-handoff.mjs`, `tests/worker-handoff.test.mjs` — #311 Fadly-to-Rizki actual DB Owner receives 60500 on 100500 gross, including separate 500 fee. See batch 03. |
| R-H16 | Rizki to Fadly transfer allocates 40 percent to recipient | VERIFIED | `v4/worker-handoff.mjs`, `tests/worker-handoff.test.mjs` — #311 reverse Rizki-to-Fadly API handoff then completed DB settlement recipient 40000 on 100000. See batch 03. |
| R-H17 | Rizki to Fadly transfer allocates 60 percent to Owner | VERIFIED | `v4/worker-handoff.mjs`, `tests/worker-handoff.test.mjs` — #311 reverse transfer actual DB Owner 60000 on 100000. See batch 03. |
| R-H18 | Other transfer cases require approved policy rather than guessed splits | BLOCKED | Current handoff engine applies 40% to other joki pairs too (full schema #311). Verify whether Owner approval explicitly covers all pairs; do not invent or change policy or historical settlements. See batch 03. |
| R-H19 | Non-joki fee is capped at approved Rp10000 | VERIFIED | `v4/migrations/0027_worker_handoffs.sql`, `tests/direct-checkout.test.mjs` — full-schema direct checkout #135/136 (named direct checkout test) asserts non-joki settlement 10000 worker on 150500 invoice; SQL MIN(10000,base_amount). See batch 03. |
| R-H20 | Join Seller fee uses explicit Owner setting | OPEN | — |
| R-H21 | Rp500 invoice fee is recorded separately | VERIFIED | `v4/direct-checkout.mjs`, `tests/direct-checkout.test.mjs` — named direct checkout test checks one Rp500 charge per group and actual separate ledger fee_received=500, base=150000, fee_refunded=0. See batch 03. |
| R-H22 | Commission basis requires verified policy | OPEN | — |
| R-H23 | Commission rounding preserves total | VERIFIED | `v4/migrations/0003_operations.sql`, `v4/migrations/0027_worker_handoffs.sql`, `tests/v4.test.mjs` — #295 14999=8999+6000, #297 current schema normal share balances; #311 transfer 100500=40000+60500. See batch 03. |
| R-H24 | Commission snapshot is immutable after settlement | OPEN | — |
| R-H25 | Duplicate commission is blocked | VERIFIED | `tests/v4.test.mjs`, `tests/commission-ledger-guards.test.mjs` — #295 repeated completed transition leaves exactly one settlement; #114 duplicate settlement primary key rejected. No claim of candidate immutability activation. See batch 03. |
| R-H26 | Transfer records reason and assignment history | OPEN | — |
| R-H27 | Transfer notifies affected authorized actors | OPEN | — |
| R-H28 | Transfer updates Discord access consistently | OPEN | — |
| R-H29 | Payout request can be submitted within available balance | VERIFIED | `v4/workspace.mjs`, `tests/v4.test.mjs` — #297 rejects request 9001 against earnings 9000; accepts 8000; rejects additional 1001 while pending; paid leaves available 1000. See batch 03. |
| R-H30 | Owner approves or rejects payout | OPEN | — |
| R-H31 | Duplicate payout is blocked | VERIFIED | `v4/workspace.mjs`, `tests/v4.test.mjs` — #297 rejects repeated approval, payment before approval, repeated paid transition and keeps available balance 1000. See batch 03. |
| R-H32 | Payout history is scoped and auditable | PARTIAL | Scoped payout history and balances now use one statement; local SQLite module 6/6 passed. Exact-head integration and complete audit-history evidence pending. See batch 03. |
| R-H33 | Refund requires Owner decision and recorded amount | VERIFIED | `tests/v4.test.mjs`, `tests/direct-payment-correction-candidate.test.mjs` — full schema role test denies management refund, Owner writes 20000 refund; direct correction accepts explicit confirmed overpayment refund. See batch 03. |
| R-H34 | Partial refund preserves original receipt | OPEN | — |
| R-H35 | Full refund cannot exceed eligible verified amount | VERIFIED | `tests/v4.test.mjs` — #297 repeated refund denied, completed refund beyond remaining balance rejected; original verified receipt amount and cancellation/refund totals asserted. See batch 03. |
| R-H36 | Installment records actual partial payments | OPEN | — |
| R-H37 | Underpayment remains due until settled | OPEN | — |
| R-H38 | Overpayment is recorded for Owner resolution | OPEN | — |
| R-H39 | Investor capital contribution is recorded | OPEN | — |
| R-H40 | Investor return-of-capital balance is tracked | OPEN | — |
| R-H41 | Approved investor distribution uses 70/25/5 only on verified basis | OPEN | — |
| R-H42 | Return-of-capital stops when approved principal is repaid | OPEN | — |
| R-H43 | Historic finance is preserved across Fresh Start | OPEN | — |
| R-H44 | Reconciliation detects duplicate/missing references | VERIFIED | `v4/cash-ledger.mjs`, `tests/cash-ledger.test.mjs` — #19 duplicate historical references block close; #20 reports missing reference and normalized duplicate references without truncating totals. Missing-reference count applies after opening. See batch 03. |
| R-H45 | Daily financial report uses ledger data | VERIFIED | `v4/workspace.mjs`, `tests/annual-report.test.mjs` — #3 daily WIB report reads actual persisted expense 2000, #4 invalid dates rejected. See batch 03. |
| R-H46 | Monthly financial report uses ledger data | VERIFIED | `v4/workspace.mjs`, `tests/annual-report.test.mjs` — #2 WIB month boundaries, #3 real schema monthly actual expenses and cash dates. See batch 03. |
| R-H47 | Annual financial report uses ledger data | VERIFIED | `v4/workspace.mjs`, `tests/annual-report.test.mjs` — #3 real schema annual counts/expenses, year boundary exclusion, Owner-only finance, no mutation. See batch 03. |
| R-H48 | CSV/XLSX/PDF export respects finance scope | OPEN | — |
| R-H49 | Finance audit trail preserves actor action and timestamp | OPEN | — |

## R-I — Security, authorization and privacy (30)

Candidate evidence locations (inspect before assigning individual status): v4/security/; v4/request-body.mjs; v4/api-response.mjs; tests/role-audit-security.test.mjs; tests/document-security.test.mjs; tests/maintenance-fence.test.mjs.

| ID | Acceptance criterion | Status | Exact evidence |
|---|---|---|---|
| R-I01 | OAuth state validated against session | OPEN | — |
| R-I02 | OAuth PKCE verified | OPEN | — |
| R-I03 | Session cookies use appropriate secure attributes | OPEN | — |
| R-I04 | Session expiry enforced server-side | OPEN | — |
| R-I05 | Revoked session cannot perform mutation | OPEN | — |
| R-I06 | Worker role revoked on verified Discord role removal | OPEN | — |
| R-I07 | Management role requires current approved grant | OPEN | — |
| R-I08 | Seller role requires current approved grant | OPEN | — |
| R-I09 | Customer data isolated by owner ID | OPEN | — |
| R-I10 | Worker data isolated by assignment | OPEN | — |
| R-I11 | Management finance fields restricted | OPEN | — |
| R-I12 | Seller unrelated customer data restricted | OPEN | — |
| R-I13 | Owner-only payment verification enforced in API | OPEN | — |
| R-I14 | Owner-only completion enforced in API | VERIFIED | `v4/order-transition.mjs`, `tests/order-transition-security.test.mjs` — source #177 atomic completion Owner only; five-role API/backend browser E2E passed. See batch 01. |
| R-I15 | Owner-only ticket destructive actions enforced | OPEN | — |
| R-I16 | Machine credentials cannot impersonate actor | OPEN | — |
| R-I17 | Actor credentials cannot bypass machine route checks | OPEN | — |
| R-I18 | Maintenance fences production mutations | OPEN | — |
| R-I19 | Input body enforces content type | VERIFIED | `v4/request-body.mjs`, `tests/request-body.test.mjs` — baseline source #205–207; hardened parser local Node 22 suite 15/15 including exact MIME and locked/consumed request cases. See batch 01. |
| R-I20 | Input body enforces bounded size | VERIFIED | `v4/request-body.mjs`, `tests/request-body.test.mjs` — baseline source #210–212; hardened parser local 15/15 includes 4096/4097 byte limits, split UTF-8 and multi-chunk overflow/cancel failure. See batch 01. |
| R-I21 | Invalid encoding and malformed JSON fail safely | VERIFIED | `v4/request-body.mjs`, `tests/request-body.test.mjs` — baseline source #208–209; hardened parser local 15/15 rejects malformed UTF-8/JSON and consumed/locked body without throwing. See batch 01. |
| R-I22 | SQL parameters prevent injection | OPEN | — |
| R-I23 | HTML rendering escapes user input | OPEN | — |
| R-I24 | CSP blocks unauthorized scripts | VERIFIED | `v4/worker.mjs`, `tests/document-security.test.mjs`, `tests/browser.mjs` — source #137–138; actual HTTP CSP browser verifies same-origin scripts work, inline scripts/handlers and frames blocked. See batch 01. |
| R-I25 | Receipt download enforces authorization | OPEN | — |
| R-I26 | Sensitive data excluded from public cache | OPEN | — |
| R-I27 | Public endpoint rate limit fails safely | VERIFIED | `v4/public-rate-limit.mjs`, `tests/public-rate-limit.test.mjs` — source #198–200 excessive requests denied before DB/upstream; missing binding/invalid address fail closed, private API unaffected. See batch 01. |
| R-I28 | Logs redact credentials and private data | OPEN | — |
| R-I29 | Dependencies pass configured security audit | OPEN | — |
| R-I30 | Audit logs preserve privileged action evidence | OPEN | — |

## R-J — Infrastructure, persistence and release (40)

Candidate evidence locations (inspect before assigning individual status): v4/MASTER-PLAN-CURRENT.md; v4/RELEASE-GATE.md; v4/FRESH-START-REHEARSAL.md; bot docs/storage-transaction-v2.md; bot docs/release-gate.md.

| ID | Acceptance criterion | Status | Exact evidence |
|---|---|---|---|
| R-J01 | Inventory current website main SHA | OPEN | — |
| R-J02 | Inventory current bot main SHA | OPEN | — |
| R-J03 | Cloudflare binding identifies intended D1 | OPEN | — |
| R-J04 | Production D1 cannot be selected for tests | OPEN | — |
| R-J05 | Fresh D1 target identity verified | OPEN | — |
| R-J06 | Fresh schema version matches exact migrations | OPEN | — |
| R-J07 | Migration inventory is checked | OPEN | — |
| R-J08 | Foreign keys enforce order references | OPEN | — |
| R-J09 | Indexes cover canonical lookup paths | OPEN | — |
| R-J10 | Constraints reject invalid business state | OPEN | — |
| R-J11 | D1 batch integrity prevents partial checkout | OPEN | — |
| R-J12 | Bot storage namespace is isolated | OPEN | — |
| R-J13 | Bot storage version is validated | OPEN | — |
| R-J14 | Bot coordinated readers/writers use compatible protocol | OPEN | — |
| R-J15 | Bot journal recovers interrupted ledger writes | OPEN | — |
| R-J16 | Bot backups respect pending journal fence | OPEN | — |
| R-J17 | Bot storage persists across restart | OPEN | — |
| R-J18 | Database backup is encrypted and access controlled | OPEN | — |
| R-J19 | Backup identifies exact source binding | OPEN | — |
| R-J20 | Isolated restore verifies actual backup | OPEN | — |
| R-J21 | Migration rehearsal validates rollback/restore route | OPEN | — |
| R-J22 | Legacy records are inventoried before cutover | OPEN | — |
| R-J23 | Open orders are reconciled or classified | OPEN | — |
| R-J24 | Payment claims are reconciled or classified | OPEN | — |
| R-J25 | Owner-approved opening balance is verified | OPEN | — |
| R-J26 | Fresh bot namespace contains no unintended transactions | OPEN | — |
| R-J27 | Fresh target D1 contains no unintended transactions | OPEN | — |
| R-J28 | Cloudflare staging uses isolated resources | OPEN | — |
| R-J29 | Staging Discord credentials and guild are separate | OPEN | — |
| R-J30 | CI uses supported pinned runtime | OPEN | — |
| R-J31 | Cloudflare deploy gate requires tests and migration evidence | OPEN | — |
| R-J32 | Railway release gate checks native audio and dependencies | OPEN | — |
| R-J33 | Railway release identifies deployed commit | OPEN | — |
| R-J34 | Cloudflare health identifies deployed commit | OPEN | — |
| R-J35 | Production drift detects SHA mismatch | OPEN | — |
| R-J36 | Production drift detects schema mismatch | OPEN | — |
| R-J37 | Maintenance remains ON until approval | OPEN | — |
| R-J38 | Fresh Start switch occurs only after gate and approval | OPEN | — |
| R-J39 | Release rollback plan preserves business records | OPEN | — |
| R-J40 | Post-deploy health and operational monitoring are verified | OPEN | — |

## R-K — Acceptance, testing and final verification (46)

Candidate evidence locations (inspect before assigning individual status): tests/; v4/FINAL-STABLE-EVIDENCE.md; v4/LAUNCH-READINESS.md; bot docs/music-live-acceptance.md; bot docs/release-gate.md.

| ID | Acceptance criterion | Status | Exact evidence |
|---|---|---|---|
| R-K01 | Exact-head website source suite passes | OPEN | — |
| R-K02 | Exact-head website build passes | OPEN | — |
| R-K03 | Exact-head generated links and assets validate | OPEN | — |
| R-K04 | Exact-head Chromium suite passes | OPEN | — |
| R-K05 | Exact-head local D1 suite passes | OPEN | — |
| R-K06 | Exact-head website security suite passes | OPEN | — |
| R-K07 | Exact-head bot syntax checks pass | OPEN | — |
| R-K08 | Exact-head bot full test suite passes | OPEN | — |
| R-K09 | Exact-head bot native audio gate passes | OPEN | — |
| R-K10 | Exact-head bot dependency gate passes | OPEN | — |
| R-K11 | Exact-head cross-repository finance and ticket UAT passes | OPEN | — |
| R-K12 | Browser tests use isolated production-origin fixtures | OPEN | — |
| R-K13 | Browser verifies anonymous checkout prerequisites | OPEN | — |
| R-K14 | Browser verifies nonmember OAuth journey in isolated environment | OPEN | — |
| R-K15 | Browser verifies actual checkout idempotency against isolated D1 | OPEN | — |
| R-K16 | Browser verifies five-role authorization | OPEN | — |
| R-K17 | Browser verifies responsive public pages | OPEN | — |
| R-K18 | Browser verifies responsive five-role dashboards | OPEN | — |
| R-K19 | Browser verifies mobile dock and toast collision | OPEN | — |
| R-K20 | Browser verifies no-JS fallback | OPEN | — |
| R-K21 | PWA installability is demonstrated | OPEN | — |
| R-K22 | PWA offline navigation exposes no transaction data | OPEN | — |
| R-K23 | Accessibility keyboard and focus controls verified | OPEN | — |
| R-K24 | Measured Core Web Vitals evidence recorded without fake claims | OPEN | — |
| R-K25 | Live Discord OAuth and role mapping verified | OPEN | — |
| R-K26 | Live authorized catalog and prices verified | OPEN | — |
| R-K27 | Live receipt/QRIS flow tested with approved nonproduction evidence | OPEN | — |
| R-K28 | Live auto-ticket and multi-order behavior verified | OPEN | — |
| R-K29 | Live attendance and assignment behavior verified | OPEN | — |
| R-K30 | Live transfer commission scenarios verified | OPEN | — |
| R-K31 | Live Owner payment/completion controls verified | OPEN | — |
| R-K32 | Live archive and ticket lifecycle verified | OPEN | — |
| R-K33 | Live music voice acceptance verified | OPEN | — |
| R-K34 | Concurrent order checkout acceptance verified | OPEN | — |
| R-K35 | Concurrent assignment acceptance verified | OPEN | — |
| R-K36 | Restart recovery acceptance verified | OPEN | — |
| R-K37 | Database restore evidence matches current source binding | OPEN | — |
| R-K38 | Fresh target configuration parity verified | OPEN | — |
| R-K39 | Financial old obligations reconciled with Owner | OPEN | — |
| R-K40 | Production bot deployment SHA matches approved head | OPEN | — |
| R-K41 | Production website deployment SHA matches approved head | OPEN | — |
| R-K42 | Production schema matches approved target | OPEN | — |
| R-K43 | Production read-only health and catalog contract pass | OPEN | — |
| R-K44 | All reconstructed work items have evidence and unresolved gaps documented | OPEN | — |
| R-K45 | Original 373-item mapping recovered or explicit replacement approved | OPEN | — |
| R-K46 | Owner approves release only after all required gates pass | OPEN | — |

## Register validation

373 distinct work items; counts by group: A=19, B=24, C=33, D=35, E=48, F=25, G=24, H=49, I=30, J=40, K=46. This is a working scope, not proof of feature completion or a substitute for original-list reconciliation.

## Batch 01 — scoped acceptance, 2026-12-06 WIB

13 individual criteria accepted for isolated implementation/testing; 10 were already implemented and individually verified, 3 include the new parser hardening. Not 13 new implementations and not production certification. 360 items remain OPEN. Exact baseline website `e6aae524e6fc50476a3a42351a8749305ff5f723`: [source/build/Chromium job](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47567810107/job/145823466266) SUCCESS, source suite 300/300; separate security job FAILED (npm audit endpoint unavailable). Previous corrected browser [deploy run](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47567582421) passed staging/security/browser but blocked financial migration backup evidence. Local hardened parser: Node 22.16.0, 15/15, source blob `c486f0c491d9f50c17b8f51aea05fde1a75c215f`, test blob `2b12df33bdd685fede13bff5ebe05a2c70064ae8`. Entire new-head CI and live production release are pending; revalidate affected items if implementation changes. No data/config/maintenance changes, no release gate waiver.

## Batch 02 — checkout, invoice and payment, 2026-12-06 WIB

15 additional scoped criteria individually verified from exact main `af1bc0ec2a517c61d2c31b5c547b89f13bea2bfc` [build/source/Chromium](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47568260593/job/145824909248) and [security](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47568260593/job/145824909133), both SUCCESS; 304/304 source tests and Pages deployment passed. Batch 01 parser is now fully CI-confirmed. Counts: 28 VERIFIED, 1 PARTIAL, 344 OPEN. These are implementation/isolated acceptance statuses, not production certification. Schema28 payment corrections are isolated; Cloudflare cutover still blocked by exact-binding financial backup evidence.

New changes: fail closed when a persisted checkout replay has wrong SKU, quantity, duplicate or blank order ID, rather than only testing row count. Node 22.16.0 local helper tests 6/6 PASS; exact source blob `d97d1d0386df843891f6953f7adca240e3aa33a9`, test blob `69cf8f055ad6d5f4704669af67d4a982f5710f83`. Added API integration regression for a same-length mismatched checkout projection and a concurrent two-device cart revision conflict regression; full integrated CI on the new SHA pending. No business terms, fees, schema, environment, or maintenance changed. No deployment bypass.

## Batch 03 — finance and payout, 2026-12-06 WIB

23 additional isolated criteria accepted using exact baseline `6b3082fbe37da9c68f1320f87127d9d63f94556c` [source/build/Chromium SUCCESS](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47568717516/job/145826349130), [security SUCCESS](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47568717516/job/145826349389), 312/312 source tests. Counts: 51 VERIFIED, 2 PARTIAL, 1 BLOCKED, 319 OPEN. These are evidence reviews of existing implementation, not new feature implementations or production certification. H18 policy scope requires Owner confirmation; existing broader handoff behavior not modified. Schema28 acceptance remains isolated.

New implementation: payout history and balance now read from one SQLite statement rather than three sequential reads; preserves authorization, response shape, cursor and 50-item pagination, includes approved pending reservations, excludes rejected payouts, does not conceal negative historical balances or private references. Node 22.16.0 local isolated SQLite module suite 6/6 PASS. Tested source blob `99620baf1a3162e9570e655aabaf637d0355c492`, test blob `0bf1c77efca75944b24e9266ce5448dc0637631b`. Integration with workspace awaits exact new-head CI. No schema, financial data, business terms, production settings or maintenance changed. Previous Cloudflare gate remains blocked by binding-matched financial backup evidence.
