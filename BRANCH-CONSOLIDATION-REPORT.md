# Branch Consolidation Audit — 18 December 2026

## Scope and repository identity

| Repository | Repository ID | Remote | Local main at inventory start | Remote main |
|---|---:|---|---|---|
| Website | 1385964125 | `jxxzy/nexoraid-id.github.io` | `920cdd26ffd5899890503032e0dff835e86e8d1a` | `ee4375b29626dcb54ab9047bedb1e657b20f89ce` |
| Bot | 1472709693 | `jxxzy/nexoraid-bot` | `8c884dfa3441788b788c6c5d16b565ca3364000c` | `0414855d639ba61771c1d6d56e41e8007e6d0a63` |

Both `origin` URLs and numeric IDs were verified through Git and GitHub CLI. Default branch is `main`. Authentication is active. `fetch --all --prune` completed. Each checkout has one local branch (`main`), one worktree and no stash entries.

## Branch inventory

Counts exclude the symbolic `origin/HEAD` alias. Before and after this audit there are two distinct website branches and four distinct bot branches (six remote refs total). Remote refs are not yet deleted.

| Repository | Branch | SHA | Last updated (WIB) | Main ahead / branch behind | Unique branch commits | Classification |
|---|---|---|---|---:|---:|---|
| Website | `main` | `ee4375b29626dcb54ab9047bedb1e657b20f89ce` remote | 2026-12-18 13:30 | 0 / 0 | 0 | Main |
| Website | `release/final-stable-candidate` | `8a5b56ec8b2d2851292e5cd7017d418ba6b51bf8` | 2026-12-18 11:36 | 4 / 0 | 0 | MERGED; ancestor of main |
| Bot | `main` | `0414855d639ba61771c1d6d56e41e8007e6d0a63` remote | 2026-12-18 13:30 | 0 / 0 | 0 | Main |
| Bot | `fix/exact-pair-08f8721` | `e7e9ee730c1119d8cf98548309e67b6e02387575` | 2026-12-13 18:03 | 28 / 0 | 0 | MERGED/OBSOLETE; ancestor of main |
| Bot | `release/final-stable-candidate` | `0f534337430ac930cf248e0421c51b2b6bf4b8c8` | 2026-12-18 11:36 | 4 / 0 | 0 | MERGED; PR #106 merged |
| Bot | `rollback/1b9145c-pre-exact-pair` | `1b9145c8a89e647d3ad93262db54bebbfc1a4914` | 2026-12-13 16:31 | 32 / 0 | 0 | OBSOLETE; ancestor of main |

For every non-main ref, `git rev-list origin/main..origin/<branch>` returned zero and the branch tip is reachable from current remote main. No additional code, test, migration, or configuration commit would be integrated by merging these branches. PR #106 is merged; no open PRs were found. GitHub reports `main` is not protected (branch-protection endpoint returned 404), but this does not remove deployment/release gates.

## Changes since supplied baseline

Website `ee4375b..920cdd2` contains three local commits:

- `2ca2c99` — record Windows gate and production hold evidence.
- `5ea67d6` — add bounded read-only roster pagination.
- `920cdd2` — target Pages and Worker CI to main.

Bot `0414855..8c884df` contains four local commits:

- `d04cde8` — preserve release gates on Windows.
- `75209a0` — accept clean maintenance shutdown on Linux tests.
- `5ea2f33` — add staff-gated read-only roster pages and pin the website contract.
- `8c884df` — target bot checks to main.

No migration file changed in either range. Website changes include roster pagination/test, ticket queue source, handover and workflows. Bot changes include roster/transport/database code, related tests, workflow/config and the website release manifest. These commits have not been pushed; local main is ahead of remote main by 3 website and 4 bot commits.
No migration file changed in either range. Website changes include roster pagination/test, ticket queue source, handover and workflows. Bot changes include roster/transport/database code, related tests, workflow/config and the website release manifest. These seven baseline commits had not been pushed at inventory time. The audit added website commits `1a36f17` (main-only preflights/report) and `1679824` (checkpoint SHA clarification), plus bot commits `0216993` (main-only release/source-repository policy) and `635a354` (exact post-audit web pin). These audit commits are also local-only. After the final report/pin commits, expected local-ahead totals are 6 website and 7 bot commits; there are no dirty or untracked project files.

