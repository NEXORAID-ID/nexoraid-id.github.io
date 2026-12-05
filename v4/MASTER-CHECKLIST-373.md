# NEXORAID / HYPEBOTX — 373-feature acceptance checklist (reconstructed)

Owner-approved reconstruction after original item-level text could not be recovered. Category counts match the surviving A–K totals. This is a new acceptance baseline, not the recovered original wording. Do not infer that a listed requirement is implemented. Each item remains UNVERIFIED until exact source, named regression or appropriate live evidence, and acceptance result are attached. Some release items require Owner action or actual production acceptance. No invented business prices or terms. Do not deploy or activate Fresh Start merely because this checklist exists.

Status vocabulary: U = unchecked individual requirement; C = code confirmed, test pending; T = isolated acceptance passed; L = live acceptance passed where required; B = blocker. Counts at creation: 373 U, zero individually certified. Existing 860/860 checks and A01–A85 audit remain separate evidence, not a feature count. IDs are newly assigned. For each item, record exact source path/commit, test name/run and remaining gap before changing status. Group pointers below are navigation only, not per-item proof.

## A — Absensi dan distribusi (19)

Source navigation: web: v4/worker-dispatch.mjs, v4/worker-handoff.mjs, v4/workspace.mjs; bot: workerPresence, attendancePanelSetup, workerAssignmentNotice.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| A01 | Absensi ON dashboard | U | — |
| A02 | Absensi OFF dashboard | U | — |
| A03 | Panel absensi Discord | U | — |
| A04 | Tombol ON Discord | U | — |
| A05 | Tombol OFF Discord | U | — |
| A06 | Sinkronisasi status web–Discord | U | — |
| A07 | Validasi role penjoki | U | — |
| A08 | Pengecualian akun suspended | U | — |
| A09 | Deteksi available | U | — |
| A10 | Deteksi busy per tiket | U | — |
| A11 | Kapasitas per penjoki | U | — |
| A12 | Random assignment eligible | U | — |
| A13 | Load balancing | U | — |
| A14 | Antrean order lunas | U | — |
| A15 | Dispatch ketika kembali ON | U | — |
| A16 | Atomic assignment dan pencegahan duplikat | U | — |
| A17 | OFF tidak membatalkan assignment | U | — |
| A18 | Recovery assignment restart | U | — |
| A19 | Riwayat distribusi dan audit | U | — |

## B — Website, akun dan katalog (24)

Source navigation: web: v4/worker.mjs, v4/membership.mjs, v4/customer.mjs, v4/business.mjs, v4/catalog-inventory.mjs.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| B01 | Homepage marketplace | U | — |
| B02 | Navbar dan footer | U | — |
| B03 | Login Discord OAuth PKCE | U | — |
| B04 | Login nonmember | U | — |
| B05 | Redirect beranda setelah login | U | — |
| B06 | Session persisten | U | — |
| B07 | Logout aman | U | — |
| B08 | Profil pengguna | U | — |
| B09 | Role mapping canonical | U | — |
| B10 | Registrasi dan approval Seller | U | — |
| B11 | Katalog GTA Legacy | U | — |
| B12 | Katalog GTA Enhanced | U | — |
| B13 | Katalog layanan nonjoki | U | — |
| B14 | Kategori produk | U | — |
| B15 | Subkategori produk | U | — |
| B16 | Varian SKU | U | — |
| B17 | Pencarian katalog | U | — |
| B18 | Filter dan sorting | U | — |
| B19 | Detail produk | U | — |
| B20 | Pengelolaan gambar produk | U | — |
| B21 | Pengelolaan produk dan status aktif | U | — |
| B22 | Harga jual dan promo | U | — |
| B23 | Stok dan kuota produk | U | — |
| B24 | Link katalog Discord | U | — |

## C — Checkout, pembayaran dan order (33)

