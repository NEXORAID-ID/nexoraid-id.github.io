# NEXORAID / HYPEBOTX — 373-feature acceptance checklist (reconstructed)

Owner-approved reconstruction after original item-level text could not be recovered. Category counts match the surviving A–K totals. This is a new acceptance baseline, not the recovered original wording. Do not infer that a listed requirement is implemented. Each item remains UNVERIFIED until exact source, named regression or appropriate live evidence, and acceptance result are attached. Some release items require Owner action or actual production acceptance. No invented business prices or terms. Do not deploy or activate Fresh Start merely because this checklist exists.

Status vocabulary: U = unchecked individual requirement; C = code confirmed, test pending; T = related isolated regression evidence observed (not necessarily complete item acceptance); L = live acceptance passed where required; B = blocker. Current first-pass traceability: 338 T, 35 B, 0 C, 0 U; zero production accepted. T indicates relevant isolated coverage, not exhaustive acceptance of the whole requirement. Recheck rollout flags and exact source before promotion. Existing 860/860 checks and A01–A85 audit remain separate evidence, not a feature count. IDs are newly assigned. For each item, record exact source path/commit, test name/run and remaining gap before changing status. Group pointers below are navigation only, not per-item proof.

## A — Absensi dan distribusi (19)

Source navigation: web: v4/worker-dispatch.mjs, v4/worker-handoff.mjs, v4/workspace.mjs; bot: workerPresence, attendancePanelSetup, workerAssignmentNotice.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| A01 | Absensi ON dashboard | T | `tests/d1-checkout-runtime.mjs`; integrated web a4667d7 / local D1 CI 47609023418 (115/115): dashboard ON returns 200, bot actor API reads canonical ON. Isolated, no live Discord. |
| A02 | Absensi OFF dashboard | T | `tests/d1-checkout-runtime.mjs`; integrated web a4667d7 / local D1 CI 47609023418: dashboard OFF returns 200, actor API reads OFF, existing assigned order remains assigned. |
| A03 | Panel absensi Discord | T | Bot aa5d86d / CI 47609881745; src/tests/attendancePanelSetup.test.js #37 canonical startup and Owner setup share one private pinned attendance panel; #38 unsafe existing attendance channel unchanged. Live panel UAT pending. |
| A04 | Tombol ON Discord | T | tests/d1-checkout-runtime.mjs; isolated D1 CI 47566237892 / 100 checks: worker confirms ON through authenticated bot actor API (Discord panel interaction not live). |
| A05 | Tombol OFF Discord | T | tests/d1-checkout-runtime.mjs; isolated D1 CI 47566237892 / 100 checks: worker confirms OFF through authenticated bot actor API (Discord panel interaction not live). |
| A06 | Sinkronisasi status web–Discord | T | `tests/d1-checkout-runtime.mjs`; integrated web a4667d7 / local D1 CI 47609023418: two authenticated web/bot actor routes share canonical presence and capacity; Discord transport not exercised. |
| A07 | Validasi role penjoki | T | `v4/membership.mjs`; 35589c8 / CI 47548010770: membership failure and wrong role fail closed without granting worker. Isolated scope only. |
| A08 | Pengecualian akun suspended | T | `v4/worker-dispatch.mjs`; 35589c8 / CI 47548010770: assignable workers are staff-scoped and exclude suspended, management and self. Isolated scope only. |
| A09 | Deteksi available | T | tests/d1-checkout-runtime.mjs; isolated D1 CI 47566237892 / 100 checks: worker default OFF, ON required for dispatch and canonical ON. |
| A10 | Deteksi busy per tiket | T | `tests/d1-checkout-runtime.mjs`; integrated web a4667d7 / local D1 CI 47609023418: dashboard reports one distinct active assigned ticket. Related isolated evidence, full capacity behavior remains to be accepted. |
| A11 | Kapasitas per penjoki | T | `tests/d1-checkout-runtime.mjs`; integrated web a4667d7 / local D1 CI 47609023418: buyer denied capacity mutation, Owner sets 2, web and bot actor both read 2. |
| A12 | Random assignment eligible | T | `v4/worker-dispatch.mjs`; 35589c8 / CI 47548010770: direct checkout creates immutable invoice, screenshot claim and owner-only verification before random idle-worker assignment. Isolated scope only. |
| A13 | Load balancing | T | Web 5a1b63e / CI 47609862778; tests/worker-dispatch.test.mjs #341 randomized eligible verified worker and atomic availability, #345 rotating verification reaches lower-ranked worker despite stale ON rows. Related distribution coverage; long-run fairness pending. |
| A14 | Antrean order lunas | T | v4/operations.mjs; website CI 47552637881 (330/330): counts active claims, paid queue and overdue only, not historical orders. Isolated scope. |
| A15 | Dispatch ketika kembali ON | T | `v4/worker-dispatch.mjs`; 35589c8 / CI 47548010770: OFF leaves backlog, new ON worker receives next ticket without stealing assigned work. Isolated scope only. |
| A16 | Atomic assignment dan pencegahan duplikat | T | `v4/worker-dispatch.mjs`; 35589c8 / CI 47548010770: SQLite dispatch skips twenty self-assignment-only orders and rejects conflicting ticket identity. Isolated scope only. |
| A17 | OFF tidak membatalkan assignment | T | `v4/worker-dispatch.mjs`; 35589c8 / CI 47548010770: OFF leaves backlog, new ON worker receives next ticket without stealing assigned work. Isolated scope only. |
| A18 | Recovery assignment restart | T | Web 5a1b63e / CI 47609862778; tests/worker-dispatch.test.mjs #346 split customer mapping after verification rejected, later dispatch recovers; tests/ticket-queue.test.mjs #311 lease expiry and retry. Related persisted recovery evidence; actual assignment restart UAT pending. |
| A19 | Riwayat distribusi dan audit | T | v4/worker-dispatch.mjs; website CI 47552637881 (330/330): dispatch bounds live membership checks across queued orders and rechecks presence time at write. Isolated scope. tests/d1-checkout-runtime.mjs; isolated D1 CI 47566237892 / 100 checks: one automatic invoice audit and concurrent dispatch exactly once. |

## B — Website, akun dan katalog (24)

Source navigation: web: v4/worker.mjs, v4/membership.mjs, v4/customer.mjs, v4/business.mjs, v4/catalog-inventory.mjs.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| B01 | Homepage marketplace | T | `tests/browser.mjs`; integrated web a4667d7 / CI 47609023385: home page search loaded and usable, OptiWindows search suggestion verified. |
| B02 | Navbar dan footer | T | `tests/browser.mjs`; integrated web a4667d7 / CI 47609023385: mobile and desktop navigation, account CTA, accessible toggle and short viewport; footer acceptance remains separate. |
| B03 | Login Discord OAuth PKCE | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: public OAuth entry requires the exact trusted redirect, PKCE and both scopes. Isolated scope only. |
| B04 | Login nonmember | T | `tests/portal-backend-e2e.mjs`; 35589c8 / CI 47548010770: Portal backend E2E passed: nonmember OAuth fixture, checkout before joining, persistent D1/outbox, replay, invite, synthetic join and machine lease/ACK. Isolated only. |
| B05 | Redirect beranda setelah login | T | tests/portal-backend-e2e.mjs; website CI 47552637881: each role OAuth callback returns to storefront /. Synthetic Discord/payment only. |
| B06 | Session persisten | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: refresh HTTP route extends a live verified session and updates secure cookie. Isolated scope only. |
| B07 | Logout aman | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: logout is idempotent during maintenance, even with an expired token. Isolated scope only. |
| B08 | Profil pengguna | T | Web dbd9c3b / CI 47609500922: #296 account header uses bounded server identity and known role; #260 seller profile and own invoices. Related scope; full profile acceptance pending. Exact inspected test location(s): tests/storefront-session.test.mjs. |
| B09 | Role mapping canonical | T | `v4/membership.mjs`; 35589c8 / CI 47548010770: stage 05 every verified staff role requires its exact Discord role without elevating an ungranted customer. Isolated scope only. |
| B10 | Registrasi dan approval Seller | T | `v4/seller-overview.mjs; v4/worker.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): seller approval binds latest completed paid enrollment, denies refund/suspended/management and revokes only target sessions. Related isolated evidence only; live/full item acceptance remains pending. |
| B11 | Katalog GTA Legacy | T | Web 5a1b63e / CI 47609862778; tests/catalog-variants.test.mjs #61 all 22 legacy heist login/mabar options map exact SKU and price; #28 parent deactivation. Complete official catalog acceptance separate. |
| B12 | Katalog GTA Enhanced | T | Web efb7a91 / CI 47610886456: tests/catalog-variants.test.mjs #62, published cross-edition NEXO SPARK catalog retains identical server price and platform details, exact unit price and quantity pricing; full approved Enhanced inventory review remains pending. |
| B13 | Katalog layanan nonjoki | T | catalog.js; website CI 47552637881 (330/330): new digital catalog preserves fixed variant pricing and blocks unverified products. Isolated scope. |
| B14 | Kategori produk | T | Web dbd9c3b / CI 47609500922: #40 all canonical SKUs have a valid navigation subcategory and variants inherit family; #63 account category exposes four request types and platforms; Chromium category navigation. Exact inspected test location(s): tests/catalog-navigation.test.mjs. |
| B15 | Subkategori produk | T | `src/integrations/liveCatalog.js`; efd2fb2 / CI 47552434297: subcategory search and multi-term query preserve canonical direct catalog URL. Related isolated evidence only; live/full item acceptance remains pending. |
| B16 | Varian SKU | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: reject malformed cart identities and duplicate SKUs. Isolated scope only. |
| B17 | Pencarian katalog | T | `catalog.js`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): search matches detail content, multi-word queries, and category together. Related isolated evidence only; live/full item acceptance remains pending. |
| B18 | Filter dan sorting | T | `catalog.js`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): pagination clamps malformed and out-of-range pages without dropping records. Related isolated evidence only; live/full item acceptance remains pending. |
| B19 | Detail produk | T | `catalog.js`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): catalog records have unique stable routes and complete order information. Related isolated evidence only; live/full item acceptance remains pending. |
| B20 | Pengelolaan gambar produk | T | v4/catalog-product-images.mjs, portal-catalog-images.mjs and candidate SQL; real local D1 CI 47566237892: 15 image checks (concurrent CAS, byte integrity, revision, privacy, maintenance); website 47566429950: flag-on Owner browser upload, preview, replace, remove and mobile layout. Actual approved rollout and production backup remain pending. |
| B21 | Pengelolaan produk dan status aktif | T | `live-catalog.js`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): Live catalogue merges authoritative prices, excludes disabled items and removes stale monetary details. Related isolated evidence only; live/full item acceptance remains pending. |
| B22 | Harga jual dan promo | T | `v4/business.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): public promo listing requires fresh scheduled valid active policies. Related isolated evidence only; live/full item acceptance remains pending. |
| B23 | Stok dan kuota produk | T | `v4/catalog-inventory.mjs`; 35589c8 / CI 47548010770: finite catalog stock candidate reserves, prevents oversell, consumes on completion and releases on cancellation. Isolated scope only. |
| B24 | Link katalog Discord | T | `src/commands/nexoraid/catalog.js`; efd2fb2 / CI 47552434297: subcategory search and multi-term query preserve canonical direct catalog URL. Related isolated evidence only; live/full item acceptance remains pending. |

## C — Checkout, pembayaran dan order (33)

