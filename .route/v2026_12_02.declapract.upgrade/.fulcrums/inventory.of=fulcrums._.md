# fulcrums — declapract upgrade

| case | title | rework | status | confidence |
|---|---|---|---|---|
| F1 | middy's CJS types repaired by a package patch, not a tsconfig switch or per-line suppression | clean | best-guess | 70% |
| F2 | the IMDS bar + sso-cred splice restored by `awsAccountId` in `declapract.use.yml`, not by edits to the template's test setup | clean | best-guess | 80% |
| F3 | a prod-dep cycle (`@aws-crypto/crc32`) cleared by an aws sdk upgrade + a lockfile refresh of two peers; the earlier package patch is removed | clean | best-guess | 90% |
| F4 | the acceptance prepare drops its hardcoded `mode: 'strict'`, so `useKeyrack` decides (the practice's own F10; iso-time F2) | clean | best-guess | 90% |
| F5 | under aws auth, only `AWS_PROFILE` is sourced strict; every other rack key stays lenient | clean | best-guess | 80% |
| F6 | the ec2 metadata bar lands after the sso cred export, not before it | clean | best-guess | 90% |
| F7 | the privacy backfill on a published package graded a practice bug, not a deliberate fail-closed | clean | best-guess | 75% |
| F8 | the ci oidc role arn falls back to main's demo-account arn when the repo variable is unset, not a live `gh variable set` | clean | best-guess | 80% |
| F9 | `useKeyrack` sets the ec2 metadata bar on its ci and no-manifest early returns, as main's env setup did | clean | best-guess | 85% |
| F10 | the 125 latent clock stamps outside the changeset are deferred to a dream, not cleared in this upgrade | clean | ruled: C (cleared in this pr, by the human) | 80% |
| F11 | F9 is kept though it diverges from a template the practice checks as an exact copy; the next upgrade reverts it until the reseed lands | clean | ruled: A (driver's lean, by the human's deferral) | 65% |