Source navigation: web: v4/customer.mjs, v4/shared-cart.mjs, v4/operations.mjs, v4/order-transition.mjs, v4/workspace.mjs.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| C01 | Add to cart | U | — |
| C02 | Buy Now | U | — |
| C03 | Edit kuantitas | U | — |
| C04 | Hapus item | U | — |
| C05 | Keranjang lintas perangkat | U | — |
| C06 | Revision keranjang server | U | — |
| C07 | Validasi SKU | U | — |
| C08 | Validasi kapasitas | U | — |
| C09 | Snapshot harga atomik | U | — |
| C10 | Konfirmasi harga berubah | U | — |
| C11 | Idempotency checkout | U | — |
| C12 | Pencegahan order ganda | U | — |
| C13 | Recovery draft setelah reload | U | — |
| C14 | Recovery receipt tanpa membuat order | U | — |
| C15 | Ringkasan pembayaran | U | — |
| C16 | Biaya layanan Rp500 per invoice | U | — |
| C17 | Invoice otomatis | U | — |
| C18 | Nomor invoice unik | U | — |
| C19 | QRIS static resmi | U | — |
| C20 | Upload bukti pembayaran | U | — |
| C21 | Penyimpanan bukti privat | U | — |
| C22 | Validasi nominal pembayaran | U | — |
| C23 | Owner verifikasi pembayaran | U | — |
| C24 | Owner tolak bukti | U | — |
| C25 | Revisi bukti saat review | U | — |
| C26 | Cicilan dan pembayaran sebagian | U | — |
| C27 | Kekurangan pembayaran wajib lunas | U | — |
| C28 | Kelebihan bayar dicatat | U | — |
| C29 | Status order pending hingga terminal | U | — |
| C30 | Riwayat status | U | — |
| C31 | Pembatalan sesuai kebijakan | U | — |
| C32 | Owner finalisasi penyelesaian | U | — |
| C33 | Arsip order batal belum dibayar | U | — |

## D — Dashboard dan UI/UX (35)

Source navigation: web: v4/portal.mjs, v4/portal-core.mjs, v4/portal-ui.mjs, v4/portal.css, v4/operations.mjs.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| D01 | Owner overview omzet | U | — |
| D02 | Owner laporan laba dengan cakupan biaya | U | — |
| D03 | Owner pengelolaan pesanan | U | — |
| D04 | Owner produk dan harga | U | — |
| D05 | Owner pengelolaan pengguna | U | — |
| D06 | Owner pengelolaan penjoki dan seller | U | — |
| D07 | Owner pengaturan operasional | U | — |
| D08 | Management monitoring pesanan | U | — |
| D09 | Management monitoring absensi | U | — |
| D10 | Management statistik pekerjaan | U | — |
| D11 | Management monitoring tiket | U | — |
| D12 | Management eskalasi masalah | U | — |
| D13 | Penjoki profil dan availability | U | — |
| D14 | Penjoki pekerjaan ditugaskan | U | — |
| D15 | Penjoki riwayat pekerjaan | U | — |
| D16 | Penjoki penghasilan dan payout | U | — |
| D17 | Penjoki pelaporan kendala | U | — |
| D18 | Seller profil dan status | U | — |
| D19 | Seller katalog layanan | U | — |
| D20 | Seller riwayat transaksi | U | — |
| D21 | Seller statistik penjualan | U | — |
| D22 | Seller komisi dan payout sesuai policy | U | — |
| D23 | Customer profil | U | — |
| D24 | Customer order aktif dan riwayat | U | — |
| D25 | Customer tracking dan invoice | U | — |
| D26 | Customer upload bukti dan refund history | U | — |
| D27 | Customer bantuan dan link tiket | U | — |
| D28 | Global search sesuai role | U | — |
| D29 | Filter dan pagination | U | — |
| D30 | Kalender jadwal operasional | U | — |
| D31 | Loading empty error state | U | — |
| D32 | Toast dan dialog konfirmasi | U | — |
| D33 | Responsive mobile tablet desktop | U | — |
| D34 | Dark mode dan aksesibilitas | U | — |
| D35 | PWA installable dan fallback offline | U | — |