Source navigation: web: v4/customer.mjs, v4/shared-cart.mjs, v4/operations.mjs, v4/order-transition.mjs, v4/workspace.mjs.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| C01 | Add to cart | T | tests/portal-backend-e2e.mjs; website CI 47552637881: customer addCart and checkout using real isolated Worker. Synthetic Discord/payment only. |
| C02 | Buy Now | T | Web dbd9c3b / CI 47609500922: tests/browser.mjs verifies enabled Buy Now for exact login/mabar SKU and no unnecessary platform/request fields on OptiWindows detail. Actual direct checkout covered by #151; complete click-path acceptance pending. |
| C03 | Edit kuantitas | T | v4/portal-core.mjs; website CI 47552637881 (330/330): edited synchronized cart saves against same revision. Isolated scope. |
| C04 | Hapus item | T | `tests/browser.mjs`; integrated web a4667d7 / CI 47609023385: customer/seller enters basket from global search, removes item and exits checkout. Related isolated evidence. |
| C05 | Keranjang lintas perangkat | T | `v4/shared-cart.mjs`; 35589c8 / CI 47548010770: same cart from another device or reload reuses revision. Isolated scope only. |
| C06 | Revision keranjang server | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: shared cart checkout rejects a concurrent revision edit before creating any records. Isolated scope only. |
| C07 | Validasi SKU | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: historical retired SKU can replay but cannot create a new checkout. Isolated scope only. |
| C08 | Validasi kapasitas | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: quota and disabled catalog roll back entire group including audit and ticket outbox. Isolated scope only. |
| C09 | Snapshot harga atomik | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: price snapshot uses override at batch time and replay retains original price. Isolated scope only. |
| C10 | Konfirmasi harga berubah | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: price confirmation is evaluated atomically with order creation; replay ignores later prices. Isolated scope only. |
| C11 | Idempotency checkout | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: shared checkout remains idempotent after cart is cleared, cannot use another account revision. Isolated scope only. |
| C12 | Pencegahan order ganda | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: shared namespace: simultaneous cart/single retry creates one order and one outbox. Isolated scope only. |
| C13 | Recovery draft setelah reload | T | `v4/portal-core.mjs`; 35589c8 / CI 47548010770: stored checkout mode preserves shared revision and original displayed price across reload. Isolated scope only. |
| C14 | Recovery receipt tanpa membuat order | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: recovery-only returns matching committed receipt but can never create new orders. Isolated scope only. |
| C15 | Ringkasan pembayaran | T | Web dbd9c3b / CI 47609500922: tests/checkout-fee.test.mjs #105 one Rp500 fee for one or multiple paid order lines and quantity totals not multiplied; browser verifies cart total and displayed QRIS invoice amount. |
| C16 | Biaya layanan Rp500 per invoice | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: one selected invoice carries exactly one fee; service amounts remain separate. Isolated scope only. |
| C17 | Invoice otomatis | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: direct checkout creates immutable invoice, screenshot claim and owner-only verification before random idle-worker assignment. Isolated scope only. |
| C18 | Nomor invoice unik | T | Web 5a1b63e / CI 47609862778; tests/checkout-fee-invoice.test.mjs #96 one invoice fee anchor; tests/direct-checkout.test.mjs #151 immutable invoice and exactly-once issuance. Web 5a1b63e / D1 CI 47609862757: one invoice only; display-number format still to be checked. |
| C19 | QRIS static resmi | T | Owner supplied official static Shopee QRIS 2026-12-06; locally decoded EMV tag 01=11, merchant NEXORAID STORE, NMID ID1026637062856, currency 360, CRC16 5F17 verified; all 3249 modules match assets/nexoraid-qris.svg blob f9cedd5711afb041389f68a2a80fc35598a962ae exactly. Portal uses same asset; new asset integrity regression pending CI. No actual transfer; K32 remains B. Web f8634d8 / CI 47618555191: tests/qris-owner-asset.test.mjs #245 passed static asset match; actual payment UAT still blocked. |
| C20 | Upload bukti pembayaran | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Attachment acceptance passed: invalid PNG rejection, payment/work browser upload/download, byte integrity and five-role privacy. Synthetic Discord/payment only. |
| C21 | Penyimpanan bukti privat | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Attachment acceptance passed: invalid PNG rejection, payment/work browser upload/download, byte integrity and five-role privacy. Synthetic Discord/payment only. |
| C22 | Validasi nominal pembayaran | T | v4/operations.mjs; website CI 47552637881 (330/330): receipt cap protects installments and malformed refund history. Isolated scope. |
| C23 | Owner verifikasi pembayaran | T | `v4/operations.mjs`; 35589c8 / CI 47548010770: direct checkout creates immutable invoice, screenshot claim and owner-only verification before random idle-worker assignment. Isolated scope only. |
| C24 | Owner tolak bukti | T | web v4/workspace.mjs; bot src/services/webOwnerOrderControls.js, 7e5a723 / CI 47549979357: owner modal exact revision rejection. |
| C25 | Revisi bukti saat review | T | web v4/ticket-queue.mjs, e709acf / CI 47550027842: canonical revision rejection and resubmission; bot 7e5a723 / CI 47549979357: stale modal denied. |
| C26 | Cicilan dan pembayaran sebagian | T | `v4/operations.mjs`; 35589c8 / CI 47548010770: receipt cap protects installments and malformed refund history. Isolated scope only. |
| C27 | Kekurangan pembayaran wajib lunas | T | v4/operations.mjs; website CI 47552637881 (330/330): finance integration denies cancellation after a partial receipt arrives; fee trial actual installments. Isolated scope. |
| C28 | Kelebihan bayar dicatat | T | v4/workspace.mjs; website CI 47552637881 (330/330): fee trial: actual installments, principal-only 60/40, excess refund and full completed refund reconcile. Isolated scope. |
| C29 | Status order pending hingga terminal | T | Web dbd9c3b / CI 47609500922: tests/customer-order-flow.test.mjs #132 next action follows canonical status and prevents duplicate payment; #330 payment/evidence gates and exact settlement; not full transition matrix. |
| C30 | Riwayat status | T | Web dbd9c3b / CI 47609500922: tests/timeline-finance-privacy.test.mjs #314 buyer/Owner-only refund amount and payment references; local D1 47609500910 timeline contains auto-assignment and auto-quote. |
| C31 | Pembatalan sesuai kebijakan | T | `v4/operations.mjs`; 35589c8 / CI 47548010770: finance integration denies cancellation after a partial receipt arrives. Isolated scope only. |
| C32 | Owner finalisasi penyelesaian | T | `v4/order-transition.mjs`; 35589c8 / CI 47548010770: stage 05 role and completion permission matrix. Isolated scope only. |
| C33 | Arsip order batal belum dibayar | T | Web efb7a91 / CI 47610886456: tests/v4.test.mjs #335, full-schema API archive regression: denies Management/customer, paid/refunded archive, extra body keys; accepts idempotent Owner archive, preserves row and one audit event, separates Owner archive list. |

## D — Dashboard dan UI/UX (35)

