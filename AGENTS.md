# Repository instructions for NEXORAID release work

Before continuing the final-stable project, read [v4/RELEASE-HANDOVER.md](v4/RELEASE-HANDOVER.md) and the current 373 checklist. Treat the handover as the current state; old dated evidence is historical. Verify current branch/CI, do not redo accepted backup, restore, archive reconciliation, target provisioning, or Rp0 opening unless a concrete invalidation requires it. Work on remaining blockers, reuse Owner decisions, and update handover with new evidence. No new PR, automations or force push. Keep maintenance enabled and no production test data until applicable release gates are met. Never log secrets or private customer records.

Before new finalization work, also read [v4/AUDIT-CURRENT-2026-12-18.md](v4/AUDIT-CURRENT-2026-12-18.md) for the latest exact-head, provider, 553-register and 373-acceptance reconciliation.
