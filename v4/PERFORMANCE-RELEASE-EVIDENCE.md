# Final isolated performance evidence

The synthetic benchmark runs in existing npm test/CI, with a complete migration inventory and 200 synthetic orders, 4,000 audit events, 30 repetitions per operation. It records p50/p95 for Owner notification summary, scoped customer notifications and worker payout reads, plus the SQLite query plan. The measurements are local runner latency only, not live D1 or browser network latency. Functional isolation, bounded results and foreign keys are asserted; no arbitrary timing pass threshold is claimed. No customer data or production credentials are used.