Source navigation: web: v4/portal.mjs, v4/portal-core.mjs, v4/portal-ui.mjs, v4/portal.css, v4/operations.mjs.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| D01 | Owner overview omzet | T | `v4/operations.mjs`; 35589c8 / CI 47548010770: owner attention and company gross are not exposed to other roles. Isolated scope only. |
| D02 | Owner laporan laba dengan cakupan biaya | T | `v4/financial-report.mjs`; 35589c8 / CI 47548010770: financial totals, contribution margins and daily cash use exactly one read snapshot. Isolated scope only. |
| D03 | Owner pengelolaan pesanan | T | Web dbd9c3b / CI 47609500922: tests/owner-ticket-commands.test.mjs #208 owner dashboard command scoped and single claim without completion; five-role browser backend E2E verifies Owner manual verification and completion. |
| D04 | Owner produk dan harga | T | Web dbd9c3b / CI 47609500922: tests/catalog-inventory-api-candidate.test.mjs #37 audited Owner inventory CAS and stale cart rejection; #49 Owner-only image manager with revision protection; complete real catalog approval remains pending. |
| D05 | Owner pengelolaan pengguna | T | Web dbd9c3b / CI 47609500922: tests/role-audit-security.test.mjs #259 Owner-only role mutation revokes affected sessions and records before/after; #324 Owner-only team endpoints deny other roles. |
| D06 | Owner pengelolaan penjoki dan seller | T | `v4/seller-overview.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): seller approval binds latest completed paid enrollment, denies refund/suspended/management and revokes only target sessions. Related isolated evidence only; live/full item acceptance remains pending. |
| D07 | Owner pengaturan operasional | T | Web 5a1b63e / D1 CI 47609862757: tests/d1-checkout-runtime.mjs Owner changes capacity, unauthorized buyer denied, both actor interfaces read 2. Related operational controls, not every setting. |
| D08 | Management monitoring pesanan | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Five-role browser backend E2E: management quote and role-scoped order lifecycle. Synthetic Discord/payment only. |
| D09 | Management monitoring absensi | T | Web efb7a91 / CI 47610886456: tests/v4.test.mjs #335, Management report reads available=1, active=1 and finite attendance seconds, does not expose finance, denies Management presence mutation and customer report. |
| D10 | Management statistik pekerjaan | T | `v4/operations.mjs`; 35589c8 / CI 47548010770: dashboard activity separates worker jobs and private purchases and scopes buyer counters. Isolated scope only. |
| D11 | Management monitoring tiket | T | Web efb7a91 / CI 47610886456: tests/v4.test.mjs #335, Management reads queued ticket and receives no Owner lifecycle controls; related monitoring evidence, live ticket transport pending. |
| D12 | Management eskalasi masalah | T | `v4/workspace.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): staff escalation is idempotent, private, searchable and resolved only by Owner. Related isolated evidence only; live/full item acceptance remains pending. |
| D13 | Penjoki profil dan availability | T | Web 5a1b63e / D1 CI 47609862757: tests/d1-checkout-runtime.mjs dashboard reads canonical worker availability and active workload; Web 5a1b63e / CI 47609862778: browser five-role identity badge. Live staff profile pending. |
| D14 | Penjoki pekerjaan ditugaskan | T | `v4/operations.mjs`; 35589c8 / CI 47548010770: exclusive dispatch worker scope excludes unassigned customer orders. Isolated scope only. |
| D15 | Penjoki riwayat pekerjaan | T | Web 5a1b63e / CI 47609862778; tests/v4.test.mjs #332 personal settlement scoped and former assignee finance access survives role change; tests/portal-backend-e2e.mjs actual isolated worker order flow. Complete history view still pending. |
| D16 | Penjoki penghasilan dan payout | T | `v4/payout-overview.mjs`; 35589c8 / CI 47548010770: payout balance and paginated requests are one consistent, role-scoped read. Isolated scope only. |
| D17 | Penjoki pelaporan kendala | T | Web 5a1b63e / CI 47609862778; tests/portal-backend-e2e.mjs communication and support acceptance (shared/internal submissions, five-role privacy, persisted resolution). Related worker communication coverage; dedicated obstacle workflow still needs acceptance. |
| D18 | Seller profil dan status | T | `v4/seller-overview.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): seller sees only own invoices, verified totals and latest enrollment. Related isolated evidence only; live/full item acceptance remains pending. |
| D19 | Seller katalog layanan | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Seller authenticated shop navigation and checkout; not resale attribution. Synthetic Discord/payment only. |
| D20 | Seller riwayat transaksi | T | `v4/seller-overview.mjs`; 35589c8 / CI 47548010770: seller sees only own invoices, verified totals and latest enrollment. Isolated scope only. |
| D21 | Seller statistik penjualan | T | Web fe147ae / CI 47616461663: tests/direct-checkout.test.mjs scoped Seller ledger statistics assert completed paid order count, fee-exclusive sale amount, own-account access and refund exclusion on migrated synthetic DB. Candidate flags required; live production acceptance remains K39. Web f8634d8 / CI 47618555191: tests/direct-checkout.test.mjs integrated scoped Seller workflow passes; candidate only. |
| D22 | Seller komisi dan payout sesuai policy | B | Owner policy 5% default and optional dual role confirmed. Candidate grant, rate, attribution, review and earning/reservation workflow passed fe147ae CI 47616461663. New isolated transfer simulation pending CI; real accrual, fractional rounding, reversal, cash recording and policy/production acceptance remain open. Web f8634d8 / CI 47618555191: tests/direct-checkout.test.mjs covers synthetic transfer/refund and investor isolation; cross-repository CI 47618777197 passed. Actual ledger activation/rounding/reversal/policy remain open. |
| D23 | Customer profil | T | Web dbd9c3b / CI 47609500922: #296 account header bounded server identity and known role; tests/browser.mjs role badge and isolated customer backend E2E. Full profile field acceptance pending. |
| D24 | Customer order aktif dan riwayat | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Independent customer isolation: order list, dashboard, detail, finance, ticket, timeline, collaboration, cancellation and CSV. Synthetic Discord/payment only. |
| D25 | Customer tracking dan invoice | T | tests/portal-backend-e2e.mjs; website CI 47552637881: customer request and receipt, personal Discord ticket link after synthetic join. Synthetic Discord/payment only. |
| D26 | Customer upload bukti dan refund history | T | `v4/workspace.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): order timeline exposes refund amounts and payment references only to buyer and Owner. Related isolated evidence only; live/full item acceptance remains pending. |
| D27 | Customer bantuan dan link tiket | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Support and review acceptance passed: browser forms, role privacy, duplicate prevention and persisted resolution; personal ticket link verified. Synthetic Discord/payment only. |
| D28 | Global search sesuai role | T | `v4/portal-core.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): portal search normalizes accents and finds multiword catalog entries. Related isolated evidence only; live/full item acceptance remains pending. |
| D29 | Filter dan pagination | T | `tests/browser.mjs` and source test #68; integrated web a4667d7 / CI 47609023385: pagination clamps malformed/out-of-range pages without dropping records. Related isolated evidence. |
| D30 | Kalender jadwal operasional | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Calendar acceptance passed: actual plan create/update, WIB, five-role scope and search, forbidden edits. Synthetic Discord/payment only. |
| D31 | Loading empty error state | T | Web 5a1b63e / CI 47609862778; tests/browser.mjs waits for support loading skeleton and retry, verifies busy clears; #204 actual empty dashboard, #226 view loader recovers synchronous failure and coalesces requests. |
| D32 | Toast dan dialog konfirmasi | T | Web dbd9c3b / CI 47609500922: tests/portal-ui.test.mjs #227 toast deduplicates severity, caps visible items and expires without removing newer messages. Dialog acceptance still separate. |
| D33 | Responsive mobile tablet desktop | T | tests/browser.mjs; website CI 47552637881 (330/330): Chromium responsive role menu checks at 320, 390, 768, 1024 and 1440 px. Isolated scope. |
| D34 | Dark mode dan aksesibilitas | T | Web 5a1b63e / CI 47609862778; tests/browser.mjs verifies keyboard skip link, search arrow/Escape focus, aria-expanded and navigation relationships. Related accessibility coverage; dark theme and full audit pending. |
| D35 | PWA installable dan fallback offline | T | Web dbd9c3b / CI 47609500922: #220 service worker caches only static offline shell, never intercepts API; #221 rejects accidental login HTML and oversized response. Installability and full offline browser acceptance separate. Exact inspected test location(s): tests/portal-sw.test.mjs. |

## E — Discord ticket system (48)

Source navigation: web: v4/ticket-queue.mjs, v4/ticket-lifecycle.mjs, v4/ticket-closure-fence.mjs, v4/assignment-access-snapshot.mjs; bot: src/jobs/webTicketJob.js, src/services/ticketService.js, webTicketClosure, ticketLifecycleControls.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| E01 | Auto-ticket dari checkout | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Portal backend E2E passed: persistent D1/outbox, synthetic join and machine lease/ACK. Synthetic Discord/payment only. |
| E02 | Tiket setelah join terverifikasi | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Portal backend E2E passed: nonmember checkout before joining, invite, synthetic join and machine lease/ACK. Synthetic Discord/payment only. |
| E03 | Satu customer satu tiket aktif | T | Bot 9de0d12 / CI 47609522898: #209 one active ticket regardless of type and concurrent claims exclusive; #376 reopened local ticket prevents second active ticket and detects corrupt duplicates. Canonical live UAT pending. Exact inspected test location(s): src/tests/operations.test.js; src/tests/ticketReadiness.test.js. |
| E04 | Beberapa order satu tiket | T | Bot aa5d86d / cross-repo CI 47609881730; src/tests/cross-repo-finance-contract.mjs actual Worker and bot client shared-channel contract, lease/ACK and closure fence. Simulated Discord transport. |
| E05 | Satu embed per order | T | Bot aa5d86d / CI 47609881745; src/tests/webTicketRecovery.test.js #431 matches only unique bot-authored order marker, #438 rejects duplicates; related message identity/one-embed protection, live Discord pending. |
| E06 | ID pesan canonical | T | `v4/ticket-queue.mjs`; 35589c8 / CI 47548010770: outbox no backfill; rollback, lease expiry, retry and canonical ack. Isolated scope only. |
| E07 | Mapping guild customer channel ticket | T | `v4/assignment-access-snapshot.mjs`; 35589c8 / CI 47548010770: permission snapshot rejects foreign mapping, undelivered, fenced or duplicate records. Isolated scope only. |
| E08 | Kategori OPEN TICKET resmi | T | Bot 9de0d12 / CI 47609522898: src/tests/ticketCategory.test.js #356 uses only Owner-confirmed OPEN TICKET category, #357 fails closed on wrong guild, invalid/full category and missing permission. |
| E09 | Overflow kategori | T | `src/services/ticketService.js`; a855955 / CI 47547917225: owner-configured private overflow provides capacity without touching historical tickets. Isolated scope only. |
| E10 | Permission customer | T | Bot 9de0d12 / CI 47609522898: #15 customer never loses access while terminal order releases worker access and requested order grants none; #87 explicit scoped privacy contract. Live permission test pending. Exact inspected test location(s): src/tests/assignmentAccessPolicy.test.js. |
| E11 | Permission Owner | T | Bot aa5d86d / CI 47609881745; src/tests/ticketLifecycleControls.test.js #366 exact current archived control; #368 verified Owner close after archive; #344 protected command guard denies spoofed owner. Related role control; live channel ACL UAT pending. |
| E12 | Permission Management | T | Web efb7a91 / CI 47610886456: tests/v4.test.mjs #335, Management ticket GET allowed, delete action denied; actual Discord channel ACL acceptance pending. |
| E13 | Permission penjoki assigned | T | `src/services/discordAssignmentAccessAdapter.js`; a855955 / CI 47547917225: scoped creation and archive privacy share the explicit denied worker-role contract. Isolated scope only. |
| E14 | Pencabutan akses penjoki lama | T | `src/services/assignmentAccessReconciler.js`; a855955 / CI 47547917225: revoked worker role independently removes existing permission even with unchanged assignment. Isolated scope only. |
| E15 | Pencegahan Administrator bypass | T | `src/services/discordAssignmentAccessAdapter.js`; a855955 / CI 47547917225: adapter refuses shared role, administrator bypass, unrelated member, historical ticket and ACL drift. Isolated scope only. |
| E16 | Marker scoped ACL | T | `src/services/scopedTicketPrivacy.js`; a855955 / CI 47547917225: scoped mode is explicit and never falls back to broad permissions on marker mismatch. Isolated scope only. |
| E17 | Jurnal permission | T | `src/repositories/assignmentAccessRepository.js`; a855955 / CI 47547917225: permission intent persists across storage reopen, only verified receipt changes managed provenance. Isolated scope only. |
| E18 | Recovery permission intent | T | `src/services/assignmentAccessReconciler.js`; a855955 / CI 47547917225: pending grant is cancelled when role disappears before effect. Isolated scope only. |
| E19 | Snapshot complete | T | `v4/assignment-access-snapshot.mjs`; 35589c8 / CI 47548010770: permission snapshot includes all acknowledged orders, is scoped and read-only. Isolated scope only. |
| E20 | Snapshot revoke-only | T | `v4/assignment-access-snapshot.mjs`; 35589c8 / CI 47548010770: unlinked active order produces explicit revoke-only snapshot and never claims completeness. Isolated scope only. |
| E21 | Pengamanan delivery saat ACL berubah | T | `src/services/scopedTicketPrivacy.js`; a855955 / CI 47547917225: new scoped order delivery requires a freshly verified empty journal. Isolated scope only. |
| E22 | Assessment migrasi tiket existing | T | `src/services/scopedMigrationAssessment.js`; a855955 / CI 47547917225: historical, duplicate, modified topic, untracked grant and missing audit evidence cannot migrate. Isolated scope only. |
| E23 | Migrasi terminal dengan persetujuan Owner | T | `src/services/scopedMigrationExecutor.js`; a855955 / CI 47547917225: terminal migration requires explicit owner authorization, rejects active order and narrows exact ACL only. Isolated scope only. |
| E24 | Recovery migrasi | T | `src/services/scopedMigrationExecutor.js`; a855955 / CI 47547917225: lost migration response leaves durable intent, fences operations and recovers without duplicate edit. Isolated scope only. |
| E25 | Lease acquisition atomik | T | `v4/ticket-queue.mjs`; 35589c8 / CI 47548010770: outbox no backfill; rollback, lease expiry, retry and canonical ack. Isolated scope only. |
| E26 | Lease renewal | T | `src/jobs/ticketLeaseGuard.js`; a855955 / CI 47547917225: lease guard extends long attempts and permanently fences failed renewal. Isolated scope only. |
| E27 | ACK idempotent | T | `v4/ticket-queue.mjs`; 35589c8 / CI 47548010770: outbox no backfill; rollback, lease expiry, retry and canonical ack. Isolated scope only. |
| E28 | Retry backoff | T | `src/jobs/webTicketJob.js`; a855955 / CI 47547917225: startup failure retries with backoff and never leases before both probes pass. Isolated scope only. |
| E29 | Recovery channel create | T | Bot aa5d86d / CI 47609881745; src/tests/webTicketRecovery.test.js #443 recovers original numeric ticket ID from verified bot-created channel, #444 copied topic not adopted, #447 deleted channel mapping recovery. |
| E30 | Recovery message send | T | Bot 9de0d12 / CI 47609522898: src/tests/webTicketRecovery.test.js #430 matches only bot-authored unique marker; #437 rejects duplicate bot-authored order messages. Live recovery pending. |
| E31 | Sinkronisasi status order | T | `v4/ticket-queue.mjs`; 35589c8 / CI 47548010770: message status is read-only and scoped to acknowledged canonical mappings. Isolated scope only. |
| E32 | Sinkronisasi pembayaran | T | `src/services/webTicketMessageSync.js`; a855955 / CI 47547917225: canonical receipt amounts update existing ticket and are never inferred from estimate. Isolated scope only. |
| E33 | Notifikasi assignment | T | Bot aa5d86d / CI 47609881745; src/tests/workerAssignmentNotice.test.js #454 handoff during active work notifies new assignee once; #453 revoked role or changed canonical state never sends. Initial assignment live notice pending. |
| E34 | Notifikasi pengalihan | T | `src/services/workerAssignmentNotice.js`; a855955 / CI 47547917225: handoff during active work notifies new assignee once; terminal orders never notify. Isolated scope only. |
| E35 | Notifikasi tenggat | T | `src/services/workerAssignmentNotice.js`; a855955 / CI 47547917225: deadline reminder is once per paid active order, assignee and deadline, including ambiguous send. Isolated scope only. |
| E36 | Owner tombol verifikasi pembayaran | T | bot src/services/webTicketMessageSync.js and webOwnerOrderControls.js, 7e5a723 / CI 47549979357: exact revision controls and mutation payload. Live UAT pending. |
| E37 | Owner tombol verifikasi penyelesaian | T | Bot 9de0d12 / CI 47609522898: src/tests/manualOrderRbac.test.js #151 manual completion and payment Owner-only for all five roles; #129 legacy button denies cached Owner with revoked live role. Live button UAT pending. |
| E38 | Owner close ticket | T | `src/services/webTicketClosure.js`; a855955 / CI 47547917225: verified owner close deletes only after archive and reports settlement only on acknowledgement. Isolated scope only. |
| E39 | Owner reopen ticket | T | `tests/ticket-lifecycle.test.mjs`; integrated web a4667d7 / CI 47609023385 #294: close and reopen preserve active order; bot candidate 5b38b73 / CI 47609050461 #365 current archived control only. Live pending. |
| E40 | Owner delete ticket | T | `tests/ticket-lifecycle.test.mjs`; integrated web a4667d7 / CI 47609023385 #294 exact verified deletion settles once; bot 5b38b73 / CI 47609050461 #367 archive before deletion and settlement on ACK. Live pending. |
| E41 | Closure fence checkout | T | `v4/ticket-closure-fence.mjs`; 35589c8 / CI 47548010770: concurrent close replay cannot resurrect a closure ID after another request reopens it. Isolated scope only. |
| E42 | Recovery closure setelah restart | T | `src/services/webTicketClosure.js`; a855955 / CI 47547917225: restart after archive and lost transcript send acknowledgement resumes exactly once. Isolated scope only. |
| E43 | Tombstone closure intent | T | `src/services/webTicketClosure.js`; a855955 / CI 47547917225: restart cancels only canonically tombstoned unfenced closure, without Discord effects. Isolated scope only. |
| E44 | Transcript otomatis | T | `src/services/webTicketClosure.js`; a855955 / CI 47547917225: transcript uses oldest cursor even if page ordering is irregular and keeps every row. Isolated scope only. |
| E45 | Verifikasi receipt transcript | T | `src/services/webTicketClosure.js`; a855955 / CI 47547917225: uncertain receipt never releases D1 fence or resends blindly. Isolated scope only. |
| E46 | Arsip sebelum delete | T | `src/services/webTicketClosure.js`; a855955 / CI 47547917225: verified owner close deletes only after archive and reports settlement only on acknowledgement. Isolated scope only. |
| E47 | Perlindungan tiket legacy | T | `src/services/ticketReadiness.js`; a855955 / CI 47547917225: 40 November channels consume capacity only; no owner mapping or mutation. Isolated scope only. |
| E48 | Audit missing channel dan mapping konflik | T | Bot 9de0d12 / CI 47609522898: src/tests/ticketReadiness.test.js #375 read-only readiness blocks missing/full category, foreign admin, duplicate mappings; #378 inactive and duplicate mappings cannot hide OPEN TICKET channels. |

## F — Fitur pendukung bot (25)

Source navigation: bot: src/app.js, src/handlers, src/commands, docs/session19-reliability.md.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| F01 | Welcome system | T | `src/handlers`; a855955 / CI 47547917225: styled welcome channel uses stable ID even if role assignment fails. Isolated scope only. Exact inspected test location(s): src/tests/publicChannelRepair.test.js. |
| F02 | Onboarding member | T | Bot aa5d86d / CI 47609881745; src/tests/publicChannelRepair.test.js #280 welcome stable ID even if role assignment fails, #281 moved/protected/unverified channel does not receive welcome; role panel fail-closed. Full onboarding live pending. Exact inspected test location(s): src/tests/publicChannelRepair.test.js. |
| F03 | Verifikasi member | T | `src/handlers`; a855955 / CI 47547917225: handleVerifyButton acknowledges before any role mutation. Isolated scope only. Exact inspected test location(s): src/tests/interactionAckFollowup.test.js. |
| F04 | Self-role panel | T | Bot 9de0d12 / CI 47609522898: #109 handleRoleSelect acknowledges before role mutation, #110 expired interaction cannot mutate; #307 missing selected role reported rather than falsely active. Live panel UAT pending. Exact inspected test location(s): src/tests/interactionAckFollowup.test.js; src/tests/rolePanelAccuracy.test.js. |
| F05 | Role synchronization | T | Web 5a1b63e / CI 47609862778; tests/discord-role-sync.test.mjs #155 D1 sync grants verified worker, revokes stale sessions, preserves approved seller and management; Bot aa5d86d / CI 47609881745 #305 canonical role change audit. Live sync pending. |
| F06 | Role ID canonical | T | `src/utils/ownerPolicy.js`; a855955 / CI 47547917225: fixed role IDs work after rename and never fall back to spoofed names. Isolated scope only. |
| F07 | Testimonial channel | T | `src/services/communityPublication.js`; efd2fb2 / CI 47552434297: testimonial only mentions specifically consented customer; wrong identity and lost Owner fail closed. Related isolated evidence only; live/full item acceptance remains pending. |
| F08 | Mention testimonial aman | T | `src/services/communityPublication.js`; efd2fb2 / CI 47552434297: testimonial only mentions specifically consented customer; wrong identity and lost Owner fail closed. Related isolated evidence only; live/full item acceptance remains pending. |
| F09 | Announcement | T | `src/services/communityPublication.js`; efd2fb2 / CI 47552434297: official announcement refuses unconfirmed or moved channel and suppresses arbitrary mentions. Related isolated evidence only; live/full item acceptance remains pending. |
| F10 | Notification center | T | `v4/business.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): notification read cursor cannot advance through events invisible to the actor. Related isolated evidence only; live/full item acceptance remains pending. |
| F11 | Slash command registration | T | `src/handlers/commandHandler.js`; efd2fb2 / CI 47552434297: actual command inventory is unique, serializable, deterministic and includes explicit recovery/publication. Related isolated evidence only; live/full item acceptance remains pending. |
| F12 | Button handling | T | `src/handlers`; a855955 / CI 47547917225: interaction failure never discloses raw errors, secrets or modal inputs. Isolated scope only. Exact inspected test location(s): src/tests/interactionSafety.test.js. |
| F13 | Modal handling | T | Bot 9de0d12 / CI 47609522898: src/tests/paymentIdempotency.test.js #257 modal uses stable proof ID and existing ticket; #261 closed ticket blocks atomic persistence/logging/acknowledgement. |
| F14 | Select menu handling | T | `src/handlers`; a855955 / CI 47547917225: handleRoleSelect does not mutate roles on expired interaction. Isolated scope only. Exact inspected test location(s): src/tests/interactionAckFollowup.test.js. |
| F15 | Embed management | T | Bot aa5d86d / CI 47609881745; src/tests/webTicketMessageSync.test.js #426 canonical receipt amount updates existing ticket, not inferred from estimate; #428 replaced proof changes controls, missing revision suppresses unsafe payment. Related embed coverage. |
| F16 | Format nama channel | T | Bot 9de0d12 / CI 47609522898: src/tests/publicChannelRepair.test.js #201 retains every category and avoids duplicate decorated channel names. Related naming evidence, not all channel formats. |
| F17 | Moderation permission | T | Bot aa5d86d / CI 47609881745; #344 protected command matrix denies staff/seller/spoofed Owner; src/tests/roleChangeAudit.test.js #307 gateway audit uses private moderation service without role mutation. Specific moderation actions/live permissions remain pending. |
| F18 | Private moderation log | T | `src/services/privateModerationLog.js`; a855955 / CI 47547917225: gateway audit uses private moderation service and never mutates guild roles. Isolated scope only. |
| F19 | Flood protection | T | `docs/session19-reliability.md`; a855955 / CI 47547917225: flood capacity is bounded and expires without evicting active entries. Isolated scope only. |
| F20 | Rate limiting interaksi | T | Bot aa5d86d / CI 47609881745; src/tests/musicCancellation.test.js #168 isolated guild/user cooldown and bounded entries; related interaction rate-limiting coverage, other commands not fully verified. |
| F21 | Error handling tanpa rahasia | T | `src/handlers`; a855955 / CI 47547917225: interaction failure never discloses raw errors, secrets or modal inputs. Isolated scope only. Exact inspected test location(s): src/tests/interactionSafety.test.js. |
| F22 | Health command | T | Bot aa5d86d / CI 47609881745; src/tests/ticketBridgeGate.test.js and #217 health probe does not send bridge key and handles unavailable backend; #440 website health exposes only validated release/schema/maintenance. Actual slash command live pending. |
| F23 | Command inventory | T | `src/handlers/commandHandler.js`; efd2fb2 / CI 47552434297: duplicate command names abort inventory rather than silently replacing a command. Related isolated evidence only; live/full item acceptance remains pending. |
| F24 | Giveaway community workflow | T | `src/jobs`; a855955 / CI 47547917225: giveaway recovery keeps winners and awards points once after failed acknowledgement. Isolated scope only. |
| F25 | Restart recovery fitur pendukung | T | Bot integrated 5b38b73 / CI 47609050461 #312 giveaway recovery keeps winners and awards points once after failed acknowledgement. Related coverage for supporting features; not exhaustive. |