## E — Discord ticket system (48)

Source navigation: web: v4/ticket-queue.mjs, v4/ticket-lifecycle.mjs, v4/ticket-closure-fence.mjs, v4/assignment-access-snapshot.mjs; bot: src/jobs/webTicketJob.js, src/services/ticketService.js, webTicketClosure, ticketLifecycleControls.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| E01 | Auto-ticket dari checkout | U | — |
| E02 | Tiket setelah join terverifikasi | U | — |
| E03 | Satu customer satu tiket aktif | U | — |
| E04 | Beberapa order satu tiket | U | — |
| E05 | Satu embed per order | U | — |
| E06 | ID pesan canonical | U | — |
| E07 | Mapping guild customer channel ticket | U | — |
| E08 | Kategori OPEN TICKET resmi | U | — |
| E09 | Overflow kategori | U | — |
| E10 | Permission customer | U | — |
| E11 | Permission Owner | U | — |
| E12 | Permission Management | U | — |
| E13 | Permission penjoki assigned | U | — |
| E14 | Pencabutan akses penjoki lama | U | — |
| E15 | Pencegahan Administrator bypass | U | — |
| E16 | Marker scoped ACL | U | — |
| E17 | Jurnal permission | U | — |
| E18 | Recovery permission intent | U | — |
| E19 | Snapshot complete | U | — |
| E20 | Snapshot revoke-only | U | — |
| E21 | Pengamanan delivery saat ACL berubah | U | — |
| E22 | Assessment migrasi tiket existing | U | — |
| E23 | Migrasi terminal dengan persetujuan Owner | U | — |
| E24 | Recovery migrasi | U | — |
| E25 | Lease acquisition atomik | U | — |
| E26 | Lease renewal | U | — |
| E27 | ACK idempotent | U | — |
| E28 | Retry backoff | U | — |
| E29 | Recovery channel create | U | — |
| E30 | Recovery message send | U | — |
| E31 | Sinkronisasi status order | U | — |
| E32 | Sinkronisasi pembayaran | U | — |
| E33 | Notifikasi assignment | U | — |
| E34 | Notifikasi pengalihan | U | — |
| E35 | Notifikasi tenggat | U | — |
| E36 | Owner tombol verifikasi pembayaran | U | — |
| E37 | Owner tombol verifikasi penyelesaian | U | — |
| E38 | Owner close ticket | U | — |
| E39 | Owner reopen ticket | U | — |
| E40 | Owner delete ticket | U | — |
| E41 | Closure fence checkout | U | — |
| E42 | Recovery closure setelah restart | U | — |
| E43 | Tombstone closure intent | U | — |
| E44 | Transcript otomatis | U | — |
| E45 | Verifikasi receipt transcript | U | — |
| E46 | Arsip sebelum delete | U | — |
| E47 | Perlindungan tiket legacy | U | — |
| E48 | Audit missing channel dan mapping konflik | U | — |

## F — Fitur pendukung bot (25)

Source navigation: bot: src/app.js, src/handlers, src/commands, docs/session19-reliability.md.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| F01 | Welcome system | U | — |
| F02 | Onboarding member | U | — |
| F03 | Verifikasi member | U | — |
| F04 | Self-role panel | U | — |
| F05 | Role synchronization | U | — |
| F06 | Role ID canonical | U | — |
| F07 | Testimonial channel | U | — |
| F08 | Mention testimonial aman | U | — |
| F09 | Announcement | U | — |
| F10 | Notification center | U | — |
| F11 | Slash command registration | U | — |
| F12 | Button handling | U | — |
| F13 | Modal handling | U | — |
| F14 | Select menu handling | U | — |
| F15 | Embed management | U | — |
| F16 | Format nama channel | U | — |
| F17 | Moderation permission | U | — |
| F18 | Private moderation log | U | — |
| F19 | Flood protection | U | — |
| F20 | Rate limiting interaksi | U | — |
| F21 | Error handling tanpa rahasia | U | — |
| F22 | Health command | U | — |
| F23 | Command inventory | U | — |
| F24 | Giveaway community workflow | U | — |
| F25 | Restart recovery fitur pendukung | U | — |