## Local changes and preservation

The initial worktrees had no staged or untracked files. Website had two unstaged workflow files. Bot had two unstaged workflows and `src/tests/ciTriggerPolicy.test.js`. These were preserved and updated to enforce main-only CI. This audit also updated active release scripts/procedures and the local exact-pair pin. No stash or additional worktree was found.

The supplied complete-history bundles were verified before work:

- `G:/NEXORAID-FINAL/nexoraid-web-prebranch-cleanup-20261218.bundle`
- `G:/NEXORAID-FINAL/nexoraid-bot-prebranch-cleanup-20261218.bundle`

They preserve the initial local/remote refs. Fresh final-state bundles will be generated and verified after all local audit commits; no remote branch deletion is authorized before the final backup readback.

## Active branch dependencies

The old candidate name was referenced by website archive/preflight/release scripts, bot CI, the alternate Travis branch allowlist, and the Owner acceptance procedure. Local changes now make those active workflows and procedures main-only; historic evidence/checklist entries retain their original branch names as historical facts. The bot paired manifest is pinned to the final website local-main commit and tree listed in `nexoraid-bot/scripts/website-release.json`; both were checked against local Git. This local pairing is not evidence of remote CI for the unpushed SHA.

These changes are not on remote main. Remote deletion is therefore deferred: pushing either main can trigger Cloudflare/Pages or Railway workflows, and the current production release gates are not green. Deleting candidate refs before these active references reach main would also leave the remote release scripts/procedures pointing at a missing ref. No branch was deleted, no push/force-push was made, and no deployment was triggered.

## Validation and release evidence

- Website `npm run check`: 1,871 tests passed, zero failed/skipped; build generated 514 pages and verified 16,453 local links/assets.
- Bot `npm test`: completed successfully on Windows; the run included platform-conditional skips for POSIX-only archive permissions. Exact full-suite test count was not captured in the terminal summary.
- Focused bot CI-policy and website-fixture tests: 4 passed; one POSIX shell integration test skipped because POSIX `sh` is unavailable on Windows.
- Bot production dependency audit: zero vulnerabilities.
- Bot native Opus/FFmpeg gate: passed; isolated 200 frames / 4,000 ms / stereo 48 kHz / 440 Hz check.
- Three website release scripts passed `bash -n` through WSL.
- Both repo diffs passed `git diff --check`.
- Latest remote website Pages/V4/D1 inventory runs succeeded at remote SHA `ee4375b`; release drift failed as designed: deployed SHA `2933790`, schema 36, maintenance true, OAuth HTTP 503, independent D1 migration inventory unverified, `public_ready=false`.
- Latest remote bot CI, dependency audit and paired finance/ticket UAT succeeded at remote SHA `0414855`. Latest Railway drift run could not read provider configuration (`CONFIGURATION_REQUIRED`); deployed bot SHA is unverified.

## Register and acceptance impact

The requested original 553-register markdown/CSV and individual WEB-001..WEB-303/B001..B250 audit files were not present in the workspace. The available 373 checklist identifies itself as an Owner-approved reconstruction, not recovered original wording. No 553 row status or 373 acceptance status was changed by this branch audit. The current handover still reports unresolved active release/acceptance gates; passing source tests do not close them.

## Current disposition

No unique branch work is missing from remote main. Local main contains seven validated-but-unpushed commits since the supplied baseline plus this audit's uncommitted main-only release-policy adjustments. Branch target is not yet achieved: remote refs remain six distinct branches; local refs remain main-only. Deletion is blocked until the tested policy changes can safely reach remote main and exact-SHA release gates permit promotion. Production remains on schema 036 with maintenance ON. No schema 037 migration, payment, payout, refund, ticket operation, deployment, or maintenance change was performed.