## G — Music system (24)

Source navigation: bot: src/services/musicService.js, src/services/musicSafety.js, src/services/playbackGuard.js, src/integrations/audioRuntime.js.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| G01 | Play lagu | T | Bot aa5d86d / CI 47609881745; src/tests/musicEngine.test.js #175 mocked SoundCloud title lookup and existing controls; #47 playing state alone not successful playback; actual voice listening UAT G23 remains blocked. |
| G02 | Search track | T | `src/integrations/soundcloudVoiceSource.js`; efd2fb2 / CI 47552434297: SoundCloud search selects single track and opens its own extractor. Related isolated evidence only; live/full item acceptance remains pending. |
| G03 | Validasi URL | T | `src/integrations/musicSearch.js`; a855955 / CI 47547917225: music direct video URLs bypass failing search; invalid hosts rejected. Isolated scope only. |
| G04 | Queue lagu | T | `src/services/musicSafety.js`; efd2fb2 / CI 47552434297: queue display is bounded to Discord message limit. Related isolated evidence only; live/full item acceptance remains pending. |
| G05 | Now playing | T | Bot 9de0d12 / CI 47609522898: src/tests/musicCommandControls.test.js #173 nowplaying and queue read-only, actual title in reply, mentions suppressed. |
| G06 | Pause | T | `src/services/playbackGuard.js`; efd2fb2 / CI 47552434297: ordinary user pause/resume and auto-paused voice are not overridden. Related isolated evidence only; live/full item acceptance remains pending. |
| G07 | Resume | T | `src/services/playbackGuard.js`; efd2fb2 / CI 47552434297: ordinary user pause/resume and auto-paused voice are not overridden. Related isolated evidence only; live/full item acceptance remains pending. |
| G08 | Skip | T | Bot 9de0d12 / CI 47609522898: src/tests/musicCommandControls.test.js #171 skip dispatches exact authorized operation after defer, #172 denied without role or in different voice channel. Live playback pending. |
| G09 | Stop | T | Bot integrated 5b38b73 / CI 47609050461 #170 music service aborts extraction before voice connection on stop, move, shutdown. Actual playback stop/listener UAT remains open. Exact inspected test location(s): src/tests/musicCancellation.test.js. |
| G10 | Leave | T | Bot 9de0d12 / CI 47609522898: src/tests/musicCommandControls.test.js #171 leave dispatches exact authorized operation, #172 denies wrong role/channel; #394 bot move or removal destroys old queue. Live pending. |
| G11 | Volume | T | Bot 9de0d12 / CI 47609522898: src/tests/musicCommandControls.test.js #171 volume dispatches 75 percent, #172 unauthorized denied; src/tests/musicEngine.test.js #174 SoundCloud lookup and existing controls. Live volume acceptance pending. |
| G12 | Loop | T | Bot 9de0d12 / CI 47609522898: src/tests/musicCommandControls.test.js #171 loop dispatches exact authorized operation and OFF reply; #172 denies wrong role/channel. Live repeat behavior pending. |
| G13 | Izin DJ dan staff | T | `src/middlewares/permissionGuard.js`; a855955 / CI 47547917225: music controller guard blocks non-DJ users. Isolated scope only. |
| G14 | Kontrol voice channel yang sama | T | `src/middlewares/permissionGuard.js`; a855955 / CI 47547917225: music controller guard allows DJ in the same voice channel. Isolated scope only. |
| G15 | Rate limit request | T | `src/services/musicSafety.js`; a855955 / CI 47547917225: music request cooldown is isolated per guild/user and bounded. Isolated scope only. |
| G16 | Batas queue | T | Bot aa5d86d / CI 47609881745 #171 oversized first batch rejected before voice connection/queue creation; existing combined limit remains. Exact fix 6baefa4. Live music acceptance separate. Exact inspected test location(s): src/tests/musicCancellation.test.js. |
| G17 | Cancel extraction saat pindah voice | T | `src/services/musicService.js`; a855955 / CI 47547917225: music request cannot move to another voice channel and cancellation is idempotent. Isolated scope only. |
| G18 | Cancel extraction saat shutdown | T | `src/services/musicService.js`; a855955 / CI 47547917225: music service aborts extraction before voice connection on move, stop and shutdown. Isolated scope only. |
| G19 | Voice connection recovery | T | `src/services/voiceRecovery.js`; efd2fb2 / CI 47552434297: disconnected voice rejoin is bounded and can recover. Related isolated evidence only; live/full item acceptance remains pending. |
| G20 | Idle queue cleanup | T | Bot integrated 5b38b73 / CI 47609050461 #394 bot move or removal destroys old queue and unrelated voice changes do not. Related queue cleanup coverage only. Exact inspected test location(s): src/tests/voiceRecovery.test.js. |
| G21 | PCM 48 kHz stereo dan native Opus | T | `src/integrations/audioRuntime.js`; a855955 / CI 47547917225: real Discord raw resource encodes one second as fifty 20 ms Opus packets. Isolated scope only. |
| G22 | Buffer underrun recovery | T | `src/services/playbackGuard.js`; a855955 / CI 47547917225: starvation pauses and resumes only after replenishment, without changing playback duration. Isolated scope only. |
| G23 | Verifikasi stutter tempo dan latency langsung | B | Actual Discord listening, latency and tempo acceptance not performed. |
| G24 | Durable queue dan restart recovery | T | Bot src/services/musicQueueStore.js, musicService.js, src/commands/music/recoverqueue.js; 72493dd / CI 47550950948: restart persistence, expiry, metadata redaction, same-channel DJ/staff authorization; default engine opt-in, explicit recovery from track start, live playback pending. |