## G — Music system (24)

Source navigation: bot: src/services/musicService.js, src/services/musicSafety.js, src/services/playbackGuard.js, src/integrations/audioRuntime.js.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| G01 | Play lagu | U | — |
| G02 | Search track | U | — |
| G03 | Validasi URL | U | — |
| G04 | Queue lagu | U | — |
| G05 | Now playing | U | — |
| G06 | Pause | U | — |
| G07 | Resume | U | — |
| G08 | Skip | U | — |
| G09 | Stop | U | — |
| G10 | Leave | U | — |
| G11 | Volume | U | — |
| G12 | Loop | U | — |
| G13 | Izin DJ dan staff | U | — |
| G14 | Kontrol voice channel yang sama | U | — |
| G15 | Rate limit request | U | — |
| G16 | Batas queue | U | — |
| G17 | Cancel extraction saat pindah voice | U | — |
| G18 | Cancel extraction saat shutdown | U | — |
| G19 | Voice connection recovery | U | — |
| G20 | Idle queue cleanup | U | — |
| G21 | PCM 48 kHz stereo dan native Opus | U | — |
| G22 | Buffer underrun recovery | U | — |
| G23 | Verifikasi stutter tempo dan latency langsung | U | — |
| G24 | Durable queue dan restart recovery | U | — |

## H — Financial management (49)

Source navigation: web: v4/operations.mjs, v4/workspace.mjs, v4/business.mjs, v4/cash-ledger.mjs, v4/financial-report.mjs, v4/payout-overview.mjs, v4/worker-handoff.mjs.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| H01 | Buku kas pemasukan | U | — |
| H02 | Buku kas pengeluaran | U | — |
| H03 | Opening cash | U | — |
| H04 | Omzet kotor | U | — |
| H05 | Laba bersih dengan biaya lengkap | U | — |
| H06 | Pendapatan Owner | U | — |
| H07 | Pendapatan penjoki | U | — |
| H08 | Pendapatan Seller resale | U | — |
| H09 | Harga modal produk | U | — |
| H10 | Harga modal per order | U | — |
| H11 | Margin kontribusi | U | — |
| H12 | Komisi normal 60/40 | U | — |
| H13 | Transfer Fadly ke Rizki 40/60 | U | — |
| H14 | Transfer Rizki ke Fadly 40/60 | U | — |
| H15 | Fee nonjoki maksimal Rp10000 | U | — |
| H16 | Join Seller fee sesuai Owner | U | — |
| H17 | Biaya layanan Rp500 terpisah | U | — |
| H18 | Commission rounding | U | — |
| H19 | Commission snapshot immutable | U | — |
| H20 | Commission ledger | U | — |
| H21 | Histori assignment dan transfer | U | — |
| H22 | Payout request | U | — |
| H23 | Approval payout Owner | U | — |
| H24 | Payout paid terpisah dari approval | U | — |
| H25 | Saldo pencairan konsisten | U | — |
| H26 | Riwayat pencairan | U | — |
| H27 | Pencegahan payout ganda | U | — |
| H28 | Refund keputusan Owner | U | — |
| H29 | Refund sebagian | U | — |
| H30 | Refund penuh | U | — |
| H31 | Refund overpayment | U | — |
| H32 | Rekonsiliasi cicilan | U | — |
| H33 | Riwayat penerimaan | U | — |
| H34 | Riwayat koreksi pembayaran | U | — |
| H35 | Biaya operasional | U | — |
| H36 | Supplier deposit dan withdrawal | U | — |
| H37 | Supplier usage noncash | U | — |
| H38 | Investor capital ledger | U | — |
| H39 | Attest perjanjian investor | U | — |
| H40 | Distribusi 70/25/5 | U | — |
| H41 | Pengembalian modal sampai lunas | U | — |
| H42 | Policy setelah lunas | U | — |
| H43 | Validasi dasar laba investor | U | — |
| H44 | Periode kas ditutup | U | — |
| H45 | Referensi kas unik | U | — |
| H46 | Laporan harian bulanan tahunan | U | — |
| H47 | Export Excel | U | — |
| H48 | Export PDF dan CSV | U | — |
| H49 | Financial audit trail dan histori lama | U | — |

