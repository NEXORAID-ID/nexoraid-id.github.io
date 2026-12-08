# Adversarial audit — 8 December 2026

Scope: existing automated CI, isolated fixtures, no production mutations. Distinguish cases tested from confirmed defect classes. Do not manufacture a target number of bugs.

## Finding W-01: ambiguous OAuth entry verification
The former verifier accepted duplicate query fields if the first value was correct, missing client_id/response_type, extra scopes, whitespace-only state and fragments. This affects release evidence; it is not proof of an OAuth account takeover. Hardened validator requires unique mandatory parameters, numeric client identifier, authorization-code flow, exact scopes and nonblank state. Added 560 deterministic negative subtests plus single-field rejection tests. CI result pending at commit time. No authentication/session policy changes.

Investor remains deferred, QRIS Owner accepted; no actual transfers, production test tickets or migrations. Existing 18 active blockers are unchanged pending verified acceptance evidence.