## H — Financial management (49)

Source navigation: web: v4/operations.mjs, v4/workspace.mjs, v4/business.mjs, v4/cash-ledger.mjs, v4/financial-report.mjs, v4/payout-overview.mjs, v4/worker-handoff.mjs.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| H01 | Buku kas pemasukan | T | `v4/cash-ledger.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): cash reconciliation reads a single snapshot; preview limits never truncate totals. Related isolated evidence only; live/full item acceptance remains pending. |
| H02 | Buku kas pengeluaran | T | `v4/cash-ledger.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): cash reconciliation reads a single snapshot; preview limits never truncate totals. Related isolated evidence only; live/full item acceptance remains pending. |
| H03 | Opening cash | T | `v4/cash-ledger.mjs`; 35589c8 / CI 47548010770: cash ledger excludes noncash supplier usage and protects opening balance. Isolated scope only. |
| H04 | Omzet kotor | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Report acceptance passed: real isolated settlement totals, owner-only finance and XLSX/PDF export. Synthetic Discord/payment only. |
| H05 | Laba bersih dengan biaya lengkap | B | Actual costs and reconciled net profit missing. Web f8634d8 / CI 47618555191: tests/seller-financial-reconciliation-period.test.mjs #277–279 verify WIB and late recognition/duplicate checks; no certified actual profit. |
| H06 | Pendapatan Owner | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Report acceptance passed: real isolated settlement totals and Owner-only finance. Synthetic Discord/payment only. |
| H07 | Pendapatan penjoki | T | v4/payout-overview.mjs; website CI 47552637881 (330/330): payout balance and paginated requests are one consistent, role-scoped read. Isolated scope. |
| H08 | Pendapatan Seller resale | B | Owner policy 5% default and optional dual role confirmed. Candidate grant, rate, attribution, review and earning/reservation workflow passed fe147ae CI 47616461663. New isolated transfer simulation pending CI; real accrual, fractional rounding, reversal, cash recording and policy/production acceptance remain open. Web f8634d8 / CI 47618555191: tests/direct-checkout.test.mjs covers synthetic transfer/refund and investor isolation; cross-repository CI 47618777197 passed. Actual ledger activation/rounding/reversal/policy remain open. |
| H09 | Harga modal produk | T | Web dbd9c3b / CI 47609500922: tests/catalog-policy.test.mjs #48 optional unit cost accepts only explicit bounded nonnegative integer or null; actual approved cost entries pending. |
| H10 | Harga modal per order | T | Web 5a1b63e / CI 47609862778; tests/v4.test.mjs #332 records actual order cost basis 2000 and refuses duplicate, hides policy cost from customer. Real supplier costs not verified. |
| H11 | Margin kontribusi | T | `v4/financial-report.mjs`; 35589c8 / CI 47548010770: financial totals, contribution margins and daily cash use exactly one read snapshot. Isolated scope only. |
| H12 | Komisi normal 60/40 | T | `v4/operations.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): fee trial: actual installments, principal-only 60/40, excess refund and full completed refund reconcile. Related isolated evidence only; live/full item acceptance remains pending. |
| H13 | Transfer Fadly ke Rizki 40/60 | T | Main Batch 03 R-H14/R-H15; `tests/worker-handoff.test.mjs` full-schema settlement 40000 worker/60500 Owner including Rp500 fee; baseline web 6b3082f, CI 47568717516 test #311; revalidate integrated head. |
| H14 | Transfer Rizki ke Fadly 40/60 | T | Main Batch 03 R-H16/R-H17; `tests/worker-handoff.test.mjs` reverse transfer 40000/60000; baseline 6b3082f, CI 47568717516 #311; revalidate integrated head. |
| H15 | Fee nonjoki maksimal Rp10000 | T | Main Batch 03 R-H19; `tests/direct-checkout.test.mjs` full-schema non-joki worker 10000 on 150500 invoice; CI 47568717516 #135; revalidate integrated head. |
| H16 | Join Seller fee sesuai Owner | T | `v4/operations.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): unpaid, pending proof, unassigned, refund, incomplete seller policy and unmatched active orders block deletion completion. Related isolated evidence only; live/full item acceptance remains pending. |
| H17 | Biaya layanan Rp500 terpisah | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: one selected invoice carries exactly one fee; service amounts remain separate. Isolated scope only. |
| H18 | Commission rounding | T | Main Batch 03 R-H23; `tests/v4.test.mjs` 14999 = 8999 + 6000 and normal full-schema settlement; CI 47568717516 #295, #297; revalidate integrated head. |
| H19 | Commission snapshot immutable | T | `v4/worker-handoff.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): owner handoff preserves prior evidence, excludes busy/OFF, locks commission and never charges fee to worker. Related isolated evidence only; live/full item acceptance remains pending. |
| H20 | Commission ledger | T | Web 5a1b63e / CI 47609862778; tests/v4.test.mjs #330 exactly one persisted settlement, gross 14999 = worker 8999 + Owner 6000; #332 Owner and personal settlement scoped; #130 protects historical settlement. |
| H21 | Histori assignment dan transfer | T | `v4/worker-handoff.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): owner handoff preserves prior evidence, excludes busy/OFF, locks commission and never charges fee to worker. Related isolated evidence only; live/full item acceptance remains pending. |
| H22 | Payout request | T | Main Batch 03 R-H29; `tests/v4.test.mjs` 9001 denied, 8000 accepted, another 1001 denied against earnings 9000; CI 47568717516 #297; revalidate integrated head. |
| H23 | Approval payout Owner | T | `tests/payout-snapshot.test.mjs` and `tests/v4.test.mjs`; integrated web a4667d7 / CI 47609023385: reserved pending approval, Owner approval required, old API lifecycle tests; isolated. |
| H24 | Payout paid terpisah dari approval | T | `tests/payout-snapshot.test.mjs`; integrated web a4667d7 / CI 47609023385: approved pending stays reserved and paid transition aligns history without changing available balance. |
| H25 | Saldo pencairan konsisten | T | `v4/payout-overview.mjs`; 35589c8 / CI 47548010770: payout balance and paginated requests are one consistent, role-scoped read. Isolated scope only. |
| H26 | Riwayat pencairan | T | `v4/payout-overview.mjs`; 35589c8 / CI 47548010770: payout balance and paginated requests are one consistent, role-scoped read. Isolated scope only. |
| H27 | Pencegahan payout ganda | T | Main Batch 03 R-H31; `tests/v4.test.mjs` repeated approval/payment rejected, available balance stays 1000; CI 47568717516 #297; revalidate integrated head. |
| H28 | Refund keputusan Owner | T | Main Batch 03 R-H33; `tests/v4.test.mjs` Management refund denied, Owner refund persisted; CI 47568717516 #297; revalidate integrated head. |
| H29 | Refund sebagian | T | `v4/workspace.mjs`; 35589c8 / CI 47548010770: partial and full refund can return fee only when explicitly selected, never twice. Isolated scope only. |
| H30 | Refund penuh | T | `v4/workspace.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): partial and full refund can return fee only when explicitly selected, never twice. Related isolated evidence only; live/full item acceptance remains pending. |
| H31 | Refund overpayment | T | `v4/operations.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): fee trial: actual installments, principal-only 60/40, excess refund and full completed refund reconcile. Related isolated evidence only; live/full item acceptance remains pending. |
| H32 | Rekonsiliasi cicilan | T | `v4/operations.mjs`; 35589c8 / CI 47548010770: fee trial: actual installments, principal-only 60/40, excess refund and full completed refund reconcile. Isolated scope only. |
| H33 | Riwayat penerimaan | T | Web 5a1b63e / CI 47609862778; tests/v4.test.mjs #332 customer receipt claim/reference timeline and rejected proof replacement; tests/direct-payment-correction-candidate.test.mjs #152 actual received wrong transfers and installment history. Related isolated records. |
| H34 | Riwayat koreksi pembayaran | T | `v4/workspace.mjs`; 09d9cdc / CI 47552212553 (source suite passed; browser fixture corrected in later commit): order timeline exposes refund amounts and payment references only to buyer and Owner. Related isolated evidence only; live/full item acceptance remains pending. |
| H35 | Biaya operasional | T | Main Batch 03 R-H02; `tests/v4.test.mjs` denies worker expense write, Owner writes with actor/audit; CI 47568717516 #297; revalidate integrated head. |
| H36 | Supplier deposit dan withdrawal | T | Web 5a1b63e / CI 47609862778; tests/v4.test.mjs #332 actual supplier deposit and rejects overspend; tests/cash-ledger.test.mjs #25 records fixture withdrawal 5000 and deposit 30000 in migrated DB, excludes noncash usage. Withdrawal API regression added separately pending CI. |
| H37 | Supplier usage noncash | T | `v4/cash-ledger.mjs`; 35589c8 / CI 47548010770: cash ledger excludes noncash supplier usage and protects opening balance. Isolated scope only. |
| H38 | Investor capital ledger | T | Web 5a1b63e / CI 47609862778; tests/v4.test.mjs #332 creates attested fixture capital 10000000 and reads returned 50000, customer denied. |
| H39 | Attest perjanjian investor | T | Web 5a1b63e / CI 47609862778; tests/v4.test.mjs #332 rejects capital without agreement, accepts signed fixture agreement and confirmed receipt; actual agreement not verified. |
| H40 | Distribusi 70/25/5 | T | Web 5a1b63e / CI 47609862778; tests/v4.test.mjs #332 fixture distributable profit 1000000 gives investor 250000 and return 50000 (Owner residual 700000 by splitInvestor). Actual approved basis remains blocked H43. |
| H41 | Pengembalian modal sampai lunas | T | Web 5a1b63e / CI 47609862778; tests/v4.test.mjs #332 returned amount read from capital ledger, post-policy denied before repayment; splitInvestor caps return to remaining principal. Additional cap-boundary regression pending CI. |
| H42 | Policy setelah lunas | T | Web 5a1b63e / CI 47609862778; tests/v4.test.mjs #332 post-policy rejected before capital fully repaid; existing v4/business.mjs requires new confirmed agreement. Actual post-repayment policy approval and full path remain pending. |
| H43 | Validasi dasar laba investor | B | Owner-attested distributable profit required. Web f8634d8 / CI 47618555191: tests/investor-candidate-hold.test.mjs #183 and tests/direct-checkout.test.mjs protect actual distribution from candidate schema. Actual accepted profit missing. |
| H44 | Periode kas ditutup | T | Web 5a1b63e / CI 47609862778; tests/cash-ledger.test.mjs #25 Owner closes cash period, refuses duplicate close, blocks historical writes and immutable close rows; #26 legacy duplicate references block closure. |
| H45 | Referensi kas unik | T | `v4/cash-ledger.mjs`; 35589c8 / CI 47548010770: cash ledger reports legacy duplicate references before opening that block closure. Isolated scope only. |
| H46 | Laporan harian bulanan tahunan | T | Main Batch 03 R-H45–47; `tests/annual-report.test.mjs` actual migrated-schema WIB daily/monthly/annual expenses and Owner scope; CI 47568717516 #2–4; revalidate integrated head. |
| H47 | Export Excel | T | `v4/portal-ui.mjs`; 35589c8 / CI 47548010770: native XLSX zip contains valid local entries and inert strings. Isolated scope only. |
| H48 | Export PDF dan CSV | T | Web dbd9c3b / CI 47609500922: tests/browser.mjs backend Report acceptance passed real isolated settlement totals, Owner-only finance and PDF export; #80 CSV export escapes formula cells and preserves quotes; finance CSV acceptance remains separate. |
| H49 | Financial audit trail dan histori lama | T | Web 5a1b63e / CI 47609862778; tests/reconciled-finance-schema.test.mjs #238 old order survives upgrade, tests/v4.test.mjs #330 historical settlement preserved; #259 role audit before/after. Actual historic financial reconciliation remains pending. |

