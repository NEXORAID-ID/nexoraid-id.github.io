# Session 13 — seller dashboard partial evidence

- Existing: Discord role + owner D1 grant, seller own-order scope, public/member catalog, owner role-change audit, own-order notifications, ledger-scoped historical settlements/payouts, search/filter/pagination.
- Added: self-scoped seller overview from existing orders and order_finance; no query parameter can select another account; no supplier data or payment reference exposed. Portal labels invoice face value before refunds, never resale revenue.
- Tests: 3 isolated Node SQLite tests for sellerOverview passed locally. Full integrated API, browser and deployment acceptance pending.
- Open: dedicated registration/approval state machine and seller-specific approved prices/commission rules, seller-attributed third-party orders/sales ledger, seller-specific audit/notifications, end-to-end transactions and live Discord synchronization. Do not infer seller revenue from own purchases or apply joki 60/40 to sellers.
- No new fees, migrations, production writes, resource activation or maintenance changes. Existing catalog fee remains intact.