## I — Security dan permission (30)

Source navigation: web: v4/worker.mjs, v4/membership.mjs, v4/operations.mjs; bot: src/middlewares/permissionGuard.js, ownerPolicy, externalTicketGuard.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| I01 | RBAC lima role | U | — |
| I02 | Owner-only pembayaran | U | — |
| I03 | Owner-only finalisasi | U | — |
| I04 | Owner-only close reopen delete | U | — |
| I05 | Management batas finansial | U | — |
| I06 | Penjoki data assignment sendiri | U | — |
| I07 | Seller isolasi akun | U | — |
| I08 | Customer isolasi order | U | — |
| I09 | Exact guild role verification | U | — |
| I10 | Pencegahan spoof role | U | — |
| I11 | Account suspension | U | — |
| I12 | Session revocation | U | — |
| I13 | Session refresh role check | U | — |
| I14 | CSRF Origin validation | U | — |
| I15 | OAuth PKCE dan state | U | — |
| I16 | Machine key terpisah actor key | U | — |
| I17 | Credential rotation | U | — |
| I18 | No raw secret logging | U | — |
| I19 | CVE scan | U | — |
| I20 | Secret history scan | U | — |
| I21 | Public rate limit | U | — |
| I22 | OAuth rate limit | U | — |
| I23 | Bounded JSON parsing | U | — |
| I24 | Attachment MIME struktur dan ukuran | U | — |
| I25 | Attachment access control | U | — |
| I26 | Content Security Policy | U | — |
| I27 | Cache offline tanpa finansial | U | — |
| I28 | Retention review | U | — |
| I29 | Audit before/after | U | — |
| I30 | Maintenance mutation fence | U | — |

## J — Infrastruktur dan deployment (40)

Source navigation: web: .github/workflows/cloudflare-v4.yml, v4/scripts/fresh-start-check.mjs, v4/scripts/finance-backup.py; bot: .github/workflows/ci.yml, railpack.json.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| J01 | Cloudflare Worker configuration | U | — |
| J02 | Cloudflare D1 binding | U | — |
| J03 | Schema versioning | U | — |
| J04 | Migration inventory | U | — |
| J05 | Foreign key constraints | U | — |
| J06 | Index dan query integrity | U | — |
| J07 | Atomic D1 batch | U | — |
| J08 | Isolated testing database | U | — |
| J09 | Fresh Start target D1 existing | U | — |
| J10 | Fresh Start bot storage existing | U | — |
| J11 | Pencegahan target production testing | U | — |
| J12 | Read-only target preflight | U | — |
| J13 | Source obligation reconciliation | U | — |
| J14 | Preservasi histori lama | U | — |
| J15 | Encrypted external website backup | U | — |
| J16 | Encrypted external bot backup | U | — |
| J17 | Attachment backup integrity | U | — |
| J18 | Transcript backup integrity | U | — |
| J19 | Independent backup readback | U | — |
| J20 | Isolated restore drill | U | — |
| J21 | Migration rehearsal | U | — |
| J22 | Rollback plan | U | — |
| J23 | Exact migration digest evidence | U | — |
| J24 | Release secret custody | U | — |
| J25 | GitHub Pages build | U | — |
| J26 | Cloudflare local D1 gate | U | — |
| J27 | Bot locked npm dependencies | U | — |
| J28 | Native FFmpeg Opus gate | U | — |
| J29 | Website candidate branch | U | — |
| J30 | Bot candidate branch | U | — |
| J31 | Cross-repository SHA pin | U | — |
| J32 | Safe main promotion | U | — |
| J33 | Protected deployment approval | U | — |
| J34 | Cloudflare final deployment | U | — |
| J35 | Railway final deployment | U | — |
| J36 | Single replica persistent volume | U | — |
| J37 | Railway runtime health | U | — |
| J38 | Website runtime health | U | — |
| J39 | Deployment drift monitoring | U | — |
| J40 | Maintenance control release gate | U | — |