## I — Security dan permission (30)

Source navigation: web: v4/worker.mjs, v4/membership.mjs, v4/operations.mjs; bot: src/middlewares/permissionGuard.js, ownerPolicy, externalTicketGuard.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| I01 | RBAC lima role | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: stage 05 role and completion permission matrix. Isolated scope only. |
| I02 | Owner-only pembayaran | T | `src/handlers/buttonHandler.js`; a855955 / CI 47547917225: stage 05 manual completion and payment are Owner-only for all five roles. Isolated scope only. |
| I03 | Owner-only finalisasi | T | `src/handlers/buttonHandler.js`; a855955 / CI 47547917225: stage 05 manual completion and payment are Owner-only for all five roles. Isolated scope only. |
| I04 | Owner-only close reopen delete | T | Bot 9de0d12 / CI 47609522898: src/tests/ticketLifecycleControls.test.js #365 only current archived controls can reopen/delete canonical ticket; #367 verified Owner close only after archive; #343 protected commands deny staff/seller/spoofed Owner. Live permission acceptance pending. |
| I05 | Management batas finansial | T | Cross-repo finance UAT 47549078047 enforces Management denial at 1263a23. |
| I06 | Penjoki data assignment sendiri | T | `v4/operations.mjs`; 35589c8 / CI 47548010770: A74 denies cross-worker status updates and stale roles. Isolated scope only. |
| I07 | Seller isolasi akun | T | `v4/seller-overview.mjs`; 35589c8 / CI 47548010770: seller sees only own invoices, verified totals and latest enrollment. Isolated scope only. |
| I08 | Customer isolasi order | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Independent customer isolation: order list, dashboard, detail, finance, ticket, timeline, collaboration, cancellation and CSV. Synthetic Discord/payment only. |
| I09 | Exact guild role verification | T | `v4/membership.mjs`; 35589c8 / CI 47548010770: stage 05 every verified staff role requires its exact Discord role without elevating an ungranted customer. Isolated scope only. |
| I10 | Pencegahan spoof role | T | `src/utils/ownerPolicy.js`; a855955 / CI 47547917225: canonical Owner role and both explicit IDs are recognized without elevating similarly named roles. Isolated scope only. |
| I11 | Account suspension | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: A65 owner suspends account; old sessions and OAuth/bot access denied until reactivation. Isolated scope only. |
| I12 | Session revocation | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: session authorization rechecks revocation and role change after asynchronous Discord lookup. Isolated scope only. |
| I13 | Session refresh role check | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: refresh HTTP route refuses unavailable or revoked Discord role without prolonging expiry. Isolated scope only. |
| I14 | CSRF Origin validation | T | v4/worker.mjs; website CI 47552637881 (330/330): cross-origin logout cannot revoke token; refresh HTTP route respects origin and maintenance before Discord or database writes. Isolated scope. |
| I15 | OAuth PKCE dan state | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: public OAuth entry requires the exact trusted redirect, PKCE and both scopes. Isolated scope only. |
| I16 | Machine key terpisah actor key | T | `src/integrations/webTicketApi.js`; a855955 / CI 47547917225: machine queue uses separate key, fixed origin and no actor. Isolated scope only. |
| I17 | Credential rotation | B | Actual Owner-controlled key rotation unverified. |
| I18 | No raw secret logging | T | `src/handlers`; a855955 / CI 47547917225: raw errors and provider secrets never appear in Discord error replies. Isolated scope only. Exact inspected test location(s): src/tests/interactionSafety.test.js. |
| I19 | CVE scan | T | Integrated web a4667d7 / CI 47609023385 security and source gates; bot 5b38b73 / CI 47609050461 mandatory release gate; production dependency audits report zero known vulnerabilities at execution time. |
| I20 | Secret history scan | T | Integrated web a4667d7 / CI 47609023385 security job 145954172067 passed fetched Git history secret scan. Credential rotation remains separate I17. |
| I21 | Public rate limit | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: public edge limit denies excessive catalog and OAuth before DB or upstream. Isolated scope only. |
| I22 | OAuth rate limit | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: public edge limit denies excessive catalog and OAuth before DB or upstream. Isolated scope only. |
| I23 | Bounded JSON parsing | T | v4/worker.mjs; website CI 47552637881 (330/330): accept exact 4096-byte body; reject 4097 bytes. Isolated scope. |
| I24 | Attachment MIME struktur dan ukuran | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Attachment acceptance passed: invalid PNG rejection, payment/work browser upload/download, byte integrity and five-role privacy. Synthetic Discord/payment only. |
| I25 | Attachment access control | T | tests/portal-backend-e2e.mjs; website CI 47552637881: Attachment acceptance passed: invalid PNG rejection, payment/work browser upload/download, byte integrity and five-role privacy. Synthetic Discord/payment only. |
| I26 | Content Security Policy | T | v4/worker.mjs; website CI 47552637881 (330/330): HTML responses deny embedding and preserve existing CSP and cache policy. Isolated scope. |
| I27 | Cache offline tanpa finansial | T | `v4/portal-sw.js`; 35589c8 / CI 47548010770: service worker only caches static offline shell and never intercepts API. Isolated scope only. |
| I28 | Retention review | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: retention report counts old records without deleting or exposing contents. Isolated scope only. |
| I29 | Audit before/after | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: role mutation is owner-only, revokes affected sessions and records before/after. Isolated scope only. |
| I30 | Maintenance mutation fence | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: maintenance browser writes fail before session or database access. Isolated scope only. |

## J — Infrastruktur dan deployment (40)

Source navigation: web: .github/workflows/cloudflare-v4.yml, v4/scripts/fresh-start-check.mjs, v4/scripts/finance-backup.py; bot: .github/workflows/ci.yml, railpack.json.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| J01 | Cloudflare Worker configuration | T | Web 5a1b63e / CI 47609862778; #134 authorized deployment routes pin Wrangler and gate migrations, #136 asset preparation parity; Web 5a1b63e / D1 CI 47609862757 generated isolated configuration and real local Worker. Production configuration acceptance separate. Exact inspected test location(s): tests/deploy-parity.test.mjs. |
| J02 | Cloudflare D1 binding | T | Web 5a1b63e / CI 47609862778; #138 financial gate checks live binding before migration and deploy verifies actual binding; Web 5a1b63e / D1 CI 47609862757 isolated D1 migration/checkout success. Current production exact-binding backup still required. Exact inspected test location(s): tests/deploy-parity.test.mjs. |
| J03 | Schema versioning | T | Web dbd9c3b / CI 47609500922: tests/reconciled-finance-schema.test.mjs #238 upgrades populated schema 15 through schema 18 to 28; local D1 47609500910 passes migration inventory and 115 runtime assertions. Production upgrade not yet done. |
| J04 | Migration inventory | T | `v4/scripts/financial-migration-gate.mjs`; 35589c8 / CI 47548010770: missing, extra, renamed or duplicate migrations fail closed. Isolated scope only. |
| J05 | Foreign key constraints | T | Web 5a1b63e / CI 47609862778; tests/reconciled-finance-schema.test.mjs #238 PRAGMA foreign_keys=ON, integrity_check ok and foreign_key_check empty after populated migration. New orphan rejection regression pending CI. |
| J06 | Index dan query integrity | T | Web aa606be / CI 47610329601 #240; tests/reconciled-finance-schema.test.mjs proves exact order_handoff_latest index columns order_id,id on migrated schema, rejects orphan FK and integrity check succeeds. Full query-plan profiling remains separate. |
| J07 | Atomic D1 batch | T | `v4/customer.mjs`; 35589c8 / CI 47548010770: quota and disabled catalog roll back entire group including audit and ticket outbox. Isolated scope only. |
| J08 | Isolated testing database | T | `tests/d1-checkout-runtime.mjs`; 35589c8 / CI 47548010770: actual migration tree creates every required fresh-start table without operational records. Isolated scope only. |
| J09 | Fresh Start target D1 existing | T | Web aa606be / CI 47610329601 #172–175 verifies complete empty operational inventory, exact schema and source classification; v4/scripts/inspect-prepared-fresh.py names existing prepared target nexoraid-v4-fresh-20261205-47385363389. Historical preparation is not fresh provider readback; actual binding/parity/cutover pending J13/K42. |
| J10 | Fresh Start bot storage existing | T | Bot f98e1aa / CI 47610357944 #101–103, #278 verifies isolated preparation, source verification and explicit authorization; docs/fresh-storage.md documents existing fresh-20261205-v28. Actual current mounted target readback and external receipt remain pending. |
| J11 | Pencegahan target production testing | T | Web 5a1b63e / CI 47609862778; #137 read-only Fresh Start diagnostic before financial gate; #138 exact binding check; Web 5a1b63e / D1 CI 47609862757 local temporary migrations and isolated restore. No production testing. Exact inspected test location(s): tests/deploy-parity.test.mjs. |
| J12 | Read-only target preflight | T | Web 5a1b63e / CI 47609862778; #137 production workflow read-only diagnostic before financial migration gate; #168 validated migration filenames; #173 fresh-start report rejects existing operational rows without exposing/deleting data. Current target readback remains pending. Exact inspected test location(s): tests/fresh-start-check.test.mjs; tests/deploy-parity.test.mjs. |
| J13 | Source obligation reconciliation | B | Five active orders and two pending claims from historical preflight require current reconciliation. |
| J14 | Preservasi histori lama | T | Web dbd9c3b / CI 47609500922: tests/reconciled-finance-schema.test.mjs #238 populated schema upgrade, #239 legacy preservation, #330 exact settlement and old row preservation. Production history not reconciled. |
| J15 | Encrypted external website backup | B | Production-derived encrypted external backup evidence required. Web f8634d8 / D1 CI 47618555164: v4/scripts/finance-backup.py and tests/restore-check.test.py passed target-binding/config pin regression suite; no external production backup. |
| J16 | Encrypted external bot backup | B | External bot backup receipt and key custody require verification. Bot b2ec61a / CI 47618777148: scripts/receive-offvolume-backup.js and src/tests/offvolumeReceiver.test.js reject incomplete transcript manifest; actual external receipt missing. |
| J17 | Attachment backup integrity | T | v4/scripts/restore-check.py, finance-backup.py and tests/restore-check.test.py; D1 CI 47566429948: 17 restore tests passed incl independently compared image bytes, metadata, stock and same-size drift; production-derived restore remains separate blocker. |
| J18 | Transcript backup integrity | T | Bot 9de0d12 / CI 47609522898: #57 startup refreshes legacy backup missing transcript manifest; #60 legacy snapshot does not imply full transcript backup; #207 validates snapshot inventory and completeness. External backup verification pending. Exact inspected test location(s): src/tests/autoBackupJob.test.js. Bot b2ec61a / CI 47618777148: scripts/verify-encrypted-business-backup.js and src/tests/encryptedBackup.test.js require full inventory and transcript manifest. |
| J19 | Independent backup readback | B | Source-derived independent backup verification missing. Bot b2ec61a / CI 47618777148: src/tests/offvolumeReceiver.test.js verifies published ciphertext readback. Web f8634d8 / D1 CI 47618555164 passes isolated restore suite. Production evidence missing. |
| J20 | Isolated restore drill | T | `src/tests`; a855955 / CI 47547917225: restore drill validates real snapshot readback, preserves active data and removes scratch. Isolated scope only. Exact inspected test location(s): src/tests/localBackupDrill.test.js. Bot b2ec61a / CI 47618777148: src/tests/isolatedRestore.test.js passed full-record isolated restore and overwrite protection. |
| J21 | Migration rehearsal | T | `v4/migrations`; 35589c8 / CI 47548010770: reconciled finance and closure schema upgrades populated schema 15 through current catalog 18 to combined schema 28. Isolated scope only. |
| J22 | Rollback plan | T | Web 5a1b63e / CI 47609862778; #148 rollout verifies both live policies exactly including rollback; Web 5a1b63e / D1 CI 47609862757 isolated restore and upgrade rehearsal. Actual production rollback remains unexercised. |
| J23 | Exact migration digest evidence | T | `v4/scripts/financial-migration-gate.mjs`; 35589c8 / CI 47548010770: missing or mismatched owner evidence blocks exact pending migration. Isolated scope only. |
| J24 | Release secret custody | B | Owner recovery key custody not verified. |
| J25 | GitHub Pages build | T | Pages workflow build succeeded 47548010770 at 35589c8. Web f8634d8 / CI 47618555191: .github/workflows/pages.yml and scripts/build.mjs completed; deploy skipped. |
| J26 | Cloudflare local D1 gate | T | Local D1 47548010830: 85/85. Web f8634d8 / CI 47618555164: tests/d1-checkout-runtime.mjs local integration result 115/115. |
| J27 | Bot locked npm dependencies | T | Bot integrated 5b38b73 / CI 47609050461 locked dependency installation including native scripts and mandatory release gate passed. |
| J28 | Native FFmpeg Opus gate | T | `scripts/native-release-gate.js`; a855955 / CI 47547917225: actual FFmpeg decodes generated WAV to PCM without external media. Isolated scope only. |
| J29 | Website candidate branch | T | GitHub branch release/final-stable-candidate at 2096a70 prior to checklist. Observed exact website candidate head f8634d83aea4df6d8ccf9a481b9dde46532664f0 before this documentation update. |
| J30 | Bot candidate branch | T | GitHub branch release/final-stable-candidate at 1263a23. Observed exact bot candidate head b2ec61acb9581b41c081d9f23dee009fea0929d3. |
| J31 | Cross-repository SHA pin | T | Bot .github/workflows/finance-contract.yml pinned website 35589c8; paired CI 47549078047 success. |
| J32 | Safe main promotion | B | Main promotion held until approved gates. |
| J33 | Protected deployment approval | B | Protected release approval pending. |
| J34 | Cloudflare final deployment | B | Production deployment deliberately held. |
| J35 | Railway final deployment | B | Production deployment deliberately held. |
| J36 | Single replica persistent volume | T | Bot aa5d86d / CI 47609881745; #267 Railway defaults to mounted volume and refuses ephemeral override. Related config safety; actual replica count/volume state not verified. Exact inspected test location(s): src/tests/persistentStorage.test.js. Railway production environment readback 2026-12-06: one configured replica, persistent nexoraid-bot-volume mounted at /data/nexoraid, 500 MB, live, no staged changes. Candidate deployment still pending. |
| J37 | Railway runtime health | T | Bot f98e1aa / CI 47610357944 #149 maintenance startup does not initialize Discord/storage; #217 health probe safe on unavailable backend; Railway read-only deployment inspection 2026-12-06 shows SUCCESS e3f30a4 deployment 7551304e-1c5c-43cf-9c93-0c767cc37d89, not candidate. Runtime Discord health pending. Exact inspected test location(s): src/tests/maintenanceStartup.test.js. Railway provider health readback 2026-12-06: online, 1/1 running, zero crashed, zero warning/critical, no pending work, old deployment 7551304e-1c5c-43cf-9c93-0c767cc37d89. This does not prove live Discord readiness. |
| J38 | Website runtime health | T | Web aa606be / CI 47610329601 #145–146 readiness rejects maintenance/drift; production drift run 47594758656 job 145909026087 reports old c4787ba schema27 database_ready=true, maintenance=true, public_ready=false. Candidate production health pending. Exact inspected test location(s): tests/deployment-verification.test.mjs. |
| J39 | Deployment drift monitoring | T | Web dbd9c3b / CI 47609500922: #145 release health distinguishes maintenance from public launch, #146 rejects wrong SHA and degraded readiness; historical production release drift run 47594758656 failed as designed. Exact candidate live parity still blocked. Exact inspected test location(s): tests/deployment-verification.test.mjs. |
| J40 | Maintenance control release gate | T | `v4/worker.mjs`; 35589c8 / CI 47548010770: public launch gate rejects maintenance, catalog drift, OAuth failure and release mismatch. Isolated scope only. |