## K — Testing dan final acceptance (46)

Source navigation: web: tests/browser.mjs, tests/portal-backend-e2e.mjs, tests/d1-checkout-runtime.mjs; bot: src/tests, .github/workflows/finance-contract.yml; v4/SESSION-08-AUDIT-EVIDENCE.md.

| ID | Requirement | State | Exact evidence / blocker |
|---|---|---|---|
| K01 | Master checklist individual | U | — |
| K02 | Traceability source per fitur | U | — |
| K03 | Acceptance test per fitur | U | — |
| K04 | Website source unit suite | U | — |
| K05 | Bot source unit suite | U | — |
| K06 | D1 real local suite | U | — |
| K07 | Security regression suite | U | — |
| K08 | Native dependency smoke | U | — |
| K09 | Public link and asset checks | U | — |
| K10 | Portal raw shell budget | U | — |
| K11 | Responsive 320px | U | — |
| K12 | Responsive mobile | U | — |
| K13 | Responsive tablet | U | — |
| K14 | Responsive desktop | U | — |
| K15 | Five-role browser E2E | U | — |
| K16 | Revoked-session browser E2E | U | — |
| K17 | Offline browser E2E | U | — |
| K18 | Checkout replay E2E | U | — |
| K19 | Concurrent inventory E2E | U | — |
| K20 | Payment correction E2E | U | — |
| K21 | Dispatch concurrency E2E | U | — |
| K22 | Permission snapshot contract | U | — |
| K23 | Closure fence E2E | U | — |
| K24 | Closure tombstone contract | U | — |
| K25 | Worker handoff contract | U | — |
| K26 | Payout and report regression | U | — |
| K27 | Cross-repo finance contract | U | — |
| K28 | Cross-repo ticket contract | U | — |
| K29 | Actual Discord OAuth UAT | U | — |
| K30 | Actual nonmember checkout UAT | U | — |
| K31 | Actual Discord role matrix UAT | U | — |
| K32 | Actual QRIS verification UAT | U | — |
| K33 | Actual auto-ticket UAT | U | — |
| K34 | Actual assignment ON OFF UAT | U | — |
| K35 | Actual ticket close reopen delete UAT | U | — |
| K36 | Actual legacy ticket safety review | U | — |
| K37 | Actual transcript archive UAT | U | — |
| K38 | Actual music listener UAT | U | — |
| K39 | Actual seller policy acceptance | U | — |
| K40 | Actual investor policy acceptance | U | — |
| K41 | Production-derived restore verification | U | — |
| K42 | Fresh Start cutover approval | U | — |
| K43 | Exact deployed SHA parity | U | — |
| K44 | Production smoke test | U | — |
| K45 | Maintenance OFF verification | U | — |
| K46 | Final Owner signoff 373/373 | U | — |

Total: 373 requirements. See SESSION-08-AUDIT-EVIDENCE.md and MASTER-PLAN-CURRENT.md for independently verified CI and known blockers. Promotion requires exact candidate pair, unresolved policy decisions, controlled UAT, external backup and restore, approved Fresh Start cutover, and actual production verification.