## K — Testing dan final acceptance (46)

Source navigation: web: tests/browser.mjs, tests/portal-backend-e2e.mjs, tests/d1-checkout-runtime.mjs; bot: src/tests, .github/workflows/finance-contract.yml; v4/SESSION-08-AUDIT-EVIDENCE.md.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| K01 | Master checklist individual | T | This reconstructed 373-row checklist, commit 89ce41e; count verified. |
| K02 | Traceability source per fitur | B | Per-item source traceability incomplete. Acceptance checker now emits group and missing textual pointer diagnostics; not source verification. |
| K03 | Acceptance test per fitur | B | Per-item acceptance incomplete. Latest named regression pointers recorded where observed; individual acceptance remains incomplete. |
| K04 | Website source unit suite | T | Website 47548010770: 324/324. Web f8634d8 / CI 47618555191: package.json npm test 377/377. |
| K05 | Bot source unit suite | T | Bot 47547917225: 451/451. Bot b2ec61a / CI 47618777148: 465/465. |
| K06 | D1 real local suite | T | Local D1 47548010830: 85/85. Web f8634d8 / CI 47618555164: local D1 115/115. |
| K07 | Security regression suite | T | Security jobs 145760971145 and 145761171092 succeeded. |
| K08 | Native dependency smoke | T | Bot mandatory release gate 47547917225 succeeded. |
| K09 | Public link and asset checks | T | Web 5a1b63e / CI 47609862778; build verified 16908 local links/assets across 514 generated pages including 501 service pages. Web f8634d8 / CI 47618555191: scripts/build.mjs verified 16908 links/assets, 514 pages. |
| K10 | Portal raw shell budget | T | `tests/browser.mjs`; 35589c8 / CI 47548010770: Portal raw shell bytes: 153343. Isolated only. |
| K11 | Responsive 320px | T | tests/browser.mjs; website CI 47552637881 (330/330): actual responsive role dashboard checks at 320px. Isolated scope. |
| K12 | Responsive mobile | T | tests/browser.mjs; website CI 47552637881 (330/330): actual responsive role dashboard checks at 390px. Isolated scope. |
| K13 | Responsive tablet | T | tests/browser.mjs; website CI 47552637881 (330/330): actual responsive role dashboard checks at 768px. Isolated scope. |
| K14 | Responsive desktop | T | tests/browser.mjs; website CI 47552637881 (330/330): actual responsive role dashboard checks at 1440px. Isolated scope. |
| K15 | Five-role browser E2E | T | `tests/portal-backend-e2e.mjs`; 35589c8 / CI 47548010770: Five-role browser backend E2E passed. Isolated only. |
| K16 | Revoked-session browser E2E | T | `tests/portal-backend-e2e.mjs`; 35589c8 / CI 47548010770: Revoked session browser E2E passed. Isolated only. |
| K17 | Offline browser E2E | T | Web 5a1b63e / CI 47609862778; tests/browser.mjs invokes tests/portal-offline-e2e.mjs: caches only portal-offline shell, offline account absent/API fails, reconnect restores login, no writes. Chromium passed. |
| K18 | Checkout replay E2E | T | `tests/portal-backend-e2e.mjs`; 35589c8 / CI 47548010770: Portal backend E2E passed: nonmember OAuth fixture, checkout before joining, persistent D1/outbox, replay. Isolated only. |
| K19 | Concurrent inventory E2E | T | `v4/catalog-inventory.mjs`; 35589c8 / CI 47548010770: finite catalog stock candidate reserves, prevents oversell, consumes on completion and releases on cancellation. Isolated scope only. |
| K20 | Payment correction E2E | T | tests/direct-payment-correction-candidate.test.mjs; website CI 47552637881 (330/330): schema 28 actual wrong transfers fixture and stale proof revision; isolated only. Isolated scope. |
| K21 | Dispatch concurrency E2E | T | `v4/worker-dispatch.mjs`; 35589c8 / CI 47548010770: SQLite dispatch skips twenty self-assignment-only orders and rejects conflicting ticket identity. Isolated scope only. |
| K22 | Permission snapshot contract | T | `v4/assignment-access-snapshot.mjs`; 35589c8 / CI 47548010770: permission snapshot includes all acknowledged orders, is scoped and read-only. Isolated scope only. |
| K23 | Closure fence E2E | T | `tests/portal-backend-e2e.mjs`; 35589c8 / CI 47548010770: Closure fence E2E passed. Isolated only. |
| K24 | Closure tombstone contract | T | `src/services/webTicketClosure.js`; a855955 / CI 47547917225: restart cancels only canonically tombstoned unfenced closure, without Discord effects. Isolated scope only. |
| K25 | Worker handoff contract | T | tests/worker-handoff.test.mjs; website CI 47552637881 (330/330): owner handoff preserves prior evidence, excludes busy/OFF, locks commission and never charges fee to worker. Isolated scope. |
| K26 | Payout and report regression | T | `v4/payout-overview.mjs and v4/financial-report.mjs`; 35589c8 / CI 47548010770: payout balance and paginated requests are one consistent, role-scoped read. Isolated scope only. |
| K27 | Cross-repo finance contract | T | Bot cross-repo finance UAT 47549078047 succeeded at 1263a23, website 35589c8. |
| K28 | Cross-repo ticket contract | T | Bot cross-repo ticket UAT 47549078047 succeeded at 1263a23, website 35589c8. |
| K29 | Actual Discord OAuth UAT | B | Live UAT pending. |
| K30 | Actual nonmember checkout UAT | B | Live UAT pending. |
| K31 | Actual Discord role matrix UAT | B | Live UAT pending. |
| K32 | Actual QRIS verification UAT | B | Owner-confirmed static QR and identical website asset verified (C19). Actual transfer, actual settlement readback and Owner invoice verification not performed. |
| K33 | Actual auto-ticket UAT | B | Live Discord UAT pending. |
| K34 | Actual assignment ON OFF UAT | B | Live assignment UAT pending. |
| K35 | Actual ticket close reopen delete UAT | B | Live closure UAT pending. |
| K36 | Actual legacy ticket safety review | B | Live legacy safety review pending. |
| K37 | Actual transcript archive UAT | B | Live transcript archive UAT pending. |
| K38 | Actual music listener UAT | B | Actual listener UAT pending. |
| K39 | Actual seller policy acceptance | B | Owner policy 5% default and optional dual role confirmed. Candidate grant, rate, attribution, review and earning/reservation workflow passed fe147ae CI 47616461663. New isolated transfer simulation pending CI; real accrual, fractional rounding, reversal, cash recording and policy/production acceptance remain open. Web f8634d8 / CI 47618555191: tests/direct-checkout.test.mjs covers synthetic transfer/refund and investor isolation; cross-repository CI 47618777197 passed. Actual ledger activation/rounding/reversal/policy remain open. |
| K40 | Actual investor policy acceptance | B | Actual investor agreement and basis acceptance pending. |
| K41 | Production-derived restore verification | B | Production-derived restore pending. Bot b2ec61a / CI 47618777148: src/tests/isolatedRestore.test.js synthetic restore passed; no production-derived restore. |
| K42 | Fresh Start cutover approval | B | Owner cutover authorization pending. |
| K43 | Exact deployed SHA parity | B | Deployment SHA parity not yet established. |
| K44 | Production smoke test | B | Final production smoke pending. |
| K45 | Maintenance OFF verification | B | Maintenance OFF explicitly held. |
| K46 | Final Owner signoff 373/373 | B | Final owner acceptance pending. |

Total: 373 requirements. See SESSION-08-AUDIT-EVIDENCE.md and MASTER-PLAN-CURRENT.md for independently verified CI and known blockers. Promotion requires exact candidate pair, unresolved policy decisions, controlled UAT, external backup and restore, approved Fresh Start cutover, and actual production verification.

## Consolidated acceptance baseline (2026-12-06 WIB)

This is the sole active 373-item register for the integrated candidate. The main-branch `RECONSTRUCTED-373-ACCEPTANCE.md` is preserved as historical evidence, not a second target list. IDs differ; do not sum the counts. Nine previously unchecked requirements above now have related regression evidence from main. Other main evidence overlaps existing T rows or is narrower than the canonical requirement; retain it without increasing the count. All T entries remain scoped related evidence, not live or exhaustive acceptance. Revalidate the integrated candidate pair before promotion.

Main policy caveat: the current engine applies 40/60 to other joki pairs too. The Fadly/Rizki directional criteria are scoped to those fixtures; broader policy still needs Owner confirmation. Do not silently change existing settlements. Candidate product-image and other rollout flags remain disabled unless independently approved. No production migration, deployment or maintenance change is authorized by this consolidation.

Integrated main baseline `d193d4d53e4d14a5375ccd5348e1bb18f6c12135` with candidate `f86cfa093501151d55abd0ac913220aace7bbf82`: retain candidate canonical cart-shape and payout-overview implementations instead of redundant equivalent modules; carry over main request-body hardening, additional replay/cart/payout regression coverage and both-origin browser checks. Correct duplicate D1 fixture token, without changing the real session uniqueness constraint. CI on the integrated revision remains pending.

## Integrated gate readback (2026-12-06 WIB)

Exact tested pair: web `a4667d7bfd2c1c0d9d98ea2cee8f989237e21b0d`, bot `5b38b7341d733c91469a30069d6ec3ba21080239`.

- Website [source/browser/security](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47609023385): 342/342 unit tests, Chromium and security success; deployment skipped on candidate.
- [Local D1](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47609023418): 115/115 runtime assertions, local restore, isolated migration and security success; duplicate fixture session hash regression resolved; deployment skipped on candidate.
- Bot [mandatory gate](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47609050461): 460/460, locked dependency/native release gate success.
- [Cross-repository](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47609050403): 43/43, exact website pin, synthetic finance and ticket contract success; no actual Discord transport or money movement.

19 new T rows above are individually mapped to related evidence on the integrated pair, not new live acceptance. Counts now 249 T, 37 B, 87 U. External blockers remain open. A green local gate does not authorize promotion, migration, release or maintenance OFF.

Run `node v4/check-acceptance.mjs` to validate all IDs, counts, state vocabulary and nonempty evidence fields and list blockers; this structural validation cannot certify that evidence is truthful or complete. K02/K03 stay B until each requirement has complete acceptance evidence.

## Integrated acceptance sweep — 2026-12-06 WIB

Previously integrated exact pair web `dbd9c3b0eae6af589be1b14c9f4aa6d13e5219d3` and bot `9de0d124a8e573a4b22e3c71fb50f3dd25a04300` passed [website CI](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47609500922) 348/348, [local D1](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47609500910) 115/115, [bot CI](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47609522898) 460/460, and [cross-repo UAT](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47609522830). Candidate deploy jobs skipped. 33 newly mapped related test criteria, 1 code-confirmed candidate with test pending. No production acceptance or new commercial policy. The oversized music batch fix is commit `6baefa4959407f13ea600a1c258477bc6c62e83c`; exact new-head test required before promoting G16 to T. All 37 B entries remain blocked; do not use isolated coverage as proof of real QRIS, live Discord, financial reconciliation, credential custody, production-derived backup or release approval.

## Consolidated evidence sweep — 2026-12-06 WIB

Exact previously tested web `5a1b63e0e26ec354c1489392c25f0dfc76632ae9`, bot `aa5d86d2314dcb3047da17cbadf23bb6e45a45cd`: [website CI](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47609862778) 348/348 and 16908 verified links/assets, [local D1](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47609862757) 115/115, [bot CI](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47609881745) 461/461 incl oversized queue regression, [cross-repo](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47609881730) 43/43. No deploy on candidate. Added 43 related-evidence mappings plus G16 C→T. New regression coverage for supplier withdrawal API (role, overdraw, duplicate, audit), capped final investor distribution and malformed inputs, actual foreign key enforcement and handoff index columns; new-head CI pending. No policy changes or new production transactions. 326 T, 10 U, 37 B. Existing 37 release/external blockers remain, and T is not full acceptance.

## Final unchecked-item sweep — 2026-12-06 WIB

Exact baseline web `aa606bed47d2310d37f7e19e194af51fb259d556`, bot `f98e1aa9bd65921fdae5558ffbe84919deb0ba0f`: [web CI](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47610329601) 350/350, [D1](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47610329603) 115/115, [bot](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47610357944) success and [cross-repo](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47610357946) success. Prior supplier withdrawal, principal cap, foreign key and index regressions now passed. Five remaining rows have related evidence and five have source-confirmed pending regressions. No unchecked IDs remain, but K02/K03 remain blocked for exhaustive per-feature acceptance. 37 B entries not closed. Existing target names are documented, not proof of current provider contents. Production currently old; do not promote or mutate without existing gate approvals.

## Last pending regressions — 2026-12-06 WIB

Exact tested web `efb7a9114c290b2280fe4dedb3c8cbd1f64f4b94`: [source/browser/security](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47610886456) 351/351, [D1](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47610886521) 115/115, candidate deploy skipped. Prior web d4cf0c5 failed because archive fixture omitted service_id binding; fixed fixture without relaxing schema or assertions. Bot 2c88bf3 [CI](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47610795947) and [cross-repo](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47610795956) passed with web d4cf0c5; re-pin to latest website before final acceptance. All 336 non-blocked criteria now have related isolated evidence, not exhaustive acceptance. Inspected explicit test locations added for 26 rows; K02/K03 still blocked pending complete per-requirement acceptance. Railway read-only provider observation: 1/1 running, 500 MB live volume, no staged work; list-service-backups returned no registered volume backups and no schedules. This is not proof of absent external encrypted backups; J16/J19/K41 remain blocked. No changes to production.

See [FINAL-BLOCKER-EXECUTION.md](FINAL-BLOCKER-EXECUTION.md) for the remaining dependency order and exact evidence requirements.

## Owner QRIS verification — 2026-12-06 WIB

Owner supplied the official static QRIS image in chat. The image was decoded locally using OpenCV and its EMV CRC16-CCITT was independently checked. Merchant identity and the entire 57×57 QR matrix exactly match the existing website SVG (zero differing modules). No new payment destination, QR payload, production setting, or financial transaction was introduced. Added regression pinning the verified asset bytes. C19 moves to T on direct evidence; K32 actual payment UAT remains B. 337 T / 36 B / 0 C / 0 U. New-head CI pending.

## Owner Seller policy clarification — 2026-12-06 WIB

See [SELLER-POLICY-OWNER.md](SELLER-POLICY-OWNER.md). Policy basis clarified; D21, D22, H08, K39 remain blocked until permission, attribution, rates, settlement/refund and acceptance evidence are complete. No financial entries or role grants created. 337 T / 36 B unchanged.

## Seller default rate approval — 2026-12-06 WIB

Owner explicitly approved default 5% editable per eligible SKU from Owner dashboard and confirmed two existing workers originated from Seller. Candidate calculation uses default 500 basis points, explicit override incl 0%, and rejects invalid categories and rates. Fractional-rupiah rounding remains open. Not connected to ledger or dashboard yet. No account mapping, grant or payment created. Four Seller B items remain pending implementation/acceptance; overall counts unchanged. CI pending.

## Seller rate management candidate — 2026-12-06 WIB

Owner-only GET/POST `/api/business/seller-rates`, candidate append-only rate revisions, compare-and-set revision, audit event, default 500 basis points and per-SKU override including 0%, gated Owner dashboard. Uses existing canonical GTA classification and excludes Join Seller, parents and non-orderable catalog entries. Candidate schema and explicit flag are not production enabled. This does not accrue or pay commissions; no blocker closed. New CI pending.

## Dual-role Seller program candidate — 2026-12-06 WIB

Previous exact web 9ba7bde CI 47613815544 passed 365/365, D1 47613815525 passed 115/115; exact bot ab7aa6f CI 47614069631 passed 463/463 and contract 47614069637 passed 43/43. Added candidate program capability with append-only grant/revoke revision, fresh Discord verification, DB recheck, atomic audit/session revocation, separate worker role and one logical mod-menu entitlement. Owner and account candidate UI. Candidate only, no real grants, no revenue, no production migration. All 36 B remain pending; 337 T unchanged. New tests pending CI.

## Seller attribution candidate — 2026-12-06 WIB

Added isolated Owner-only attribution API, immutable one-order snapshot of seller, fee-exclusive sale base, rate and revisions, eligibility recheck, audit and private self-history. UI guarded; refund review flagged. Pre-payment manual attribution is an implementation choice for isolated testing, not a new earning/reversal policy. No accrual/payout enabled; D21/D22/H08/K39 remain B. 337 T / 36 B unchanged.

## Commission review and portal performance candidate — 2026-12-06 WIB

Web 67cc2bb source tests passed 372/372, but browser build failed raw shell budget 153923 > 153600 bytes. Extracted Seller account panel to existing lazy module without increasing budget. Added candidate commission review journal, exact receipt and settlement matching, no refund/claim, fee-exclusive bound, duplicate prevention, append-only audit, explicit nonpayable status and private query. New CI required. D21/D22/H08/K39 stay B; 337 T / 36 B unchanged. No production financial writes.

## Seller ledger and payout reservation candidate — 2026-12-06 WIB

Prior exact web 072d873 source/browser/security CI 47615816506 and local D1 47615816616 passed; bot 1572706 CI 47615847968 and cross-repo 47615848036 passed. Added isolated append-only journal, scoped sales statistics, one active full-order reservation, Owner approval/rejection, atomic audit and refund hold, no paid/transfer route. Existing commission and cash ledgers untouched. Extended end-to-end synthetic receipt/settlement/refund tests; new-head CI pending. 337 T / 36 B unchanged pending verification and actual policy/production acceptance.

## Seller payout transfer simulation — 2026-12-06 WIB

Previous exact web fe147ae CI 47616461663 and D1 47616461626 success; bot ef4a1fb CI 47616488252 and cross-repo 47616488197 success. D21 moves to T based on scoped actual synthetic statistics assertions, not production approval. New synthetic paid record, independent flag, append-only audit, duplicate cross-ledger references, closed-period protection, refund exposure and candidate cash view added. No money transferred or production migration. New-head CI pending. 338 T / 35 B / 0 C / 0 U.

## Financial reconciliation candidate — 2026-12-06 WIB

Exact web 14fd025 CI 47617107716 and D1 47617107624 passed, bot b964239 CI 47617128850 and cross-repo 47617128826 passed. Implemented separate Owner-only synthetic reconciliation snapshot for cost completeness, seller commission recognition vs cash payout, refund exposure, and audit flags. H05/H43/K40 remain B pending real costs, reconciled actual profit, and investor agreement; D22/H08/K39 remain B pending acceptance and real accounting. 338 T / 35 B unchanged. New-head CI pending.

## Reconciliation hardening — 2026-12-06 WIB

Exact web `f650e7c` [source/browser/security](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47618118300) passed; [local D1](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47618118288) still running at inspection. Added WIB month boundary and late recognition flags. Follow-up candidate commit adds a fail-closed actual investor distribution fence at API, atomic insert, isolated SQL trigger and Owner UI; regression covers disabled flags with persisted candidate schema and direct SQL bypass. No production migration or financial entries. New CI pending. 338 T / 35 B unchanged; H05/H43/K40 remain blocked pending actual financial acceptance.

Backup candidate hardening: owner-side finance backup validates exactly one DB binding regardless of array position, strict database UUID/name/origin, no alias to the target, and pins config bytes across source queries/export/evidence. Added synthetic target-selection and config drift regression; CI pending. No real backup, restore, credential access or production changes. J15/J19/K41 remain blocked until owner-side external evidence exists.

## Latest exact candidate CI evidence — 2026-12-06 WIB

Web f8634d83aea4df6d8ccf9a481b9dde46532664f0: [source/browser/security](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47618555191) 377/377; [local D1](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47618555164) 115/115; candidate deployments skipped. Bot b2ec61acb9581b41c081d9f23dee009fea0929d3: [bot CI](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47618777148) 465/465; [cross-repo](https://github.com/NEXORAID-ID/nexoraid-bot/actions/runs/47618777197) passed with exact website pin. Latest evidence appended to relevant item rows, no state promotions. Structural checker adds nonauthoritative textual gap diagnostics. 338 T / 35 B remain; no live acceptance.

Seller candidate follow-up: web 70e92a8 [source/browser/security](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47619031703) and [local D1](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47619031696) passed. New candidate ledger disjoint status buckets, persisted transfer detection, timestamp ordering and investor-trigger readiness regression; new CI pending. D22/H08/K39 remain blocked on actual policy, rounding and production acceptance. 338 T / 35 B unchanged.

Seller attribution follow-up: web 6007f59 [source/browser/security](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47619357181) and [local D1](https://github.com/NEXORAID-ID/nexoraid-id.github.io/actions/runs/47619357185) passed. New isolated SQL attribution insert guard, readiness, receipt refund exclusions and review chronology regression; CI pending. No live acceptance; 338 T / 35 B unchanged.
